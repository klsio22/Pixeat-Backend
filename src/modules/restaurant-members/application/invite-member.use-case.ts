import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError, PermissionError } from "@/modules/shared/infra/errors";

/**
 * Dados para criar um convite de membro
 */
export interface InviteMemberInput {
	restaurantId: string; // UUID do restaurante no DB
	inviterClerkUserId: string | string | null; // Clerk User ID do usuário convidando
	emailAddress: string; // Email do convidado
	role: string; // Role a ser atribuído (owner, admin, manager, staff, member)
	redirectUrl?: string; // URL de redirecionamento após aceitar
	authContext: SessionAuthObject; // Contexto de autenticação do usuário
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
 * 1. Validar permissões (admin ou member com restaurants.update)
 * 2. Verificar existência do restaurante e usuário convidando
 * 3. Criar convite via Clerk SDK
 *
 * @param input - Dados do convite
 * @returns Dados do convite criado
 * @throws NotFoundError se restaurante ou usuário convidando não existir
 * @throws PermissionError se usuário não tiver permissão
 */
export async function inviteMemberUseCase(
	input: InviteMemberInput,
): Promise<InviteMemberOutput> {
	// Validar permissões: admin ou member com permissão de update
	if (input.authContext.orgRole !== "admin") {
		if (!input.authContext.userId) {
			throw new PermissionError("User ID is required");
		}

		const { RestaurantMemberRepository } = await import(
			"../infra/restaurant-member.repository"
		);

		const executingMember =
			await RestaurantMemberRepository.findByRestaurantAndUser(
				input.restaurantId,
				input.authContext.userId,
			);

		if (!executingMember || !executingMember.permissions?.restaurants?.update) {
			throw new PermissionError("You do not have permission to invite members");
		}
	}

	// Busca o restaurante para obter clerkOrgId
	const { RestaurantRepository } = await import(
		"@/modules/restaurants/infra/restaurant.repository"
	);

	const restaurant = await RestaurantRepository.findById(input.restaurantId);
	if (!restaurant) {
		throw new NotFoundError("Restaurant");
	}

	// Busca o usuário convidando para obter clerkUserId
	const { UserRepository } = await import(
		"@/modules/users/infra/user.repository"
	);
	const inviter = await UserRepository.findByClerkUserId(
		input.inviterClerkUserId,
	);
	if (!inviter) {
		throw new NotFoundError("User");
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
}
