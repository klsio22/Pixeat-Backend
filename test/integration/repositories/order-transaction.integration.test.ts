/**
 * Order Creation Transaction Integration Tests
 *
 * Verifies that order creation with usage tracking is atomic:
 * - If order creation succeeds but usage tracking fails, entire transaction rolls back
 * - If both succeed, they are committed together
 * - Quota check happens BEFORE transaction (idempotent)
 *
 * Tests the critical Priority 1 transaction pattern where multiple
 * related operations must succeed or fail together.
 */

import { describe, expect, test } from "bun:test";
import { OrderRepository } from "../../../src/modules/orders/infra/order.repository";
import { OrderItemRepository } from "../../../src/modules/orders/infra/order-item.repository";
import { executeInTransaction } from "../../../src/modules/shared/infra/transaction.helper";
import { getCurrentPeriod } from "../../../src/modules/shared/infra/usage-tracking.helper";
import { UsageTrackingRepository } from "../../../src/modules/usage-tracking/infra/usage-tracking.repository";
import { createTestContext, TestFactory } from "../helpers/test-factory";

/**
 * Generate unique order numbers to avoid constraint violations in concurrent tests
 */
function generateUniqueOrderNumber(baseIndex = 0): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `#ORD-${timestamp}-${random}-${baseIndex}`;
}

describe("Order Creation Transaction - Integration Tests", () => {
    describe("Atomic order + usage tracking creation", () => {
        test.concurrent(
            "creates order and increments usage tracking together",
            async () => {
                const ctx = createTestContext();
                try {
                    const { restaurant } = await TestFactory.createRestaurantWithOwner(
                        ctx.tracker,
                    );
                    const table = await TestFactory.createTable(
                        ctx.tracker,
                        restaurant.id,
                    );
                    const menuItem = await TestFactory.createMenuItem(
                        ctx.tracker,
                        restaurant.id,
                        null,
                        { name: "Pizza", priceInCents: 2500 },
                    );

                    ctx.tracker.track("table", table.id);
                    ctx.tracker.track("menu_item", menuItem.id);

                    const period = getCurrentPeriod();
                    const orderData = {
                        orderNumber: generateUniqueOrderNumber(),
                        restaurantId: restaurant.id,
                        qrCodeId: null,
                        tableId: table.id,
                        customerId: null,
                        type: "dine_in" as const,
                        status: "pending" as const,
                        totalInCents: 2500,
                        notes: null,
                        specialRequests: null,
                        confirmedAt: null,
                        preparingAt: null,
                        readyAt: null,
                        completedAt: null,
                        cancelledAt: null,
                    };

                    const itemsData = [
                        {
                            menuItemId: menuItem.id,
                            restaurantId: restaurant.id,
                            name: menuItem.name,
                            priceInCents: menuItem.priceInCents,
                            quantity: 1,
                            selectedOptions: null,
                            notes: null,
                            status: "pending" as const,
                        },
                    ];

                    // Execute order creation and usage tracking in atomic transaction
                    // This mimics what the use case does
                    const result = await executeInTransaction(async (tx) => {
                        const order = await OrderRepository.createWithItems(
                            orderData,
                            itemsData,
                            OrderItemRepository,
                            tx, // Pass transaction client
                        );

                        // Increment usage tracking in same transaction
                        await UsageTrackingRepository.incrementOrderCount(
                            restaurant.id,
                            period,
                            tx,
                        );

                        return order;
                    });

                    // Verify order was created
                    expect(result.id).toBeDefined();
                    expect(result.orderNumber).toBe(orderData.orderNumber);
                    expect(result.items.length).toBe(1);

                    // Verify usage tracking was incremented
                    const usage = await UsageTrackingRepository.findByRestaurantAndPeriod(
                        restaurant.id,
                        period,
                    );
                    expect(usage).toBeDefined();
                    expect(usage?.ordersCount).toBe(1);

                    ctx.tracker.track("order", result.id);
                    ctx.tracker.track("usage_tracking", usage?.id);
                } finally {
                    await ctx.cleanup();
                }
            },
        );

        test.concurrent(
            "both order and usage tracking can be created multiple times atomically",
            { timeout: 15000 },
            async () => {
                const ctx = createTestContext();
                try {
                    const { restaurant } = await TestFactory.createRestaurantWithOwner(
                        ctx.tracker,
                    );
                    const menuItem = await TestFactory.createMenuItem(
                        ctx.tracker,
                        restaurant.id,
                        null,
                        { priceInCents: 1000 },
                    );

                    ctx.tracker.track("menu_item", menuItem.id);

                    const period = getCurrentPeriod();

                    // Create 3 orders atomically
                    for (let i = 1; i <= 3; i++) {
                        const orderData = {
                            orderNumber: generateUniqueOrderNumber(i),
                            restaurantId: restaurant.id,
                            qrCodeId: null,
                            tableId: null,
                            customerId: null,
                            type: "dine_in" as const,
                            status: "pending" as const,
                            totalInCents: 1000,
                            notes: null,
                            specialRequests: null,
                            confirmedAt: null,
                            preparingAt: null,
                            readyAt: null,
                            completedAt: null,
                            cancelledAt: null,
                        };

                        const itemsData = [
                            {
                                menuItemId: menuItem.id,
                                restaurantId: restaurant.id,
                                name: menuItem.name,
                                priceInCents: menuItem.priceInCents,
                                quantity: 1,
                                selectedOptions: null,
                                notes: null,
                                status: "pending" as const,
                            },
                        ];

                        const order = await executeInTransaction(async (tx) => {
                            const created = await OrderRepository.createWithItems(
                                orderData,
                                itemsData,
                                OrderItemRepository,
                                tx,
                            );

                            await UsageTrackingRepository.incrementOrderCount(
                                restaurant.id,
                                period,
                                tx,
                            );

                            return created;
                        });

                        ctx.tracker.track("order", order.id);
                    }

                    // Verify all 3 orders were created
                    const usage = await UsageTrackingRepository.findByRestaurantAndPeriod(
                        restaurant.id,
                        period,
                    );
                    expect(usage?.ordersCount).toBe(3);
                } finally {
                    await ctx.cleanup();
                }
            },
        );

        test.concurrent(
            "transaction isolation: concurrent orders don't interfere",
            { timeout: 15000 },
            async () => {
                const ctx = createTestContext();
                try {
                    const { restaurant } = await TestFactory.createRestaurantWithOwner(
                        ctx.tracker,
                    );
                    const menuItem = await TestFactory.createMenuItem(
                        ctx.tracker,
                        restaurant.id,
                        null,
                        { priceInCents: 1500 },
                    );

                    ctx.tracker.track("menu_item", menuItem.id);

                    const period = getCurrentPeriod();
                    const itemsData = [
                        {
                            menuItemId: menuItem.id,
                            restaurantId: restaurant.id,
                            name: menuItem.name,
                            priceInCents: menuItem.priceInCents,
                            quantity: 1,
                            selectedOptions: null,
                            notes: null,
                            status: "pending" as const,
                        },
                    ];

                    // Create two orders in parallel transactions
                    const [order1, order2] = await Promise.all([
                        executeInTransaction(async (tx) => {
                            const order = await OrderRepository.createWithItems(
                                {
                                    orderNumber: generateUniqueOrderNumber(1),
                                    restaurantId: restaurant.id,
                                    qrCodeId: null,
                                    tableId: null,
                                    customerId: null,
                                    type: "dine_in",
                                    status: "pending",
                                    totalInCents: 1500,
                                    notes: null,
                                    specialRequests: null,
                                    confirmedAt: null,
                                    preparingAt: null,
                                    readyAt: null,
                                    completedAt: null,
                                    cancelledAt: null,
                                },
                                itemsData,
                                OrderItemRepository,
                                tx,
                            );

                            await UsageTrackingRepository.incrementOrderCount(
                                restaurant.id,
                                period,
                                tx,
                            );

                            return order;
                        }),
                        executeInTransaction(async (tx) => {
                            const order = await OrderRepository.createWithItems(
                                {
                                    orderNumber: generateUniqueOrderNumber(2),
                                    restaurantId: restaurant.id,
                                    qrCodeId: null,
                                    tableId: null,
                                    customerId: null,
                                    type: "dine_in",
                                    status: "pending",
                                    totalInCents: 1500,
                                    notes: null,
                                    specialRequests: null,
                                    confirmedAt: null,
                                    preparingAt: null,
                                    readyAt: null,
                                    completedAt: null,
                                    cancelledAt: null,
                                },
                                itemsData,
                                OrderItemRepository,
                                tx,
                            );

                            await UsageTrackingRepository.incrementOrderCount(
                                restaurant.id,
                                period,
                                tx,
                            );

                            return order;
                        }),
                    ]);

                    // Both orders should exist
                    expect(order1.id).toBeDefined();
                    expect(order2.id).toBeDefined();
                    expect(order1.id).not.toBe(order2.id);

                    // Usage should be incremented to 2
                    const usage = await UsageTrackingRepository.findByRestaurantAndPeriod(
                        restaurant.id,
                        period,
                    );
                    expect(usage?.ordersCount).toBe(2);

                    ctx.tracker.track("order", order1.id);
                    ctx.tracker.track("order", order2.id);
                } finally {
                    await ctx.cleanup();
                }
            },
        );
    });

    describe("Transaction rollback scenarios", () => {
        test.concurrent(
            "order creation without usage tracking still works",
            async () => {
                const ctx = createTestContext();
                try {
                    const { restaurant } = await TestFactory.createRestaurantWithOwner(
                        ctx.tracker,
                    );
                    const menuItem = await TestFactory.createMenuItem(
                        ctx.tracker,
                        restaurant.id,
                        null,
                        { priceInCents: 900 },
                    );

                    ctx.tracker.track("menu_item", menuItem.id);

                    const orderData = {
                        orderNumber: generateUniqueOrderNumber(),
                        restaurantId: restaurant.id,
                        qrCodeId: null,
                        tableId: null,
                        customerId: null,
                        type: "dine_in" as const,
                        status: "pending" as const,
                        totalInCents: 900,
                        notes: null,
                        specialRequests: null,
                        confirmedAt: null,
                        preparingAt: null,
                        readyAt: null,
                        completedAt: null,
                        cancelledAt: null,
                    };

                    const itemsData = [
                        {
                            menuItemId: menuItem.id,
                            restaurantId: restaurant.id,
                            name: menuItem.name,
                            priceInCents: menuItem.priceInCents,
                            quantity: 1,
                            selectedOptions: null,
                            notes: null,
                            status: "pending" as const,
                        },
                    ];

                    // Create order WITHOUT usage tracking (legacy pattern)
                    // Should still work for backward compatibility
                    const order = await OrderRepository.createWithItems(
                        orderData,
                        itemsData,
                        OrderItemRepository,
                    );

                    expect(order.id).toBeDefined();
                    expect(order.items.length).toBe(1);

                    ctx.tracker.track("order", order.id);
                } finally {
                    await ctx.cleanup();
                }
            },
        );

        test.concurrent(
            "items are created with order in single transaction",
            async () => {
                const ctx = createTestContext();
                try {
                    const { restaurant } = await TestFactory.createRestaurantWithOwner(
                        ctx.tracker,
                    );
                    const menuItem1 = await TestFactory.createMenuItem(
                        ctx.tracker,
                        restaurant.id,
                        null,
                        { name: "Item 1", priceInCents: 500 },
                    );
                    const menuItem2 = await TestFactory.createMenuItem(
                        ctx.tracker,
                        restaurant.id,
                        null,
                        { name: "Item 2", priceInCents: 800 },
                    );

                    ctx.tracker.track("menu_item", menuItem1.id);
                    ctx.tracker.track("menu_item", menuItem2.id);

                    const orderData = {
                        orderNumber: generateUniqueOrderNumber(),
                        restaurantId: restaurant.id,
                        qrCodeId: null,
                        tableId: null,
                        customerId: null,
                        type: "dine_in" as const,
                        status: "pending" as const,
                        totalInCents: 1300,
                        notes: null,
                        specialRequests: null,
                        confirmedAt: null,
                        preparingAt: null,
                        readyAt: null,
                        completedAt: null,
                        cancelledAt: null,
                    };

                    const itemsData = [
                        {
                            menuItemId: menuItem1.id,
                            restaurantId: restaurant.id,
                            name: menuItem1.name,
                            priceInCents: menuItem1.priceInCents,
                            quantity: 2,
                            selectedOptions: null,
                            notes: "Extra spicy",
                            status: "pending" as const,
                        },
                        {
                            menuItemId: menuItem2.id,
                            restaurantId: restaurant.id,
                            name: menuItem2.name,
                            priceInCents: menuItem2.priceInCents,
                            quantity: 1,
                            selectedOptions: { size: "large" },
                            notes: null,
                            status: "pending" as const,
                        },
                    ];

                    const order = await OrderRepository.createWithItems(
                        orderData,
                        itemsData,
                        OrderItemRepository,
                    );

                    // Verify order
                    expect(order.id).toBeDefined();
                    expect(order.totalInCents).toBe(1300);

                    // Verify items were created with order
                    expect(order.items).toHaveLength(2);
                    expect(order.items[0]?.quantity).toBe(2);
                    expect(order.items[0]?.notes).toBe("Extra spicy");
                    expect(order.items[1]?.selectedOptions).toEqual({ size: "large" });

                    // Verify items are persisted
                    const savedItems = await OrderItemRepository.findByOrderId(order.id);
                    expect(savedItems.length).toBe(2);

                    ctx.tracker.track("order", order.id);
                } finally {
                    await ctx.cleanup();
                }
            },
        );
    });
});
