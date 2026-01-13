import type { SessionAuthObject } from "elysia-clerk";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import type { ListMenuItemsFilters } from "../domain/menu-item.repository";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Caso de Uso: Listar Itens de Menu (Staff)
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Buscar itens de menu paginados com filtros opcionais
 *
 * Regras de negócio:
 * - Usuários só podem listar itens de menu do próprio restaurante
 * - Suporta paginação (padrão: page=1, limit=10)
 * - Suporta filtros: categoryId, isAvailable, isFeatured, isActive, name (busca parcial), minPrice, maxPrice
 *
 * @param authContext Contexto de autenticação
 * @param pagination Configurações de paginação (page, limit)
 * @param filters Filtros opcionais
 * @returns Itens de menu paginados com metadados
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 */
export const listMenuItemsUseCase = async (
    authContext: SessionAuthObject,
    pagination: { page: number; limit: number },
    filters?: ListMenuItemsFilters,
): Promise<{
    data: MenuItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Listar itens de menu com paginação e filtros
    return await MenuItemRepository.findByRestaurantId(
        restaurant.id,
        pagination,
        filters,
    );
};
