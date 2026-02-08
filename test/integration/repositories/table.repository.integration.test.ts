/**
 * Table Repository Integration Tests
 *
 * Tests the TableRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 */

import { describe, expect, test } from "bun:test";
import type { Table } from "@/modules/tables/domain/table.entity";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import { TestDataTracker } from "../../helpers/db-transaction";
import { TestFactory } from "../helpers/test-factory";

describe("TableRepository Integration Tests", () => {
	// ============ create ============

	describe("create", () => {
		test.concurrent("creates table with all required fields", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);

				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					capacity: 4,
					status: "available",
					location: { zone: "main", floor: 1 },
				});

				expect(table.id).toBeDefined();
				expect(table.restaurantId).toBe(restaurant.id);
				expect(table.number).toBe(1);
				expect(table.capacity).toBe(4);
				expect(table.status).toBe("available");
				expect(table.location).toEqual({ zone: "main", floor: 1 });
				expect(table.isActive).toBe(true);
				expect(table.createdAt).toBeInstanceOf(Date);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("creates table with null location", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);

				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 2,
					capacity: 2,
					location: null,
				});

				expect(table.id).toBeDefined();
				expect(table.location).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("creates tables with different statuses", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const statuses: Table["status"][] = [
					"available",
					"occupied",
					"reserved",
					"maintenance",
				];

				for (let i = 0; i < statuses.length; i++) {
					const table = await TestFactory.createTable(tracker, restaurant.id, {
						number: i + 10,
						status: statuses[i],
					});
					expect(table.status).toBe(statuses[i]);
				}
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns table when found", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					capacity: 4,
					location: { zone: "patio" },
				});

				const result = await TableRepository.findById(table.id);

				expect(result).not.toBeNull();
				expect(result!.id).toBe(table.id);
				expect(result!.number).toBe(1);
				expect(result!.capacity).toBe(4);
				expect(result!.location).toEqual({ zone: "patio" });
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when table not found", async () => {
			const result = await TableRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBeNull();
		});

		test.concurrent("returns null for inactive tables", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 99,
					isActive: false,
				});

				const result = await TableRepository.findById(table.id);
				expect(result).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ findByIdAndRestaurantId ============

	describe("findByIdAndRestaurantId", () => {
		test.concurrent(
			"returns table when found with matching restaurant",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const { restaurant } =
						await TestFactory.createRestaurantWithOwner(tracker);
					const table = await TestFactory.createTable(tracker, restaurant.id, {
						number: 1,
						capacity: 6,
					});

					const result = await TableRepository.findByIdAndRestaurantId(
						table.id,
						restaurant.id,
					);

					expect(result).not.toBeNull();
					expect(result!.id).toBe(table.id);
					expect(result!.restaurantId).toBe(restaurant.id);
				} finally {
					await tracker.cleanup();
				}
			},
		);

		test.concurrent("returns null when restaurant doesn't match", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
				});

				const result = await TableRepository.findByIdAndRestaurantId(
					table.id,
					"00000000-0000-0000-0000-000000000000",
				);

				expect(result).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null for inactive tables", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					isActive: false,
				});

				const result = await TableRepository.findByIdAndRestaurantId(
					table.id,
					restaurant.id,
				);
				expect(result).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ findByRestaurantAndNumber ============

	describe("findByRestaurantAndNumber", () => {
		test.concurrent(
			"returns table when found by restaurant and number",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const { restaurant } =
						await TestFactory.createRestaurantWithOwner(tracker);
					const table = await TestFactory.createTable(tracker, restaurant.id, {
						number: 42,
					});

					const result = await TableRepository.findByRestaurantAndNumber(
						restaurant.id,
						42,
					);

					expect(result).not.toBeNull();
					expect(result!.id).toBe(table.id);
					expect(result!.number).toBe(42);
				} finally {
					await tracker.cleanup();
				}
			},
		);

		test.concurrent("returns null when number doesn't exist", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);

				const result = await TableRepository.findByRestaurantAndNumber(
					restaurant.id,
					9999,
				);
				expect(result).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ findByRestaurantIdPaginated ============

	describe("findByRestaurantIdPaginated", () => {
		test.concurrent(
			"returns paginated tables for restaurant",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const { restaurant } =
						await TestFactory.createRestaurantWithOwner(tracker);
					await TestFactory.createTables(tracker, restaurant.id, 5);

					const page1 = await TableRepository.findByRestaurantIdPaginated(
						restaurant.id,
						2,
						0,
					);
					expect(page1.length).toBe(2);

					const page2 = await TableRepository.findByRestaurantIdPaginated(
						restaurant.id,
						2,
						2,
					);
					expect(page2.length).toBe(2);

					// Ensure different pages have different tables
					expect(page1[0].id).not.toBe(page2[0].id);
				} finally {
					await tracker.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent("filters by status", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					status: "available",
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 2,
					status: "occupied",
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 3,
					status: "available",
				});

				const results = await TableRepository.findByRestaurantIdPaginated(
					restaurant.id,
					10,
					0,
					{ status: "available" },
				);

				expect(results.every((t) => t.status === "available")).toBe(true);
				expect(results.length).toBe(2);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("filters by zone", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					location: { zone: "patio" },
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 2,
					location: { zone: "indoor" },
				});

				const results = await TableRepository.findByRestaurantIdPaginated(
					restaurant.id,
					10,
					0,
					{ zone: "patio" },
				);

				expect(results.length).toBe(1);
				expect(results[0].location).toEqual({ zone: "patio" });
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("excludes inactive tables", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const active = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					isActive: true,
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 2,
					isActive: false,
				});

				const results = await TableRepository.findByRestaurantIdPaginated(
					restaurant.id,
					10,
					0,
				);

				expect(results.length).toBe(1);
				expect(results[0].id).toBe(active.id);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent(
			"orders tables by number",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const { restaurant } =
						await TestFactory.createRestaurantWithOwner(tracker);
					await TestFactory.createTable(tracker, restaurant.id, { number: 5 });
					await TestFactory.createTable(tracker, restaurant.id, { number: 2 });
					await TestFactory.createTable(tracker, restaurant.id, { number: 8 });
					await TestFactory.createTable(tracker, restaurant.id, { number: 1 });

					const results = await TableRepository.findByRestaurantIdPaginated(
						restaurant.id,
						10,
						0,
					);

					for (let i = 1; i < results.length; i++) {
						expect(results[i].number).toBeGreaterThan(results[i - 1].number);
					}
				} finally {
					await tracker.cleanup();
				}
			},
			{ timeout: 10000 },
		);
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates table fields correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					capacity: 4,
				});

				const updated = await TableRepository.update(table.id, {
					capacity: 6,
					location: { zone: "vip", floor: 2 },
				});

				expect(updated.id).toBe(table.id);
				expect(updated.capacity).toBe(6);
				expect(updated.location).toEqual({ zone: "vip", floor: 2 });
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("updates number correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
				});

				const updated = await TableRepository.update(table.id, { number: 100 });

				expect(updated.number).toBe(100);
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ updateStatus ============

	describe("updateStatus", () => {
		test.concurrent("updates status correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					status: "available",
				});

				const updated = await TableRepository.updateStatus(
					table.id,
					"occupied",
				);

				expect(updated.status).toBe("occupied");
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("cycles through all statuses", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					status: "available",
				});

				const statuses: Table["status"][] = [
					"reserved",
					"occupied",
					"maintenance",
					"available",
				];

				for (const status of statuses) {
					const updated = await TableRepository.updateStatus(table.id, status);
					expect(updated.status).toBe(status);
				}
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ delete ============

	describe("delete", () => {
		test.concurrent("deletes table and returns true", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);

				// Create table without tracking (we're testing delete)
				const table = await TableRepository.create({
					restaurantId: restaurant.id,
					number: 999,
					capacity: 4,
					status: "available",
					location: null,
					isActive: true,
				});

				const result = await TableRepository.delete(table.id);
				expect(result).toBe(true);

				const found = await TableRepository.findById(table.id);
				expect(found).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns false when table doesn't exist", async () => {
			const result = await TableRepository.delete(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBe(false);
		});
	});

	// ============ countByRestaurantId ============

	describe("countByRestaurantId", () => {
		test.concurrent("returns correct count", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				await TestFactory.createTables(tracker, restaurant.id, 3);

				const count = await TableRepository.countByRestaurantId(restaurant.id);
				expect(count).toBe(3);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("filters count by status", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					status: "available",
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 2,
					status: "occupied",
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 3,
					status: "available",
				});

				const availableCount = await TableRepository.countByRestaurantId(
					restaurant.id,
					{ status: "available" },
				);
				expect(availableCount).toBe(2);

				const occupiedCount = await TableRepository.countByRestaurantId(
					restaurant.id,
					{ status: "occupied" },
				);
				expect(occupiedCount).toBe(1);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("excludes inactive tables from count", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					isActive: true,
				});
				await TestFactory.createTable(tracker, restaurant.id, {
					number: 2,
					isActive: false,
				});

				const count = await TableRepository.countByRestaurantId(restaurant.id);
				expect(count).toBe(1);
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ Edge Cases ============

	describe("edge cases", () => {
		test.concurrent("handles large capacity values", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					capacity: 100,
				});

				expect(table.capacity).toBe(100);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles complex location JSON", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } =
					await TestFactory.createRestaurantWithOwner(tracker);
				const complexLocation = {
					zone: "outdoor",
					floor: 1,
					section: "A",
					coordinates: { x: 10, y: 20 },
					features: ["window", "corner"],
				};

				const table = await TestFactory.createTable(tracker, restaurant.id, {
					number: 1,
					location: complexLocation,
				});

				const found = await TableRepository.findById(table.id);
				expect(found!.location).toEqual(complexLocation);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent(
			"returns empty array for restaurant with no tables",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const { restaurant } =
						await TestFactory.createRestaurantWithOwner(tracker);

					const results = await TableRepository.findByRestaurantIdPaginated(
						restaurant.id,
						10,
						0,
					);
					expect(results).toEqual([]);
				} finally {
					await tracker.cleanup();
				}
			},
		);
	});
});
