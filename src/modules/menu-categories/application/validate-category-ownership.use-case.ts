import { NotFoundError } from "@/modules/shared/infra/errors";
import type { MenuCategory } from "../domain/menu-category.entity";
import { MenuCategoryRepository } from "../infra/menu-category.repository";

/**
 * Caso de Uso: Validar Propriedade de Categoria
 *
 * Responsabilidades:
 * 1. Verificar que categoria existe
 * 2. Validar que categoria pertence ao restaurante especificado
 *
 * Regras de negócio:
 * - Categoria deve existir no sistema
 * - Categoria deve pertencer ao restaurante especificado
 *
 * @param categoryId ID da categoria
 * @param restaurantId ID do restaurante
 * @returns Categoria validada
 * @throws NotFoundError se categoria não encontrada
 * @throws Error se categoria pertence a restaurante diferente
 */
export const validateCategoryOwnershipUseCase = async (
    categoryId: string,
    restaurantId: string,
): Promise<MenuCategory> => {
    const category = await MenuCategoryRepository.findById(categoryId);

    if (!category) {
        throw new NotFoundError("Menu category");
    }

    if (category.restaurantId !== restaurantId) {
        throw new Error("Categoria de menu não pertence a este restaurante");
    }

    return category;
};
