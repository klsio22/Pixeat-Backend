import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";

/**
 * Use case to delete a table (hard delete)
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Check if table exists and belongs to restaurant
 * 3. Check granular permission to delete tables
 * 4. Delete table permanently from database
 *
 * Business rules:
 * - Table must belong to active restaurant
 * - Hard delete: table is permanently removed
 * - Data is removed from database to save space
 *
 * @param authContext Authentication context with orgId
 * @param tableId ID of table to be deleted
 * @returns Promise<void>
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant or table not found
 */
export const deleteTableUseCase = async (
	authContext: SessionAuthObject,
	tableId: string,
): Promise<void> => {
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

	// Verificar permissão para deletar mesas
	await requirePermission(authContext, restaurant.id, "tables", "delete");

	// Capturar snapshot completo antes de deletar
	const {
		id: tableIdSnapshot,
		number,
		capacity,
		status,
		location,
		isActive,
	} = existingTable;
	const tableSnapshot = {
		id: tableIdSnapshot,
		number,
		capacity,
		status,
		location,
		isActive,
	};

	// Deletar mesa permanentemente
	await TableRepository.delete(tableId);

	// Register deletion audit log
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
		action: "delete",
		entityType: "tables",
		entityId: tableId,
		changes: tableSnapshot,
	});
};
