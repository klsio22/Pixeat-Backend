import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";

/**
 * Filtros para listagem de mesas
 */
export interface ListTablesFilters {
	status?: Table["status"];
	zone?: string;
}

/**
 * Parâmetros de paginação
 */
export interface ListTablesPagination {
	page?: number;
	limit?: number;
}

/**
 * Resultado paginado de mesas
 */
export interface ListTablesResult {
	data: Table[];
	meta: {
		total: number;
		page: number;
		limit: number;
		totalPages: number;
	};
}

/**
 * Use case para listar mesas de um restaurante com paginação e filtros
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Aplicar paginação (padrão: página 1, limite 10)
 * 3. Aplicar filtros opcionais (status, zone)
 * 4. Retornar resultado paginado com metadados
 *
 * Regras de negócio:
 * - Apenas membros do restaurante podem listar mesas
 * - Apenas mesas ativas (isActive = true) são retornadas
 * - Ordenação por número da mesa (crescente)
 * - Limite máximo de 100 registros por página
 *
 * @param authContext Contexto de autenticação com orgId
 * @param pagination Parâmetros de paginação (page, limit)
 * @param filters Filtros opcionais (status, zone)
 * @returns Promise<GetTablesResult> Resultado paginado
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante não for encontrado
 */
export const listTablesUseCase = async (
	authContext: SessionAuthObject,
	pagination?: ListTablesPagination,
	filters?: ListTablesFilters,
): Promise<ListTablesResult> => {
	// Validar organização ativa e buscar restaurante
	const restaurant = await getActiveRestaurant(authContext);

	// Configurar paginação com valores padrão
	const page = pagination?.page ?? 1;
	const limit = Math.min(pagination?.limit ?? 10, 100); // Máximo 100 por página
	const offset = (page - 1) * limit;

	// Preparar filtros
	const tableFilters: {
		status?: Table["status"];
		zone?: string;
	} = {};

	if (filters?.status) {
		tableFilters.status = filters.status;
	}

	if (filters?.zone) {
		tableFilters.zone = filters.zone;
	}

	// Buscar mesas e contagem total em paralelo
	const [tables, total] = await Promise.all([
		TableRepository.findByRestaurantIdPaginated(
			restaurant.id,
			limit,
			offset,
			tableFilters,
		),
		TableRepository.countByRestaurantId(restaurant.id, tableFilters),
	]);

	// Calcular metadados de paginação
	const totalPages = Math.ceil(total / limit);

	return {
		data: tables,
		meta: {
			total,
			page,
			limit,
			totalPages,
		},
	};
};
