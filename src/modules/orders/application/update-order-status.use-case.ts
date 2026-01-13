import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import type { Order } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { UpdateOrderStatusInput } from "./order.dto";
import { validateOrderOwnership, validateOrderUpdatable } from "./order-validations.helper";

/**
 * Update Order Status Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and permissions
 * 2. Fetch and validate order exists and belongs to restaurant
 * 3. Update order status and timestamp
 * 4. Log audit event
 *
 * Business rules:
 * - Requires authentication and "orders" update permission
 * - Cannot update cancelled or completed orders
 * - Sets appropriate timestamp (confirmedAt, preparingAt, readyAt, completedAt)
 *
 * @param authContext Authentication context
 * @param orderId Order UUID
 * @param data Status update data
 * @param OrderRepository Order repository instance
 * @returns Updated order
 * @throws NotFoundError if order not found
 * @throws Error if invalid state transition or order not updatable
 */
export const updateOrderStatusUseCase = async (
    authContext: SessionAuthObject,
    orderId: string,
    data: UpdateOrderStatusInput,
    OrderRepository: IOrderRepository,
): Promise<Order> => {
    // 1. Validate order ownership and permissions
    const [order, restaurant] = await validateOrderOwnership(
        authContext,
        orderId,
        OrderRepository,
    );

    // 2. Validate order can be updated
    validateOrderUpdatable(order);

    // 3. Prepare update data with appropriate timestamp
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

    // 4. Update order
    const updatedOrder = await OrderRepository.update(orderId, updateData);

    // 5. Log audit event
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
