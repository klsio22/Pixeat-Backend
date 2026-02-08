import type { PgTransaction } from "drizzle-orm/pg-core";
import { db } from "@/db/connection";

/**
 * A transaction client is either the main database connection or a transaction
 * This type is used across all repositories that support transactional operations
 */
export type TransactionClient = PgTransaction<any, any, any> | typeof db;

/**
 * Execute a callback within a database transaction
 *
 * Automatically handles transaction commit/rollback:
 * - If callback succeeds: transaction commits
 * - If callback throws: transaction rolls back
 *
 * Usage in repositories:
 * ```typescript
 * async createWithItems(order, items) {
 *   return await executeInTransaction(async (tx) => {
 *     const createdOrder = await this.create(order, tx);
 *     const createdItems = await this.createItems(items, tx);
 *     return { ...createdOrder, items: createdItems };
 *   });
 * }
 * ```
 *
 * Usage in use cases (for multiple operations):
 * ```typescript
 * const result = await executeInTransaction(async (tx) => {
 *   const order = await OrderRepository.createWithItems(data, items, tx);
 *   await UsageTrackingRepository.incrementOrderCount(
 *     restaurant.id,
 *     period,
 *     tx
 *   );
 *   return order;
 * });
 * ```
 *
 * @param callback Function that receives a transaction client and performs operations
 * @returns Result of the callback
 * @throws Any error thrown within the callback (transaction will rollback)
 */
export async function executeInTransaction<T>(
    callback: (tx: TransactionClient) => Promise<T>,
): Promise<T> {
    return await db.transaction(callback);
}

