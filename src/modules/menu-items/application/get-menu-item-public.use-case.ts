import { NotFoundError } from "@/modules/shared/infra/errors";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Caso de Uso: Obter Item de Menu (Público)
 *
 * Responsabilidades:
 * 1. Buscar item de menu por ID
 * 2. Sem autenticação - acesso público
 *
 * Regras de negócio:
 * - Menu é informação pública de qualquer restaurante
 *
 * @param id ID do item de menu
 * @returns Detalhes do item de menu
 * @throws NotFoundError se item não encontrado
 */
export const getMenuItemPublicUseCase = async (id: string): Promise<MenuItem> => {
    const menuItem = await MenuItemRepository.findById(id);

    if (!menuItem) {
        throw new NotFoundError("Menu item");
    }

    return menuItem;
};
