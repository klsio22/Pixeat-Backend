import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";

/**
 * Use case para deletar uma mesa (soft delete)
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Verificar se mesa existe e pertence ao restaurante
 * 3. Deletar mesa (soft delete - marca isActive como false)
 *
 * Regras de negócio:
 * - Mesa deve pertencer ao restaurante ativo
 * - Soft delete: mesa não é removida fisicamente
 * - isActive é marcado como false
 * - Dados históricos são preservados
 * - updatedAt é atualizado automaticamente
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

	// Deletar mesa (soft delete)
	await TableRepository.delete(tableId);
};
