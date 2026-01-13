import type { SessionAuthObject } from "elysia-clerk";
import { db } from "@/db/connection";
import { MenuItemRepository } from "@/modules/menu-items/infra/menu-item.repository";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { incrementOrdersCount } from "@/modules/shared/infra/usage-tracking.helper";
import type { Order, OrderItem } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { IOrderItemRepository } from "../domain/order-item.repository";
import type { CreateOrderInput } from "./order.dto";

/**
 * Create Order Use Case
 *
 * Responsibilities:
 * 1. Validate menu items exist and are available
 * 2. Snapshot item names and prices for historical integrity
 * 3. Calculate order total (sum of item subtotals)
 * 4. Generate unique order number (#ORD-YYYYMMDD-NNNN)
 * 5. Create order and order items in transaction
 * 6. Increment usage tracking (ordersCount for billing)
 *
 * Business rules:
 * - Authentication is OPTIONAL (customerId nullable for guest orders via QR code)
 * - Menu items must exist, be active, and available
 * - Order number is globally unique and sequential per day
 * - All items must belong to the same restaurant
 * - Total is calculated as sum of (price * quantity) for all items
 * - Transaction ensures atomicity (all or nothing)
 *
 * @param authContext Optional authentication context (null for guest orders)
 * @param data Order creation data
 * @param OrderRepository Order repository instance
 * @param OrderItemRepository Order item repository instance
 * @returns Created order with items
 * @throws NotFoundError if menu items not found
 * @throws Error if menu items unavailable or from different restaurant
 */
export const createOrderUseCase = async (
    authContext: SessionAuthObject | null,
    data: CreateOrderInput,
    OrderRepository: IOrderRepository,
    OrderItemRepository: IOrderItemRepository,
): Promise<Order & { items: OrderItem[] }> => {
    // 1. Validate and fetch menu items for snapshot
    const menuItemsData = await Promise.all(
        data.items.map(async (item) => {
            const menuItem = await MenuItemRepository.findById(item.menuItemId);

            if (!menuItem) {
                throw new NotFoundError(`Menu item with ID ${item.menuItemId}`);
            }

            // Validate item belongs to the same restaurant
            if (menuItem.restaurantId !== data.restaurantId) {
                throw new Error(
                    `Menu item ${item.menuItemId} does not belong to restaurant ${data.restaurantId}`,
                );
            }

            // Validate item is available for ordering
            if (!menuItem.isActive || !menuItem.isAvailable) {
                throw new Error(
                    `Menu item "${menuItem.name}" is not available for ordering`,
                );
            }

            return {
                orderItem: item,
                menuItem,
            };
        }),
    );

    // 2. Calculate total and prepare order items with snapshots
    let totalInCents = 0;
    const orderItemsToCreate: Omit<
        OrderItem,
        "id" | "createdAt" | "updatedAt"
    >[] = [];

    for (const { orderItem, menuItem } of menuItemsData) {
        // Calculate total in cents (subtotal calculated on-the-fly: priceInCents * quantity)
        totalInCents += menuItem.priceInCents * orderItem.quantity;

        orderItemsToCreate.push({
            orderId: "", // Will be set after order creation
            menuItemId: menuItem.id,
            restaurantId: data.restaurantId,
            name: menuItem.name, // Snapshot
            priceInCents: menuItem.priceInCents, // Snapshot (in cents)
            quantity: orderItem.quantity,
            selectedOptions: orderItem.selectedOptions ?? null,
            notes: orderItem.notes ?? null,
            status: "pending",
        });
    }

    // 3. Generate unique order number
    const orderNumber = await OrderRepository.generateOrderNumber(
        data.restaurantId,
    );

    // 4. Extract customerId from auth context (if authenticated)
    const customerId = authContext?.userId ?? null;

    // 5. Create order and items in transaction
    const order = await db.transaction(async () => {
        // Create order
        const createdOrder = await OrderRepository.create({
            orderNumber,
            restaurantId: data.restaurantId,
            qrCodeId: data.qrCodeId ?? null,
            tableId: data.tableId ?? null,
            customerId,
            type: data.type ?? "dine_in",
            status: "pending",
            totalInCents,
            notes: null,
            specialRequests: data.specialRequests ?? null,
            confirmedAt: null,
            preparingAt: null,
            readyAt: null,
            completedAt: null,
            cancelledAt: null,
        });

        // Set orderId for all items
        const itemsWithOrderId = orderItemsToCreate.map((item) => ({
            ...item,
            orderId: createdOrder.id,
        }));

        // Create order items
        const createdItems = await OrderItemRepository.createMany(itemsWithOrderId);

        return {
            ...createdOrder,
            items: createdItems,
        };
    });

    // 6. Increment usage tracking (orders count for billing)
    await incrementOrdersCount(data.restaurantId);

    return order;
};
