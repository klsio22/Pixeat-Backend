import type { RestaurantMember } from "../domain/restaurant-member.entity";
import { RestaurantMemberRepository } from "../infra/restaurant-member.repository";

/**
 * Use case para criar membership via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar dados de entrada
 * 2. Criar registro no banco (Clerk não tem API direta para membership)
 * 3. Retornar objeto RestaurantMember
 *
 * @param data Dados do membership a ser criado
 * @returns Promise<RestaurantMember> Objeto membership criado
 */
export const createMemberFromClerkUseCase = async (
	data: Omit<RestaurantMember, "id" | "createdAt" | "updatedAt">,
): Promise<RestaurantMember> => {
	// Validar dados obrigatórios
	if (!data.restaurantId?.trim()) {
		throw new Error("Restaurant ID is required");
	}

	if (!data.userId?.trim()) {
		throw new Error("User ID is required");
	}

	if (!data.role?.trim()) {
		throw new Error("Role is required");
	}

	try {
		// Criar membership via repositório
		const member = await RestaurantMemberRepository.create(data);

		return member;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create member from Clerk: ${message}`);
	}
};
