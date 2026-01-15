import type { SessionAuthObject } from "elysia-clerk";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { ensureAuthenticated } from "@/modules/shared/infra/permissions";
import type { Restaurant } from "../domain/restaurant.entity";
import type { CreateRestaurantInput } from "./restaurant.dto";

/**
 * Use case to create restaurant via Clerk SDK
 *
 * This use case is responsible for:
 * 1. Validate user authentication
 * 2. Call Clerk SDK to create organization
 * 3. Return Restaurant object based on Clerk response
 * 4. Webhook will sync data to DB automatically
 *
 * Note: Format validations are done in DTO when called via controller.
 * This use case focuses only on business logic.
 *
 * @param authContext User authentication context
 * @param data Restaurant data to be created
 * @returns Promise<Partial<Restaurant>> Restaurant object created in Clerk (without DB ownerId)
 * @throws AuthenticationError if user not authenticated
 */
export const createRestaurantFromClerkUseCase = async (
	authContext: SessionAuthObject,
	data: CreateRestaurantInput,
): Promise<Partial<Restaurant>> => {
	// Validar autenticação e obter userId
	const userId = ensureAuthenticated(authContext);

	// Criar organização via Clerk SDK
	const clerkOrg = await clerkClient.organizations.createOrganization({
		name: data.name,
		slug: data.slug || undefined,
		createdBy: userId, // Usar userId do authContext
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
};
