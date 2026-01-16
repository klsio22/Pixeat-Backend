import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { Reservation } from "../domain/reservation.entity";
import { validateReservationOwnershipUseCase } from "./validate-reservation-ownership.use-case";

/**
 * Use Case: Get Reservation (Staff)
 *
 * Responsibilities:
 * 1. Validate authentication and active restaurant
 * 2. Fetch reservation by ID
 * 3. Validate that reservation belongs to restaurant
 *
 * Business rules:
 * - Only restaurant staff can view reservations
 * - Reservation must belong to active restaurant
 *
 * @param authContext Authentication context
 * @param id Reservation ID
 * @returns Promise<Reservation> Reservation details
 * @throws AuthenticationError if not authenticated
 * @throws OrganizationError if no active restaurant
 * @throws NotFoundError if reservation not found
 * @throws Error if reservation belongs to different restaurant
 */
export const getReservationUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<Reservation> => {
    // 1. Validate active restaurant
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Fetch reservation validating ownership
    const reservation = await validateReservationOwnershipUseCase(
        id,
        restaurant.id,
    );

    return reservation;
};
