/**
 * Menu Item Controller - Integration Tests
 *
 * Testa endpoints do MenuItemController.
 * Usa JWT token de usuário com restaurante ativo da env.
 * Todos os dados criados são deletados ao final.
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
 * Helper para criar uma categoria de teste
 */
async function createTestCategory(): Promise<string> {
	const response = await app.handle(
		createAuthRequest("/menu-categories", "POST", {
			name: generateCategoryName(),
		}),
	);

	if (response.status !== 200) {
		throw new Error("Falha ao criar categoria de teste");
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
		test("deve criar um item com sucesso", async () => {
			const itemData = {
				name: generateItemName(),
				description: "Item de teste",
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

		test("deve criar item com categoria", async () => {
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

		test.concurrent("deve rejeitar criação sem autenticação", async () => {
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
		test("deve listar items com paginação", async () => {
			// Cria alguns items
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

		test.concurrent("deve rejeitar listagem sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/menu-items", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	describe("PATCH /menu-items/:id - Update Item", () => {
		test("deve atualizar preço do item", async () => {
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

		test("deve atualizar isAvailable", async () => {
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

		test.concurrent("deve retornar 404 para item inexistente", async () => {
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
		test("deve deletar item com sucesso", async () => {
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

		test.concurrent("deve retornar 404 para item inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/menu-items/${fakeId}`, "DELETE"),
			);

			expect(response.status).toBe(404);
		});
	});
});
