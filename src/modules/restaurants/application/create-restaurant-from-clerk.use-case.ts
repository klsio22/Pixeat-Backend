import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { Restaurant } from "../domain/restaurant.entity";
import type { CreateRestaurantInput } from "./restaurant.dto";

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
 * @param data Dados do restaurante a ser criado (createdBy deve ser Clerk User ID)
 * @returns Promise<Partial<Restaurant>> Objeto restaurante criado no Clerk (sem ownerId do DB)
 */
export const createRestaurantFromClerkUseCase = async (
	data: CreateRestaurantInput,
): Promise<Partial<Restaurant>> => {
	try {
		// Criar organização via Clerk SDK
		const clerkOrg = await clerkClient.organizations.createOrganization({
			name: data.name,
			slug: data.slug || undefined,
			createdBy: data.createdBy, // Clerk User ID
		});

		// Retorna um Restaurant parcial com os dados do Clerk
		// O webhook irá inserir/atualizar o registro completo no DB
		// ownerId será preenchido pelo webhook após buscar o UUID do user no DB
		return {
			id: clerkOrg.id, // temporariamente usando clerkOrgId como id
			clerkOrgId: clerkOrg.id,
			// ownerId: será preenchido pelo webhook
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
		};
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create restaurant from Clerk: ${message}`);
	}
};
