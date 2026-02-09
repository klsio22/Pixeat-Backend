/**
 * Order Controller - Integration Tests
 *
 * Testa endpoints do OrderController.
 * POST /orders é público (self-service via QR code) e suporta idempotência.
 * GET/PATCH /orders são protegidos (staff only).
 * Dados criados são deletados ao final.
 */

import { afterEach, describe, expect, test } from "bun:test";
import { v4 as uuidv4 } from "uuid";
import { Elysia } from "elysia";
import { MenuItemController } from "@/modules/menu-items/infra/menu-item.controller";
import { MenuItemRepository } from "@/modules/menu-items/infra/menu-item.repository";
import { OrderController } from "@/modules/orders/infra/order.controller";
import { OrderRepository } from "@/modules/orders/infra/order.repository";
import { errorHandler } from "@/modules/shared/infra/error-handler.middleware";
import { TableController } from "@/modules/tables/infra/table.controller";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import {
	createAuthRequest,
	createCleanupTracker,
	createPublicRequest,
	generateItemName,
	generateTableNumber,
} from "../helpers";

const app = new Elysia()
	.use(errorHandler)
	.use(TableController)
	.use(MenuItemController)
	.use(OrderController);

const orders = createCleanupTracker(OrderRepository);
const menuItems = createCleanupTracker(MenuItemRepository);
const tables = createCleanupTracker(TableRepository);

let testRestaurantId: string | null = null;

async function getTestRestaurantId(): Promise<string> {
	if (testRestaurantId) return testRestaurantId;
	const tableId = await createTestTable();
	return testRestaurantId!;
}

async function createTestMenuItem(): Promise<string> {
	const response = await app.handle(
		createAuthRequest("/menu-items", "POST", {
			name: generateItemName(),
			price: 15.99,
		}),
	);

	if (response.status !== 200) {
		const err = await response.json();
		throw new Error(`Falha ao criar item de teste: ${err.message}`);
	}

	const item = await response.json();
	menuItems.track(item.id);
	return item.id;
}

async function createTestTable(): Promise<string> {
	const response = await app.handle(
		createAuthRequest("/tables", "POST", {
			number: generateTableNumber(),
			capacity: 4,
		}),
	);

	if (response.status !== 200) {
		const err = await response.json();
		throw new Error(`Falha ao criar mesa de teste: ${err.message}`);
	}

	const table = await response.json();
	tables.track(table.id);

	if (!testRestaurantId) {
		testRestaurantId = table.restaurantId;
	}

	return table.id;
}

afterEach(async () => {
	await orders.cleanup();
	await menuItems.cleanup();
	await tables.cleanup();
});

describe("OrderController - Integration Tests", () => {
	/**
	 * POST /orders - Criação de pedido (público, self-service via QR code)
	 */
	describe("POST /orders - Create Order (Public)", () => {
		test("deve criar pedido com sucesso", async () => {
			const menuItemId = await createTestMenuItem();
			const tableId = await createTestTable();
			const restaurantId = testRestaurantId!;

			const response = await app.handle(
				createPublicRequest("/orders", "POST", {
					restaurantId,
					tableId,
					items: [
						{
							menuItemId,
							quantity: 2,
						},
					],
				}),
			);

			expect(response.status).toBe(200);
			const order = await response.json();

			expect(order).toHaveProperty("id");
			expect(order).toHaveProperty("orderNumber");
			expect(order.tableId).toBe(tableId);
			expect(order.items.length).toBe(1);
			expect(order.status).toBe("pending");

			orders.track(order.id);
		});

		test("deve rejeitar pedido sem items", async () => {
			const restaurantId = await getTestRestaurantId();

			const response = await app.handle(
				createPublicRequest("/orders", "POST", {
					restaurantId,
					items: [],
				}),
			);

			expect(response.status).toBe(400);
		});

		test("deve rejeitar pedido sem restaurantId", async () => {
			const response = await app.handle(
				createPublicRequest("/orders", "POST", {
					items: [
						{
							menuItemId: "00000000-0000-0000-0000-000000000000",
							quantity: 1,
						},
					],
				}),
			);

			expect(response.status).toBe(400);
		});
	});

	/**
	 * POST /orders - Idempotência
	 */
	describe("POST /orders - Idempotency", () => {
		test("deve retornar mesma resposta para Idempotency-Key duplicado", async () => {
			const menuItemId = await createTestMenuItem();
			const tableId = await createTestTable();
			const restaurantId = testRestaurantId!;
			const idempotencyKey = uuidv4();

			const orderBody = {
				restaurantId,
				tableId,
				items: [{ menuItemId, quantity: 1 }],
			};

			// Primeiro request
			const firstResponse = await app.handle(
				new Request("http://localhost/orders", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"Idempotency-Key": idempotencyKey,
					},
					body: JSON.stringify(orderBody),
				}),
			);

			expect(firstResponse.status).toBe(200);
			const firstOrder = await firstResponse.json();
			orders.track(firstOrder.id);

			// Segundo request com mesma key — deve retornar resposta cacheada
			const secondResponse = await app.handle(
				new Request("http://localhost/orders", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"Idempotency-Key": idempotencyKey,
					},
					body: JSON.stringify(orderBody),
				}),
			);

			expect(secondResponse.status).toBe(200);
			const secondOrder = await secondResponse.json();

			// Mesmo pedido, sem duplicação
			expect(secondOrder.id).toBe(firstOrder.id);
			expect(secondOrder.orderNumber).toBe(firstOrder.orderNumber);
		});

		test("deve rejeitar Idempotency-Key inválido (não UUID v4)", async () => {
			const restaurantId = await getTestRestaurantId();

			const response = await app.handle(
				new Request("http://localhost/orders", {
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"Idempotency-Key": "not-a-uuid",
					},
					body: JSON.stringify({
						restaurantId,
						items: [
							{
								menuItemId: "00000000-0000-0000-0000-000000000000",
								quantity: 1,
							},
						],
					}),
				}),
			);

			expect(response.status).toBe(400);
		});
	});

	/**
	 * GET /orders - Listagem de pedidos (staff only)
	 */
	describe("GET /orders - List Orders", () => {
		test("deve listar pedidos com paginação", async () => {
			const response = await app.handle(createAuthRequest("/orders", "GET"));

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});

		test.concurrent("deve rejeitar listagem sem autenticação", async () => {
			const response = await app.handle(
				new Request("http://localhost/orders", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /orders/:id - Buscar pedido por ID (staff only)
	 */
	describe("GET /orders/:id - Get Order", () => {
		test("deve retornar pedido por ID", async () => {
			const menuItemId = await createTestMenuItem();
			const tableId = await createTestTable();
			const restaurantId = testRestaurantId!;

			const createResponse = await app.handle(
				createPublicRequest("/orders", "POST", {
					restaurantId,
					tableId,
					items: [{ menuItemId, quantity: 1 }],
				}),
			);
			const order = await createResponse.json();
			orders.track(order.id);

			const response = await app.handle(
				createAuthRequest(`/orders/${order.id}`, "GET"),
			);

			expect(response.status).toBe(200);
			const retrieved = await response.json();

			expect(retrieved.id).toBe(order.id);
		});

		test.concurrent("deve retornar 404 para pedido inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/orders/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});
	});

	/**
	 * PATCH /orders/:id - Atualização de status (staff only)
	 */
	describe("PATCH /orders/:id - Update Order Status", () => {
		test("deve atualizar status do pedido", async () => {
			const menuItemId = await createTestMenuItem();
			const tableId = await createTestTable();
			const restaurantId = testRestaurantId!;

			const createResponse = await app.handle(
				createPublicRequest("/orders", "POST", {
					restaurantId,
					tableId,
					items: [{ menuItemId, quantity: 1 }],
				}),
			);
			const order = await createResponse.json();
			orders.track(order.id);

			const updateResponse = await app.handle(
				createAuthRequest(`/orders/${order.id}`, "PATCH", {
					status: "confirmed",
				}),
			);

			expect(updateResponse.status).toBe(200);
			const updated = await updateResponse.json();

			expect(updated.status).toBe("confirmed");
		});

		test.concurrent("deve retornar 404 para pedido inexistente", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/orders/${fakeId}`, "PATCH", {
					status: "confirmed",
				}),
			);

			expect(response.status).toBe(404);
		});
	});
});
