import type { RestaurantMember } from "./restaurant-member.entity";

/**
 * Interface do repositório de RestaurantMembers
 * Define os contratos que a camada de infraestrutura deve implementar
 */
export interface IRestaurantMemberRepository {
	/**
	 * Busca um membership por ID
	 */
	findById(id: string): Promise<RestaurantMember | null>;

	/**
	 * Busca um membership específico por restaurante e usuário
	 */
	findByRestaurantAndUser(
		restaurantId: string,
		userId: string,
	): Promise<RestaurantMember | null>;

	/**
	 * Lista todos os memberships de um usuário
	 */
	findByUserId(userId: string): Promise<RestaurantMember[]>;

	/**
	 * Lista todos os membros de um restaurante
	 */
	findByRestaurantId(restaurantId: string): Promise<RestaurantMember[]>;

	/**
	 * Lista membros de um restaurante filtrados por role
	 */
	findByRestaurantIdAndRole(
		restaurantId: string,
		role: string,
	): Promise<RestaurantMember[]>;

	/**
	 * Verifica se um usuário é membro de um restaurante
	 */
	isUserMember(restaurantId: string, userId: string): Promise<boolean>;

	/**
	 * Obtém o role de um usuário em um restaurante
	 */
	getUserRole(restaurantId: string, userId: string): Promise<string | null>;

	/**
	 * Cria um novo membership
	 */
	create(
		data: Omit<RestaurantMember, "id" | "createdAt" | "updatedAt">,
	): Promise<RestaurantMember>;

	/**
	 * Atualiza um membership existente
	 */
	update(
		id: string,
		data: Partial<RestaurantMember>,
	): Promise<RestaurantMember | null>;

	/**
	 * Remove um membership (soft delete via isActive)
	 */
	delete(id: string): Promise<boolean>;
}
