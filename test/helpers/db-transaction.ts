/**
 * Database Test Helper for Test Isolation
 *
 * This module provides utilities for running database tests in isolation.
 * Uses REAL database transactions with automatic rollback to ensure zero data persistence.
 *
 * Key features:
 * - Each test runs in its own database transaction
 * - Automatic rollback at test end (NEVER commits)
 * - Zero test data left in database
 * - No manual cleanup needed
 *
 * Usage pattern (RECOMMENDED):
 *
 * ```typescript
 * import { describe, test, expect } from "bun:test";
 * import { runInTestTransaction } from "../helpers/db-transaction";
 * import { TableRepository } from "@/modules/tables/infra/table.repository";
 *
 * describe("Repository Tests", () => {
 *   test("creates table", async () => {
 *     await runInTestTransaction(async (txDb) => {
 *       // All operations use txDb (transaction client)
 *       const [user] = await txDb.insert(users).values({...}).returning();
 *       const [restaurant] = await txDb.insert(restaurants).values({...}).returning();
 *       const [table] = await txDb.insert(tables).values({...}).returning();
 *       
 *       // Assertions
 *       expect(table.id).toBeDefined();
 *       
 *       // Rollback happens automatically - no cleanup needed!
 *     });
 *   });
 * });
 * ```
 */

import type { PgTransaction } from "drizzle-orm/pg-core";
import { db } from "@/db/connection";

// Re-export db for convenience
export { db };

/**
 * Transaction database client type
 * This is what you use inside test transactions
 */
export type TestTransactionClient = PgTransaction<any, any, any>;

/**
 * Run a test in an isolated database transaction with automatic rollback
 * 
 * This is the CORRECT way to write integration tests:
 * - All database operations are isolated
 * - Transaction rolls back automatically (no commit)
 * - Zero test data persists in database
 * - No manual cleanup needed
 * 
 * @param testFn Test function that receives transaction client
 * @returns Promise that resolves when test completes
 * 
 * @example
 * ```typescript
 * test("creates order", async () => {
 *   await runInTestTransaction(async (txDb) => {
 *     const user = await txDb.insert(users).values({...}).returning();
 *     expect(user).toBeDefined();
 *     // Auto-rollback - no cleanup!
 *   });
 * });
 * ```
 */
export async function runInTestTransaction<T = void>(
	testFn: (txDb: TestTransactionClient) => Promise<T>
): Promise<T> {
	return await db.transaction(async (tx) => {
		try {
			const result = await testFn(tx);
			// Force rollback by throwing
			throw new TestRollbackSignal(result);
		} catch (error) {
			// Check if it's our rollback signal
			if (error instanceof TestRollbackSignal) {
				// Transaction rolls back, return the result
				return error.result as T;
			}
			// Real error - re-throw
			throw error;
		}
	});
}

/**
 * Internal class used to signal transaction rollback with result
 * @private
 */
class TestRollbackSignal extends Error {
	constructor(public result: unknown) {
		super("Test rollback signal");
		this.name = "TestRollbackSignal";
	}
}


