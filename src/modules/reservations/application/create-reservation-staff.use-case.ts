import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import {
    checkTableCapacityUseCase,
    validateTableOwnershipUseCase,
} from "@/modules/tables/application";
import { nanoid } from "nanoid";
import type { Reservation } from "../domain/reservation.entity";
import { ReservationRepository } from "../infra/reservation.repository";
import type { CreateReservationStaffInput } from "./reservation.dto";

/**
 * Use Case: Create Reservation (Staff)
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Check permissions (reservations.create)
 * 3. Validate customer information
 * 4. Validate table ownership if tableId provided
 * 5. Check table availability
 * 6. Generate confirmation code
 * 7. Create reservation (can set initial status)
 * 8. Auto-set timestamps based on status
 * 9. Log audit event
 *
 * Business rules:
 * - Requires authentication and reservations.create permission
 * - Restaurant ID comes from auth context
 * - Either customerId OR customerInfo required
 * - Can create with any status (not just "pending")
 * - Timestamps are set automatically based on status
 *
 * @param authContext Authentication context
 * @param data Reservation data
 * @returns Promise<Reservation> Created reservation
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws PermissionError if user doesn't have reservations.create permission
 * @throws Error if validation fails or table unavailable
 */
export const createReservationStaffUseCase = async (
    authContext: SessionAuthObject,
    data: CreateReservationStaffInput,
): Promise<Reservation> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Check permissions
    await requirePermission(authContext, restaurant.id, "reservations", "create");

    // 3. Validate customer information
    if (!data.customerId && !data.customerInfo) {
        throw new Error(
            "Either customerId or customerInfo must be provided",
        );
    }

    // 4. Validate table ownership if tableId provided
    if (data.tableId) {
        await validateTableOwnershipUseCase(data.tableId, restaurant.id);

        // 4.1 Check table capacity
        const hasCapacity = await checkTableCapacityUseCase(
            data.tableId,
            restaurant.id,
            data.partySize,
        );

        if (!hasCapacity) {
            throw new Error(
                "Table capacity is insufficient for the party size",
            );
        }
    }

    // 5. Check time availability (no conflicts)
    const datetime = new Date(data.datetime);
    const isAvailable = await ReservationRepository.checkAvailability(
        restaurant.id,
        datetime,
        data.partySize,
        data.tableId,
    );

    if (!isAvailable) {
        throw new Error(
            "Table is not available for the selected date and time",
        );
    }

    // 6. Generate confirmation code
    const confirmationCode = nanoid(8).toUpperCase();

    // 7. Prepare timestamps based on status
    const status = data.status ?? "pending";
    const now = new Date();
    const timestamps = {
        confirmedAt: status === "confirmed" ? now : null,
        seatedAt: status === "seated" ? now : null,
        completedAt: status === "completed" ? now : null,
        cancelledAt: status === "cancelled" ? now : null,
    };

    // 8. Create reservation
    const reservation = await ReservationRepository.create({
        restaurantId: restaurant.id,
        tableId: data.tableId ?? null,
        customerId: data.customerId ?? null,
        customerInfo: data.customerInfo ?? null,
        partySize: data.partySize,
        datetime,
        status,
        specialRequests: data.specialRequests ?? null,
        ...timestamps,
        cancellationReason: null,
        reminderSent: false,
        confirmationCode,
    });

    // 9. Register audit log
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId ?? null,
        action: "create",
        entityType: "reservations",
        entityId: reservation.id,
        changes: {
            partySize: reservation.partySize,
            datetime: reservation.datetime,
            status: reservation.status,
            tableId: reservation.tableId,
        },
    });

    return reservation;
};
