import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import {
    checkTableCapacityUseCase,
    validateTableOwnershipUseCase,
} from "@/modules/tables/application";
import type { Reservation } from "../domain/reservation.entity";
import { ReservationRepository } from "../infra/reservation.repository";
import type { UpdateReservationInput } from "./reservation.dto";
import { validateReservationOwnershipUseCase } from "./validate-reservation-ownership.use-case";

/**
 * Use Case: Update Reservation
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check permissions (reservations.update)
 * 3. Verify reservation exists and belongs to restaurant
 * 4. Validate table ownership if changing tableId
 * 5. Check availability if changing datetime or table
 * 6. Auto-set timestamps based on status transitions
 * 7. Update reservation
 * 8. Log audit event
 *
 * Business rules:
 * - Requires authentication and reservations.update permission
 * - Reservation must belong to active restaurant
 * - If changing tableId, new table must belong to restaurant
 * - If changing datetime or table, check availability
 * - Status transitions automatically set corresponding timestamps:
 *   * pending → confirmed: set confirmedAt
 *   * confirmed → seated: set seatedAt
 *   * seated → completed: set completedAt
 *   * any → cancelled: set cancelledAt
 *
 * @param authContext Authentication context
 * @param id Reservation ID
 * @param data Update data (all fields optional)
 * @returns Promise<Reservation> Updated reservation
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have reservations.update permission
 * @throws NotFoundError if reservation not found
 * @throws Error if validation fails or table unavailable
 */
export const updateReservationUseCase = async (
    authContext: SessionAuthObject,
    id: string,
    data: UpdateReservationInput,
): Promise<Reservation> => {
    const restaurant = await getActiveRestaurant(authContext);
    await requirePermission(authContext, restaurant.id, "reservations", "update");

    const existing = await validateReservationOwnershipUseCase(id, restaurant.id);

    // Validate table ownership if changing
    if (data.tableId !== undefined && data.tableId !== null) {
        await validateTableOwnershipUseCase(data.tableId, restaurant.id);
    }

    // Determine final values for validation
    const finalTableId = data.tableId !== undefined ? data.tableId : existing.tableId;
    const finalPartySize = data.partySize ?? existing.partySize;
    const finalDatetime = data.datetime ? new Date(data.datetime) : existing.datetime;

    // Check table capacity if table or party size changed
    if ((data.tableId !== undefined || data.partySize) && finalTableId) {
        const hasCapacity = await checkTableCapacityUseCase(
            finalTableId,
            restaurant.id,
            finalPartySize,
        );
        if (!hasCapacity) {
            throw new Error("Table capacity is insufficient for the party size");
        }
    }

    // Check availability if datetime, table, or party size changed
    if (data.datetime || data.tableId !== undefined || data.partySize) {
        const isAvailable = await ReservationRepository.checkAvailability(
            restaurant.id,
            finalDatetime,
            finalPartySize,
            finalTableId ?? undefined,
            id,
        );
        if (!isAvailable) {
            throw new Error("Table is not available for the selected date and time");
        }
    }

    // Build update data with auto-timestamps
    const updateData: Partial<Reservation> = {
        ...data,
        datetime: data.datetime ? new Date(data.datetime) : undefined,
    };

    // Auto-set status transition timestamps
    if (data.status && data.status !== existing.status) {
        const now = new Date();
        const timestampMap: Record<string, keyof Reservation> = {
            confirmed: "confirmedAt",
            seated: "seatedAt",
            completed: "completedAt",
            cancelled: "cancelledAt",
        };
        const timestampField = timestampMap[data.status];
        if (timestampField && !existing[timestampField]) {
            updateData[timestampField] = now as never;
        }
    }

    const updated = await ReservationRepository.update(id, updateData);

    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId ?? null,
        action: "update",
        entityType: "reservations",
        entityId: id,
        changes: {
            before: {
                status: existing.status,
                datetime: existing.datetime,
                tableId: existing.tableId,
                partySize: existing.partySize,
            },
            after: data,
        },
    });

    return updated;
};
