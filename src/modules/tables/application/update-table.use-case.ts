import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";
import type { UpdateTableInput } from "./table.dto";

/**
 * Use case to update a table
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Check if table exists and belongs to restaurant
 * 3. Check granular permission to update tables
 * 4. If changing number, validate it's not in use
 * 5. Update table in database
 *
 * Business rules:
 * - Table must belong to active restaurant
 * - Table number must remain unique per restaurant
 * - Cannot change restaurantId
 * - updatedAt is automatically updated
 *
 * @param authContext Authentication context with orgId
 * @param tableId ID of table to be updated
 * @param data Data to be updated
 * @returns Promise<Table> Updated table
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant or table not found
 * @throws Error if table number already exists
 */
export const updateTableUseCase = async (
	authContext: SessionAuthObject,
	tableId: string,
	data: UpdateTableInput,
): Promise<Table> => {
	// Validar organização ativa e buscar restaurante
	const restaurant = await getActiveRestaurant(authContext);

	// Check if table exists and belongs to restaurant
	const existingTable = await TableRepository.findByIdAndRestaurantId(
		tableId,
		restaurant.id,
	);

	if (!existingTable) {
		throw new NotFoundError("Table");
	}

	// Capturar estado anterior para auditoria
	const { number, capacity, status, location, isActive } = existingTable;
	const beforeState = { number, capacity, status, location, isActive };

	// Verificar permissão para atualizar mesas
	await requirePermission(authContext, restaurant.id, "tables", "update");

	// If changing number, check if not in use
	if (data.number && data.number !== existingTable.number) {
		const tableWithNumber = await TableRepository.findByRestaurantAndNumber(
			restaurant.id,
			data.number,
		);

		if (tableWithNumber) {
			throw new Error(
				`Table number ${data.number} already exists in this restaurant`,
			);
		}
	}

	// Atualizar mesa
	const updatedTable = await TableRepository.update(tableId, data);

	// Register update audit log
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
		action: "update",
		entityType: "tables",
		entityId: tableId,
		changes: {
			before: beforeState,
			after: data,
		},
	});

	return updatedTable;
};
