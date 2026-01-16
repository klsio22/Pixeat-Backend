import type { Reservation, ReservationStatus } from "./reservation.entity";

/**
 * Reservation Repository Interface
 *
 * Defines contract for reservation data operations.
 * Infrastructure layer implements this with Drizzle ORM.
 */
export interface IReservationRepository {
    /**
     * Find reservation by ID
     */
    findById(id: string): Promise<Reservation | null>;

    /**
     * Find reservation by confirmation code
     */
    findByConfirmationCode(code: string): Promise<Reservation | null>;

    /**
     * Find reservation by ID validating restaurant ownership
     */
    findByIdAndRestaurantId(
        id: string,
        restaurantId: string,
    ): Promise<Reservation | null>;

    /**
     * List reservations with pagination and filters
     */
    listByRestaurant(
        restaurantId: string,
        pagination: { page: number; limit: number },
        filters?: {
            status?: ReservationStatus;
            dateFrom?: Date;
            dateTo?: Date;
            tableId?: string;
            customerId?: string;
        },
    ): Promise<Reservation[]>;

    /**
     * Count total reservations for pagination
     */
    countByRestaurant(
        restaurantId: string,
        filters?: {
            status?: ReservationStatus;
            dateFrom?: Date;
            dateTo?: Date;
            tableId?: string;
            customerId?: string;
        },
    ): Promise<number>;

    /**
     * Check table availability for datetime
     * Returns true if table is available (no conflicting reservations)
     */
    checkAvailability(
        restaurantId: string,
        datetime: Date,
        partySize: number,
        tableId?: string,
        excludeReservationId?: string,
    ): Promise<boolean>;

    /**
     * Create new reservation
     */
    create(data: Omit<Reservation, "id" | "createdAt" | "updatedAt">): Promise<Reservation>;

    /**
     * Update reservation
     */
    update(id: string, data: Partial<Reservation>): Promise<Reservation>;

    /**
     * Delete reservation (hard delete)
     */
    delete(id: string): Promise<boolean>;
}
