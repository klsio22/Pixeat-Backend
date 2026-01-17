import { and, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db/connection";
import { orders } from "@/db/schemas/orders";
import type { Order, OrderItem } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { IOrderItemRepository } from "../domain/order-item.repository";

/**
 * Order Repository Implementation (Drizzle ORM)
 *
 * Implements data persistence operations for orders.
 */
class OrderRepositoryImpl implements IOrderRepository {
    async findById(id: string): Promise<Order | null> {
        const result = await db
            .select()
            .from(orders)
            .where(eq(orders.id, id))
            .limit(1);

        return (result[0] as Order) || null;
    }

    async findByOrderNumber(orderNumber: string): Promise<Order | null> {
        const result = await db
            .select()
            .from(orders)
            .where(eq(orders.orderNumber, orderNumber))
            .limit(1);

        return (result[0] as Order) || null;
    }

    async findByRestaurantId(
        restaurantId: string,
        filters?: {
            status?: Order["status"];
            tableId?: string;
            customerId?: string;
            startDate?: Date;
            endDate?: Date;
        },
        pagination?: {
            page: number;
            limit: number;
        },
    ): Promise<{
        data: Order[];
        meta: {
            total: number;
            page: number;
            limit: number;
            totalPages: number;
        };
    }> {
        const { page = 1, limit = 10 } = pagination ?? {};
        const offset = (page - 1) * limit;

        // Build conditions
        const conditions = [eq(orders.restaurantId, restaurantId)];

        if (filters?.status) {
            conditions.push(eq(orders.status, filters.status));
        }
        if (filters?.tableId) {
            conditions.push(eq(orders.tableId, filters.tableId));
        }
        if (filters?.customerId) {
            conditions.push(eq(orders.customerId, filters.customerId));
        }
        if (filters?.startDate) {
            conditions.push(gte(orders.createdAt, filters.startDate));
        }
        if (filters?.endDate) {
            conditions.push(lte(orders.createdAt, filters.endDate));
        }

        // Get total count
        const countResult = await db
            .select({ count: count() })
            .from(orders)
            .where(and(...conditions));

        const total = countResult[0]?.count ?? 0;

        // Get paginated data (ordered by newest first)
        const result = await db
            .select()
            .from(orders)
            .where(and(...conditions))
            .orderBy(desc(orders.createdAt))
            .limit(limit)
            .offset(offset);

        return {
            data: result as Order[],
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async create(
        data: Omit<Order, "id" | "createdAt" | "updatedAt">,
    ): Promise<Order> {
        const result = await db
            .insert(orders)
            .values(data as typeof orders.$inferInsert)
            .returning();

        if (!result || !result[0]) {
            throw new Error("Failed to create order");
        }

        return result[0] as Order;
    }

    async createWithItems(
        orderData: Omit<Order, "id" | "createdAt" | "updatedAt">,
        itemsData: Omit<OrderItem, "id" | "orderId" | "createdAt" | "updatedAt">[],
        orderItemRepository: IOrderItemRepository,
    ): Promise<Order & { items: OrderItem[] }> {
        return await db.transaction(async () => {
            // Create order
            const createdOrder = await this.create(orderData);

            // Set orderId for all items
            const itemsWithOrderId = itemsData.map((item) => ({
                ...item,
                orderId: createdOrder.id,
            }));

            // Create order items
            const createdItems = await orderItemRepository.createMany(itemsWithOrderId);

            return {
                ...createdOrder,
                items: createdItems,
            };
        });
    }

    async update(id: string, data: Partial<Order>): Promise<Order> {
        const result = await db
            .update(orders)
            .set({ ...data, updatedAt: new Date() } as typeof orders.$inferInsert)
            .where(eq(orders.id, id))
            .returning();

        if (!result || !result[0]) {
            throw new Error("Order not found");
        }

        return result[0] as Order;
    }

    async delete(id: string): Promise<boolean> {
        const result = await db
            .delete(orders)
            .where(eq(orders.id, id))
            .returning();

        return result.length > 0;
    }

    /**
     * Generate unique order number
     *
     * Format: #ORD-YYYYMMDD-NNNN
     * Where NNNN is sequential per day (0001, 0002, ...)
     *
     * Example: #ORD-20240115-0001
     */
    async generateOrderNumber(restaurantId: string): Promise<string> {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        const datePrefix = `${year}${month}${day}`;

        // Find highest order number for today
        const prefix = `#ORD-${datePrefix}-`;
        const todayOrders = await db
            .select({ orderNumber: orders.orderNumber })
            .from(orders)
            .where(
                and(
                    eq(orders.restaurantId, restaurantId),
                    sql`${orders.orderNumber} LIKE ${prefix}%`,
                ),
            )
            .orderBy(desc(orders.orderNumber))
            .limit(1);

        let nextNumber = 1;

        if (todayOrders?.[0]) {
            // Extract sequence number from last order
            const lastOrderNumber = todayOrders[0].orderNumber;
            const parts = lastOrderNumber.split("-");
            const lastSequence = Number.parseInt(parts[3] || "0", 10);
            nextNumber = lastSequence + 1;
        }

        // Format: #ORD-YYYYMMDD-NNNN (4 digits, padded with zeros)
        const sequenceStr = String(nextNumber).padStart(4, "0");
        return `#ORD-${datePrefix}-${sequenceStr}`;
    }
}

export const OrderRepository = new OrderRepositoryImpl();
