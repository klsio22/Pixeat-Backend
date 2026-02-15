import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError, ValidationError } from "@/modules/shared/infra/errors";
import {
	ensureActiveOrganization,
	ensureAuthenticated,
	requirePermission,
} from "@/modules/shared/infra/permissions";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case to delete a restaurant member
 *
 * This use case is responsible for:
 * 1. Validate authentication and active organization
 * 2. Fetch and validate member existence
 * 3. Validate permissions in member's restaurant
 * 4. Prevent deletion of the last admin member (business rule)
 * 5. Delete membership via Clerk SDK
 * 6. Clerk webhook will automatically delete from database
 *
 * @param memberId Internal member ID (UUID)
 * @param authContext User authentication context
 * @returns Promise<void>
 * @throws AuthenticationError if user is not authenticated
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if member doesn't exist or has no clerkMembershipId
 * @throws PermissionError if user doesn't have permission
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

	// 5. Business Rule: Prevent deletion of the last admin
	if (member.role === "admin") {
		const allMembers = await RestaurantMemberRepository.findByRestaurantId(
			member.restaurantId,
		);
		const adminCount = allMembers.filter((m) => m.role === "admin").length;

		if (adminCount === 1) {
			throw new ValidationError(
				"Cannot delete the last admin member. At least one admin must remain.",
			);
		}
	}

	// 6. Capturar snapshot completo antes de deletar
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

	// 7. Deletar o membership via Clerk SDK
	await clerkClient.organizations.deleteOrganizationMembership({
		organizationId: orgId,
		userId: member.clerkMembershipId,
	});

	// 8. Register removal audit log
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: member.restaurantId,
		userId: internalUserId,
		action: "delete",
		entityType: "restaurantMembers",
		entityId: memberId,
		changes: memberSnapshot,
	});

	// O webhook irá automaticamente remover o registro do banco de dados
};
