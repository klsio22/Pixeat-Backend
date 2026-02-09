/**
 * Menu Category Repository Integration Tests
 *
 * Tests the MenuCategoryRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own context for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";

// Import the ACTUAL repository from infra layer
import { MenuCategoryRepository } from "../../../src/modules/menu-categories/infra/menu-category.repository";

// Import test helpers
import { createTestContext, TestFactory } from "../helpers/test-factory";

// ============ Tests ============

describe("MenuCategoryRepository Integration Tests", () => {
	// ============ create ============

	describe("create", () => {
		test.concurrent("creates category with all required fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Appetizers",
						description: "Start your meal right",
						displayOrder: 1,
						isActive: true,
					},
				);

				expect(category.id).toBeDefined();
				expect(category.restaurantId).toBe(restaurant.id);
				expect(category.name).toBe("Appetizers");
				expect(category.description).toBe("Start your meal right");
				expect(category.displayOrder).toBe(1);
				expect(category.isActive).toBe(true);
				expect(category.createdAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates category with null optional fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Specials",
						description: null,
						imageUrl: null,
					},
				);

				expect(category.description).toBeNull();
				expect(category.imageUrl).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"creates multiple categories with different display orders",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const cat1 = await TestFactory.createMenuCategory(
						ctx.tracker,
						restaurant.id,
						{
							name: "Starters",
							displayOrder: 1,
						},
					);
					const cat2 = await TestFactory.createMenuCategory(
						ctx.tracker,
						restaurant.id,
						{
							name: "Mains",
							displayOrder: 2,
						},
					);
					const cat3 = await TestFactory.createMenuCategory(
						ctx.tracker,
						restaurant.id,
						{
							name: "Desserts",
							displayOrder: 3,
						},
					);

					expect(cat1.displayOrder).toBe(1);
					expect(cat2.displayOrder).toBe(2);
					expect(cat3.displayOrder).toBe(3);
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns category when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Beverages",
						description: "Refreshing drinks",
					},
				);

				const result = await MenuCategoryRepository.findById(category.id);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(category.id);
				expect(result?.name).toBe("Beverages");
				expect(result?.description).toBe("Refreshing drinks");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when category not found", async () => {
			const result = await MenuCategoryRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByRestaurantId ============

	describe("findByRestaurantId", () => {
		test.concurrent(
			"returns paginated categories for restaurant",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					await TestFactory.createMenuCategories(ctx.tracker, restaurant.id, 5);

					const page1 = await MenuCategoryRepository.findByRestaurantId(
						restaurant.id,
						1,
						2,
					);
					expect(page1.length).toBe(2);

					const page2 = await MenuCategoryRepository.findByRestaurantId(
						restaurant.id,
						2,
						2,
					);
					expect(page2.length).toBe(2);

					// Different categories on different pages
					expect(page1[0].id).not.toBe(page2[0].id);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent("filters by isActive", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Active Category",
					isActive: true,
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Inactive Category",
					isActive: false,
				});

				const activeResults = await MenuCategoryRepository.findByRestaurantId(
					restaurant.id,
					1,
					10,
					{ isActive: true },
				);

				expect(activeResults.every((c) => c.isActive === true)).toBe(true);
				expect(activeResults.length).toBe(1);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by name (case insensitive)", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Breakfast",
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Brunch",
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Dinner",
				});

				const results = await MenuCategoryRepository.findByRestaurantId(
					restaurant.id,
					1,
					10,
					{ name: "br" },
				);

				expect(results.length).toBe(2);
				expect(results.some((c) => c.name === "Breakfast")).toBe(true);
				expect(results.some((c) => c.name === "Brunch")).toBe(true);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("orders categories by displayOrder and name", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Zebra",
					displayOrder: 1,
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Apple",
					displayOrder: 1,
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Middle",
					displayOrder: 2,
				});

				const results = await MenuCategoryRepository.findByRestaurantId(
					restaurant.id,
					1,
					10,
				);

				// Should be ordered by displayOrder first, then by name
				expect(results[0].name).toBe("Apple");
				expect(results[1].name).toBe("Zebra");
				expect(results[2].name).toBe("Middle");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"returns empty array for restaurant with no categories",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					const results = await MenuCategoryRepository.findByRestaurantId(
						restaurant.id,
						1,
						10,
					);
					expect(results).toEqual([]);
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ findByName ============

	describe("findByName", () => {
		test.concurrent("returns category when found by exact name", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Pizza",
					},
				);

				const result = await MenuCategoryRepository.findByName(
					restaurant.id,
					"Pizza",
				);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(category.id);
				expect(result?.name).toBe("Pizza");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when name not found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const result = await MenuCategoryRepository.findByName(
					restaurant.id,
					"Nonexistent",
				);
				expect(result).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent(
			"returns null for name in different restaurant",
			async () => {
				const ctx = createTestContext();
				try {
					const setup1 = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const setup2 = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);

					await TestFactory.createMenuCategory(
						ctx.tracker,
						setup1.restaurant.id,
						{
							name: "Burgers",
						},
					);

					const result = await MenuCategoryRepository.findByName(
						setup2.restaurant.id,
						"Burgers",
					);
					expect(result).toBeNull();
				} finally {
					await ctx.cleanup();
				}
			},
		);
	});

	// ============ count ============

	describe("count", () => {
		test.concurrent("returns correct count", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				await TestFactory.createMenuCategories(ctx.tracker, restaurant.id, 3);

				const count = await MenuCategoryRepository.count(restaurant.id);
				expect(count).toBe(3);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters count by isActive", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					isActive: true,
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					isActive: false,
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					isActive: true,
				});

				const activeCount = await MenuCategoryRepository.count(restaurant.id, {
					isActive: true,
				});
				expect(activeCount).toBe(2);

				const inactiveCount = await MenuCategoryRepository.count(
					restaurant.id,
					{ isActive: false },
				);
				expect(inactiveCount).toBe(1);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters count by name", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Salads",
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Soups",
				});
				await TestFactory.createMenuCategory(ctx.tracker, restaurant.id, {
					name: "Sandwiches",
				});

				const count = await MenuCategoryRepository.count(restaurant.id, {
					name: "sa",
				});
				expect(count).toBe(2); // Salads and Sandwiches
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates category fields correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Original Name",
						description: "Original description",
						displayOrder: 1,
					},
				);

				const updated = await MenuCategoryRepository.update(category.id, {
					name: "Updated Name",
					description: "Updated description",
					displayOrder: 5,
				});

				expect(updated.id).toBe(category.id);
				expect(updated.name).toBe("Updated Name");
				expect(updated.description).toBe("Updated description");
				expect(updated.displayOrder).toBe(5);
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("updates isActive status", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						isActive: true,
					},
				);

				const updated = await MenuCategoryRepository.update(category.id, {
					isActive: false,
				});

				expect(updated.isActive).toBe(false);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("updates imageUrl", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						imageUrl: null,
					},
				);

				const updated = await MenuCategoryRepository.update(category.id, {
					imageUrl: "https://example.com/image.jpg",
				});

				expect(updated.imageUrl).toBe("https://example.com/image.jpg");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("throws error when category not found", async () => {
			expect(
				MenuCategoryRepository.update("00000000-0000-0000-0000-000000000000", {
					name: "Test",
				}),
			).rejects.toThrow("Menu category not found");
		});
	});

	// ============ updateDisplayOrder ============

	describe("updateDisplayOrder", () => {
		test.concurrent("updates display order correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						displayOrder: 1,
					},
				);

				const updated = await MenuCategoryRepository.updateDisplayOrder(
					category.id,
					10,
				);

				expect(updated.displayOrder).toBe(10);
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("throws error when category not found", async () => {
			expect(
				MenuCategoryRepository.updateDisplayOrder(
					"00000000-0000-0000-0000-000000000000",
					5,
				),
			).rejects.toThrow("Menu category not found");
		});
	});

	// ============ delete ============

	describe("delete", () => {
		test.concurrent("deletes category and returns true", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				// Create category without tracking (we're testing delete)
				const category = await MenuCategoryRepository.create({
					restaurantId: restaurant.id,
					name: "To Delete",
					description: null,
					imageUrl: null,
					displayOrder: 0,
					isActive: true,
				});

				const result = await MenuCategoryRepository.delete(category.id);
				expect(result).toBe(true);

				const found = await MenuCategoryRepository.findById(category.id);
				expect(found).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns false when category doesn't exist", async () => {
			const result = await MenuCategoryRepository.delete(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBe(false);
		});
	});

	// ============ Edge Cases ============

	describe("edge cases", () => {
		test.concurrent("handles special characters in name", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Platos del Día & Especiales",
					},
				);

				const found = await MenuCategoryRepository.findById(category.id);
				expect(found?.name).toBe("Platos del Día & Especiales");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("handles unicode in description", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Sushi",
						description: "Fresh sushi 🍣 and sashimi 🍱",
					},
				);

				const found = await MenuCategoryRepository.findById(category.id);
				expect(found?.description).toBe("Fresh sushi 🍣 and sashimi 🍱");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("handles long description", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const longDescription = "A".repeat(500);

				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Long Description Category",
						description: longDescription,
					},
				);

				const found = await MenuCategoryRepository.findById(category.id);
				expect(found?.description).toBe(longDescription);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("handles zero displayOrder", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{
						name: "Zero Order",
						displayOrder: 0,
					},
				);

				expect(category.displayOrder).toBe(0);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("category belongs to correct restaurant", async () => {
			const ctx = createTestContext();
			try {
				const setup1 = await TestFactory.createRestaurantWithOwner(ctx.tracker);
				const setup2 = await TestFactory.createRestaurantWithOwner(ctx.tracker);

				const cat1 = await TestFactory.createMenuCategory(
					ctx.tracker,
					setup1.restaurant.id,
					{
						name: "Restaurant 1 Category",
					},
				);
				const cat2 = await TestFactory.createMenuCategory(
					ctx.tracker,
					setup2.restaurant.id,
					{
						name: "Restaurant 2 Category",
					},
				);

				const results1 = await MenuCategoryRepository.findByRestaurantId(
					setup1.restaurant.id,
					1,
					10,
				);
				const results2 = await MenuCategoryRepository.findByRestaurantId(
					setup2.restaurant.id,
					1,
					10,
				);

				expect(results1.length).toBe(1);
				expect(results1[0].id).toBe(cat1.id);

				expect(results2.length).toBe(1);
				expect(results2[0].id).toBe(cat2.id);
			} finally {
				await ctx.cleanup();
			}
		});
	});
});
