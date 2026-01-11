import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Use case para deletar uma categoria de menu (hard delete)
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Validar permissões (menuCategories.delete)
 * 3. Verificar se categoria existe e pertence ao restaurante
 * 4. Deletar categoria permanentemente do banco de dados
 *
 * Regras de negócio:
 * - Categoria deve pertencer ao restaurante ativo
 * - Hard delete: categoria é removida permanentemente
 * - Menu items relacionados terão categoryId = NULL (ON DELETE SET NULL)
 * - Dados são removidos do banco para economia de espaço
 *
 * @param authContext Contexto de autenticação com orgId
 * @param categoryId ID da categoria a ser deletada
 * @returns Promise<void>
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante ou categoria não for encontrada
 * @throws PermissionError se usuário não tiver permissão
 */
export const deleteMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    categoryId: string,
): Promise<void> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Validar permissões
    await requirePermission(
        authContext,
        restaurant.id,
        "menuCategories",
        "delete",
    );

    // Verificar se categoria existe e pertence ao restaurante
    const existingCategory = await MenuCategoryRepository.findById(categoryId);

    if (!existingCategory || existingCategory.restaurantId !== restaurant.id) {
        throw new NotFoundError("Menu Category");
    }

    // Capturar snapshot completo antes de deletar
    const { id: categoryIdSnapshot, name, description, displayOrder, isActive } = existingCategory;
    const categorySnapshot = { id: categoryIdSnapshot, name, description, displayOrder, isActive };

    // Deletar categoria permanentemente
    await MenuCategoryRepository.delete(categoryId);

    // Registrar auditoria de exclusão
    await logAuditEvent({
        restaurantId: restaurant.id,
        userId: authContext.userId,
        action: "delete",
        entityType: "menu_categories",
        entityId: categoryId,
        changes: categorySnapshot,
    });
};
