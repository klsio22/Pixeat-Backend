import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import {
	ensureActiveOrganization,
	ensureAuthenticated,
	requirePermission,
} from "@/modules/shared/infra/permissions";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";

/**
 * Data to create a member invitation
 */
export interface InviteMemberInput {
	emailAddress: string; // Invitee's email
	role: string; // Role to be assigned (admin, member, etc.)
	redirectUrl?: string; // Redirect URL after accepting
}

/**
 * Created invitation return data
 */
export interface InviteMemberOutput {
	invitationId: string;
	emailAddress: string;
	role: string;
	status: string;
	createdAt: string;
}

/**
 * Creates an invitation for a new member to join a restaurant (organization)
 * Invitation is created via Clerk SDK and when accepted, the webhook will automatically
 * create the membership record in the database
 *
 * This use case is responsible for:
 * 1. Validate authentication and active organization
 * 2. Validate permissions (admin or member with restaurants.create)
 * 3. Create invitation via Clerk SDK
 *
 * @param authContext User authentication context
 * @param input Invitation data (email, role, redirectUrl)
 * @returns Created invitation data
 * @throws AuthenticationError if user not authenticated
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant doesn't exist
 * @throws PermissionError if user doesn't have permission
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

	// Register audit log for invitation created
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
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
