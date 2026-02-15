import Elysia from "elysia";
import { validate as uuidValidate, version as uuidVersion } from "uuid";
import { ValidationError } from "./errors";
import { IdempotencyService } from "./idempotency.service";

/**
 * Idempotency Middleware for Elysia
 *
 * Prevents duplicate API requests by:
 * 1. Extracting and validating UUID v4 from Idempotency-Key header
 * 2. Checking for cached response before handler runs
 * 3. Caching response after handler succeeds
 *
 * Usage:
 * ```typescript
 * .use(idempotencyPlugin({ ttlHours: 24 }))
 * ```
 */

export interface IdempotencyPluginConfig {
    /** How long to cache responses in hours. Default: 24 */
    ttlHours?: number;
}

/**
 * Validates that a string is a valid UUID v4
 */
const isValidUuidV4 = (value: string): boolean =>
    uuidValidate(value) && uuidVersion(value) === 4;

/**
 * Creates idempotency plugin with configurable TTL
 */
export const idempotencyPlugin = (config: IdempotencyPluginConfig = {}) => {
    const { ttlHours = 24 } = config;
    const service = new IdempotencyService(ttlHours);

    return new Elysia({ name: "idempotency" })
        // State to pass hash from beforeHandle to afterHandle
        .state("idempotencyState", {} as { hash?: string })

        // Extract and validate idempotency key from header
        .derive(({ request }) => {
            const key =
                request.headers.get("idempotency-key") ??
                request.headers.get("Idempotency-Key");

            if (key && !isValidUuidV4(key)) {
                throw new ValidationError(
                    "Idempotency-Key must be a valid UUID v4. " +
                    "Example: 550e8400-e29b-41d4-a716-446655440000",
                );
            }

            return { idempotencyKey: key as string | null };
        })

        // Check for cached response before handler
        .onBeforeHandle(async ({ idempotencyKey, body, set, store }) => {
            if (!idempotencyKey) return;

            const result = await service.check(idempotencyKey, body);

            // Return cached response for duplicates
            if (!result.isNew && result.cached) {
                set.status = result.cached.status;
                return result.cached.body;
            }

            // Mark as processing (for body-change detection on failures)
            await service.markProcessing(idempotencyKey, result.requestHash);

            // Store hash for afterHandle
            store.idempotencyState = { hash: result.requestHash };
        })

        // Cache response after handler succeeds
        .onAfterHandle(async ({ idempotencyKey, store, response }) => {
            const hash = store.idempotencyState?.hash;
            if (!idempotencyKey || !hash) return response;
            if (!response || typeof response !== "object") return response;

            await service.storeResponse(idempotencyKey, hash, 200, response);

            return response;
        })
        .as("scoped");
};
