import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { decrementOrdersCount } from "@/modules/shared/infra/usage-tracking.helper";
import type { Order } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { CancelOrderInput } from "./order.dto";
import {
    validateOrderCancellable,
    validateOrderOwnership,
} from "./order-validations.helper";

/**
 * Cancel Order Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch and validate order exists and belongs to restaurant
 * 3. Validate order can be cancelled (not already cancelled or completed)
 * 4. Update order status to cancelled with timestamp
 * 5. Decrement usage tracking (adjust billing count)
 * 6. Log audit event with cancellation reason
 *
 * Business rules:
 * - Requires authentication and "orders" update permission
 * - Cannot cancel orders that are already cancelled or completed
 * - Decrements ordersCount in usage tracking (for billing adjustment)
 *
 * @param authContext Authentication context
 * @param orderId Order UUID
 * @param data Cancellation data (optional reason)
 * @param OrderRepository Order repository instance
 * @returns Updated (cancelled) order
 * @throws NotFoundError if order not found
 * @throws Error if order cannot be cancelled
 */
export const cancelOrderUseCase = async (
    authContext: SessionAuthObject,
    orderId: string,
    data: CancelOrderInput,
    OrderRepository: IOrderRepository,
): Promise<Order> => {
    // 1. Validate order ownership and permissions
    const [order, restaurant] = await validateOrderOwnership(
        authContext,
        orderId,
        OrderRepository,
    );

    // 2. Validate order can be cancelled
    validateOrderCancellable(order);

    // 3. Update order to cancelled
    const updateData: Partial<Order> = {
        status: "cancelled",
        cancelledAt: new Date(),
        notes: data.reason ? `Cancelled: ${data.reason}` : order.notes,
    };

    const updatedOrder = await OrderRepository.update(orderId, updateData);

    // 4. Decrement usage tracking (adjust billing)
    await decrementOrdersCount(restaurant.id);

    // 5. Log audit event
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "cancel",
        entityType: "orders",
        entityId: orderId,
        changes: {
            status: { from: order.status, to: "cancelled" },
        },
        metadata: {
            orderNumber: order.orderNumber,
            reason: data.reason,
        },
    });

    return updatedOrder;
};
