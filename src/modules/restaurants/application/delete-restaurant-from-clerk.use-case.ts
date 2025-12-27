import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import {
	ensureActiveOrganization,
	ensureAdmin,
} from "@/modules/shared/infra/permissions";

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
	ensureAdmin(authContext);
	const validOrgId = ensureActiveOrganization(authContext.orgId);

	await clerkClient.organizations.deleteOrganization(validOrgId);
	return true;
};
