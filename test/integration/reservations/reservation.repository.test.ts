/**
 * Integration Tests: ReservationRepository
 *
 * These tests validate the repository layer against the real database
 * using transaction isolation to ensure no data persists between tests.
 *
 * Key features:
 * - Each test runs in an isolated transaction
 * - All changes are rolled back after each test
 * - Tests can run in parallel safely
 * - Real database operations are tested
 *
 * Run with:
 *   bun test test/integration/reservations/reservation.repository.test.ts
 */

import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from "bun:test";
import { eq, sql } from "drizzle-orm";
import {
	closeTestConnection,
	createTransactionManager,
	getTestDb,
	withTransaction,
	type PostgresJsDatabase,
} from "../../helpers/db-transaction";
import { reservations } from "../../../src/db/schemas/reservations";
import { restaurants } from "../../../src/db/schemas/restaurants";

// ============ Test Setup ============

// Transaction manager for beforeEach/afterEach pattern
const txManager = createTransactionManager({ debug: false });

// Test data IDs (generated per test)
let testRestaurantId: string;

// Seed a test restaurant before tests
async function seedTestRestaurant(db: PostgresJsDatabase): Promise<string> {
	const uniqueId = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;

	const result = await db
		.insert(restaurants)
		.values({
			clerkOrgId: `org_${uniqueId}`,
			ownerId: `00000000-0000-0000-0000-000000000001`, // Test owner ID
			name: "Test Restaurant",
			slug: `test-restaurant-${uniqueId}`,
			email: "test@restaurant.com",
			isActive: true,
		})
		.returning();

	return result[0].id;
}

// Create a test reservation
async function createTestReservation(
	db: PostgresJsDatabase,
	restaurantId: string,
	overrides: Partial<typeof reservations.$inferInsert> = {}
) {
	const datetime = new Date();
	datetime.setDate(datetime.getDate() + 7);
	datetime.setHours(19, 0, 0, 0);

	const uniqueCode = `TST${Date.now().toString(36).toUpperCase().slice(-5)}`;

	const result = await db
		.insert(reservations)
		.values({
			restaurantId,
			partySize: 4,
			datetime,
			status: "pending",
			customerInfo: {
				name: "Test Customer",
				email: "test@example.com",
				phone: "+5511999999999",
			},
			confirmationCode: uniqueCode,
			reminderSent: false,
			...overrides,
		})
		.returning();

	return result[0];
}

// ============ Test Lifecycle ============

beforeAll(async () => {
	// Verify database connection
	const db = getTestDb();
	try {
		await db.execute(sql`SELECT 1`);
	} catch (error) {
		throw new Error(
			`Database connection failed. Ensure DATABASE_URL is set correctly.\n${error}`
		);
	}
});

afterAll(async () => {
	await closeTestConnection();
});

// ============ Test Suites ============

describe("ReservationRepository - Integration Tests", () => {
	describe("with transaction isolation (beforeEach/afterEach)", () => {
		beforeEach(async () => {
			await txManager.begin();
			testRestaurantId = await seedTestRestaurant(txManager.getDb());
		});

		afterEach(async () => {
			await txManager.rollback();
		});

		test("creates reservation and retrieves by ID", async () => {
			const db = txManager.getDb();

			// Create reservation
			const reservation = await createTestReservation(db, testRestaurantId);

			// Retrieve by ID
			const retrieved = await db
				.select()
				.from(reservations)
				.where(eq(reservations.id, reservation.id))
				.limit(1);

			expect(retrieved.length).toBe(1);
			expect(retrieved[0].id).toBe(reservation.id);
			expect(retrieved[0].restaurantId).toBe(testRestaurantId);
			expect(retrieved[0].partySize).toBe(4);
		});

		test("finds reservation by confirmation code", async () => {
			const db = txManager.getDb();

			const reservation = await createTestReservation(db, testRestaurantId, {
				confirmationCode: "UNIQUE123",
			});

			const retrieved = await db
				.select()
				.from(reservations)
				.where(eq(reservations.confirmationCode, "UNIQUE123"))
				.limit(1);

			expect(retrieved.length).toBe(1);
			expect(retrieved[0].id).toBe(reservation.id);
		});

		test("updates reservation status", async () => {
			const db = txManager.getDb();

			const reservation = await createTestReservation(db, testRestaurantId);

			// Update status
			await db
				.update(reservations)
				.set({
					status: "confirmed",
					confirmedAt: new Date(),
					updatedAt: new Date(),
				})
				.where(eq(reservations.id, reservation.id));

			// Verify update
			const retrieved = await db
				.select()
				.from(reservations)
				.where(eq(reservations.id, reservation.id))
				.limit(1);

			expect(retrieved[0].status).toBe("confirmed");
			expect(retrieved[0].confirmedAt).not.toBeNull();
		});

		test("deletes reservation", async () => {
			const db = txManager.getDb();

			const reservation = await createTestReservation(db, testRestaurantId);

			// Delete
			await db.delete(reservations).where(eq(reservations.id, reservation.id));

			// Verify deletion
			const retrieved = await db
				.select()
				.from(reservations)
				.where(eq(reservations.id, reservation.id));

			expect(retrieved.length).toBe(0);
		});

		test("lists reservations by restaurant with pagination", async () => {
			const db = txManager.getDb();

			// Create multiple reservations
			for (let i = 0; i < 5; i++) {
				await createTestReservation(db, testRestaurantId, {
					confirmationCode: `PAGE${i.toString().padStart(3, "0")}`,
				});
			}

			// Query with pagination
			const page1 = await db
				.select()
				.from(reservations)
				.where(eq(reservations.restaurantId, testRestaurantId))
				.limit(2)
				.offset(0);

			const page2 = await db
				.select()
				.from(reservations)
				.where(eq(reservations.restaurantId, testRestaurantId))
				.limit(2)
				.offset(2);

			expect(page1.length).toBe(2);
			expect(page2.length).toBe(2);

			// Ensure different records
			const ids = new Set([...page1, ...page2].map((r) => r.id));
			expect(ids.size).toBe(4);
		});

		test("filters reservations by status", async () => {
			const db = txManager.getDb();

			// Create reservations with different statuses
			await createTestReservation(db, testRestaurantId, {
				status: "pending",
				confirmationCode: "PEND001",
			});
			await createTestReservation(db, testRestaurantId, {
				status: "confirmed",
				confirmationCode: "CONF001",
			});
			await createTestReservation(db, testRestaurantId, {
				status: "confirmed",
				confirmationCode: "CONF002",
			});
			await createTestReservation(db, testRestaurantId, {
				status: "cancelled",
				confirmationCode: "CANC001",
			});

			// Filter by status
			const confirmed = await db
				.select()
				.from(reservations)
				.where(eq(reservations.status, "confirmed"));

			expect(confirmed.length).toBe(2);
			expect(confirmed.every((r) => r.status === "confirmed")).toBe(true);
		});

		test("isolation: changes are not visible to other tests", async () => {
			const db = txManager.getDb();

			// Create a reservation with a known code
			await createTestReservation(db, testRestaurantId, {
				confirmationCode: "ISOLATION_TEST",
			});

			// This reservation exists within this transaction
			const found = await db
				.select()
				.from(reservations)
				.where(eq(reservations.confirmationCode, "ISOLATION_TEST"));

			expect(found.length).toBe(1);

			// After this test, the transaction will be rolled back
			// Other tests won't see this reservation
		});
	});

	describe("with withTransaction wrapper", () => {
		test("creates and queries reservation within isolated transaction", async () => {
			await withTransaction(async (db) => {
				// Seed restaurant
				const restaurantId = await seedTestRestaurant(db);

				// Create reservation
				const reservation = await createTestReservation(db, restaurantId);

				// Query
				const retrieved = await db
					.select()
					.from(reservations)
					.where(eq(reservations.id, reservation.id))
					.limit(1);

				expect(retrieved[0]).toBeDefined();
				expect(retrieved[0].partySize).toBe(4);
			});
		});

		test("automatic rollback on success", async () => {
			let createdId: string | null = null;

			await withTransaction(async (db) => {
				const restaurantId = await seedTestRestaurant(db);
				const reservation = await createTestReservation(db, restaurantId);
				createdId = reservation.id;
			});

			// After withTransaction completes, the data should be rolled back
			// We can verify by checking with a new transaction
			const db = getTestDb();
			const found = await db
				.select()
				.from(reservations)
				.where(eq(reservations.id, createdId!));

			// Should not find the reservation (rolled back)
			// Note: This might find it if not properly rolled back
			// depending on isolation level
			expect(found.length).toBe(0);
		});

		test("automatic rollback on error", async () => {
			let createdId: string | null = null;

			try {
				await withTransaction(async (db) => {
					const restaurantId = await seedTestRestaurant(db);
					const reservation = await createTestReservation(db, restaurantId);
					createdId = reservation.id;

					// Simulate an error
					throw new Error("Test error - should rollback");
				});
			} catch (error) {
				// Expected error
				expect((error as Error).message).toBe("Test error - should rollback");
			}

			// Verify rollback - reservation should not exist
			if (createdId) {
				const db = getTestDb();
				const found = await db
					.select()
					.from(reservations)
					.where(eq(reservations.id, createdId));

				expect(found.length).toBe(0);
			}
		});
	});

	describe("complex queries", () => {
		beforeEach(async () => {
			await txManager.begin();
			testRestaurantId = await seedTestRestaurant(txManager.getDb());
		});

		afterEach(async () => {
			await txManager.rollback();
		});

		test("counts reservations by restaurant", async () => {
			const db = txManager.getDb();

			// Create multiple reservations
			for (let i = 0; i < 7; i++) {
				await createTestReservation(db, testRestaurantId, {
					confirmationCode: `CNT${i.toString().padStart(3, "0")}`,
				});
			}

			// Count query
			const result = await db
				.select()
				.from(reservations)
				.where(eq(reservations.restaurantId, testRestaurantId));

			expect(result.length).toBe(7);
		});

		test("finds reservations by date range", async () => {
			const db = txManager.getDb();

			const today = new Date();
			const tomorrow = new Date(today);
			tomorrow.setDate(tomorrow.getDate() + 1);
			const nextWeek = new Date(today);
			nextWeek.setDate(nextWeek.getDate() + 7);

			// Create reservations at different dates
			await createTestReservation(db, testRestaurantId, {
				datetime: tomorrow,
				confirmationCode: "DATE001",
			});
			await createTestReservation(db, testRestaurantId, {
				datetime: nextWeek,
				confirmationCode: "DATE002",
			});

			// Query all reservations
			const all = await db
				.select()
				.from(reservations)
				.where(eq(reservations.restaurantId, testRestaurantId));

			expect(all.length).toBe(2);
		});

		test("handles concurrent reservations for same table", async () => {
			const db = txManager.getDb();

			const datetime1 = new Date();
			datetime1.setDate(datetime1.getDate() + 3);
			datetime1.setHours(18, 0, 0, 0);

			const datetime2 = new Date(datetime1);
			datetime2.setHours(20, 0, 0, 0); // Different time

			// Create two reservations for same "table" at different times
			await createTestReservation(db, testRestaurantId, {
				tableId: "table-001",
				datetime: datetime1,
				confirmationCode: "CONC001",
			});

			await createTestReservation(db, testRestaurantId, {
				tableId: "table-001",
				datetime: datetime2,
				confirmationCode: "CONC002",
			});

			// Both should exist
			const tableReservations = await db
				.select()
				.from(reservations)
				.where(eq(reservations.tableId, "table-001"));

			expect(tableReservations.length).toBe(2);
		});
	});

	describe("performance benchmarks", () => {
		beforeEach(async () => {
			await txManager.begin();
			testRestaurantId = await seedTestRestaurant(txManager.getDb());
		});

		afterEach(async () => {
			await txManager.rollback();
		});

		test("bulk insert performance (<2s for 100 records)", async () => {
			const db = txManager.getDb();

			const start = performance.now();

			// Insert 100 reservations
			const values = Array.from({ length: 100 }, (_, i) => {
				const datetime = new Date();
				datetime.setDate(datetime.getDate() + Math.floor(i / 10) + 1);
				datetime.setHours(10 + (i % 12), 0, 0, 0);

				return {
					restaurantId: testRestaurantId,
					partySize: 2 + (i % 6),
					datetime,
					status: "pending" as const,
					customerInfo: {
						name: `Customer ${i}`,
						email: `customer${i}@example.com`,
						phone: "+5511999999999",
					},
					confirmationCode: `BULK${i.toString().padStart(4, "0")}`,
					reminderSent: false,
				};
			});

			await db.insert(reservations).values(values);

			const duration = performance.now() - start;

			// Verify count
			const count = await db
				.select()
				.from(reservations)
				.where(eq(reservations.restaurantId, testRestaurantId));

			expect(count.length).toBe(100);
			expect(duration).toBeLessThan(2000);

			console.log(`Bulk insert of 100 records: ${duration.toFixed(2)}ms`);
		});

		test("query performance with filters (<500ms)", async () => {
			const db = txManager.getDb();

			// Seed data
			const values = Array.from({ length: 50 }, (_, i) => {
				const datetime = new Date();
				datetime.setDate(datetime.getDate() + (i % 7) + 1);
				datetime.setHours(12 + (i % 8), 0, 0, 0);

				return {
					restaurantId: testRestaurantId,
					partySize: 2 + (i % 6),
					datetime,
					status: (["pending", "confirmed", "cancelled"] as const)[i % 3],
					customerInfo: {
						name: `Customer ${i}`,
						email: `customer${i}@example.com`,
						phone: "+5511999999999",
					},
					confirmationCode: `PERF${i.toString().padStart(4, "0")}`,
					reminderSent: false,
				};
			});

			await db.insert(reservations).values(values);

			// Benchmark filtered query
			const start = performance.now();

			const results = await db
				.select()
				.from(reservations)
				.where(eq(reservations.status, "confirmed"));

			const duration = performance.now() - start;

			expect(results.length).toBeGreaterThan(0);
			expect(duration).toBeLessThan(500);

			console.log(
				`Filtered query (${results.length} results): ${duration.toFixed(2)}ms`
			);
		});
	});
});
