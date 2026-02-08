/**
 * Usage Tracking Repository Integration Tests
 *
 * Tests the UsageTrackingRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own context for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";

// Import the ACTUAL repository from infra layer
import { UsageTrackingRepository } from "../../../src/modules/usage-tracking/infra/usage-tracking.repository";

// Import test helpers
import { createTestContext, TestFactory } from "../helpers/test-factory";

// ============ Tests ============

describe("UsageTrackingRepository Integration Tests", () => {
	// ============ upsert ============

	describe("upsert", () => {
		test.concurrent("creates new usage record for period", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const period = "2026-02";
				const record = await UsageTrackingRepository.upsert(
					restaurant.id,
					period,
					{ ordersCount: 5 },
				);

				ctx.tracker.track("usage_tracking", record.id);

				expect(record.id).toBeDefined();
				expect(record.restaurantId).toBe(restaurant.id);
				expect(record.period).toBe(period);
				expect(record.ordersCount).toBe(5);
				expect(record.createdAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"updates existing record for same period",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const period = "2026-02";

					// First insert
					const first = await UsageTrackingRepository.upsert(
						restaurant.id,
						period,
						{ ordersCount: 10 },
					);

					ctx.tracker.track("usage_tracking", first.id);

					// Second upsert should update the same record
					const second = await UsageTrackingRepository.upsert(
						restaurant.id,
						period,
						{ ordersCount: 15 },
					);

					expect(second.id).toBe(first.id); // Same record
					expect(second.ordersCount).toBe(15); // Updated value
					expect(second.updatedAt).not.toBeNull();
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ findByRestaurantAndPeriod ============

	describe("findByRestaurantAndPeriod", () => {
		test.concurrent("returns record when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const period = "2026-03";
				const created = await UsageTrackingRepository.upsert(
					restaurant.id,
					period,
					{ ordersCount: 20 },
				);

				ctx.tracker.track("usage_tracking", created.id);

				const found =
					await UsageTrackingRepository.findByRestaurantAndPeriod(
						restaurant.id,
						period,
					);

				expect(found).not.toBeNull();
				expect(found?.id).toBe(created.id);
				expect(found?.ordersCount).toBe(20);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when not found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const found =
					await UsageTrackingRepository.findByRestaurantAndPeriod(
						restaurant.id,
						"2099-12",
					);

				expect(found).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ getCurrentUsage ============

	describe("getCurrentUsage", () => {
		test.concurrent("returns current month usage", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				// Get current period (YYYY-MM)
				const now = new Date();
				const year = now.getFullYear();
				const month = String(now.getMonth() + 1).padStart(2, "0");
				const currentPeriod = `${year}-${month}`;

				// Create usage for current period
				const created = await UsageTrackingRepository.upsert(
					restaurant.id,
					currentPeriod,
					{ ordersCount: 50 },
				);

				ctx.tracker.track("usage_tracking", created.id);

				const current = await UsageTrackingRepository.getCurrentUsage(
					restaurant.id,
				);

				expect(current).not.toBeNull();
				expect(current?.period).toBe(currentPeriod);
				expect(current?.ordersCount).toBe(50);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"returns null when no current usage exists",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const current = await UsageTrackingRepository.getCurrentUsage(
						restaurant.id,
					);

					expect(current).toBeNull();
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ getHistoricalUsage ============

	describe("getHistoricalUsage", () => {
		test.concurrent("returns paginated historical records", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				// Create 3 historical records
				const periods = ["2026-01", "2026-02", "2026-03"];
				for (const period of periods) {
					const record = await UsageTrackingRepository.upsert(
						restaurant.id,
						period,
						{ ordersCount: 100 },
					);
					ctx.tracker.track("usage_tracking", record.id);
				}

				const result = await UsageTrackingRepository.getHistoricalUsage(
					restaurant.id,
					10,
					0,
				);

				expect(result.length).toBe(3);
				// Should be ordered by period descending (most recent first)
				expect(result[0].period).toBe("2026-03");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"returns empty array when no historical records",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const result = await UsageTrackingRepository.getHistoricalUsage(
						restaurant.id,
						10,
						0,
					);

					expect(result).toEqual([]);
				} finally {
					await ctx.cleanup();
				}
			},
		);

		test("handles pagination with offset", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				// Create 3 historical records
				const periods = ["2026-01", "2026-02", "2026-03"];
				for (const period of periods) {
					const record = await UsageTrackingRepository.upsert(
						restaurant.id,
						period,
						{ ordersCount: 50 },
					);
					ctx.tracker.track("usage_tracking", record.id);
				}

				// Get second page (limit 1, offset 1)
				const result = await UsageTrackingRepository.getHistoricalUsage(
					restaurant.id,
					1,
					1,
				);

				expect(result.length).toBe(1);
				// Should skip the first one (2026-03) and return 2026-02
				expect(result[0].period).toBe("2026-02");
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ countHistoricalRecords ============

	describe("countHistoricalRecords", () => {
		test.concurrent("returns correct count", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				// Create 4 records
				const periods = ["2026-01", "2026-02", "2026-03", "2026-04"];
				for (const period of periods) {
					const record = await UsageTrackingRepository.upsert(
						restaurant.id,
						period,
						{ ordersCount: 25 },
					);
					ctx.tracker.track("usage_tracking", record.id);
				}

				const count = await UsageTrackingRepository.countHistoricalRecords(
					restaurant.id,
				);

				expect(count).toBe(4);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns 0 when no records", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const count = await UsageTrackingRepository.countHistoricalRecords(
					restaurant.id,
				);

				expect(count).toBe(0);
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ incrementOrderCount ============

	describe("incrementOrderCount", () => {
		test.concurrent("increments count for period", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const period = "2026-06";

				// First increment (creates record with count 1)
				await UsageTrackingRepository.incrementOrderCount(
					restaurant.id,
					period,
				);

				let record = await UsageTrackingRepository.findByRestaurantAndPeriod(
					restaurant.id,
					period,
				);

				ctx.tracker.track("usage_tracking", record!.id);

				expect(record?.ordersCount).toBe(1);

				// Second increment
				await UsageTrackingRepository.incrementOrderCount(
					restaurant.id,
					period,
				);

				record = await UsageTrackingRepository.findByRestaurantAndPeriod(
					restaurant.id,
					period,
				);

				expect(record?.ordersCount).toBe(2);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates record if not exists", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const period = "2026-07";

				await UsageTrackingRepository.incrementOrderCount(
					restaurant.id,
					period,
				);

				const record =
					await UsageTrackingRepository.findByRestaurantAndPeriod(
						restaurant.id,
						period,
					);

				ctx.tracker.track("usage_tracking", record!.id);

				expect(record).not.toBeNull();
				expect(record?.ordersCount).toBe(1);
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ decrementOrderCount ============

	describe("decrementOrderCount", () => {
		test.concurrent("decrements count for period", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const period = "2026-08";

				// Create record with count 10
				const created = await UsageTrackingRepository.upsert(
					restaurant.id,
					period,
					{ ordersCount: 10 },
				);

				ctx.tracker.track("usage_tracking", created.id);

				// Decrement
				await UsageTrackingRepository.decrementOrderCount(
					restaurant.id,
					period,
				);

				const record =
					await UsageTrackingRepository.findByRestaurantAndPeriod(
						restaurant.id,
						period,
					);

				expect(record?.ordersCount).toBe(9);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("does not go below zero", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const period = "2026-09";

				// Create record with count 1
				const created = await UsageTrackingRepository.upsert(
					restaurant.id,
					period,
					{ ordersCount: 1 },
				);

				ctx.tracker.track("usage_tracking", created.id);

				// Decrement twice
				await UsageTrackingRepository.decrementOrderCount(
					restaurant.id,
					period,
				);
				await UsageTrackingRepository.decrementOrderCount(
					restaurant.id,
					period,
				);

				const record =
					await UsageTrackingRepository.findByRestaurantAndPeriod(
						restaurant.id,
						period,
					);

				expect(record?.ordersCount).toBe(0); // Should not go negative
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"does nothing when record does not exist",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const period = "2026-10";

					// Try to decrement non-existent record
					await UsageTrackingRepository.decrementOrderCount(
						restaurant.id,
						period,
					);

					const record =
						await UsageTrackingRepository.findByRestaurantAndPeriod(
							restaurant.id,
							period,
						);

					expect(record).toBeNull(); // Should remain null
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});
});
