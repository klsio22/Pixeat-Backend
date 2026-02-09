/**
 * Menu Item Controller - Integration Tests
 *
 * Tests MenuItemController endpoints.
 * Uses JWT token from a user with an active restaurant from env.
 * All created data is deleted after each test.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { Elysia } from "elysia";
import { MenuCategoryController } from "@/modules/menu-categories/infra/menu-category.controller";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { MenuItemController } from "@/modules/menu-items/infra/menu-item.controller";
import { MenuItemRepository } from "@/modules/menu-items/infra/menu-item.repository";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import {
	createAuthRequest,
	createCleanupTracker,
	generateCategoryName,
	generateItemName,
} from "../helpers";

const app = new Elysia()
	.use(errorHandler)
	.use(MenuCategoryController)
	.use(MenuItemController);

const items = createCleanupTracker(MenuItemRepository);
const categories = createCleanupTracker(MenuCategoryRepository);

/**
 * Helper to create a test category
 */
async function createTestCategory(): Promise<string> {
	const response = await app.handle(
		createAuthRequest("/menu-categories", "POST", {
			name: generateCategoryName(),
		}),
	);

	if (response.status !== 200) {
		throw new Error("Failed to create test category");
	}

	const category = await response.json();
	categories.track(category.id);
	return category.id;
}

afterEach(async () => {
	await items.cleanup();
	await categories.cleanup();
});

describe("MenuItemController - Integration Tests", () => {
	describe("POST /menu-items - Create Item", () => {
		test("should create an item successfully", async () => {
			const itemData = {
				name: generateItemName(),
				description: "Test item",
				price: 25.5,
			};

			const response = await app.handle(
				createAuthRequest("/menu-items", "POST", itemData),
			);

			expect(response.status).toBe(200);
			const item = await response.json();

			expect(item).toHaveProperty("id");
			expect(item.name).toBe(itemData.name);
			expect(item.priceInCents).toBe(Math.round(itemData.price * 100));
			expect(item.isAvailable).toBe(true);

			items.track(item.id);
		});

		test("should create item with category", async () => {
			const categoryId = await createTestCategory();

			const response = await app.handle(
				createAuthRequest("/menu-items", "POST", {
					name: generateItemName(),
					price: 15.99,
					categoryId,
				}),
			);

			expect(response.status).toBe(200);
			const item = await response.json();

			expect(item.categoryId).toBe(categoryId);
			items.track(item.id);
		});

		test.concurrent("should reject creation without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-items", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						name: generateItemName(),
						price: 10,
					}),
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("GET /menu-items - List Items (Staff)", () => {
		test("should list items with pagination", async () => {
			// Create some items
			for (let i = 0; i < 3; i++) {
				const response = await app.handle(
					createAuthRequest("/menu-items", "POST", {
						name: generateItemName(),
						price: 10 + i,
					}),
				);
				const item = await response.json();
				items.track(item.id);
			}

			const response = await app.handle(
				createAuthRequest("/menu-items", "GET"),
			);

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(result.data.length).toBeGreaterThanOrEqual(3);
		});

		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-items", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /menu-items/:id - Update Item", () => {
		test("should update item price", async () => {
			const createResponse = await app.handle(
				createAuthRequest("/menu-items", "POST", {
					name: generateItemName(),
					price: 20,
				}),
			);
			const item = await createResponse.json();
			items.track(item.id);

			const updateResponse = await app.handle(
				createAuthRequest(`/menu-items/${item.id}`, "PATCH", {
					price: 30,
				}),
			);

			expect(updateResponse.status).toBe(200);
			const updated = await updateResponse.json();

			expect(updated.priceInCents).toBe(3000);
		});

		test("should update isAvailable", async () => {
			const createResponse = await app.handle(
				createAuthRequest("/menu-items", "POST", {
					name: generateItemName(),
					price: 15,
				}),
			);
			const item = await createResponse.json();
			items.track(item.id);

			const updateResponse = await app.handle(
				createAuthRequest(`/menu-items/${item.id}`, "PATCH", {
					isAvailable: false,
				}),
			);

			expect(updateResponse.status).toBe(200);
			const updated = await updateResponse.json();

			expect(updated.isAvailable).toBe(false);
		});

		test.concurrent("should return 404 for non-existent item", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/menu-items/${fakeId}`, "PATCH", {
					price: 20,
				}),
			);

			expect(response.status).toBe(404);
		});
	});

	describe("DELETE /menu-items/:id - Delete Item", () => {
		test("should delete item successfully", async () => {
			const createResponse = await app.handle(
				createAuthRequest("/menu-items", "POST", {
					name: generateItemName(),
					price: 10,
				}),
			);
			const item = await createResponse.json();

			const deleteResponse = await app.handle(
				createAuthRequest(`/menu-items/${item.id}`, "DELETE"),
			);

			expect(deleteResponse.status).toBe(200);

			items.untrack(item.id);
		});

		test.concurrent("should return 404 for non-existent item", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/menu-items/${fakeId}`, "DELETE"),
			);

			expect(response.status).toBe(404);
		});
	});
});
