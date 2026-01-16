import { NotFoundError } from "@/modules/shared/infra/errors";
import { TableRepository } from "../infra/table.repository";

/**
 * Use Case: Check Table Capacity
 *
 * Validates if a specific table has sufficient capacity for a given party size.
 *
 * Responsibilities:
 * 1. Fetch table by ID
 * 2. Validate table exists and belongs to restaurant
 * 3. Check if capacity >= party size
 *
 * @param tableId Table UUID
 * @param restaurantId Restaurant UUID (ownership validation)
 * @param partySize Number of guests
 * @returns Promise<boolean> True if table has sufficient capacity
 * @throws NotFoundError if table not found
 */
export const checkTableCapacityUseCase = async (
    tableId: string,
    restaurantId: string,
    partySize: number,
): Promise<boolean> => {
    const table = await TableRepository.findById(tableId);

    if (!table) {
        throw new NotFoundError("Table");
    }

    if (table.restaurantId !== restaurantId) {
        throw new Error("Table does not belong to this restaurant");
    }

    return table.capacity >= partySize;
};
