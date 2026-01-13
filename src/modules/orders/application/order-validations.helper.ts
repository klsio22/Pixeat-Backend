import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { Order } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";

/**
 * Validate order exists and belongs to restaurant
 *
 * Common validation pattern for order operations.
 * Checks:
 * - Order exists in database
 * - Order belongs to the restaurant from auth context
 *
 * @param authContext Authentication context
 * @param orderId Order UUID
 * @param OrderRepository Order repository instance
 * @returns Tuple with [order, restaurant]
 * @throws NotFoundError if order not found
 * @throws Error if order doesn't belong to restaurant
 */
export const validateOrderOwnership = async (
    authContext: SessionAuthObject,
    orderId: string,
    OrderRepository: IOrderRepository,
): Promise<[Order, { id: string; name: string }]> => {
    // Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // Check permissions
    await requirePermission(authContext, restaurant.id, "orders", "update");

    // Fetch order
    const order = await OrderRepository.findById(orderId);

    if (!order) {
        throw new NotFoundError("Order");
    }

    // Validate order belongs to restaurant
    if (order.restaurantId !== restaurant.id) {
        throw new Error("Order does not belong to this restaurant");
    }

    return [order, restaurant];
};

/**
 * Validate order can be cancelled
 *
 * Checks:
 * - Order is not already cancelled
 * - Order is not completed
 *
 * @param order Order to validate
 * @throws Error if order cannot be cancelled
 */
export const validateOrderCancellable = (order: Order): void => {
    if (order.status === "cancelled") {
        throw new Error("Order is already cancelled");
    }
    if (order.status === "completed") {
        throw new Error("Cannot cancel completed order");
    }
};

/**
 * Validate order can have status updated
 *
 * Checks:
 * - Order is not already cancelled
 * - Order is not completed
 *
 * @param order Order to validate
 * @throws Error if order status cannot be updated
 */
export const validateOrderUpdatable = (order: Order): void => {
    if (order.status === "completed") {
        throw new Error("Cannot update status of completed order");
    }
    if (order.status === "cancelled") {
        throw new Error("Cannot update status of cancelled order");
    }
};
