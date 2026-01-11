import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";

/**
 * Use case para deletar uma mesa (hard delete)
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Verificar se mesa existe e pertence ao restaurante
 * 3. Verificar permissão granular para deletar mesas
 * 4. Deletar mesa permanentemente do banco de dados
 *
 * Regras de negócio:
 * - Mesa deve pertencer ao restaurante ativo
 * - Hard delete: mesa é removida permanentemente
 * - Dados são removidos do banco para economia de espaço
 *
 * @param authContext Contexto de autenticação com orgId
 * @param tableId ID da mesa a ser deletada
 * @returns Promise<void>
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante ou mesa não for encontrada
 */
export const deleteTableUseCase = async (
	authContext: SessionAuthObject,
	tableId: string,
): Promise<void> => {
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

	// Verificar permissão para deletar mesas
	await requirePermission(authContext, restaurant.id, "tables", "delete");

	// Capturar snapshot completo antes de deletar
	const { id: tableIdSnapshot, number, capacity, status, location, isActive } = existingTable;
	const tableSnapshot = { id: tableIdSnapshot, number, capacity, status, location, isActive };

	// Deletar mesa permanentemente
	await TableRepository.delete(tableId);

	// Registrar auditoria de exclusão
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: authContext.userId,
		action: "delete",
		entityType: "tables",
		entityId: tableId,
		changes: tableSnapshot,
	});
};
