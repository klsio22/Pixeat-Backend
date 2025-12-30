import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";

/**
 * Use case para buscar uma mesa específica
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Buscar mesa por ID validando que pertence ao restaurante
 * 3. Retornar mesa encontrada
 *
 * Regras de negócio:
 * - Mesa deve pertencer ao restaurante ativo
 * - Apenas membros do restaurante podem visualizar mesas
 * - Apenas mesas ativas são retornadas
 *
 * @param authContext Contexto de autenticação com orgId
 * @param tableId ID da mesa a ser buscada
 * @returns Promise<Table> Mesa encontrada
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante ou mesa não for encontrada
 */
export const getTableByIdUseCase = async (
	authContext: SessionAuthObject,
	tableId: string,
): Promise<Table> => {
	// Validar organização ativa e buscar restaurante
	const restaurant = await getActiveRestaurant(authContext);

	// Buscar mesa específica validando que pertence ao restaurante
	const table = await TableRepository.findByIdAndRestaurantId(
		tableId,
		restaurant.id,
	);

	if (!table) {
		throw new NotFoundError("Table");
	}

	return table;
};
