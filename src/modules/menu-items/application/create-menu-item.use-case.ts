import type { SessionAuthObject } from "elysia-clerk";
import { validateCategoryOwnershipUseCase } from "@/modules/menu-categories/application";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuItem } from "../domain/menu-item.entity";
import { MenuItemRepository } from "../infra/menu-item.repository";
import type { CreateMenuItemInput } from "./menu-item.dto";

/**
 * Caso de Uso: Criar Item de Menu
 *
 * Responsabilidades:
 * 1. Validar autenticação e restaurante ativo
 * 2. Verificar permissão "menuItems.create"
 * 3. Se categoryId fornecido, validar que a categoria existe e pertence ao restaurante
 * 4. Criar o item de menu
 *
 * Regras de negócio:
 * - Itens de menu devem pertencer a um restaurante
 * - Categoria é opcional, mas se fornecida, deve existir e pertencer ao mesmo restaurante
 * - Preço deve ser >= 0
 * - Nome deve ser único dentro do restaurante
 *
 * @param authContext Contexto de autenticação
 * @param data Dados de criação do item de menu
 * @returns Item de menu criado
 * @throws AuthenticationError se não autenticado
 * @throws OrganizationError se não há restaurante ativo
 * @throws PermissionError se usuário não tem permissão "menuItems.create"
 * @throws NotFoundError se categoria não encontrada
 * @throws Error se categoria pertence a restaurante diferente
 * @throws Error se item com mesmo nome já existe
 */
export const createMenuItemUseCase = async (
    authContext: SessionAuthObject,
    data: CreateMenuItemInput,
): Promise<MenuItem> => {
    // 1. Validar restaurante ativo
    const restaurant = await getActiveRestaurant(authContext);

    // 2. Verificar permissões
    await requirePermission(authContext, restaurant.id, "menuItems", "create");

    // 3. Se categoryId fornecido, validar que categoria existe e pertence ao restaurante
    if (data.categoryId) {
        await validateCategoryOwnershipUseCase(data.categoryId, restaurant.id);
    }

    // 4. Verificar se já existe item com o mesmo nome
    const existingItems = await MenuItemRepository.findByRestaurantId(
        restaurant.id,
        { page: 1, limit: 1 },
        { name: data.name },
    );

    if (existingItems.data.length > 0) {
        throw new Error(
            "Já existe um item de menu com este nome no seu restaurante",
        );
    }

    // 5. Converter preço de reais para centavos e criar item de menu
    const priceInCents = Math.round(data.price * 100);

    const menuItem = await MenuItemRepository.create({
        restaurantId: restaurant.id,
        priceInCents,
        categoryId: data.categoryId ?? null,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        imageThumbnailUrl: data.imageThumbnailUrl ?? null,
        options: data.options ?? null,
        allergens: data.allergens ?? null,
        tags: data.tags ?? null,
        isAvailable: data.isAvailable ?? true,
        isFeatured: data.isFeatured ?? false,
        displayOrder: data.displayOrder ?? null,
        isActive: true,
        name: data.name,
    });

    // Registrar auditoria de criação
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "create",
        entityType: "menu_items",
        entityId: menuItem.id,
        changes: {
            name: menuItem.name,
            priceInCents: menuItem.priceInCents,
            categoryId: menuItem.categoryId,
            isAvailable: menuItem.isAvailable,
            isFeatured: menuItem.isFeatured,
        },
    });

    return menuItem;
};
