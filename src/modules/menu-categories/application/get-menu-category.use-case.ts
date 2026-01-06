import type { SessionAuthObject } from "elysia-clerk";
import { MenuCategoryRepository } from "@/modules/menu-categories/infra/menu-category.repository";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import type { MenuCategory } from "../domain/menu-category.entity";

/**
 * Use case para buscar uma categoria de menu por ID
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa e buscar restaurante
 * 2. Buscar categoria por ID
 * 3. Validar que a categoria pertence ao restaurante ativo
 *
 * Regras de negócio:
 * - Categoria deve pertencer ao restaurante ativo
 * - Apenas membros do restaurante podem visualizar
 *
 * @param authContext Contexto de autenticação com orgId
 * @param categoryId ID da categoria
 * @returns Promise<MenuCategory> Categoria encontrada
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante ou categoria não for encontrada
 */
export const getMenuCategoryUseCase = async (
    authContext: SessionAuthObject,
    categoryId: string,
): Promise<MenuCategory> => {
    // Validar organização ativa e buscar restaurante
    const restaurant = await getActiveRestaurant(authContext);

    // Buscar categoria
    const category = await MenuCategoryRepository.findById(categoryId);

    if (!category) {
        throw new NotFoundError("Menu Category");
    }

    // Validar que categoria pertence ao restaurante
    if (category.restaurantId !== restaurant.id) {
        throw new NotFoundError("Menu Category");
    }

    return category;
};
