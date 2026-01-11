import type { SessionAuthObject } from "elysia-clerk";
import { validateCategoryOwnershipUseCase } from "@/modules/menu-categories/application";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";
import type { UpdateMenuItemInput } from "./menu-item.dto";

/**
 * Caso de Uso: Atualizar Item de Menu
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Verificar permissão "menuItems.update"
 * 3. Verificar que item de menu existe e pertence ao restaurante
 * 4. Se categoryId fornecido, validar categoria
 * 5. Atualizar item de menu
 *
 * Regras de negócio:
 * - Apenas usuários autorizados podem atualizar itens de menu
 * - Se categoryId é atualizado, nova categoria deve existir e pertencer ao mesmo restaurante
 * - Pode definir categoryId como null para remover categoria
 *
 * @param authContext Contexto de autenticação
 * @param id ID do item de menu
 * @param data Dados de atualização (todos campos opcionais)
 * @returns Item de menu atualizado
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 * @throws PermissionError se usuário não tem permissão "menuItems.update"
 * @throws NotFoundError se item de menu não encontrado
 * @throws NotFoundError se nova categoria não encontrada
 * @throws Error se item de menu ou categoria pertence a restaurante diferente
 */
export const updateMenuItemUseCase = async (
    authContext: SessionAuthObject,
    id: string,
    data: UpdateMenuItemInput,
): Promise<MenuItem> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Verificar permissões
    await requirePermission(authContext, restaurant.id, "menuItems", "update");

    // 3. Verificar que item de menu existe e pertence ao restaurante
    const existing = await MenuItemRepository.findById(id);
    if (!existing) {
        throw new NotFoundError("Menu item");
    }
    if (existing.restaurantId !== restaurant.id) {
        throw new Error("Item de menu não pertence a este restaurante");
    }

    // Capturar estado anterior para auditoria
    const { name, priceInCents, categoryId, isAvailable, isFeatured, displayOrder } = existing;
    const beforeState = { name, priceInCents, categoryId, isAvailable, isFeatured, displayOrder };

    // 4. Se categoryId está sendo atualizado, validar categoria
    if (data.categoryId !== undefined && data.categoryId !== null) {
        await validateCategoryOwnershipUseCase(data.categoryId, restaurant.id);
    }

    // 5. Converter preço de reais para centavos (se fornecido) e atualizar item de menu
    const updateData: Partial<Omit<MenuItem, 'id' | 'restaurantId' | 'createdAt' | 'updatedAt'>> & { price?: number } = { ...data };
    if (data.price !== undefined) {
        updateData.priceInCents = Math.round(data.price * 100);
        delete updateData.price;
    }

    const updated = await MenuItemRepository.update(id, updateData);

    // Registrar auditoria de atualização
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "update",
        entityType: "menu_items",
        entityId: id,
        changes: {
            before: beforeState,
            after: updateData,
        },
    });

    return updated;
};
