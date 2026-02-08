/**
 * Database Test Helper for Test Isolation
 *
 * This module provides utilities for running database tests in isolation.
 * Uses the existing database connection from @/db/connection to avoid duplication.
 *
 * Key features:
 * - Reuses the application's database connection
 * - Manual cleanup after each test via TestDataTracker
 * - No additional connection management needed
 *
 * Usage pattern:
 *
 * ```typescript
 * import { afterEach, beforeEach, describe, test } from "bun:test";
 * import { TestDataTracker } from "../helpers/db-transaction";
 *
 * describe("Repository Tests", () => {
 *   const tracker = new TestDataTracker();
 *
 *   beforeEach(() => {
 *     tracker.reset();
 *   });
 *
 *   afterEach(async () => {
 *     await tracker.cleanup();
 *   });
 *
 *   test("my test", async () => {
 *     const [user] = await db.insert(users).values({...}).returning();
 *     tracker.track("USERS", user.id);
 *     // ... test assertions
 *   });
 * });
 * ```
 */

import { sql } from "drizzle-orm";
import { db } from "@/db/connection";

// Re-export db for convenience
export { db };

// ============ Test Data Tracker ============

/**
 * Helper class to track created test data for cleanup
 *
 * @example
 * ```typescript
 * const tracker = new TestDataTracker();
 *
 * beforeEach(() => {
 *   tracker.reset();
 * });
 *
 * afterEach(async () => {
 *   await tracker.cleanup();
 * });
 *
 * test("creates user", async () => {
 *   const [user] = await db.insert(users).values({...}).returning();
 *   tracker.track("USERS", user.id);
 *   // ...
 * });
 * ```
 */
export class TestDataTracker {
	private data: Map<string, string[]> = new Map();

	/**
	 * Track a created entity for later cleanup
	 * @param tableName The database table name (e.g., "USERS", "RESTAURANTS")
	 * @param id The entity ID
	 */
	track(tableName: string, id: string): void {
		const ids = this.data.get(tableName) || [];
		ids.push(id);
		this.data.set(tableName, ids);
	}

	/**
	 * Reset tracking (call in beforeEach)
	 */
	reset(): void {
		this.data.clear();
	}

	/**
	 * Cleanup all tracked data (call in afterEach)
	 * Deletes in reverse order of insertion for foreign key safety
	 */
	async cleanup(): Promise<void> {
		// Get tables in reverse order of tracking
		const tables = Array.from(this.data.keys()).reverse();

		for (const tableName of tables) {
			const ids = this.data.get(tableName) || [];
			// Delete in reverse order within each table
			for (const id of ids.reverse()) {
				try {
					await db.execute(
						sql.raw(`DELETE FROM "${tableName}" WHERE id = '${id}'`)
					);
				} catch (e) {
					// Ignore errors (might have been cascade deleted)
					if (process.env.DEBUG_SQL === "true") {
						console.log(`[Cleanup] Could not delete ${tableName}:${id}`, e);
					}
				}
			}
		}

		this.reset();
	}

	/**
	 * Get tracked IDs for a table
	 */
	getIds(tableName: string): string[] {
		return this.data.get(tableName) || [];
	}

	/**
	 * Check if any data is being tracked
	 */
	hasTrackedData(): boolean {
		return this.data.size > 0;
	}
}

// ============ Cleanup Utilities ============

/**
 * Delete records from specified tables by IDs
 *
 * @param tableName Table name (as it appears in the schema)
 * @param ids Array of IDs to delete
 */
export async function cleanupByIds(
	tableName: string,
	ids: string[]
): Promise<void> {
	if (ids.length === 0) return;

	for (const id of ids) {
		await db.execute(
			sql.raw(`DELETE FROM "${tableName}" WHERE id = '${id}'`)
		);
	}
}

/**
 * Delete all records from specified tables
 * Use with caution - only in isolated test databases
 *
 * @param tableNames Table names to truncate
 */
export async function cleanupTables(
	tableNames: string[]
): Promise<void> {
	for (const tableName of tableNames) {
		await db.execute(sql.raw(`DELETE FROM "${tableName}" WHERE 1=1`));
	}
}

// ============ Deprecated Functions (for backward compatibility) ============

/**
 * @deprecated Use `db` from @/db/connection directly
 */
export function getTestDb() {
	return db;
}

/**
 * @deprecated No longer needed - connection is managed by the application
 */
export async function closeTestConnection(): Promise<void> {
	// No-op: connection is managed by the application
	// Kept for backward compatibility
}
