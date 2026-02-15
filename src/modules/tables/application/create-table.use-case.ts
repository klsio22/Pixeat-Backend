import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";
import type { CreateTableInput } from "./table.dto";

/**
 * Use case to create a new table
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant (via shared helper)
 * 2. Check granular permission to create tables
 * 3. Validate that table number is unique in restaurant
 * 4. Create table in database
 *
 * Business rules:
 * - Table number must be unique per restaurant (DB constraint)
 * - Minimum capacity of 1 person
 * - Default status is "available"
 * - Table is created as active (isActive = true)
 *
 * @param authContext Authentication context with orgId
 * @param data Table data to be created
 * @returns Promise<Table> Created table
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant not found
 * @throws Error if table number already exists
 */
export const createTableUseCase = async (
	authContext: SessionAuthObject,
	data: CreateTableInput,
): Promise<Table> => {
	// Validar organização ativa e buscar restaurante (helper compartilhado)
	const restaurant = await getActiveRestaurant(authContext);

	// Verificar permissão para criar mesas
	await requirePermission(authContext, restaurant.id, "tables", "create");

	// Check if table with this number already exists in restaurant
	const existingTable = await TableRepository.findByRestaurantAndNumber(
		restaurant.id,
		data.number,
	);

	if (existingTable) {
		throw new Error(
			`Table number ${data.number} already exists in this restaurant`,
		);
	}

	// Criar mesa
	const table = await TableRepository.create({
		restaurantId: restaurant.id,
		number: data.number,
		capacity: data.capacity,
		status: data.status ?? "available",
		location: data.location ?? null,
		isActive: true,
	});

	// Register creation audit log
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
		action: "create",
		entityType: "tables",
		entityId: table.id,
		changes: {
			number: table.number,
			capacity: table.capacity,
			status: table.status,
			location: table.location,
		},
	});

	return table;
};
