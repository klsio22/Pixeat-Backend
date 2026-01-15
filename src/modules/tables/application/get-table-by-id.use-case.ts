import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";

/**
 * Use case to fetch a specific table
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Fetch table by ID validating it belongs to restaurant
 * 3. Return found table
 *
 * Business rules:
 * - Table must belong to active restaurant
 * - Only restaurant members can view tables
 * - Only active tables are returned
 *
 * @param authContext Authentication context with orgId
 * @param tableId ID of table to be fetched
 * @returns Promise<Table> Found table
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant or table not found
 */
export const getTableByIdUseCase = async (
	authContext: SessionAuthObject,
	tableId: string,
): Promise<Table> => {
	// Validar organização ativa e buscar restaurante
	const restaurant = await getActiveRestaurant(authContext);

	// Fetch specific table validating it belongs to restaurant
	const table = await TableRepository.findByIdAndRestaurantId(
		tableId,
		restaurant.id,
	);

	if (!table) {
		throw new NotFoundError("Table");
	}

	return table;
};
