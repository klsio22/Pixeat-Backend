import { clerkClient } from "@/modules/shared/infra/clerkClient";
import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";
import type { UpdateRestaurantInput } from "./restaurant.dto";

/**
 * Use case para atualizar restaurante
 *
 * Este use case é responsável por:
 * 1. Verificar existência do restaurante
 * 2. Atualizar campos no Clerk (se fornecidos) - name, slug
 * 3. Atualizar campos no banco de dados (se fornecidos) - campos da aplicação
 * 4. Retornar restaurante atualizado
 *
 * Nota: Todas as validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca apenas na orquestração das operações.
 *
 * @param restaurantId ID interno do restaurante
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<Restaurant> Restaurante atualizado
 * @throws Error se restaurante não existir
 */
export const updateRestaurantUseCase = async (
	restaurantId: string,
	input: UpdateRestaurantInput,
): Promise<Restaurant> => {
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
