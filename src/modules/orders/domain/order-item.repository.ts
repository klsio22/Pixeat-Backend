import type { OrderItem } from "./order.entity";

/**
 * Order Item Repository Interface
 *
 * Contract for order item data persistence operations.
 * Infrastructure layer implements this with Drizzle ORM.
 */
export interface IOrderItemRepository {
    /**
     * Find order item by ID
     * @param id Order item UUID
     * @returns OrderItem or null if not found
     */
    findById(id: string): Promise<OrderItem | null>;

    /**
     * Find all items for an order
     * @param orderId Order UUID
     * @returns Array of order items
     */
    findByOrderId(orderId: string): Promise<OrderItem[]>;

    /**
     * Create multiple order items in one operation (for transaction)
     * @param items Array of order item data (without id, timestamps)
     * @returns Created order items with id and timestamps
     */
    createMany(
        items: Omit<OrderItem, "id" | "createdAt" | "updatedAt">[],
    ): Promise<OrderItem[]>;

    /**
     * Update order item status
     * @param id Order item UUID
     * @param status New status
     * @returns Updated order item
     * @throws Error if order item not found
     */
    updateStatus(
        id: string,
        status: OrderItem["status"],
    ): Promise<OrderItem>;

    /**
     * Update order item fields
     * @param id Order item UUID
     * @param data Partial order item data to update
     * @returns Updated order item
     * @throws Error if order item not found
     */
    update(id: string, data: Partial<OrderItem>): Promise<OrderItem>;

    /**
     * Delete order items by order ID (for cascading delete)
     * @param orderId Order UUID
     * @returns Number of items deleted
     */
    deleteByOrderId(orderId: string): Promise<number>;
}
