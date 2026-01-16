import { NotFoundError } from "@/modules/shared/infra/errors";
import type { Reservation } from "../domain/reservation.entity";
import { ReservationRepository } from "../infra/reservation.repository";

/**
 * Use Case: Validate Reservation Ownership
 *
 * Responsibilities:
 * 1. Verify that reservation exists
 * 2. Validate that reservation belongs to specified restaurant
 *
 * Business rules:
 * - Reservation must exist in system
 * - Reservation must belong to specified restaurant
 * - Used by other modules for cross-entity validation
 *
 * @param reservationId Reservation ID
 * @param restaurantId Restaurant ID
 * @returns Validated reservation
 * @throws NotFoundError if reservation not found
 * @throws Error if reservation belongs to different restaurant
 */
export const validateReservationOwnershipUseCase = async (
    reservationId: string,
    restaurantId: string,
): Promise<Reservation> => {
    const reservation = await ReservationRepository.findById(reservationId);

    if (!reservation) {
        throw new NotFoundError("Reservation");
    }

    if (reservation.restaurantId !== restaurantId) {
        throw new Error("Reservation does not belong to this restaurant");
    }

    return reservation;
};
