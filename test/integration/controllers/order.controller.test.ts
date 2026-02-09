/**
 * Order Controller - Integration Tests
 *
 * Tests OrderController endpoints.
 * POST /orders is public (self-service via QR code) and supports idempotency.
 * GET/PATCH /orders are protected (staff only).
 * Created data is deleted after each test.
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
		throw new Error(`Failed to create test menu item: ${err.message}`);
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
		throw new Error(`Failed to create test table: ${err.message}`);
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
	 * POST /orders - Order creation (public, self-service via QR code)
	 */
	describe("POST /orders - Create Order (Public)", () => {
		test("should create an order successfully", async () => {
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

		test("should reject order without items", async () => {
			const restaurantId = await getTestRestaurantId();

			const response = await app.handle(
				createPublicRequest("/orders", "POST", {
					restaurantId,
					items: [],
				}),
			);

			expect(response.status).toBe(400);
		});

		test("should reject order without restaurantId", async () => {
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
	 * POST /orders - Idempotency
	 */
	describe("POST /orders - Idempotency", () => {
		test("should return same response for duplicate Idempotency-Key", async () => {
			const menuItemId = await createTestMenuItem();
			const tableId = await createTestTable();
			const restaurantId = testRestaurantId!;
			const idempotencyKey = uuidv4();

			const orderBody = {
				restaurantId,
				tableId,
				items: [{ menuItemId, quantity: 1 }],
			};

			// First request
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

			// Second request with same key — should return cached response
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

			// Same order, no duplication
			expect(secondOrder.id).toBe(firstOrder.id);
			expect(secondOrder.orderNumber).toBe(firstOrder.orderNumber);
		});

		test("should reject invalid Idempotency-Key (not UUID v4)", async () => {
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
	 * GET /orders - List orders (staff only)
	 */
	describe("GET /orders - List Orders", () => {
		test("should list orders with pagination", async () => {
			const response = await app.handle(createAuthRequest("/orders", "GET"));

			expect(response.status).toBe(200);
			const result = await response.json();

			expect(result).toHaveProperty("data");
			expect(result).toHaveProperty("meta");
			expect(Array.isArray(result.data)).toBe(true);
		});

		test.concurrent("should reject listing without authentication", async () => {
			const response = await app.handle(
				new Request("http://localhost/orders", {
					method: "GET",
				}),
			);

			expect(response.status).toBe(401);
		});
	});

	/**
	 * GET /orders/:id - Get order by ID (staff only)
	 */
	describe("GET /orders/:id - Get Order", () => {
		test("should return order by ID", async () => {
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

		test.concurrent("should return 404 for non-existent order", async () => {
			const fakeId = "00000000-0000-0000-0000-000000000000";

			const response = await app.handle(
				createAuthRequest(`/orders/${fakeId}`, "GET"),
			);

			expect(response.status).toBe(404);
		});
	});

	/**
	 * PATCH /orders/:id - Status update (staff only)
	 */
	describe("PATCH /orders/:id - Update Order Status", () => {
		test("should update order status", async () => {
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

		test.concurrent("should return 404 for non-existent order", async () => {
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
