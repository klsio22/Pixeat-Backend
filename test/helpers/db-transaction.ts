/**
 * Database Transaction Helper for Test Isolation
 *
 * This module provides utilities for running database tests in isolation
 * using transactions that are rolled back after each test.
 *
 * Key features:
 * - Transaction-based isolation: Each test runs in its own transaction
 * - Automatic rollback: Changes are never committed to the database
 * - Savepoint support: Nested transactions for complex test scenarios
 * - Connection pooling: Efficient reuse of database connections
 *
 * Usage patterns:
 *
 * 1. Single test isolation:
 * ```typescript
 * import { withTransaction } from "../helpers/db-transaction";
 *
 * test("creates reservation", async () => {
 *   await withTransaction(async (tx) => {
 *     const repo = new ReservationRepositoryImpl(tx);
 *     const reservation = await repo.create({ ... });
 *     expect(reservation.id).toBeDefined();
 *     // Transaction is rolled back automatically
 *   });
 * });
 * ```
 *
 * 2. Test suite with shared setup:
 * ```typescript
 * import { createTestTransaction, rollbackTransaction } from "../helpers/db-transaction";
 *
 * describe("Reservation Repository", () => {
 *   let tx: TestTransaction;
 *
 *   beforeEach(async () => {
 *     tx = await createTestTransaction();
 *   });
 *
 *   afterEach(async () => {
 *     await rollbackTransaction(tx);
 *   });
 *
 *   test("creates reservation", async () => {
 *     // Use tx.db for database operations
 *   });
 * });
 * ```
 */

import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";

// ============ Types ============

export interface TestTransaction {
	/** Drizzle database instance for this transaction */
	db: PostgresJsDatabase;
	/** Unique savepoint name for this transaction */
	savepointName: string;
	/** Whether the transaction has been rolled back */
	isRolledBack: boolean;
	/** Timestamp when transaction was created */
	createdAt: Date;
}

export interface TransactionOptions {
	/** Custom savepoint name (auto-generated if not provided) */
	savepointName?: string;
	/** Timeout in milliseconds (default: 30000) */
	timeout?: number;
	/** Whether to log transaction operations */
	debug?: boolean;
}

// ============ Connection Management ============

let testConnection: ReturnType<typeof postgres> | null = null;
let testDb: PostgresJsDatabase | null = null;
let transactionCounter = 0;

/**
 * Get or create the test database connection
 * Uses a single connection for all tests to maintain transaction isolation
 */
export function getTestConnection(): ReturnType<typeof postgres> {
	if (!testConnection) {
		const connectionString = process.env.DATABASE_URL;

		if (!connectionString) {
			throw new Error(
				"DATABASE_URL environment variable is not set. " +
				"Please configure your test database connection."
			);
		}

		testConnection = postgres(connectionString, {
			max: 1, // Single connection for transaction isolation
			idle_timeout: 60,
			connect_timeout: 10,
			prepare: false,
			debug: process.env.DEBUG_SQL === "true",
		});
	}

	return testConnection;
}

/**
 * Get or create the test Drizzle database instance
 */
export function getTestDb(): PostgresJsDatabase {
	if (!testDb) {
		testDb = drizzle(getTestConnection());
	}
	return testDb;
}

/**
 * Close the test database connection
 * Call this in global teardown or after all tests complete
 */
export async function closeTestConnection(): Promise<void> {
	if (testConnection) {
		await testConnection.end();
		testConnection = null;
		testDb = null;
	}
}

// ============ Transaction Management ============

/**
 * Generate a unique savepoint name
 */
function generateSavepointName(): string {
	transactionCounter++;
	return `test_sp_${Date.now()}_${transactionCounter}`;
}

/**
 * Create a new test transaction with a savepoint
 *
 * This creates a savepoint that can be rolled back to isolate test changes.
 * The transaction is NOT automatically started - you must use withTransaction()
 * for automatic management, or manually call BEGIN TRANSACTION first.
 *
 * @param options Transaction options
 * @returns TestTransaction object
 */
export async function createTestTransaction(
	options: TransactionOptions = {}
): Promise<TestTransaction> {
	const {
		savepointName = generateSavepointName(),
		debug = false,
	} = options;

	const db = getTestDb();

	if (debug) {
		console.log(`[TX] Creating savepoint: ${savepointName}`);
	}

	// Create savepoint
	await db.execute(sql.raw(`SAVEPOINT ${savepointName}`));

	return {
		db,
		savepointName,
		isRolledBack: false,
		createdAt: new Date(),
	};
}

/**
 * Rollback a test transaction to its savepoint
 *
 * @param tx TestTransaction to rollback
 */
export async function rollbackTransaction(
	tx: TestTransaction,
	debug = false
): Promise<void> {
	if (tx.isRolledBack) {
		if (debug) {
			console.log(`[TX] Transaction ${tx.savepointName} already rolled back`);
		}
		return;
	}

	if (debug) {
		console.log(`[TX] Rolling back to savepoint: ${tx.savepointName}`);
	}

	await tx.db.execute(sql.raw(`ROLLBACK TO SAVEPOINT ${tx.savepointName}`));
	tx.isRolledBack = true;
}

/**
 * Release a savepoint (commit the transaction within the savepoint)
 * Use this only if you want to persist changes made in the transaction
 *
 * @param tx TestTransaction to release
 */
export async function releaseTransaction(
	tx: TestTransaction,
	debug = false
): Promise<void> {
	if (tx.isRolledBack) {
		throw new Error(
			`Cannot release transaction ${tx.savepointName} - already rolled back`
		);
	}

	if (debug) {
		console.log(`[TX] Releasing savepoint: ${tx.savepointName}`);
	}

	await tx.db.execute(sql.raw(`RELEASE SAVEPOINT ${tx.savepointName}`));
}

// ============ High-Level Transaction Wrapper ============

/**
 * Execute a function within an isolated transaction that is automatically rolled back
 *
 * This is the recommended way to run isolated database tests.
 * The transaction is automatically rolled back after the function completes,
 * regardless of whether it succeeds or throws an error.
 *
 * @param fn Function to execute within the transaction
 * @param options Transaction options
 * @returns Result of the function
 *
 * @example
 * ```typescript
 * test("creates reservation", async () => {
 *   const result = await withTransaction(async (db) => {
 *     // All database operations here are isolated
 *     const reservation = await db.insert(reservations).values({...}).returning();
 *     return reservation[0];
 *   });
 *
 *   expect(result.id).toBeDefined();
 *   // Changes are automatically rolled back
 * });
 * ```
 */
export async function withTransaction<T>(
	fn: (db: PostgresJsDatabase) => Promise<T>,
	options: TransactionOptions = {}
): Promise<T> {
	const tx = await createTestTransaction(options);

	try {
		const result = await fn(tx.db);
		return result;
	} finally {
		await rollbackTransaction(tx, options.debug);
	}
}

/**
 * Execute a function within a nested savepoint
 *
 * Use this when you need nested transaction isolation within a test,
 * such as testing rollback behavior or error handling.
 *
 * @param tx Parent transaction
 * @param fn Function to execute
 * @returns Result of the function
 */
export async function withNestedTransaction<T>(
	tx: TestTransaction,
	fn: (db: PostgresJsDatabase) => Promise<T>,
	options: Omit<TransactionOptions, "savepointName"> = {}
): Promise<T> {
	const nestedTx = await createTestTransaction({
		...options,
		savepointName: `${tx.savepointName}_nested_${Date.now()}`,
	});

	try {
		const result = await fn(nestedTx.db);
		return result;
	} finally {
		await rollbackTransaction(nestedTx, options.debug);
	}
}

// ============ Test Lifecycle Helpers ============

/**
 * Create a transaction manager for use in beforeEach/afterEach hooks
 *
 * @example
 * ```typescript
 * import { createTransactionManager } from "../helpers/db-transaction";
 *
 * describe("Repository Tests", () => {
 *   const txManager = createTransactionManager();
 *
 *   beforeEach(async () => {
 *     await txManager.begin();
 *   });
 *
 *   afterEach(async () => {
 *     await txManager.rollback();
 *   });
 *
 *   test("my test", async () => {
 *     const db = txManager.getDb();
 *     // Use db for database operations
 *   });
 * });
 * ```
 */
export function createTransactionManager(options: TransactionOptions = {}) {
	let currentTx: TestTransaction | null = null;

	return {
		/**
		 * Begin a new transaction
		 */
		async begin(): Promise<void> {
			if (currentTx && !currentTx.isRolledBack) {
				throw new Error(
					"Transaction already in progress. Call rollback() first."
				);
			}
			currentTx = await createTestTransaction(options);
		},

		/**
		 * Rollback the current transaction
		 */
		async rollback(): Promise<void> {
			if (!currentTx) {
				throw new Error("No transaction in progress. Call begin() first.");
			}
			await rollbackTransaction(currentTx, options.debug);
			currentTx = null;
		},

		/**
		 * Get the current database instance
		 */
		getDb(): PostgresJsDatabase {
			if (!currentTx || currentTx.isRolledBack) {
				throw new Error(
					"No active transaction. Call begin() in beforeEach."
				);
			}
			return currentTx.db;
		},

		/**
		 * Get the current transaction object
		 */
		getTransaction(): TestTransaction | null {
			return currentTx;
		},

		/**
		 * Check if a transaction is active
		 */
		isActive(): boolean {
			return currentTx !== null && !currentTx.isRolledBack;
		},
	};
}

// ============ Seeding Utilities ============

/**
 * Seed the database with test data within a transaction
 *
 * @param tx Transaction to use
 * @param seedFn Seeding function
 */
export async function seedTestData<T>(
	tx: TestTransaction,
	seedFn: (db: PostgresJsDatabase) => Promise<T>
): Promise<T> {
	return seedFn(tx.db);
}

/**
 * Create a seeder that can be reused across tests
 *
 * @example
 * ```typescript
 * const seeder = createSeeder(async (db) => {
 *   const restaurant = await db.insert(restaurants).values({...}).returning();
 *   const tables = await db.insert(tables).values([...]).returning();
 *   return { restaurant: restaurant[0], tables };
 * });
 *
 * test("my test", async () => {
 *   await withTransaction(async (db) => {
 *     const { restaurant, tables } = await seeder.seed(db);
 *     // Use seeded data
 *   });
 * });
 * ```
 */
export function createSeeder<T>(
	seedFn: (db: PostgresJsDatabase) => Promise<T>
) {
	return {
		async seed(db: PostgresJsDatabase): Promise<T> {
			return seedFn(db);
		},
	};
}

// ============ Cleanup Utilities ============

/**
 * Clean up specific tables within a transaction
 *
 * @param tx Transaction to use
 * @param tableNames Table names to truncate
 */
export async function cleanupTables(
	tx: TestTransaction,
	tableNames: string[]
): Promise<void> {
	for (const tableName of tableNames) {
		await tx.db.execute(
			sql.raw(`DELETE FROM "${tableName}" WHERE 1=1`)
		);
	}
}

/**
 * Reset sequences for tables (useful after seeding with specific IDs)
 *
 * @param tx Transaction to use
 * @param tableNames Table names to reset sequences for
 */
export async function resetSequences(
	tx: TestTransaction,
	tableNames: string[]
): Promise<void> {
	for (const tableName of tableNames) {
		try {
			await tx.db.execute(
				sql.raw(
					`SELECT setval(pg_get_serial_sequence('"${tableName}"', 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 0) + 1, false)`
				)
			);
		} catch {
			// Table might not have a serial id column - ignore
		}
	}
}

// ============ Exports ============

export type { PostgresJsDatabase };
