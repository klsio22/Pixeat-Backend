import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import {
	ensureActiveOrganization,
	ensureAuthenticated,
	requirePermission,
} from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Dados para criar um convite de membro
 */
export interface InviteMemberInput {
	emailAddress: string; // Email do convidado
	role: string; // Role a ser atribuído (admin, member, etc.)
	redirectUrl?: string; // URL de redirecionamento após aceitar
}

/**
 * Retorno do convite criado
 */
export interface InviteMemberOutput {
	invitationId: string;
	emailAddress: string;
	role: string;
	status: string;
	createdAt: string;
}

/**
 * Cria um convite para um novo membro se juntar a um restaurante (organização)
 * O convite é criado via Clerk SDK e quando aceito, o webhook criará automaticamente
 * o registro de membership no banco de dados
 *
 * Este use case é responsável por:
 * 1. Validar autenticação e organização ativa
 * 2. Validar permissões (admin ou member com restaurants.create)
 * 3. Criar convite via Clerk SDK
 *
 * @param authContext Contexto de autenticação do usuário
 * @param input Dados do convite (email, role, redirectUrl)
 * @returns Dados do convite criado
 * @throws AuthenticationError se usuário não autenticado
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante não existir
 * @throws PermissionError se usuário não tiver permissão
 */
export async function inviteMemberUseCase(
	authContext: SessionAuthObject,
	input: InviteMemberInput,
): Promise<InviteMemberOutput> {
	// Validar autenticação e obter userId
	const inviterUserId = ensureAuthenticated(authContext);

	// Validar organização ativa e obter orgId
	const orgId = ensureActiveOrganization(authContext.orgId);

	// Buscar restaurante e validar permissões (admin ou member com restaurants.create)
	const restaurant = await getActiveRestaurant(authContext);
	await requirePermission(
		authContext,
		restaurant.id,
		"restaurantMembers",
		"create",
	);

	// Cria convite via Clerk SDK
	const invitation =
		await clerkClient.organizations.createOrganizationInvitation({
			organizationId: orgId,
			inviterUserId: inviterUserId,
			emailAddress: input.emailAddress,
			role: input.role,
			redirectUrl: input.redirectUrl,
		});

	// Registrar auditoria de convite criado
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: authContext.userId,
		action: "create",
		entityType: "restaurant_members",
		entityId: invitation.id,
		changes: {
			emailAddress: input.emailAddress,
			role: input.role,
			status: "pending",
			inviterUserId: inviterUserId,
		},
	});

	return {
		invitationId: invitation.id,
		emailAddress: invitation.emailAddress,
		role: invitation.role,
		status: invitation.status || "pending",
		createdAt: new Date(invitation.createdAt).toISOString(),
	};
}
