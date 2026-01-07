import type { SessionAuthObject } from "elysia-clerk";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import { MenuItemRepository } from "../infra/menu-item.repository";

/**
 * Caso de Uso: Excluir Item de Menu
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Verificar permissão "menuItems.delete"
 * 3. Verificar que item de menu existe e pertence ao restaurante
 * 4. Excluir permanentemente o item de menu
 *
 * Regras de negócio:
 * - Apenas usuários autorizados podem excluir itens de menu
 * - Exclusão permanente (hard delete) - sem soft delete
 * - Itens de pedido relacionados preservarão dados históricos (não são afetados)
 *
 * @param authContext Contexto de autenticação
 * @param id ID do item de menu
 * @returns Status de sucesso
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 * @throws PermissionError se usuário não tem permissão "menuItems.delete"
 * @throws NotFoundError se item de menu não encontrado
 * @throws Error se item de menu pertence a restaurante diferente
 */
export const deleteMenuItemUseCase = async (
    authContext: SessionAuthObject,
    id: string,
): Promise<boolean> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Verificar permissões
    await requirePermission(authContext, restaurant.id, "menuItems", "delete");

    // 3. Verificar que item de menu existe e pertence ao restaurante
    const existing = await MenuItemRepository.findById(id);
    if (!existing) {
        throw new NotFoundError("Menu item");
    }
    if (existing.restaurantId !== restaurant.id) {
        throw new Error("Item de menu não pertence a este restaurante");
    }

    // 4. Exclusão permanente
    return await MenuItemRepository.delete(id);
};
