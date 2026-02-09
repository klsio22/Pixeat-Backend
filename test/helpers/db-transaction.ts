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

/**
 * TestDataTracker - Legacy test data cleanup pattern
 * 
 * ⚠️ DEPRECATED: Use runInTestTransaction() instead for new tests
 * 
 * This class is kept for backward compatibility with restored integration tests.
 * It tracks created database entities and provides manual cleanup.
 * 
 * @example
 * ```typescript
 * const tracker = new TestDataTracker();
 * try {
 *   const user = await createUser();
 *   tracker.track("USERS", user.id);
 * } finally {
 *   await tracker.cleanup();
 * }
 * ```
 */
export class TestDataTracker {
	private entities: Map<string, Set<string>> = new Map();

	track(entityType: string, id: string): void {
		if (!this.entities.has(entityType)) {
			this.entities.set(entityType, new Set());
		}
		this.entities.get(entityType)?.add(id);
	}

	reset(): void {
		this.entities.clear();
	}

	async cleanup(): Promise<void> {
		const deletionOrder = [
			"ORDER_ITEMS",
			"ORDERS",
			"QR_CODES",
			"RESERVATIONS",
			"MENU_ITEMS",
			"MENU_CATEGORIES",
			"TABLES",
			"RESTAURANT_MEMBERS",
			"RESTAURANTS",
			"USERS",
			"IDEMPOTENCY_KEYS",
			"USAGE_TRACKING",
		];

		for (const entityType of deletionOrder) {
			const ids = this.entities.get(entityType);
			if (!ids || ids.size === 0) continue;

			try {
				await this.deleteEntities(entityType, Array.from(ids));
			} catch (error) {
				console.error(`Failed to cleanup ${entityType}:`, error);
			}
		}

		this.entities.clear();
	}

	private async deleteEntities(entityType: string, ids: string[]): Promise<void> {
		const { inArray } = await import("drizzle-orm");

		switch (entityType) {
			case "USERS": {
				const { users } = await import("@/db/schemas/users");
				await db.delete(users).where(inArray(users.id, ids));
				break;
			}
			case "RESTAURANTS": {
				const { restaurants } = await import("@/db/schemas/restaurants");
				await db.delete(restaurants).where(inArray(restaurants.id, ids));
				break;
			}
			case "RESTAURANT_MEMBERS": {
				const { restaurantMembers } = await import("@/db/schemas/restaurantMembers");
				await db.delete(restaurantMembers).where(inArray(restaurantMembers.id, ids));
				break;
			}
			case "TABLES": {
				const { tables } = await import("@/db/schemas/tables");
				await db.delete(tables).where(inArray(tables.id, ids));
				break;
			}
			case "RESERVATIONS": {
				const { reservations } = await import("@/db/schemas/reservations");
				await db.delete(reservations).where(inArray(reservations.id, ids));
				break;
			}
			case "MENU_CATEGORIES": {
				const { menuCategories } = await import("@/db/schemas/menuCategories");
				await db.delete(menuCategories).where(inArray(menuCategories.id, ids));
				break;
			}
			case "MENU_ITEMS": {
				const { menuItems } = await import("@/db/schemas/menuItems");
				await db.delete(menuItems).where(inArray(menuItems.id, ids));
				break;
			}
			case "QR_CODES": {
				const { qrCodes } = await import("@/db/schemas/qrCodes");
				await db.delete(qrCodes).where(inArray(qrCodes.id, ids));
				break;
			}
			case "ORDERS": {
				const { orders } = await import("@/db/schemas/orders");
				await db.delete(orders).where(inArray(orders.id, ids));
				break;
			}
			case "ORDER_ITEMS": {
				const { orderItems } = await import("@/db/schemas/orderItems");
				await db.delete(orderItems).where(inArray(orderItems.id, ids));
				break;
			}
			case "IDEMPOTENCY_KEYS": {
				const { idempotencyKeys } = await import("@/db/schemas/idempotencyKeys");
				await db.delete(idempotencyKeys).where(inArray(idempotencyKeys.key, ids));
				break;
			}
			case "USAGE_TRACKING": {
				const { usageTracking } = await import("@/db/schemas/usageTracking");
				await db.delete(usageTracking).where(inArray(usageTracking.id, ids));
				break;
			}
		}
	}
}


