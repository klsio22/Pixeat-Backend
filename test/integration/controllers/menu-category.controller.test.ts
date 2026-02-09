/**
 * Menu Category Controller - Integration Tests
 *
 * Tests all MenuCategoryController endpoints with real data.
 * Uses JWT token from a user with an active restaurant from env.
 * All created data is deleted after each test.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { MenuCategoryController } from "@/modules/menu-categories/infra/menu-category.controller";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import {
	createAuthRequest,
	createCleanupTracker,
	generateCategoryName,
} from "../helpers";

// App configuration for tests
const app = new Elysia().use(errorHandler).use(MenuCategoryController);

// Cleanup tracker for categories
const categories = createCleanupTracker(MenuCategoryRepository);

// Variable to store the test user's restaurantId
let testRestaurantId: string | null = null;

/**
 * Helper to get the test user's restaurantId
 */
async function getTestRestaurantId(): Promise<string> {
	if (testRestaurantId) return testRestaurantId;

	// Create a temporary category to get the restaurantId
	const response = await app.handle(
		createAuthRequest("/menu-categories", "POST", {
			name: generateCategoryName(),
		}),
	);

	if (response.status !== 200) {
		throw new Error("Failed to get test restaurantId");
	}

	const category = await response.json();
	testRestaurantId = category.restaurantId;
	categories.track(category.id);

	return testRestaurantId!;
}

/**
 * Cleanup: Removes all categories created during tests
 */
afterEach(() => categories.cleanup());

describe("MenuCategoryController - Integration Tests", () => {
	/**
	 * POST /menu-categories - Create category
	 */
	describe("POST /menu-categories - Create Category", () => {
		test("should create a category successfully", async () => {
			const categoryData = {
				name: generateCategoryName(),
				description: "Test category",
				displayOrder: 1,
			};

			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", categoryData),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category).toHaveProperty("id");
			expect(category.name).toBe(categoryData.name);
			expect(category.description).toBe(categoryData.description);
			expect(category.displayOrder).toBe(categoryData.displayOrder);
			expect(category.isActive).toBe(true);
			expect(category).toHaveProperty("restaurantId");
			expect(category).toHaveProperty("createdAt");

			categories.track(category.id);
		});

		test("should create category with minimal fields (only name)", async () => {
			const categoryData = {
				name: generateCategoryName(),
			};

			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", categoryData),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category.name).toBe(categoryData.name);
			expect(category.displayOrder).toBe(0); // Default
			expect(category.isActive).toBe(true); // Default

			categories.track(category.id);
		});

		test("should reject category creation with duplicate name", async () => {
			const categoryName = generateCategoryName();

			// Create first category
			const firstResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: categoryName,
				}),
			);
			expect(firstResponse.status).toBe(200);
			const firstCategory = await firstResponse.json();
			categories.track(firstCategory.id);

			// Try to create category with same name
			const secondResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: categoryName,
				}),
			);

			expect(secondResponse.status).toBe(409);
			const error = await secondResponse.json();
			expect(error.message).toMatch(/already exists|já existe/i);
		});

		test.concurrent("should reject creation with name too short", async () => {
			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: "A", // Only 1 character
				}),
			);

			expect(response.status).toBe(400);
		});

		test.concurrent("should reject creation without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-categories", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						name: generateCategoryName(),
					}),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /menu-categories - List categories (staff)
	 */
	describe("GET /menu-categories - List Categories (Staff)", () => {
		test("should list categories with default pagination", async () => {
			// Create some categories for testing
			for (let i = 0; i < 3; i++) {
				const response = await app.handle(
					createAuthRequest("/menu-categories", "POST", {
						name: generateCategoryName(),
					}),
				);
				const category = await response.json();
				categories.track(category.id);
			}

			// List categories
			const response = await app.handle(
				createAuthRequest("/menu-categories", "GET"),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
			expect(result.data.length).toBeGreaterThanOrEqual(3);
		});

		test("should filter categories by isActive", async () => {
			// Create inactive category
			const response = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const category = await response.json();
			categories.track(category.id);

			// Deactivate category
			await app.handle(
				createAuthRequest(`/menu-categories/${category.id}`, "PATCH", {
					isActive: false,
				}),
			);

			// Filter by active
			const activeResponse = await app.handle(
				createAuthRequest("/menu-categories?isActive=true", "GET"),
			);

			expect(activeResponse.status).toBe(200);
			const activeResult = await activeResponse.json();

			// All should be active
			for (const cat of activeResult.data) {
				expect(cat.isActive).toBe(true);
			}
		});

		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-categories", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /restaurants/:restaurantId/menu-categories - Public listing
	 */
	describe("GET /restaurants/:restaurantId/menu-categories - List Categories (Public)", () => {
		test("should list public categories without authentication", async () => {
			const restaurantId = await getTestRestaurantId();

			// Create active category
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const category = await createResponse.json();
			categories.track(category.id);

			// List as public (no auth)
			const response = await app.handle(
				new Request(
					`http://localhost/restaurants/${restaurantId}/menu-categories`,
					{
						method: "GET",
					},
				),
			);

			expect(response.status).toBe(200);

			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});
	});

	/**
	 * GET /menu-categories/:id - Get category by ID (staff)
	 */
	describe("GET /menu-categories/:id - Get Category By ID (Staff)", () => {
		test("should return existing category by ID", async () => {
			// Create a category
			const categoryName = generateCategoryName();
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: categoryName,
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Get category by ID
			const response = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "GET"),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category.id).toBe(createdCategory.id);
			expect(category.name).toBe(categoryName);
		});

		test.concurrent(
			"should return 404 for non-existent category",
			async () => {
				const fakeId = "00000000-0000-0000-0000-000000000000";

				const response = await app.handle(
					createAuthRequest(`/menu-categories/${fakeId}`, "GET"),
				);

				expect(response.status).toBe(404);
			},
		);

		test.concurrent("should reject search without authentication", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/menu-categories/${validUuid}`, {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /menu-categories/:id - Get category by ID (staff)
	 * Note: The public GET /menu-categories/:id route exists in the controller but
	 * is intercepted by the protected .group("/menu-categories").
	 * Therefore, test with authentication.
	 */
	describe("GET /menu-categories/:id - Get Category By ID", () => {
		test("should return category by ID with authentication", async () => {
			// Create a category
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			const response = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "GET"),
			);

			expect(response.status).toBe(200);

			const category = await response.json();

			expect(category.id).toBe(createdCategory.id);
		});
	});

	/**
	 * PATCH /menu-categories/:id - Update category
	 */
	describe("PATCH /menu-categories/:id - Update Category", () => {
		test("should update category name", async () => {
			// Create a category
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Update name
			const newName = generateCategoryName();
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "PATCH", {
					name: newName,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedCategory = await updateResponse.json();

			expect(updatedCategory.name).toBe(newName);
		});

		test("should update displayOrder", async () => {
			// Create a category
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
					displayOrder: 1,
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Update displayOrder
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "PATCH", {
					displayOrder: 5,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedCategory = await updateResponse.json();

			expect(updatedCategory.displayOrder).toBe(5);
		});

		test("should update isActive", async () => {
			// Create a category
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();
			categories.track(createdCategory.id);

			// Deactivate category
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "PATCH", {
					isActive: false,
				}),
			);

			expect(updateResponse.status).toBe(200);

			const updatedCategory = await updateResponse.json();

			expect(updatedCategory.isActive).toBe(false);
		});

		test("should reject update with duplicate name", async () => {
			// Create two categories
			const name1 = generateCategoryName();
			const name2 = generateCategoryName();

			const response1 = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: name1,
				}),
			);
			const category1 = await response1.json();
			categories.track(category1.id);

			const response2 = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: name2,
				}),
			);
			const category2 = await response2.json();
			categories.track(category2.id);

			// Try to update category2 with category1's name
			const updateResponse = await app.handle(
				createAuthRequest(`/menu-categories/${category2.id}`, "PATCH", {
					name: name1,
				}),
			);

			expect(updateResponse.status).toBe(409);
		});

		test.concurrent(
			"should return 404 for update of non-existent category",
			async () => {
				const fakeId = "00000000-0000-0000-0000-000000000000";

				const response = await app.handle(
					createAuthRequest(`/menu-categories/${fakeId}`, "PATCH", {
						name: generateCategoryName(),
					}),
				);

				expect(response.status).toBe(404);
			},
		);

		test.concurrent("should reject update without authentication", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/menu-categories/${validUuid}`, {
					method: "PATCH",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ name: generateCategoryName() }),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * DELETE /menu-categories/:id - Delete category
	 */
	describe("DELETE /menu-categories/:id - Delete Category", () => {
		test("should delete category successfully", async () => {
			// Create a category
			const createResponse = await app.handle(
				createAuthRequest("/menu-categories", "POST", {
					name: generateCategoryName(),
				}),
			);
			const createdCategory = await createResponse.json();

			// Delete category
			const deleteResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			const result = await deleteResponse.json();
			expect(result.message).toMatch(/deleted|excluída/i);

			// Verify category no longer exists
			const getResponse = await app.handle(
				createAuthRequest(`/menu-categories/${createdCategory.id}`, "GET"),
			);

			expect(getResponse.status).toBe(404);

			// Remove from cleanup array (already deleted)
			categories.untrack(createdCategory.id);
		});

		test.concurrent(
			"should return 404 when trying to delete non-existent category",
			async () => {
				const fakeId = "00000000-0000-0000-0000-000000000000";

				const response = await app.handle(
					createAuthRequest(`/menu-categories/${fakeId}`, "DELETE"),
				);

				expect(response.status).toBe(404);
			},
		);

		test.concurrent("should reject deletion without authentication", async () => {
			const validUuid = "00000000-0000-0000-0000-000000000000";
			const response = await app.handle(
				new Request(`http://localhost/menu-categories/${validUuid}`, {
					method: "DELETE",
				}),
			);

			expect(response.status).toBe(401);
		});
	});
});
