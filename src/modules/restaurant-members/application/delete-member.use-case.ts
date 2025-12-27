import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError } from "@/modules/shared/infra/errors";
import {
	ensureActiveOrganization,
	requirePermission,
} from "@/modules/shared/infra/permissions";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para deletar um membro do restaurante
 *
 * Este use case é responsável por:
 * 1. Buscar e validar existência do membro
 * 2. Validar permissões no restaurante do membro
 * 3. Deletar o membership via Clerk SDK
 * 4. O webhook do Clerk irá deletar automaticamente do banco
 *
 * @param memberId ID interno do membro (UUID)
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<void>
 * @throws NotFoundError se membro não existir ou não tiver clerkMembershipId
 * @throws PermissionError se usuário não tiver permissão
 * @throws OrganizationError se não houver organização ativa
 */
export const deleteMemberUseCase = async (
	memberId: string,
	authContext: SessionAuthObject,
): Promise<void> => {
	// Buscar o membro primeiro
	const member = await RestaurantMemberRepository.findById(memberId);
	if (!member) {
		throw new NotFoundError("Member");
	}

	if (!member.clerkMembershipId) {
		throw new NotFoundError("Member does not have a Clerk membership ID");
	}

	// Validar permissões no restaurante do membro
	await requirePermission(
		authContext,
		member.restaurantId,
		"restaurants",
		"delete",
	);

	// Usar orgId do authContext (já validado pelo requirePermission)
	const orgId = ensureActiveOrganization(authContext.orgId);

	// Deletar o membership via Clerk SDK
	await clerkClient.organizations.deleteOrganizationMembership({
		organizationId: orgId,
		userId: member.clerkMembershipId,
	});

	// O webhook irá automaticamente remover o registro do banco de dados
};
