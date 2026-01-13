import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { decrementOrdersCount } from "@/modules/shared/infra/usage-tracking.helper";
import type { Order } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { UpdateOrderInput } from "./order.dto";
import {
    validateOrderCancellable,
    validateOrderOwnership,
    validateOrderUpdatable,
} from "./order-validations.helper";

/**
 * Update Order Use Case (Unified)
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch and validate order exists and belongs to restaurant
 * 3. Handle status transitions including cancellation
 * 4. Set appropriate timestamps
 * 5. Decrement usage tracking if cancelled
 * 6. Log audit event
 *
 * Business rules:
 * - Requires authentication and "orders" update permission
 * - Cannot update cancelled or completed orders
 * - Cancellation only allowed for pending/confirmed orders
 * - Sets appropriate timestamp based on new status
 *
 * @param authContext Authentication context
 * @param orderId Order UUID
 * @param data Update data (status, notes, cancellationReason)
 * @param OrderRepository Order repository instance
 * @returns Updated order
 * @throws NotFoundError if order not found
 * @throws Error if invalid state transition
 */
export const updateOrderUseCase = async (
    authContext: SessionAuthObject,
    orderId: string,
    data: UpdateOrderInput,
    OrderRepository: IOrderRepository,
): Promise<Order> => {
    // 1. Validate order ownership and permissions
    const [order, restaurant] = await validateOrderOwnership(
        authContext,
        orderId,
        OrderRepository,
    );

    // 2. Handle cancellation separately
    if (data.status === "cancelled") {
        validateOrderCancellable(order);

        const updateData: Partial<Order> = {
            status: "cancelled",
            cancelledAt: new Date(),
            notes: data.cancellationReason
                ? `Cancelled: ${data.cancellationReason}`
                : order.notes,
        };

        const updatedOrder = await OrderRepository.update(orderId, updateData);

        // Decrement usage tracking (adjust billing)
        await decrementOrdersCount(restaurant.id);

        // Log audit event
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
                reason: data.cancellationReason,
            },
        });

        return updatedOrder;
    }

    // 3. Validate order can be updated (not cancelled or completed)
    validateOrderUpdatable(order);

    // 4. Prepare update data with appropriate timestamp
    const updateData: Partial<Order> = {
        status: data.status,
        notes: data.notes ?? order.notes,
    };

    const now = new Date();
    switch (data.status) {
        case "confirmed":
            updateData.confirmedAt = now;
            break;
        case "preparing":
            updateData.preparingAt = now;
            break;
        case "ready":
            updateData.readyAt = now;
            break;
        case "completed":
            updateData.completedAt = now;
            break;
    }

    // 5. Update order
    const updatedOrder = await OrderRepository.update(orderId, updateData);

    // 6. Log audit event
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "update",
        entityType: "orders",
        entityId: orderId,
        changes: {
            status: { from: order.status, to: data.status },
        },
        metadata: {
            orderNumber: order.orderNumber,
            notes: data.notes,
        },
    });

    return updatedOrder;
};
