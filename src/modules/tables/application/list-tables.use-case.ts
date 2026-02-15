import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { TableRepository } from "@/modules/tables/infra/table.repository";
import type { Table } from "../domain/table.entity";

/**
 * Filters for table listing
 */
export interface ListTablesFilters {
	status?: Table["status"];
	zone?: string;
}

/**
 * Pagination parameters
 */
export interface ListTablesPagination {
	page?: number;
	limit?: number;
}

/**
 * Paginated table result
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
 * Use case to list restaurant tables with pagination and filters
 *
 * This use case is responsible for:
 * 1. Validate active organization and fetch restaurant
 * 2. Apply pagination (default: page 1, limit 10)
 * 3. Apply optional filters (status, zone)
 * 4. Return paginated result with metadata
 *
 * Business rules:
 * - Only restaurant members can list tables
 * - Only active tables (isActive = true) are returned
 * - Sorting by table number (ascending)
 * - Maximum limit of 100 records per page
 *
 * @param authContext Authentication context with orgId
 * @param pagination Pagination parameters (page, limit)
 * @param filters Optional filters (status, zone)
 * @returns Promise<GetTablesResult> Paginated result
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant not found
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
