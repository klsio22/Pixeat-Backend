import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type {
    ListMenuCategoriesFilters,
    ListMenuCategoriesPagination,
    ListMenuCategoriesResult,
} from "./menu-category.dto";

/**
 * Use case para listar categorias de menu com paginação e filtros
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Aplicar paginação (padrão: página 1, limite 10)
 * 3. Aplicar filtros opcionais (isActive, name)
 * 4. Retornar resultado paginado com metadados
 *
 * Regras de negócio:
 * - Apenas membros do restaurante podem listar categorias
 * - Ordenação por displayOrder (crescente) e nome
 * - Limite máximo de 100 registros por página
 * - Filtro name usa busca parcial case-insensitive (ILIKE)
 *
 * @param authContext Contexto de autenticação com orgId
 * @param pagination Parâmetros de paginação (page, limit)
 * @param filters Filtros opcionais (isActive, name)
 * @returns Promise<ListMenuCategoriesResult> Resultado paginado
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante não for encontrado
 */
export const listMenuCategoriesUseCase = async (
    authContext: SessionAuthObject,
    pagination?: ListMenuCategoriesPagination,
    filters?: ListMenuCategoriesFilters,
): Promise<ListMenuCategoriesResult> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Aplicar valores padrão para paginação
    const page = pagination?.page ?? 1;
    const limit = Math.min(pagination?.limit ?? 10, 100);

    // Buscar categorias com paginação e filtros
    const [data, total] = await Promise.all([
        MenuCategoryRepository.findByRestaurantId(
            restaurant.id,
            page,
            limit,
            filters,
        ),
        MenuCategoryRepository.count(restaurant.id, filters),
    ]);

    // Calcular total de páginas
    const totalPages = Math.ceil(total / limit);

    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages,
        },
    };
};
