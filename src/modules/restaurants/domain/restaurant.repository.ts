import type { Restaurant } from "./restaurant.entity";

/**
 * Interface do repositório de Restaurants
 * Define os contratos que a camada de infraestrutura deve implementar
 */
export interface IRestaurantRepository {
	/**
	 * Busca um restaurante por ID
	 */
	findById(id: string): Promise<Restaurant | null>;

	/**
	 * Busca um restaurante por Clerk Organization ID
	 */
	findByClerkOrgId(clerkOrgId: string): Promise<Restaurant | null>;

	/**
	 * Busca um restaurante por slug
	 */
	findBySlug(slug: string): Promise<Restaurant | null>;

	/**
	 * Lista todos os restaurantes que um usuário possui (como owner)
	 */
	findByOwnerId(ownerId: string): Promise<Restaurant[]>;

	/**
	 * Lista todos os restaurantes (com paginação)
	 */
	findAll(limit?: number, offset?: number): Promise<Restaurant[]>;

	/**
	 * Cria um novo restaurante
	 */
	create(
		data: Omit<Restaurant, "id" | "createdAt" | "updatedAt">,
	): Promise<Restaurant>;

	/**
	 * Atualiza um restaurante existente
	 */
	update(id: string, data: Partial<Restaurant>): Promise<Restaurant | null>;

	/**
	 * Remove um restaurante (soft delete via isActive)
	 */
	delete(id: string): Promise<boolean>;
}
