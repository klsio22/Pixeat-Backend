import { eq, lt } from "drizzle-orm";
import { db } from "@/db/connection";
import {
    type IdempotencyKeyInsert,
    type IdempotencyKeyRecord,
    idempotencyKeys,
} from "@/db/schemas/idempotencyKeys";

/**
 * Idempotency Repository
 *
 * Pure CRUD operations for idempotency keys.
 * Business logic lives in IdempotencyService.
 */
class IdempotencyRepositoryImpl {
    /**
     * Find record by idempotency key
     */
    async findByKey(key: string): Promise<IdempotencyKeyRecord | null> {
        const [record] = await db
            .select()
            .from(idempotencyKeys)
            .where(eq(idempotencyKeys.key, key))
            .limit(1);

        return record ?? null;
    }

    /**
     * Insert or update idempotency record
     * Uses native Drizzle upsert for atomicity
     */
    async upsert(data: IdempotencyKeyInsert): Promise<void> {
        await db
            .insert(idempotencyKeys)
            .values(data)
            .onConflictDoUpdate({
                target: idempotencyKeys.key,
                set: {
                    responseStatus: data.responseStatus,
                    responseBody: data.responseBody,
                    expiresAt: data.expiresAt,
                },
            });
    }

    /**
     * Delete a specific key (used for testing)
     */
    async delete(key: string): Promise<void> {
        await db.delete(idempotencyKeys).where(eq(idempotencyKeys.key, key));
    }

    /**
     * Delete all expired keys
     * Run periodically via cron job
     *
     * @returns Number of deleted records
     */
    async deleteExpired(): Promise<number> {
        const result = await db
            .delete(idempotencyKeys)
            .where(lt(idempotencyKeys.expiresAt, new Date()))
            .returning();

        return result.length;
    }
}

export const IdempotencyRepository = new IdempotencyRepositoryImpl();
