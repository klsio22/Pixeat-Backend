import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import {
	ensureActiveOrganization,
	ensureAdmin,
} from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Use case para deletar restaurante via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar que apenas admins podem deletar
 * 2. Validar que há organização ativa
 * 3. Chamar Clerk SDK para deletar organização
 * 4. O webhook removerá os dados do DB automaticamente
 *
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<boolean> true se deletado com sucesso
 * @throws PermissionError se usuário não for admin
 * @throws OrganizationError se não houver organização ativa
 */
export const deleteRestaurantFromClerkUseCase = async (
	authContext: SessionAuthObject,
): Promise<boolean> => {
	const validOrgId = ensureActiveOrganization(authContext.orgId);
	ensureAdmin(authContext);

	// Buscar restaurante antes de deletar para auditoria
	const restaurant = await getActiveRestaurant(authContext);

	// Capturar snapshot completo antes de deletar
	const { id, clerkOrgId, name, slug, email, phone, address, subscriptionStatus, subscriptionPlan, createdAt } = restaurant;
	const restaurantSnapshot = { id, clerkOrgId, name, slug, email, phone, address, subscriptionStatus, subscriptionPlan, createdAt };

	// Registrar auditoria antes de deletar
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: authContext.userId,
		action: "delete",
		entityType: "restaurants",
		entityId: restaurant.id,
		changes: restaurantSnapshot,
	});

	await clerkClient.organizations.deleteOrganization(validOrgId);
	return true;
};
