import { eq } from "drizzle-orm";
import { db } from "@/db/connection";
import { orderItems } from "@/db/schemas/orderItems";
import type { OrderItem } from "../domain/order.entity";
import type { IOrderItemRepository } from "../domain/order-item.repository";

/**
 * Order Item Repository Implementation (Drizzle ORM)
 *
 * Implements data persistence operations for order items.
 */
class OrderItemRepositoryImpl implements IOrderItemRepository {
    async findById(id: string): Promise<OrderItem | null> {
        const result = await db
            .select()
            .from(orderItems)
            .where(eq(orderItems.id, id))
            .limit(1);

        return (result[0] as OrderItem) || null;
    }

    async findByOrderId(orderId: string): Promise<OrderItem[]> {
        const result = await db
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, orderId));

        return result as OrderItem[];
    }

    async createMany(
        items: Omit<OrderItem, "id" | "createdAt" | "updatedAt">[],
    ): Promise<OrderItem[]> {
        if (items.length === 0) {
            return [];
        }

        const result = await db
            .insert(orderItems)
            .values(items as typeof orderItems.$inferInsert[])
            .returning();

        if (!result || result.length === 0) {
            throw new Error("Failed to create order items");
        }

        return result as OrderItem[];
    }

    async updateStatus(
        id: string,
        status: OrderItem["status"],
    ): Promise<OrderItem> {
        const result = await db
            .update(orderItems)
            .set({ status, updatedAt: new Date() })
            .where(eq(orderItems.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Order item not found");
        }

        return result[0] as OrderItem;
    }

    async update(id: string, data: Partial<OrderItem>): Promise<OrderItem> {
        const result = await db
            .update(orderItems)
            .set({ ...data, updatedAt: new Date() } as typeof orderItems.$inferInsert)
            .where(eq(orderItems.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Order item not found");
        }

        return result[0] as OrderItem;
    }

    async deleteByOrderId(orderId: string): Promise<number> {
        const result = await db
            .delete(orderItems)
            .where(eq(orderItems.orderId, orderId))
            .returning();

        return result.length;
    }
}

export const OrderItemRepository = new OrderItemRepositoryImpl();
