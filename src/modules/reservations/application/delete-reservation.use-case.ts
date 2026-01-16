import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { ReservationRepository } from "../infra/reservation.repository";
import { validateReservationOwnershipUseCase } from "./validate-reservation-ownership.use-case";

/**
 * Use Case: Delete Reservation (Hard Delete)
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check permissions (reservations.delete)
 * 3. Verify reservation exists and belongs to restaurant
 * 4. Delete reservation permanently from database
 * 5. Log audit event
 *
 * Business rules:
 * - Requires authentication and reservations.delete permission
 * - Reservation must belong to active restaurant
 * - Hard delete: reservation is permanently removed
 * - Data is removed from database to save space
 *
 * @param authContext Authentication context
 * @param id Reservation ID
 * @returns Promise<void>
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have reservations.delete permission
 * @throws NotFoundError if reservation not found
 */
export const deleteReservationUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<void> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Check permissions
    await requirePermission(authContext, restaurant.id, "reservations", "delete");

    // 3. Verify reservation exists and belongs to restaurant
    const reservation = await validateReservationOwnershipUseCase(id, restaurant.id);

    // 4. Capture snapshot for audit log
    const snapshot = { ...reservation };

    // 5. Delete reservation
    await ReservationRepository.delete(id);

    // 6. Register audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId ?? null,
        action: "delete",
        entityType: "reservations",
        entityId: id,
        changes: snapshot,
    });
};
