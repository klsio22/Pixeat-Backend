import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import {
	ensureActiveOrganization,
	ensureAdmin,
} from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Use case to delete restaurant via Clerk SDK
 *
 * This use case is responsible for:
 * 1. Validate that only admins can delete
 * 2. Validate that there is an active organization
 * 3. Call Clerk SDK to delete organization
 * 4. Webhook will remove data from DB automatically
 *
 * @param authContext User authentication context
 * @returns Promise<boolean> true if deleted successfully
 * @throws PermissionError if user is not admin
 * @throws OrganizationError if no active organization
 */
export const deleteRestaurantFromClerkUseCase = async (
	authContext: SessionAuthObject,
): Promise<boolean> => {
	const validOrgId = ensureActiveOrganization(authContext.orgId);
	ensureAdmin(authContext);

	// Buscar restaurante antes de deletar para auditoria
	const restaurant = await getActiveRestaurant(authContext);

	// Capturar snapshot completo antes de deletar
	const {
		id,
		clerkOrgId,
		name,
		slug,
		email,
		phone,
		address,
		subscriptionStatus,
		subscriptionPlan,
		createdAt,
	} = restaurant;
	const restaurantSnapshot = {
		id,
		clerkOrgId,
		name,
		slug,
		email,
		phone,
		address,
		subscriptionStatus,
		subscriptionPlan,
		createdAt,
	};

	// Register audit log before deleting
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
		action: "delete",
		entityType: "restaurants",
		entityId: restaurant.id,
		changes: restaurantSnapshot,
	});

	await clerkClient.organizations.deleteOrganization(validOrgId);
	return true;
};
