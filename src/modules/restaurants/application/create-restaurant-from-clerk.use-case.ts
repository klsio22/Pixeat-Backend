import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";

/**
 * Use case para criar restaurante via Clerk SDK
 *
 * Este use case é responsável por:
 * 1. Validar dados de entrada
 * 2. Chamar Clerk SDK para criar organização
 * 3. Retornar objeto Restaurant baseado na resposta do Clerk
 * 4. O webhook sincronizará os dados no DB automaticamente
 *
 * @param data Dados do restaurante a ser criado
 * @returns Promise<Restaurant> Objeto restaurante criado no Clerk
 */
export const createRestaurantFromClerkUseCase = async (
	data: Omit<Restaurant, "id" | "createdAt" | "updatedAt">,
): Promise<Restaurant> => {
	// Validar dados obrigatórios
	if (!data.name?.trim()) {
		throw new Error("Restaurant name is required");
	}

	if (!data.ownerId?.trim()) {
		throw new Error("Owner ID is required");
	}

	try {
		// Criar restaurante via Clerk SDK
		const restaurant = await RestaurantRepository.create(data);

		return restaurant;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to create restaurant from Clerk: ${message}`);
	}
};
