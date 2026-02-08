import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { NotFoundError } from "@/modules/shared/infra/errors";
import { requirePermission } from "@/modules/shared/infra/permissions";
import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case to update member permissions
 *
 * This use case is responsible for:
 * 1. Validate permissions (admin or member with restaurants.update)
 * 2. Check member existence in specific restaurant
 * 3. Update granular permissions (JSONB)
 * 4. Return updated member
 *
 * @param memberId Internal member ID
 * @param restaurantId Restaurant ID for validation
 * @param permissions New granular permissions
 * @param authContext User authentication context
 * @returns Promise<RestaurantMember> Updated member
 * @throws NotFoundError if member doesn't exist or doesn't belong to restaurant
 * @throws PermissionError if user doesn't have permission
 */
export const updateMemberPermissionsUseCase = async (
	memberId: string,
	restaurantId: string,
	permissions: RestaurantMember["permissions"],
	authContext: SessionAuthObject,
): Promise<RestaurantMember> => {
	// Validar permissões usando helper centralizado
	await requirePermission(authContext, restaurantId, "restaurants", "update");

	// Validate that member exists and belongs to restaurant
	const member = await RestaurantMemberRepository.findByIdAndRestaurantId(
		memberId,
		restaurantId,
	);

	if (!member) {
		throw new NotFoundError("Member");
	}

	// Capturar permissões anteriores para auditoria
	const beforePermissions = member.permissions;

	// Atualizar apenas as permissões
	const updatedMember = await RestaurantMemberRepository.update(memberId, {
		permissions,
	});

	// Register audit log for permissions change
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurantId,
		userId: internalUserId,
		action: "update",
		entityType: "restaurant_members",
		entityId: memberId,
		changes: {
			before: { permissions: beforePermissions },
			after: { permissions },
		},
		metadata: {
			memberUserId: member.userId,
			memberRole: member.role,
		},
	});

	return updatedMember;
};
