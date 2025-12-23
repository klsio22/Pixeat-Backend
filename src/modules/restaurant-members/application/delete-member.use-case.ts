import type { SessionAuthObject } from "elysia-clerk";
import { RestaurantRepository } from "@/modules/restaurants/infra/restaurant.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError, PermissionError } from "@/modules/shared/infra/errors";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para deletar um membro do restaurante
 *
 * Este use case é responsável por:
 * 1. Validar permissões (admin ou member com restaurants.delete)
 * 2. Verificar existência do membro no restaurante específico
 * 3. Buscar o restaurante para obter clerkOrgId
 * 4. Deletar o membership via Clerk SDK
 * 5. O webhook do Clerk irá deletar automaticamente do banco
 *
 * @param memberId ID interno do membro (UUID)
 * @param restaurantId ID do restaurante para validação
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<void>
 * @throws NotFoundError se membro não existir ou não pertencer ao restaurante
 * @throws PermissionError se usuário não tiver permissão
 */
export const deleteMemberUseCase = async (
	memberId: string,
	restaurantId: string,
	authContext: SessionAuthObject,
): Promise<void> => {
	// Validar permissões: admin ou member com permissão de delete
	if (authContext.orgRole !== "admin") {
		if (!authContext.userId) {
			throw new PermissionError("User ID is required");
		}

		const executingMember =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				restaurantId,
				authContext.userId,
			);

		if (!executingMember || !executingMember.permissions?.restaurants?.delete) {
			throw new PermissionError("You do not have permission to delete members");
		}
	}

	// Buscar o membro e validar que pertence ao restaurante
	const member = await RestaurantMemberRepository.findByIdAndRestaurantId(
		memberId,
		restaurantId,
	);

	if (!member) {
		throw new NotFoundError("Member");
	}

	if (!member.clerkMembershipId) {
		throw new Error("Member does not have a Clerk membership ID");
	}

	// Buscar o restaurante para obter clerkOrgId
	const restaurant = await RestaurantRepository.findById(member.restaurantId);
	if (!restaurant) {
		throw new Error("Restaurant not found");
	}

	// Deletar o membership via Clerk SDK
	await clerkClient.organizations.deleteOrganizationMembership({
		organizationId: restaurant.clerkOrgId,
		userId: member.clerkMembershipId,
	});

	// O webhook irá automaticamente remover o registro do banco de dados
};
