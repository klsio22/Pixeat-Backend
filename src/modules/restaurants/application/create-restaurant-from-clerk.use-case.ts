import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { Restaurant } from "../domain/restaurant.entity";

/**
 * Use case para criar restaurante via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Chamar Clerk SDK para criar organização
 * 2. Retornar objeto Restaurant baseado na resposta do Clerk
 * 3. O webhook sincronizará os dados no DB automaticamente
 *
 * Nota: Validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca apenas na lógica de negócio.
 *
 * @param data Dados do restaurante a ser criado
 * @returns Promise<Restaurant> Objeto restaurante criado no Clerk
 */
export const createRestaurantFromClerkUseCase = async (
	data: Omit<Restaurant, "id" | "createdAt" | "updatedAt">,
): Promise<Restaurant> => {
	try {
		// Criar organização via Clerk SDK
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: data.name,
			slug: data.slug || undefined,
			createdBy: data.ownerId,
		});

		// Retorna um Restaurant parcial com os dados do Clerk
		// O webhook irá inserir/atualizar o registro completo no DB
		return {
			id: clerkOrg.id, // temporariamente usando clerkOrgId como id
			clerkOrgId: clerkOrg.id,
			ownerId: data.ownerId,
			name: clerkOrg.name,
			slug: clerkOrg.slug,
			email: data.email,
			phone: data.phone,
			address: data.address,
			subscriptionStatus: data.subscriptionStatus,
			subscriptionPlan: data.subscriptionPlan,
			subscriptionEndsAt: data.subscriptionEndsAt,
			trialEndsAt: data.trialEndsAt,
			settings: data.settings,
			metadata: data.metadata,
			isActive: true,
			avatarUrl: clerkOrg.imageUrl,
			createdAt: new Date(clerkOrg.createdAt),
			updatedAt: new Date(clerkOrg.updatedAt),
		} as Restaurant;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create restaurant from Clerk: ${message}`);
	}
};
