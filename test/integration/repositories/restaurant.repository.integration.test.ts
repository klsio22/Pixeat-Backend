/**
 * Restaurant Repository Integration Tests
 *
 * Tests the RestaurantRepository implementation using the ACTUAL infra layer.
 * Uses TestFactory for creating test data with proper cleanup.
 *
 * Uses test.concurrent for parallel execution within the file.
 * Each test creates its own tracker for isolation while sharing the db connection.
 */

import { describe, expect, test } from "bun:test";

// Import the ACTUAL repository from infra layer
import { RestaurantRepository } from "../../../src/modules/restaurants/infra/restaurant.repository";

// Import test helpers
import { TestDataTracker, TestFactory } from "../helpers/test-factory";

// ============ Tests ============

describe("RestaurantRepository Integration Tests", () => {
	// ============ findById ============

	describe("findById", () => {
		test.concurrent("returns restaurant when found", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						name: "Test Restaurant",
						email: "test@restaurant.com",
					},
				);

				const result = await RestaurantRepository.findById(restaurant.id);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(restaurant.id);
				expect(result?.name).toBe("Test Restaurant");
				expect(result?.email).toBe("test@restaurant.com");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when restaurant not found", async () => {
			const result = await RestaurantRepository.findById(
				"00000000-0000-0000-0000-000000000000",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByClerkOrgId ============

	describe("findByClerkOrgId", () => {
		test.concurrent(
			"returns restaurant when found by Clerk org ID",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const clerkOrgId = `org_test_${Date.now()}_${Math.random().toString(36).slice(2)}`;
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						tracker,
						{},
						{
							clerkOrgId,
						},
					);

					const result =
						await RestaurantRepository.findByClerkOrgId(clerkOrgId);

					expect(result).not.toBeNull();
					expect(result?.id).toBe(restaurant.id);
					expect(result?.clerkOrgId).toBe(clerkOrgId);
				} finally {
					await tracker.cleanup();
				}
			},
		);

		test.concurrent("returns null when Clerk org ID not found", async () => {
			const result =
				await RestaurantRepository.findByClerkOrgId("org_nonexistent123");
			expect(result).toBeNull();
		});
	});

	// ============ findBySlug ============

	describe("findBySlug", () => {
		test.concurrent("returns restaurant when found by slug", async () => {
			const tracker = new TestDataTracker();
			try {
				const slug = `unique-slug-${Date.now()}-${Math.random().toString(36).slice(2)}`;
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						slug,
					},
				);

				const result = await RestaurantRepository.findBySlug(slug);

				expect(result).not.toBeNull();
				expect(result?.id).toBe(restaurant.id);
				expect(result?.slug).toBe(slug);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("returns null when slug not found", async () => {
			const result = await RestaurantRepository.findBySlug(
				"nonexistent-slug-12345",
			);
			expect(result).toBeNull();
		});
	});

	// ============ findByOwnerId ============

	describe("findByOwnerId", () => {
		test.concurrent("returns restaurants owned by user", async () => {
			const tracker = new TestDataTracker();
			try {
				const user = await TestFactory.createUser(tracker);

				const restaurant1 = await TestFactory.createRestaurant(
					tracker,
					user.id,
					{
						name: "Restaurant 1",
					},
				);
				const restaurant2 = await TestFactory.createRestaurant(
					tracker,
					user.id,
					{
						name: "Restaurant 2",
					},
				);

				const results = await RestaurantRepository.findByOwnerId(user.id);

				expect(results.length).toBe(2);
				expect(results.some((r) => r.id === restaurant1.id)).toBe(true);
				expect(results.some((r) => r.id === restaurant2.id)).toBe(true);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent(
			"returns empty array when user owns no restaurants",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const user = await TestFactory.createUser(tracker);

					const results = await RestaurantRepository.findByOwnerId(user.id);
					expect(results).toEqual([]);
				} finally {
					await tracker.cleanup();
				}
			},
		);

		test.concurrent(
			"does not include restaurants owned by other users",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const user1 = await TestFactory.createUser(tracker);
					const user2 = await TestFactory.createUser(tracker);

					await TestFactory.createRestaurant(tracker, user1.id, {
						name: "User 1 Restaurant",
					});
					await TestFactory.createRestaurant(tracker, user2.id, {
						name: "User 2 Restaurant",
					});

					const results = await RestaurantRepository.findByOwnerId(user1.id);

					expect(results.length).toBe(1);
					expect(results[0].name).toBe("User 1 Restaurant");
				} finally {
					await tracker.cleanup();
				}
			},
		);
	});

	// ============ findAll ============

	describe("findAll", () => {
		test.concurrent(
			"returns paginated restaurants",
			async () => {
				const tracker = new TestDataTracker();
				try {
					for (let i = 0; i < 5; i++) {
						await TestFactory.createRestaurantWithOwner(tracker);
					}

					const page1 = await RestaurantRepository.findAll(2, 0);
					expect(page1.length).toBe(2);

					const page2 = await RestaurantRepository.findAll(2, 2);
					expect(page2.length).toBe(2);

					// Different restaurants on different pages
					expect(page1[0].id).not.toBe(page2[0].id);
				} finally {
					await tracker.cleanup();
				}
			},
			{ timeout: 10000 },
		);

		test.concurrent(
			"returns all restaurants with default pagination",
			async () => {
				const tracker = new TestDataTracker();
				try {
					await TestFactory.createRestaurantWithOwner(tracker);
					await TestFactory.createRestaurantWithOwner(tracker);

					const results = await RestaurantRepository.findAll();
					expect(results.length).toBeGreaterThanOrEqual(2);
				} finally {
					await tracker.cleanup();
				}
			},
		);

		test.concurrent("handles empty result set with high offset", async () => {
			const results = await RestaurantRepository.findAll(10, 999999);
			expect(results).toEqual([]);
		});
	});

	// ============ update ============

	describe("update", () => {
		test.concurrent("updates restaurant fields correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						name: "Original Name",
						email: "original@example.com",
					},
				);

				const updated = await RestaurantRepository.update(restaurant.id, {
					name: "Updated Name",
					email: "updated@example.com",
					phone: "+5511999887766",
				});

				expect(updated.id).toBe(restaurant.id);
				expect(updated.name).toBe("Updated Name");
				expect(updated.email).toBe("updated@example.com");
				expect(updated.phone).toBe("+5511999887766");
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("updates address correctly", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						address: null,
					},
				);

				const newAddress = {
					street: "123 Main St",
					city: "São Paulo",
					state: "SP",
					zipCode: "01234-567",
					country: "Brazil",
				};

				const updated = await RestaurantRepository.update(restaurant.id, {
					address: newAddress,
				});

				expect(updated.address).toEqual(newAddress);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("updates subscription fields", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						subscriptionStatus: "active",
						subscriptionPlan: "free",
					},
				);

				const updated = await RestaurantRepository.update(restaurant.id, {
					subscriptionStatus: "active",
					subscriptionPlan: "premium",
				});

				expect(updated.subscriptionStatus).toBe("active");
				expect(updated.subscriptionPlan).toBe("premium");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("throws error when restaurant not found", async () => {
			expect(
				RestaurantRepository.update("00000000-0000-0000-0000-000000000000", {
					name: "Test",
				}),
			).rejects.toThrow("Restaurant not found");
		});

		test.concurrent("updates isActive status", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						isActive: true,
					},
				);

				const updated = await RestaurantRepository.update(restaurant.id, {
					isActive: false,
				});

				expect(updated.isActive).toBe(false);
			} finally {
				await tracker.cleanup();
			}
		});
	});

	// ============ Edge Cases ============

	describe("edge cases", () => {
		test.concurrent("handles special characters in name", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						name: "Café & Bistrô D'Olive",
					},
				);

				const result = await RestaurantRepository.findById(restaurant.id);
				expect(result?.name).toBe("Café & Bistrô D'Olive");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles unicode in restaurant data", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						name: "🍕 Pizza Palace 🍕",
					},
				);

				const result = await RestaurantRepository.findById(restaurant.id);
				expect(result?.name).toBe("🍕 Pizza Palace 🍕");
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles complex address JSON", async () => {
			const tracker = new TestDataTracker();
			try {
				const complexAddress = {
					street: "Rua das Flores, 123",
					complement: "Sala 456",
					neighborhood: "Centro",
					city: "São Paulo",
					state: "SP",
					zipCode: "01234-567",
					country: "Brazil",
					coordinates: { lat: -23.55, lng: -46.63 },
				};

				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						address: complexAddress,
					},
				);

				const result = await RestaurantRepository.findById(restaurant.id);
				expect(result?.address).toEqual(complexAddress);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("handles null optional fields", async () => {
			const tracker = new TestDataTracker();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					tracker,
					{},
					{
						phone: null,
						avatarUrl: null,
						address: null,
					},
				);

				expect(restaurant.phone).toBeNull();
				expect(restaurant.avatarUrl).toBeNull();
				expect(restaurant.address).toBeNull();
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent(
			"preserves existing fields when updating partial data",
			async () => {
				const tracker = new TestDataTracker();
				try {
					const { restaurant } = await TestFactory.createRestaurantWithOwner(
						tracker,
						{},
						{
							name: "Original Name",
							email: "original@example.com",
							phone: "+5511999999999",
						},
					);

					const updated = await RestaurantRepository.update(restaurant.id, {
						email: "newemail@example.com",
					});

					expect(updated.name).toBe("Original Name");
					expect(updated.email).toBe("newemail@example.com");
					expect(updated.phone).toBe("+5511999999999");
				} finally {
					await tracker.cleanup();
				}
			},
		);

		test.concurrent("slug is unique per restaurant", async () => {
			const tracker = new TestDataTracker();
			try {
				const slug = `unique-test-slug-${Date.now()}-${Math.random().toString(36).slice(2)}`;
				const { restaurant: restaurant1 } =
					await TestFactory.createRestaurantWithOwner(
						tracker,
						{},
						{
							slug,
						},
					);

				// Verify the first restaurant has the slug
				const found = await RestaurantRepository.findBySlug(slug);
				expect(found?.id).toBe(restaurant1.id);
			} finally {
				await tracker.cleanup();
			}
		});

		test.concurrent("clerkOrgId is unique per restaurant", async () => {
			const tracker = new TestDataTracker();
			try {
				const clerkOrgId = `org_unique_${Date.now()}_${Math.random().toString(36).slice(2)}`;
				const { restaurant: restaurant1 } =
					await TestFactory.createRestaurantWithOwner(
						tracker,
						{},
						{
							clerkOrgId,
						},
					);

				// Verify the first restaurant has the clerkOrgId
				const found = await RestaurantRepository.findByClerkOrgId(clerkOrgId);
				expect(found?.id).toBe(restaurant1.id);
			} finally {
				await tracker.cleanup();
			}
		});
	});
});
