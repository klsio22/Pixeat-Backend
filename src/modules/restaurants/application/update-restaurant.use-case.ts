import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";
import type { UpdateRestaurantInput } from "./restaurant.dto";

/**
 * Use case para atualizar restaurante
 *
 * Este use case é responsável por:
 * 1. Validar dados de entrada e existência do restaurante
 * 2. Atualizar campos no Clerk (se fornecidos) - name, slug
 * 3. Atualizar campos no banco de dados (se fornecidos) - campos da aplicação
 * 4. Retornar restaurante atualizado
 *
 * @param restaurantId ID interno do restaurante
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<Restaurant> Restaurante atualizado
 * @throws Error se restaurante não existir ou dados inválidos
 */
export const updateRestaurantUseCase = async (
	restaurantId: string,
	input: UpdateRestaurantInput,
): Promise<Restaurant> => {
	// Validar entrada
	if (!restaurantId?.trim()) {
		throw new Error("Restaurant ID is required");
	}

	if (
		!input ||
		(Object.keys(input.clerkFields || {}).length === 0 &&
			Object.keys(input.appFields || {}).length === 0)
	) {
		throw new Error("At least one field must be provided for update");
	}

	try {
		const restaurant = await RestaurantRepository.findById(restaurantId);
		if (!restaurant) {
			throw new Error("Restaurant not found");
		}

		const promises: Promise<unknown>[] = [];

		// Atualizar campos do Clerk
		if (input.clerkFields && Object.keys(input.clerkFields).length > 0) {
			const clerkUpdateData: Record<string, unknown> = {};
			if (input.clerkFields.name) clerkUpdateData.name = input.clerkFields.name;
			if (input.clerkFields.slug) clerkUpdateData.slug = input.clerkFields.slug;

			promises.push(
				clerkClient.organizations.updateOrganization(
					restaurant.clerkOrgId,
					clerkUpdateData,
				),
			);
		}

		// Atualizar campos do app
		if (input.appFields && Object.keys(input.appFields).length > 0) {
			// Validar email se fornecido
			if (input.appFields.email) {
				const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
				if (!emailRegex.test(input.appFields.email)) {
					throw new Error("Invalid email format");
				}
			}

			promises.push(RestaurantRepository.update(restaurantId, input.appFields));
		}

		await Promise.all(promises);

		// Buscar restaurante atualizado
		const updatedRestaurant = await RestaurantRepository.findById(restaurantId);
		if (!updatedRestaurant) {
			throw new Error("Failed to retrieve updated restaurant");
		}

		return updatedRestaurant;
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		throw new Error(`Failed to update restaurant: ${message}`);
	}
};
