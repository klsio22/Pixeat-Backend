import type { SessionAuthObject } from "elysia-clerk";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { Order } from "../domain/order.entity";
import type { IOrderRepository } from "../domain/order.repository";
import type { ListOrdersQuery } from "./order.dto";

/**
 * List Orders Use Case
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check "orders" read permission
 * 3. Apply filters (status, table, customer, date range)
 * 4. Return paginated orders
 *
 * Business rules:
 * - Requires authentication (staff only)
 * - Returns orders for active restaurant only
 * - Supports filtering by status, table, customer, date range
 * - Default pagination: page=1, limit=10
 *
 * @param authContext Authentication context
 * @param query Query filters and pagination
 * @param OrderRepository Order repository instance
 * @returns Paginated orders with metadata
 */
export const listOrdersUseCase = async (
    authContext: SessionAuthObject,
    query: ListOrdersQuery,
    OrderRepository: IOrderRepository,
): Promise<{
    data: Order[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    };
}> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Check permissions
    await requirePermission(authContext, restaurant.id, "orders", "read");

    // 3. Prepare filters
    const filters: Parameters<typeof OrderRepository.findByRestaurantId>[1] = {};

    if (query.status) {
        filters.status = query.status;
    }
    if (query.tableId) {
        filters.tableId = query.tableId;
    }
    if (query.customerId) {
        filters.customerId = query.customerId;
    }
    if (query.startDate) {
        filters.startDate = new Date(query.startDate);
    }
    if (query.endDate) {
        filters.endDate = new Date(query.endDate);
    }

    // 4. Fetch paginated orders
    const pagination = {
        page: query.page ?? 1,
        limit: query.limit ?? 10,
    };

    return await OrderRepository.findByRestaurantId(
        restaurant.id,
        filters,
        pagination,
    );
};
