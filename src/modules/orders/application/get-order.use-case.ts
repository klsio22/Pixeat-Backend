import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { Order, OrderItem } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { IOrderItemRepository } from "../domain/order-item.repository";

/**
 * Get Order Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check "orders" read permission
 * 3. Fetch order with all items
 * 4. Validate order belongs to restaurant
 *
 * Business rules:
 * - Requires authentication (staff only)
 * - Order must belong to active restaurant
 * - Returns order with all order items
 *
 * @param authContext Authentication context
 * @param orderId Order UUID
 * @param OrderRepository Order repository instance
 * @param OrderItemRepository Order item repository instance
 * @returns Order with items
 * @throws NotFoundError if order not found
 * @throws Error if order belongs to different restaurant
 */
export const getOrderUseCase = async (
    authContext: SessionAuthObject,
    orderId: string,
    OrderRepository: IOrderRepository,
    OrderItemRepository: IOrderItemRepository,
): Promise<Order & { items: OrderItem[] }> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Check permissions
    await requirePermission(authContext, restaurant.id, "orders", "read");

    // 3. Fetch order
    const order = await OrderRepository.findById(orderId);

    if (!order) {
        throw new NotFoundError("Order");
    }

    // 4. Validate order belongs to restaurant
    if (order.restaurantId !== restaurant.id) {
        throw new Error("Order does not belong to this restaurant");
    }

    // 5. Fetch order items
    const items = await OrderItemRepository.findByOrderId(orderId);

    return {
        ...order,
        items,
    };
};
