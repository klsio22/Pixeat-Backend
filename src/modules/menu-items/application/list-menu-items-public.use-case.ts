import type { MenuItem } from "../domain/menu-item.entity";
import type { ListMenuItemsFilters } from "../domain/menu-item.repository";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Caso de Uso: Listar Itens de Menu (Público)
 *
 * Responsabilidades:
 * 1. Listar itens de menu de um restaurante específico
 * 2. Sem autenticação - acesso público
 *
 * Regras de negócio:
 * - Menu é informação pública de qualquer restaurante
 * - Suporta paginação (padrão: page=1, limit=10)
 * - Suporta filtros opcionais: categoryId, isAvailable, isFeatured, isActive, name, price range
 *
 * @param restaurantId ID do restaurante
 * @param pagination Configurações de paginação (page, limit)
 * @param filters Filtros opcionais
 * @returns Itens de menu paginados com metadados
 */
export const listMenuItemsPublicUseCase = async (
    restaurantId: string,
    pagination: { page: number; limit: number },
    filters?: ListMenuItemsFilters,
): Promise<{
    data: MenuItem[];
    meta: { total: number; page: number; limit: number; totalPages: number };
}> => {
    return await MenuItemRepository.findByRestaurantId(
        restaurantId,
        pagination,
        filters,
    );
};
