import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuCategory } from "../domain/menu-category.entity";
import type { UpdateMenuCategoryInput } from "./menu-category.dto";

/**
 * Use case para atualizar uma categoria de menu
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Validar permissões (menuCategories.update)
 * 3. Verificar se categoria existe e pertence ao restaurante
 * 4. Se mudando o nome, validar que não está em uso
 * 5. Atualizar a categoria no banco de dados
 *
 * Regras de negócio:
 * - Categoria deve pertencer ao restaurante ativo
 * - Nome da categoria deve continuar único por restaurante
 * - Não pode alterar restaurantId
 * - updatedAt é atualizado automaticamente
 * - Suporta atualização de displayOrder para reordenação
 *
 * @param authContext Contexto de autenticação com orgId
 * @param categoryId ID da categoria a ser atualizada
 * @param data Dados a serem atualizados
 * @returns Promise<MenuCategory> Categoria atualizada
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante ou categoria não for encontrada
 * @throws PermissionError se usuário não tiver permissão
 * @throws Error se nome da categoria já existir
 */
export const updateMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    categoryId: string,
    data: UpdateMenuCategoryInput,
): Promise<MenuCategory> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Validar permissões
    await requirePermission(
        authContext,
        restaurant.id,
        "menuCategories",
        "update",
    );

    // Verificar se categoria existe e pertence ao restaurante
    const existingCategory = await MenuCategoryRepository.findById(categoryId);

    if (!existingCategory || existingCategory.restaurantId !== restaurant.id) {
        throw new NotFoundError("Menu Category");
    }

    // Capturar estado anterior para auditoria
    const { name, description, displayOrder, isActive } = existingCategory;
    const beforeState = { name, description, displayOrder, isActive };

    // Se está mudando o nome, verificar se não está em uso
    if (data.name && data.name !== existingCategory.name) {
        const categoryWithName = await MenuCategoryRepository.findByName(
            restaurant.id,
            data.name,
        );

        if (categoryWithName && categoryWithName.id !== categoryId) {
            throw new Error(
                `Category with name "${data.name}" already exists in this restaurant`,
            );
        }
    }

    // Atualizar categoria
    const updatedCategory = await MenuCategoryRepository.update(categoryId, data);

    // Registrar auditoria de atualização
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "update",
        entityType: "menu_categories",
        entityId: categoryId,
        changes: {
            before: beforeState,
            after: data,
        },
    });

    return updatedCategory;
};
