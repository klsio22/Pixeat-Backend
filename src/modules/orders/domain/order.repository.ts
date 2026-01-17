import type { Order, OrderItem } from "./order.entity";
import type { IOrderItemRepository } from "./order-item.repository";

/**
 * Order Repository Interface
 *
 * Contract for order data persistence operations.
 * Infrastructure layer implements this with Drizzle ORM.
 */
export interface IOrderRepository {
    /**
     * Find order by ID
     * @param id Order UUID
     * @returns Order or null if not found
     */
    findById(id: string): Promise<Order | null>;

    /**
     * Find order by order number
     * @param orderNumber Unique order number (e.g., "#ORD-20240115-0001")
     * @returns Order or null if not found
     */
    findByOrderNumber(orderNumber: string): Promise<Order | null>;

    /**
     * Find orders by restaurant with filters and pagination
     * @param restaurantId Restaurant UUID
     * @param filters Optional filters (status, tableId, customerId, dateRange)
     * @param pagination Page and limit for pagination
     * @returns Paginated orders with metadata
     */
    findByRestaurantId(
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
    }>;

    /**
     * Create a new order
     * @param data Order data (without id, timestamps)
     * @returns Created order with id and timestamps
     */
    create(
        data: Omit<Order, "id" | "createdAt" | "updatedAt">,
    ): Promise<Order>;

    /**
     * Create order with items in transaction
     * @param orderData Order data (without id, timestamps)
     * @param itemsData Order items data (without id, orderId, timestamps)
     * @param orderItemRepository Order item repository instance
     * @returns Created order with items
     */
    createWithItems(
        orderData: Omit<Order, "id" | "createdAt" | "updatedAt">,
        itemsData: Omit<OrderItem, "id" | "orderId" | "createdAt" | "updatedAt">[],
        orderItemRepository: IOrderItemRepository,
    ): Promise<Order & { items: OrderItem[] }>;

    /**
     * Update order fields
     * @param id Order UUID
     * @param data Partial order data to update
     * @returns Updated order
     * @throws Error if order not found
     */
    update(id: string, data: Partial<Order>): Promise<Order>;

    /**
     * Delete order (hard delete)
     * @param id Order UUID
     * @returns true if deleted, false if not found
     */
    delete(id: string): Promise<boolean>;

    /**
     * Generate unique order number for today
     * Format: #ORD-YYYYMMDD-NNNN (globally unique, sequential per day)
     * @param restaurantId Restaurant UUID (for transaction isolation)
     * @returns Unique order number string
     */
    generateOrderNumber(restaurantId: string): Promise<string>;
}
