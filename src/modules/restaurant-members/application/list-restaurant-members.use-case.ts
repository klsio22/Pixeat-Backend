import { NotFoundError } from "@/modules/shared/infra/errors";
import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";
import type {
	ListMembersFilters,
	PaginatedRestaurantMembers,
} from "./restaurant-member.dto";

/**
 * Use Case: Listar todos os membros de um restaurante
 * Qualquer membro do restaurante pode visualizar outros membros
 */
export const listRestaurantMembersUseCase = async (
	restaurantId: string,
): Promise<RestaurantMember[]> => {
	return await RestaurantMemberRepository.findByRestaurantId(restaurantId);
};

/**
 * Use Case: Listar membros com paginação e filtros
 * Qualquer membro do restaurante pode visualizar outros membros
 */
export const listRestaurantMembersPaginatedUseCase = async (
	restaurantId: string,
	page = 1,
	limit = 10,
	filters?: ListMembersFilters,
): Promise<PaginatedRestaurantMembers> => {
	const offset = (page - 1) * limit;

	const [members, total] = await Promise.all([
		RestaurantMemberRepository.findByRestaurantIdPaginated(
			restaurantId,
			limit,
			offset,
			filters,
		),
		RestaurantMemberRepository.countByRestaurantId(restaurantId, filters),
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
 * Qualquer membro do restaurante pode visualizar outros membros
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

/**
 * Busca um membro específico de um restaurante
 * Qualquer membro do restaurante pode visualizar outros membros
 * @throws NotFoundError se o membro não existir ou não pertencer ao restaurante
 */
export const getMemberByIdUseCase = async (
	memberId: string,
	restaurantId: string,
): Promise<RestaurantMember> => {
	const member = await RestaurantMemberRepository.findByIdAndRestaurantId(
		memberId,
		restaurantId,
	);

	if (!member) {
		throw new NotFoundError("Member");
	}

	return member;
};
