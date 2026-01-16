import { TableRepository } from "../infra/table.repository";
import type { Table } from "../domain/table.entity";

/**
 * Use Case: Find Available Tables
 *
 * Returns all active tables in a restaurant that have sufficient capacity
 * for the specified party size.
 *
 * Responsibilities:
 * 1. Query tables by restaurant
 * 2. Filter by isActive = true
 * 3. Filter by capacity >= partySize
 *
 * Business rules:
 * - Only returns active tables
 * - Tables must have capacity greater than or equal to party size
 *
 * @param restaurantId Restaurant UUID
 * @param partySize Number of guests
 * @returns Promise<Table[]> List of suitable tables
 */
export const findAvailableTablesUseCase = async (
    restaurantId: string,
    partySize: number,
): Promise<Table[]> => {
    // Query all tables with high limit (we filter in memory for simplicity)
    const allTables = await TableRepository.findByRestaurantIdPaginated(
        restaurantId,
        1000,
        0,
    );

    return allTables.filter(
        (table: Table) => table.isActive && table.capacity >= partySize,
    );
};
