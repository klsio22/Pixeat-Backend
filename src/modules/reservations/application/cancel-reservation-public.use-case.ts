import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import type { Reservation } from "../domain/reservation.entity";
import { ReservationRepository } from "../infra/reservation.repository";
import type { CancelReservationPublicInput } from "./reservation.dto";

/**
 * Use Case: Cancel Reservation (Public)
 *
 * Responsibilities:
 * 1. Fetch reservation by confirmation code
 * 2. Verify email matches (security check)
 * 3. Verify reservation can be cancelled (status validation)
 * 4. Update status to "cancelled"
 * 5. Set cancelledAt timestamp
 * 6. Log audit event
 *
 * Business rules:
 * - No authentication required (uses confirmation code)
 * - Email must match reservation's customerInfo.email or customer.email
 * - Can only cancel if status is "pending" or "confirmed"
 * - Cannot cancel if already seated, completed, or cancelled
 *
 * @param confirmationCode Unique confirmation code
 * @param data Cancellation data with email verification
 * @returns Promise<Reservation> Cancelled reservation
 * @throws NotFoundError if reservation not found
 * @throws Error if email doesn't match or status invalid
 */
export const cancelReservationPublicUseCase = async (
    confirmationCode: string,
    data: CancelReservationPublicInput,
): Promise<Reservation> => {
    // 1. Fetch reservation by confirmation code
    const reservation = await ReservationRepository.findByConfirmationCode(
        confirmationCode,
    );

    if (!reservation) {
        throw new NotFoundError("Reservation");
    }

    // 2. Verify email matches (security check)
    const reservationEmail = reservation.customerInfo?.email;
    if (!reservationEmail || reservationEmail.toLowerCase() !== data.email.toLowerCase()) {
        throw new Error(
            "Email does not match reservation records",
        );
    }

    // 3. Verify reservation can be cancelled
    if (!["pending", "confirmed"].includes(reservation.status)) {
        throw new Error(
            `Cannot cancel reservation with status "${reservation.status}"`,
        );
    }

    // 4. Update reservation
    const updated = await ReservationRepository.update(reservation.id, {
        status: "cancelled",
        cancelledAt: new Date(),
        cancellationReason: data.cancellationReason ?? "Cancelled by customer",
    });

    // 5. Register audit log
    await logAuditEvent({
        restaurantId: reservation.restaurantId,
        userId: reservation.customerId,
        action: "update",
        entityType: "reservations",
        entityId: reservation.id,
        changes: {
            before: { status: reservation.status },
            after: { status: "cancelled", cancellationReason: data.cancellationReason },
        },
    });

    return updated;
};
