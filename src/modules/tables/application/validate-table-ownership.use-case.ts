import { NotFoundError } from "@/modules/shared/infra/errors";
import type { Table } from "../domain/table.entity";
import { TableRepository } from "../infra/table.repository";

/**
 * Validate Table Ownership Use Case
 *
 * Helper use case for cross-module validation.
 * Verifies that a table exists and belongs to a specific restaurant.
 *
 * @param tableId Table ID
 * @param restaurantId Restaurant ID
 * @returns Table if valid
 * @throws NotFoundError if table doesn't exist
 * @throws Error if table doesn't belong to restaurant
 */
export const validateTableOwnershipUseCase = async (
    tableId: string,
    restaurantId: string,
): Promise<Table> => {
    const table = await TableRepository.findById(tableId);

    if (!table) {
        throw new NotFoundError("Table");
    }

    if (table.restaurantId !== restaurantId) {
        throw new Error("Table does not belong to this restaurant");
    }

    return table;
};
