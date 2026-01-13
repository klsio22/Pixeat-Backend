import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { NotFoundError } from "@/modules/shared/infra/errors";
import type { MenuCategory } from "../domain/menu-category.entity";

/**
 * Use case para obter categoria de menu (Público)
 *
 * Responsabilidades:
 * 1. Buscar categoria por ID
 * 2. Sem autenticação - acesso público
 *
 * Regras de negócio:
 * - Categorias são informação pública de qualquer restaurante
 *
 * @param id ID da categoria
 * @returns Promise<MenuCategory> Categoria encontrada
 * @throws NotFoundError se categoria não encontrada
 */
export const getMenuCategoryPublicUseCase = async (
    id: string,
): Promise<MenuCategory> => {
    const category = await MenuCategoryRepository.findById(id);

    if (!category) {
        throw new NotFoundError("Menu category");
    }

    return category;
};
