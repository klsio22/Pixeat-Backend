import hash from "object-hash";
import { ValidationError } from "./errors";
import { IdempotencyRepository } from "./idempotency.repository";

/**
 * Idempotency Service
 *
 * Handles business logic for idempotency:
 * - Request body hashing using object-hash library
 * - Duplicate detection with body change validation
 * - Response caching with TTL
 */

export interface IdempotencyCheckResult {
    /** True if this is a new request (not previously seen) */
    isNew: boolean;
    /** Hash of request body (for storing later) */
    requestHash: string;
    /** Cached response if duplicate request */
    cached?: {
        status: number;
        body: unknown;
    };
}

export class IdempotencyService {
    private readonly ttlHours: number;

    constructor(ttlHours = 24) {
        this.ttlHours = ttlHours;
    }

    /**
     * Generate deterministic SHA-256 hash of request body
     * Uses object-hash library for consistent serialization
     */
    private hashBody(body: unknown): string {
        return hash(body as object, { algorithm: "sha256", encoding: "hex" });
    }

    /**
     * Calculate expiration date based on TTL
     */
    private getExpiresAt(): Date {
        const expiresAt = new Date();
        expiresAt.setHours(expiresAt.getHours() + this.ttlHours);
        return expiresAt;
    }

    /**
     * Check if request is a duplicate
     *
     * @throws ValidationError if key reused with different body
     */
    async check(key: string, body: unknown): Promise<IdempotencyCheckResult> {
        const requestHash = this.hashBody(body);
        const record = await IdempotencyRepository.findByKey(key);

        // New request - no previous record
        if (!record) {
            return { isNew: true, requestHash };
        }

        // Expired record - treat as new
        if (new Date() > new Date(record.expiresAt)) {
            return { isNew: true, requestHash };
        }

        // Body changed - security/client error
        if (record.requestHash !== requestHash) {
            throw new ValidationError(
                "Idempotency key reused with different request body. Generate a new key.",
            );
        }

        // Processing status (102) - request still in progress
        if (record.responseStatus === "102") {
            return { isNew: false, requestHash };
        }

        // Exact duplicate - return cached response
        return {
            isNew: false,
            requestHash,
            cached: {
                status: Number.parseInt(record.responseStatus, 10),
                body: record.responseBody,
            },
        };
    }

    /**
     * Store request as "processing" before handler runs
     * Enables body-change detection even if handler fails
     */
    async markProcessing(key: string, requestHash: string): Promise<void> {
        await IdempotencyRepository.upsert({
            key,
            requestHash,
            responseStatus: "102", // Processing
            responseBody: null,
            expiresAt: this.getExpiresAt(),
        });
    }

    /**
     * Store final response for future duplicates
     */
    async storeResponse(
        key: string,
        requestHash: string,
        status: number,
        body: unknown,
    ): Promise<void> {
        await IdempotencyRepository.upsert({
            key,
            requestHash,
            responseStatus: String(status),
            responseBody: body as Record<string, unknown>,
            expiresAt: this.getExpiresAt(),
        });
    }
}
