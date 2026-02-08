/**
 * Menu Item Repository Integration Tests
 *
 * Tests the MenuItemRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own context for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";
import { MenuItemRepository } from "../../../src/modules/menu-items/infra/menu-item.repository";
import { createTestContext, TestFactory } from "../helpers/test-factory";

describe("MenuItemRepository Integration Tests", () => {
	// ============ create ============

	describe("create", () => {
		test.concurrent("creates menu item with all required fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Spring Rolls",
						description: "Crispy vegetable rolls",
						priceInCents: 899,
						isAvailable: true,
						displayOrder: 1,
					},
				);

				expect(item.id).toBeDefined();
				expect(item.restaurantId).toBe(restaurant.id);
				expect(item.categoryId).toBe(category.id);
				expect(item.name).toBe("Spring Rolls");
				expect(item.priceInCents).toBe(899);
				expect(item.isAvailable).toBe(true);
				expect(item.createdAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates menu item with null optional fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Simple Item",
						description: null,
						imageUrl: null,
						options: null,
					},
				);

				expect(item.description).toBeNull();
				expect(item.imageUrl).toBeNull();
				expect(item.options).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("creates menu item without category", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);

				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Uncategorized Item" },
				);

				expect(item.categoryId).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns menu item when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);
				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{ name: "Test Item" },
				);

				const result = await MenuItemRepository.findById(item.id);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(item.id);
				expect(result?.name).toBe("Test Item");
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns null when menu item not found", async () => {
			const result = await MenuItemRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);

			expect(result).toBeNull();
		});
	});

	// ============ findByRestaurantId ============

	describe("findByRestaurantId", () => {
		test.concurrent(
			"returns paginated menu items for restaurant",
			async () => {
				const ctx = createTestContext();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						ctx.tracker,
					);
					const category = await TestFactory.createMenuCategory(
						ctx.tracker,
						restaurant.id,
					);

					for (let i = 0; i < 15; i++) {
						await TestFactory.createMenuItem(
							ctx.tracker,
							restaurant.id,
							category.id,
							{ name: `Item ${i + 1}` },
						);
					}

					const page1 = await MenuItemRepository.findByRestaurantId(
						restaurant.id,
						{ page: 1, limit: 10 },
					);
					const page2 = await MenuItemRepository.findByRestaurantId(
						restaurant.id,
						{ page: 2, limit: 10 },
					);

					expect(page1.data).toHaveLength(10);
					expect(page2.data).toHaveLength(5);
					expect(page1.meta.total).toBe(15);
					expect(page1.meta.totalPages).toBe(2);
				} finally {
					await ctx.cleanup();
				}
			},
			{ timeout: 15000 },
		);

		test.concurrent("filters by categoryId", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const cat1 = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{ name: "Category 1" },
				);
				const cat2 = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
					{ name: "Category 2" },
				);

				await TestFactory.createMenuItem(ctx.tracker, restaurant.id, cat1.id, {
					name: "Cat1 Item",
				});
				await TestFactory.createMenuItem(ctx.tracker, restaurant.id, cat2.id, {
					name: "Cat2 Item",
				});

				const results = await MenuItemRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ categoryId: cat1.id },
				);

				expect(results.data).toHaveLength(1);
				expect(results.data[0].categoryId).toBe(cat1.id);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by isAvailable", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Available",
						isAvailable: true,
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Not Available",
						isAvailable: false,
					},
				);

				const results = await MenuItemRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ isAvailable: true },
				);

				expect(results.data).toHaveLength(1);
				expect(results.data[0].isAvailable).toBe(true);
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
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Chicken Burger",
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Beef Burger",
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Chicken Salad",
					},
				);

				const results = await MenuItemRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ name: "chicken" },
				);

				expect(results.data).toHaveLength(2);
				expect(
					results.data.every((item) =>
						item.name.toLowerCase().includes("chicken"),
					),
				).toBe(true);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("filters by price range", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Cheap",
						priceInCents: 500,
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Medium",
						priceInCents: 1500,
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Expensive",
						priceInCents: 3000,
					},
				);

				const results = await MenuItemRepository.findByRestaurantId(
					restaurant.id,
					{ page: 1, limit: 10 },
					{ minPrice: 10, maxPrice: 20 },
				);

				expect(results.data).toHaveLength(1);
				expect(results.data[0].name).toBe("Medium");
			} finally {
				await ctx.cleanup();
			}
		});
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates menu item fields correctly", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);
				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						name: "Original",
						priceInCents: 1000,
					},
				);

				const updated = await MenuItemRepository.update(item.id, {
					name: "Updated",
					priceInCents: 1500,
				});

				expect(updated.name).toBe("Updated");
				expect(updated.priceInCents).toBe(1500);
				expect(updated.updatedAt).toBeInstanceOf(Date);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("updates availability status", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);
				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{ isAvailable: true },
				);

				const updated = await MenuItemRepository.update(item.id, {
					isAvailable: false,
				});

				expect(updated.isAvailable).toBe(false);
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("throws error when menu item not found", async () => {
			expect(async () => {
				await MenuItemRepository.update(
					"00000000-0000-0000-0000-000000000000",
					{
						name: "Test",
					},
				);
			}).toThrow();
		});
	});

	// ============ delete ============

	describe("delete", () => {
		test.concurrent("deletes menu item and returns true", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);
				const item = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
				);

				const result = await MenuItemRepository.delete(item.id);

				expect(result).toBe(true);

				const found = await MenuItemRepository.findById(item.id);
				expect(found).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});

		test.concurrent("returns false when menu item doesn't exist", async () => {
			const result = await MenuItemRepository.delete(
				"00000000-0000-0000-0000-000000000000",
			);

			expect(result).toBe(false);
		});
	});

	// ============ countByRestaurantId ============

	describe("countByRestaurantId", () => {
		test.concurrent("returns correct count", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				for (let i = 0; i < 5; i++) {
					await TestFactory.createMenuItem(
						ctx.tracker,
						restaurant.id,
						category.id,
					);
				}

				const count = await MenuItemRepository.countByRestaurantId(
					restaurant.id,
				);

				expect(count).toBe(5);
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
				const category = await TestFactory.createMenuCategory(
					ctx.tracker,
					restaurant.id,
				);

				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						isActive: true,
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						isActive: true,
					},
				);
				await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					category.id,
					{
						isActive: false,
					},
				);

				const activeCount = await MenuItemRepository.countByRestaurantId(
					restaurant.id,
					{ isActive: true },
				);
				const inactiveCount = await MenuItemRepository.countByRestaurantId(
					restaurant.id,
					{ isActive: false },
				);

				expect(activeCount).toBe(2);
				expect(inactiveCount).toBe(1);
			} finally {
				await ctx.cleanup();
			}
		});
	});
});
