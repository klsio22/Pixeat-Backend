import { clerkClient } from "@/modules/shared/infra/clerkClient";

/**
 * Dados para criar um convite de membro
 */
export interface InviteMemberInput {
	restaurantId: string; // UUID do restaurante no DB
	inviterUserId: string; // UUID do usuário convidando
	emailAddress: string; // Email do convidado
	role: string; // Role a ser atribuído (owner, admin, manager, staff, member)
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
 * @param input - Dados do convite
 * @returns Dados do convite criado
 * @throws Error se falhar ao criar convite
 */
export async function inviteMemberUseCase(
	input: InviteMemberInput,
): Promise<InviteMemberOutput> {
	try {
		// Busca o restaurante para obter clerkOrgId
		const { RestaurantRepository } = await import(
			"@/modules/restaurants/infra/restaurant.repository"
		);

		const restaurant = await RestaurantRepository.findById(input.restaurantId);
		if (!restaurant) {
			throw new Error("Restaurant not found");
		}

		// Busca o usuário convidando para obter clerkUserId
		const { UserRepository } = await import(
			"@/modules/users/infra/user.repository"
		);
		const inviter = await UserRepository.findById(input.inviterUserId);
		if (!inviter) {
			throw new Error("Inviter user not found");
		}

		// Cria convite via Clerk SDK
		const invitation =
			await clerkClient.organizations.createOrganizationInvitation({
				organizationId: restaurant.clerkOrgId,
				inviterUserId: inviter.clerkUserId,
				emailAddress: input.emailAddress,
				role: input.role,
				redirectUrl: input.redirectUrl,
			});

		return {
			invitationId: invitation.id,
			emailAddress: invitation.emailAddress,
			role: invitation.role,
			status: invitation.status || "pending",
			createdAt: new Date(invitation.createdAt).toISOString(),
		};
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		throw new Error(`Failed to invite member: ${message}`);
	}
}
