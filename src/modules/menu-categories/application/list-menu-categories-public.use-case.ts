import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import type {
    ListMenuCategoriesFilters,
    ListMenuCategoriesPagination,
    ListMenuCategoriesResult,
} from "./menu-category.dto";

/**
 * Use case para listar categorias de menu (Público)
 *
 * Responsabilidades:
 * 1. Listar categorias de um restaurante específico
 * 2. Sem autenticação - acesso público
 *
 * Regras de negócio:
 * - Categorias são informação pública de qualquer restaurante
 * - Ordenação por displayOrder (crescente) e nome
 * - Suporta paginação e filtros opcionais
 *
 * @param restaurantId ID do restaurante
 * @param pagination Parâmetros de paginação (page, limit)
 * @param filters Filtros opcionais (isActive, name)
 * @returns Promise<ListMenuCategoriesResult> Resultado paginado
 */
export const listMenuCategoriesPublicUseCase = async (
    restaurantId: string,
    pagination?: ListMenuCategoriesPagination,
    filters?: ListMenuCategoriesFilters,
): Promise<ListMenuCategoriesResult> => {
    // Aplicar valores padrão para paginação
    const page = pagination?.page ?? 1;
    const limit = Math.min(pagination?.limit ?? 10, 100);

    // Buscar categorias com paginação e filtros
    const [data, total] = await Promise.all([
        MenuCategoryRepository.findByRestaurantId(restaurantId, page, limit, filters),
        MenuCategoryRepository.count(restaurantId, filters),
    ]);

    // Retornar resultado paginado
    return {
        data,
        meta: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        },
    };
};
