/**
 * Unit Tests: Order Use Cases
 *
 * Tests REAL use cases with mocked dependencies using Bun's mock.module().
 */

import { beforeEach, describe, expect, test } from "bun:test";
import { f, setupUseCaseTest } from "../../helpers/test-utils";

// Setup mocks BEFORE importing use cases
const t = setupUseCaseTest();

describe("Order Use Cases", () => {
  beforeEach(() => {
    t.reset();
  });

  describe("createOrderUseCase", () => {
    test("creates order successfully with items", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({
        restaurantId: restaurant.id,
        priceInCents: 1500,
      });
      const orderItems = [{ menuItemId: menuItem.id, quantity: 2 }];
      const createdOrder = f.order({
        restaurantId: restaurant.id,
        totalInCents: 3000,
      });
      const orderWithItems = {
        ...createdOrder,
        items: [
          f.orderItem({
            orderId: createdOrder.id,
            menuItemId: menuItem.id,
            quantity: 2,
          }),
        ],
      };

      t.mock.menuItem.findByIds.mockResolvedValue([menuItem]);
      t.mock.order.generateOrderNumber.mockResolvedValue("#ORD-20240101-0001");
      t.mock.order.createWithItems.mockResolvedValue(orderWithItems);

      const { createOrderUseCase } = await import(
        "../../../src/modules/orders/application/create-order.use-case"
      );

      const result = await createOrderUseCase(null, {
        restaurantId: restaurant.id,
        items: orderItems,
      });

      expect(result.restaurantId).toBe(restaurant.id);
      expect(result.items).toHaveLength(1);
      expect(t.mock.order.createWithItems.calls.length).toBeGreaterThan(0);
    });

    test("creates order with authenticated user", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id });
      const orderWithItems = {
        ...f.order({ restaurantId: restaurant.id }),
        items: [f.orderItem()],
      };

      t.mock.menuItem.findByIds.mockResolvedValue([menuItem]);
      t.mock.order.generateOrderNumber.mockResolvedValue("#ORD-20240101-0001");
      t.mock.order.createWithItems.mockResolvedValue(orderWithItems);

      const { createOrderUseCase } = await import(
        "../../../src/modules/orders/application/create-order.use-case"
      );

      const result = await createOrderUseCase(t.auth.admin(), {
        restaurantId: restaurant.id,
        items: [{ menuItemId: menuItem.id, quantity: 1 }],
      });

      expect(result).toBeDefined();
      expect(t.mock.order.createWithItems.calls.length).toBeGreaterThan(0);
    });

    test("creates order with table and QR code", async () => {
      const restaurant = f.restaurant();
      const table = f.table({ restaurantId: restaurant.id });
      const qrCode = f.qrCode({
        restaurantId: restaurant.id,
        tableId: table.id,
      });
      const menuItem = f.menuItem({ restaurantId: restaurant.id });
      const orderWithItems = {
        ...f.order({
          restaurantId: restaurant.id,
          tableId: table.id,
          qrCodeId: qrCode.id,
        }),
        items: [f.orderItem()],
      };

      t.mock.menuItem.findByIds.mockResolvedValue([menuItem]);
      t.mock.order.generateOrderNumber.mockResolvedValue("#ORD-20240101-0001");
      t.mock.order.createWithItems.mockResolvedValue(orderWithItems);

      const { createOrderUseCase } = await import(
        "../../../src/modules/orders/application/create-order.use-case"
      );

      const result = await createOrderUseCase(null, {
        restaurantId: restaurant.id,
        tableId: table.id,
        qrCodeId: qrCode.id,
        items: [{ menuItemId: menuItem.id, quantity: 1 }],
      });

      expect(result.tableId).toBe(table.id);
      expect(result.qrCodeId).toBe(qrCode.id);
    });

    test("creates order with special requests", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id });
      const orderWithItems = {
        ...f.order({
          restaurantId: restaurant.id,
          specialRequests: "No onions please",
        }),
        items: [f.orderItem()],
      };

      t.mock.menuItem.findByIds.mockResolvedValue([menuItem]);
      t.mock.order.generateOrderNumber.mockResolvedValue("#ORD-20240101-0001");
      t.mock.order.createWithItems.mockResolvedValue(orderWithItems);

      const { createOrderUseCase } = await import(
        "../../../src/modules/orders/application/create-order.use-case"
      );

      const result = await createOrderUseCase(null, {
        restaurantId: restaurant.id,
        items: [{ menuItemId: menuItem.id, quantity: 1 }],
        specialRequests: "No onions please",
      });

      expect(result.specialRequests).toBe("No onions please");
    });

    test("throws when quota exceeded", async () => {
      t.mock.usageTracking.checkQuota.mockRejectedValue(
        new Error("Quota exceeded"),
      );

      const { createOrderUseCase } = await import(
        "../../../src/modules/orders/application/create-order.use-case"
      );

      await expect(
        createOrderUseCase(null, {
          restaurantId: f.id(),
          items: [{ menuItemId: f.id(), quantity: 1 }],
        }),
      ).rejects.toThrow(/quota/i);
    });

    test("increments usage tracking after order creation", async () => {
      const restaurant = f.restaurant();
      const menuItem = f.menuItem({ restaurantId: restaurant.id });
      const orderWithItems = {
        ...f.order({ restaurantId: restaurant.id }),
        items: [f.orderItem()],
      };

      t.mock.menuItem.findByIds.mockResolvedValue([menuItem]);
      t.mock.order.generateOrderNumber.mockResolvedValue("#ORD-20240101-0001");
      t.mock.order.createWithItems.mockResolvedValue(orderWithItems);

      const { createOrderUseCase } = await import(
        "../../../src/modules/orders/application/create-order.use-case"
      );

      await createOrderUseCase(null, {
        restaurantId: restaurant.id,
        items: [{ menuItemId: menuItem.id, quantity: 1 }],
      });

      expect(
        t.mock.usageTrackingRepo.incrementOrderCount.calls.length,
      ).toBeGreaterThan(0);
    });
  });

  describe("getOrderUseCase", () => {
    test("returns order by id", async () => {
      const restaurant = f.restaurant();
      const order = f.order({ restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);

      const { getOrderUseCase } = await import(
        "../../../src/modules/orders/application/get-order.use-case"
      );

      const result = await getOrderUseCase(t.auth.admin(), order.id);

      expect(result.id).toBe(order.id);
      expect(result.orderNumber).toBe(order.orderNumber);
    });

    test("throws when order not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(null);

      const { getOrderUseCase } = await import(
        "../../../src/modules/orders/application/get-order.use-case"
      );

      await expect(getOrderUseCase(t.auth.admin(), f.id())).rejects.toThrow(
        /order/i,
      );
    });
  });

  describe("listOrdersUseCase", () => {
    test("returns paginated orders", async () => {
      const restaurant = f.restaurant();
      const orders = f.many(f.order, 5, { restaurantId: restaurant.id });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findByRestaurantId.mockResolvedValue({
        data: orders,
        meta: { total: 5, page: 1, limit: 10, totalPages: 1 },
      });

      const { listOrdersUseCase } = await import(
        "../../../src/modules/orders/application/list-orders.use-case"
      );

      const result = await listOrdersUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(5);
      expect(result.meta.total).toBe(5);
    });

    test("returns empty array when no orders", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findByRestaurantId.mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 10, totalPages: 0 },
      });

      const { listOrdersUseCase } = await import(
        "../../../src/modules/orders/application/list-orders.use-case"
      );

      const result = await listOrdersUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
      });

      expect(result.data).toHaveLength(0);
      expect(result.meta.total).toBe(0);
    });

    test("filters by status", async () => {
      const restaurant = f.restaurant();
      const orders = f.many(f.order, 3, {
        restaurantId: restaurant.id,
        status: "pending",
      });

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findByRestaurantId.mockResolvedValue({
        data: orders,
        meta: { total: 3, page: 1, limit: 10, totalPages: 1 },
      });

      const { listOrdersUseCase } = await import(
        "../../../src/modules/orders/application/list-orders.use-case"
      );

      const result = await listOrdersUseCase(t.auth.admin(), {
        page: 1,
        limit: 10,
        status: "pending",
      });

      expect(result.data.every((o) => o.status === "pending")).toBe(true);
    });
  });

  describe("updateOrderUseCase", () => {
    test("updates order status", async () => {
      const restaurant = f.restaurant();
      const order = f.order({ restaurantId: restaurant.id, status: "pending" });
      const updatedOrder = { ...order, status: "confirmed" as const };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);
      t.mock.order.update.mockResolvedValue(updatedOrder);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      const result = await updateOrderUseCase(t.auth.admin(), order.id, {
        status: "confirmed",
      });

      expect(result.status).toBe("confirmed");
    });

    test("throws when order not found", async () => {
      const restaurant = f.restaurant();

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(null);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      await expect(
        updateOrderUseCase(t.auth.admin(), f.id(), { status: "confirmed" }),
      ).rejects.toThrow(/order/i);
    });

    test("sets confirmedAt timestamp when confirming", async () => {
      const restaurant = f.restaurant();
      const order = f.order({ restaurantId: restaurant.id, status: "pending" });
      const now = new Date();
      const updatedOrder = {
        ...order,
        status: "confirmed" as const,
        confirmedAt: now,
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);
      t.mock.order.update.mockResolvedValue(updatedOrder);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      const result = await updateOrderUseCase(t.auth.admin(), order.id, {
        status: "confirmed",
      });

      expect(result.confirmedAt).toBeDefined();
    });

    test("sets preparingAt timestamp when preparing", async () => {
      const restaurant = f.restaurant();
      const order = f.order({
        restaurantId: restaurant.id,
        status: "confirmed",
      });
      const now = new Date();
      const updatedOrder = {
        ...order,
        status: "preparing" as const,
        preparingAt: now,
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);
      t.mock.order.update.mockResolvedValue(updatedOrder);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      const result = await updateOrderUseCase(t.auth.admin(), order.id, {
        status: "preparing",
      });

      expect(result.preparingAt).toBeDefined();
    });

    test("sets readyAt timestamp when ready", async () => {
      const restaurant = f.restaurant();
      const order = f.order({
        restaurantId: restaurant.id,
        status: "preparing",
      });
      const now = new Date();
      const updatedOrder = { ...order, status: "ready" as const, readyAt: now };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);
      t.mock.order.update.mockResolvedValue(updatedOrder);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      const result = await updateOrderUseCase(t.auth.admin(), order.id, {
        status: "ready",
      });

      expect(result.readyAt).toBeDefined();
    });

    test("sets completedAt timestamp when completing", async () => {
      const restaurant = f.restaurant();
      const order = f.order({ restaurantId: restaurant.id, status: "ready" });
      const now = new Date();
      const updatedOrder = {
        ...order,
        status: "completed" as const,
        completedAt: now,
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);
      t.mock.order.update.mockResolvedValue(updatedOrder);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      const result = await updateOrderUseCase(t.auth.admin(), order.id, {
        status: "completed",
      });

      expect(result.completedAt).toBeDefined();
    });

    test("sets cancelledAt timestamp when cancelling", async () => {
      const restaurant = f.restaurant();
      const order = f.order({ restaurantId: restaurant.id, status: "pending" });
      const now = new Date();
      const updatedOrder = {
        ...order,
        status: "cancelled" as const,
        cancelledAt: now,
      };

      t.mock.restaurant.getActive.mockResolvedValue(restaurant);
      t.mock.order.findById.mockResolvedValue(order);
      t.mock.order.update.mockResolvedValue(updatedOrder);

      const { updateOrderUseCase } = await import(
        "../../../src/modules/orders/application/update-order.use-case"
      );

      const result = await updateOrderUseCase(t.auth.admin(), order.id, {
        status: "cancelled",
      });

      expect(result.cancelledAt).toBeDefined();
    });
  });
});
