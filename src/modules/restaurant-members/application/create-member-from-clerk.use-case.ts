import { db } from "@/db/connection";
import { restaurantMembers } from "@/db/schemas/restaurantMembers";
import type { RestaurantMember } from "../domain/restaurant-member.entity";

/**
 * Use case para criar membership a partir de evento do Clerk
 *
 * Este use case é responsável por:
 * 1. Criar registro no banco de dados quando webhook recebe evento
 * 2. Retornar objeto RestaurantMember criado
 *
 * Nota: Este use case é usado APENAS pelos webhooks do Clerk.
 * Para convidar novos membros, use inviteMemberUseCase.
 *
 * @param data Dados do membership a ser criado
 * @returns Promise<RestaurantMember> Objeto membership criado
 */
export const createMemberFromClerkUseCase = async (
	data: Omit<RestaurantMember, "id" | "createdAt" | "updatedAt">,
): Promise<RestaurantMember> => {
	try {
		// Criar membership diretamente no DB (chamado pelo webhook)
		const [created] = await db
			.insert(restaurantMembers)
			.values({
				restaurantId: data.restaurantId,
				userId: data.userId,
				clerkMembershipId: data.clerkMembershipId || "",
				role: data.role,
				permissions: data.permissions,
				isActive: data.isActive,
			})
			.returning();

		if (!created) {
			throw new Error("Failed to create member");
		}

		return created as RestaurantMember;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create member from Clerk: ${message}`);
	}
};
