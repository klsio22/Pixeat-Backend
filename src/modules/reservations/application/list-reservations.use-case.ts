import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { ReservationRepository } from "../infra/reservation.repository";
import type { ListReservationsFilters, ListReservationsResult } from "./reservation.dto";

/**
 * Use Case: List Reservations (Staff)
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Apply pagination (default: page 1, limit 10)
 * 3. Apply optional filters (status, date range, tableId, customerId)
 * 4. Return paginated result with metadata
 *
 * Business rules:
 * - Only restaurant staff can list reservations
 * - Only reservations from active restaurant are returned
 * - Sorting by datetime (descending - most recent first)
 * - Maximum limit of 100 records per page
 * - Date filters are inclusive
 *
 * @param authContext Authentication context
 * @param filters Pagination and filters
 * @returns Promise<ListReservationsResult> Paginated reservations
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 */
export const listReservationsUseCase = async (
    authContext: SessionAuthObject,
    filters?: ListReservationsFilters,
): Promise<ListReservationsResult> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Apply pagination defaults
    const page = filters?.page ?? 1;
    const limit = Math.min(filters?.limit ?? 10, 100);

    // 3. Parse date filters
    const dateFilters = {
        dateFrom: filters?.dateFrom ? new Date(filters.dateFrom) : undefined,
        dateTo: filters?.dateTo ? new Date(filters.dateTo) : undefined,
    };

    // 4. Fetch data and count
    const [data, total] = await Promise.all([
        ReservationRepository.listByRestaurant(
            restaurant.id,
            { page, limit },
            {
                status: filters?.status,
                tableId: filters?.tableId,
                customerId: filters?.customerId,
                ...dateFilters,
            },
        ),
        ReservationRepository.countByRestaurant(restaurant.id, {
            status: filters?.status,
            tableId: filters?.tableId,
            customerId: filters?.customerId,
            ...dateFilters,
        }),
    ]);

    // 5. Calculate pagination metadata
    const totalPages = Math.ceil(total / limit);

    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages,
        },
    };
};
