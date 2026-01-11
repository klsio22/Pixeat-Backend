import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError } from "@/modules/shared/infra/errors";
import {
	ensureActiveOrganization,
	ensureAuthenticated,
	requirePermission,
} from "@/modules/shared/infra/permissions";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para deletar um membro do restaurante
 *
 * Este use case é responsável por:
 * 1. Validar autenticação e organização ativa
 * 2. Buscar e validar existência do membro
 * 3. Validar permissões no restaurante do membro
 * 4. Deletar o membership via Clerk SDK
 * 5. O webhook do Clerk irá deletar automaticamente do banco
 *
 * @param memberId ID interno do membro (UUID)
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<void>
 * @throws AuthenticationError se usuário não estiver autenticado
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se membro não existir ou não tiver clerkMembershipId
 * @throws PermissionError se usuário não tiver permissão
 */
export const deleteMemberUseCase = async (
	memberId: string,
	authContext: SessionAuthObject,
): Promise<void> => {
	// 1. Validar autenticação PRIMEIRO
	ensureAuthenticated(authContext);

	// 2. Validar organização ativa
	const orgId = ensureActiveOrganization(authContext.orgId);

	// 3. Buscar o membro
	const member = await RestaurantMemberRepository.findById(memberId);
	if (!member) {
		throw new NotFoundError("Member");
	}

	if (!member.clerkMembershipId) {
		throw new NotFoundError("Member does not have a Clerk membership ID");
	}

	// 4. Validar permissões no restaurante do membro
	await requirePermission(
		authContext,
		member.restaurantId,
		"restaurants",
		"delete",
	);

	// 5. Capturar snapshot completo antes de deletar
	const {
		id,
		userId,
		clerkMembershipId,
		restaurantId,
		role,
		permissions,
		createdAt,
	} = member;
	const memberSnapshot = {
		id,
		userId,
		clerkMembershipId,
		restaurantId,
		role,
		permissions,
		createdAt,
	};

	// 6. Deletar o membership via Clerk SDK
	await clerkClient.organizations.deleteOrganizationMembership({
		organizationId: orgId,
		userId: member.clerkMembershipId,
	});

	// 7. Registrar auditoria de remoção
	await logAuditEvent({
		restaurantId: member.restaurantId,
		userId: authContext.userId,
		action: "delete",
		entityType: "restaurant_members",
		entityId: memberId,
		changes: memberSnapshot,
	});

	// O webhook irá automaticamente remover o registro do banco de dados
};
