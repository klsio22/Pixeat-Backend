import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Caso de Uso: Obter Item de Menu (Staff)
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Buscar item de menu por ID
 * 3. Verificar que item de menu pertence ao restaurante
 *
 * Regras de negócio:
 * - Usuários só podem visualizar itens de menu do próprio restaurante
 *
 * @param authContext Contexto de autenticação
 * @param id ID do item de menu
 * @returns Detalhes do item de menu
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 * @throws NotFoundError se item de menu não encontrado
 * @throws Error se item de menu pertence a restaurante diferente
 */
export const getMenuItemUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<MenuItem> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Buscar item de menu
    const menuItem = await MenuItemRepository.findById(id);
    if (!menuItem) {
        throw new NotFoundError("Menu item");
    }

    // 3. Verificar propriedade
    if (menuItem.restaurantId !== restaurant.id) {
        throw new Error("Item de menu não pertence a este restaurante");
    }

    return menuItem;
};
