import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";
import type { UpdateTableInput } from "./table.dto";

/**
 * Use case para atualizar uma mesa
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Verificar se mesa existe e pertence ao restaurante
 * 3. Verificar permissão granular para atualizar mesas
 * 4. Se mudando o número, validar que não está em uso
 * 5. Atualizar a mesa no banco de dados
 *
 * Regras de negócio:
 * - Mesa deve pertencer ao restaurante ativo
 * - Número da mesa deve continuar único por restaurante
 * - Não pode alterar restaurantId
 * - updatedAt é atualizado automaticamente
 *
 * @param authContext Contexto de autenticação com orgId
 * @param tableId ID da mesa a ser atualizada
 * @param data Dados a serem atualizados
 * @returns Promise<Table> Mesa atualizada
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante ou mesa não for encontrada
 * @throws Error se número da mesa já existir
 */
export const updateTableUseCase = async (
	authContext: SessionAuthObject,
	tableId: string,
	data: UpdateTableInput,
): Promise<Table> => {
	// Validar organização ativa e buscar restaurante
	const restaurant = await getActiveRestaurant(authContext);

	// Verificar se mesa existe e pertence ao restaurante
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

	// Se está mudando o número, verificar se não está em uso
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

	// Registrar auditoria de atualização
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: authContext.userId,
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
