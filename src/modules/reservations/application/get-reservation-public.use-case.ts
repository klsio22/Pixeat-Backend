import { NotFoundError } from "@/modules/shared/infra/errors";
import type { Reservation } from "../domain/reservation.entity";
import { ReservationRepository } from "../infra/reservation.repository";

/**
 * Use Case: Get Reservation (Public)
 *
 * Responsibilities:
 * 1. Fetch reservation by confirmation code
 * 2. Return reservation details (public access)
 *
 * Business rules:
 * - No authentication required
 * - Uses confirmation code instead of UUID
 * - Returns public-safe information
 *
 * @param confirmationCode Unique confirmation code
 * @returns Promise<Reservation> Reservation details
 * @throws NotFoundError if reservation not found
 */
export const getReservationPublicUseCase = async (
    confirmationCode: string,
): Promise<Reservation> => {
    const reservation = await ReservationRepository.findByConfirmationCode(
        confirmationCode,
    );

    if (!reservation) {
        throw new NotFoundError("Reservation");
    }

    return reservation;
};
