import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";
import type { PaginatedRestaurantMembers } from "./restaurant-member.dto";

/**
 * Use Case: Listar todos os membros de um restaurante
 */
export const listRestaurantMembersUseCase = async (
	restaurantId: string,
): Promise<RestaurantMember[]> => {
	return await RestaurantMemberRepository.findByRestaurantId(restaurantId);
};

/**
 * Use Case: Listar membros com paginação
 */
export const listRestaurantMembersPaginatedUseCase = async (
	restaurantId: string,
	page = 1,
	limit = 10,
): Promise<PaginatedRestaurantMembers> => {
	const offset = (page - 1) * limit;

	const [members, total] = await Promise.all([
		RestaurantMemberRepository.findByRestaurantIdPaginated(
			restaurantId,
			limit,
			offset,
		),
		RestaurantMemberRepository.countByRestaurantId(restaurantId),
	]);

	const totalPages = Math.ceil(total / limit);

	return {
		data: members.map((member) => ({
			id: member.id,
			restaurantId: member.restaurantId,
			userId: member.userId,
			role: member.role,
			permissions: member.permissions,
			isActive: member.isActive,
			createdAt: member.createdAt.toISOString(),
		})),
		meta: {
			total,
			page,
			limit,
			totalPages,
		},
	};
};

/**
 * Lista membros filtrados por role específico
 */
export const listRestaurantMembersByRoleUseCase = async (
	restaurantId: string,
	role: string,
): Promise<RestaurantMember[]> => {
	return await RestaurantMemberRepository.findByRestaurantIdAndRole(
		restaurantId,
		role,
	);
};
