import { describe, expect, test } from "bun:test";
import { OrderItemRepository } from "../../../src/modules/orders/infra/order-item.repository";
import { createTestContext, TestFactory } from "../helpers/test-factory";

describe.concurrent("OrderItemRepository Integration Tests", () => {
	describe("createMany", () => {
		test("creates multiple order items", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const menuItem1 = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Burger" },
				);
				const menuItem2 = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Fries" },
				);

				const items = [
					{
						orderId: order.id,
						menuItemId: menuItem1.id,
						restaurantId: restaurant.id,
						quantity: 2,
						priceInCents: 1500,
						name: "Burger",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
					{
						orderId: order.id,
						menuItemId: menuItem2.id,
						restaurantId: restaurant.id,
						quantity: 1,
						priceInCents: 500,
						name: "Fries",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
				];

				const created = await OrderItemRepository.createMany(items);

				expect(created).toHaveLength(2);
				expect(created[0]?.name).toBe("Burger");
				expect(created[0]?.quantity).toBe(2);
				expect(created[1]?.name).toBe("Fries");
			} finally {
				await ctx.cleanup();
			}
		});
	});

	describe("findById", () => {
		test("returns item when found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const menuItem = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Steak" },
				);

				const [item] = await OrderItemRepository.createMany([
					{
						orderId: order.id,
						menuItemId: menuItem.id,
						restaurantId: restaurant.id,
						quantity: 1,
						priceInCents: 1500,
						name: "Steak",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
				]);

				const found = await OrderItemRepository.findById(item.id);

				expect(found).not.toBeNull();
				expect(found?.id).toBe(item.id);
				expect(found?.name).toBe("Steak");
			} finally {
				await ctx.cleanup();
			}
		});

		test("returns null when not found", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const found = await OrderItemRepository.findById(restaurant.id);
				expect(found).toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	describe("findByOrderId", () => {
		test("returns all items for order", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const menuItem = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Pizza" },
				);

				await OrderItemRepository.createMany([
					{
						orderId: order.id,
						menuItemId: menuItem.id,
						restaurantId: restaurant.id,
						quantity: 3,
						priceInCents: 2000,
						name: "Pizza",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
				]);

				const items = await OrderItemRepository.findByOrderId(order.id);

				expect(items).toHaveLength(1);
				expect(items[0]?.name).toBe("Pizza");
				expect(items[0]?.orderId).toBe(order.id);
			} finally {
				await ctx.cleanup();
			}
		});

		test("returns empty array when none", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const items = await OrderItemRepository.findByOrderId(order.id);
				expect(items).toEqual([]);
			} finally {
				await ctx.cleanup();
			}
		});
	});

	describe("updateStatus", () => {
		test("updates item status", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const menuItem = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Salad" },
				);

				const [item] = await OrderItemRepository.createMany([
					{
						orderId: order.id,
						menuItemId: menuItem.id,
						restaurantId: restaurant.id,
						quantity: 1,
						priceInCents: 1000,
						name: "Salad",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
				]);

				const updated = await OrderItemRepository.updateStatus(
					item.id,
					"served",
				);

				expect(updated.status).toBe("served");
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	describe("update", () => {
		test("updates item fields", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const menuItem = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Item A" },
				);

				const [item] = await OrderItemRepository.createMany([
					{
						orderId: order.id,
						menuItemId: menuItem.id,
						restaurantId: restaurant.id,
						quantity: 1,
						priceInCents: 1000,
						name: "Item A",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
				]);

				const updated = await OrderItemRepository.update(item.id, {
					quantity: 3,
					notes: "Extra spicy",
				});

				expect(updated.quantity).toBe(3);
				expect(updated.notes).toBe("Extra spicy");
				expect(updated.updatedAt).not.toBeNull();
			} finally {
				await ctx.cleanup();
			}
		});
	});

	describe("deleteByOrderId", () => {
		test("deletes all items for order", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const menuItem1 = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Item A" },
				);
				const menuItem2 = await TestFactory.createMenuItem(
					ctx.tracker,
					restaurant.id,
					null,
					{ name: "Item B" },
				);

				await OrderItemRepository.createMany([
					{
						orderId: order.id,
						menuItemId: menuItem1.id,
						restaurantId: restaurant.id,
						quantity: 1,
						priceInCents: 1000,
						name: "Item A",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
					{
						orderId: order.id,
						menuItemId: menuItem2.id,
						restaurantId: restaurant.id,
						quantity: 1,
						priceInCents: 2000,
						name: "Item B",
						selectedOptions: null,
						notes: null,
						status: "pending" as const,
					},
				]);

				const deleted = await OrderItemRepository.deleteByOrderId(order.id);

				expect(deleted).toBe(2);

				const items = await OrderItemRepository.findByOrderId(order.id);
				expect(items).toEqual([]);
			} finally {
				await ctx.cleanup();
			}
		});

		test("returns 0 when no items", async () => {
			const ctx = createTestContext();
			try {
				const { restaurant } = await TestFactory.createRestaurantWithOwner(
					ctx.tracker,
				);
				const order = await TestFactory.createOrder(ctx.tracker, restaurant.id);
				const deleted = await OrderItemRepository.deleteByOrderId(order.id);
				expect(deleted).toBe(0);
			} finally {
				await ctx.cleanup();
			}
		});
	});
});
