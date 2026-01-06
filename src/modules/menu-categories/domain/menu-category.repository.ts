import type { MenuCategory } from "./menu-category.entity";

/**
 * Interface do repositório de Menu Categories
 * Define os contratos que a camada de infraestrutura deve implementar
 */
export interface IMenuCategoryRepository {
    /**
     * Busca uma categoria por ID
     */
    findById(id: string): Promise<MenuCategory | null>;

    /**
     * Lista categorias de um restaurante com paginação
     */
    findByRestaurantId(
        restaurantId: string,
        page: number,
        limit: number,
        filters?: {
            isActive?: boolean;
            name?: string;
        },
    ): Promise<MenuCategory[]>;

    /**
     * Busca categoria por nome (validação de unicidade)
     */
    findByName(
        restaurantId: string,
        name: string,
    ): Promise<MenuCategory | null>;

    /**
     * Conta total de categorias de um restaurante
     */
    count(
        restaurantId: string,
        filters?: {
            isActive?: boolean;
            name?: string;
        },
    ): Promise<number>;

    /**
     * Cria uma nova categoria
     */
    create(
        data: Omit<MenuCategory, "id" | "createdAt" | "updatedAt">,
    ): Promise<MenuCategory>;

    /**
     * Atualiza uma categoria existente
     */
    update(
        id: string,
        data: Partial<Omit<MenuCategory, "id" | "restaurantId" | "createdAt">>,
    ): Promise<MenuCategory>;

    /**
     * Atualiza a ordem de exibição de uma categoria
     */
    updateDisplayOrder(id: string, displayOrder: number): Promise<MenuCategory>;

    /**
     * Deleta uma categoria (hard delete - categoryId dos items será NULL)
     */
    delete(id: string): Promise<boolean>;
}
