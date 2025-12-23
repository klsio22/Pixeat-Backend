import type { SessionAuthObject } from "elysia-clerk";
import { RestaurantMemberRepository } from "@/modules/restaurant-members/infra/restaurant-member.repository";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError, PermissionError } from "@/modules/shared/infra/errors";
import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";
import type { UpdateRestaurantInput } from "./restaurant.dto";

/**
 * Use case para atualizar restaurante
 *
 * Este use case é responsável por:
 * 1. Verificar existência do restaurante
 * 2. Validar permissões do usuário (admin ou member com restaurants.update)
 * 3. Atualizar campos no Clerk (se fornecidos) - name, slug
 * 4. Atualizar campos no banco de dados (se fornecidos) - campos da aplicação
 * 5. Retornar restaurante atualizado
 *
 * Nota: Todas as validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca na orquestração das operações e validação de permissões.
 *
 * @param restaurantId ID interno do restaurante
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @param authContext Contexto de autenticação do usuário
 * @returns Promise<Restaurant> Restaurante atualizado
 * @throws NotFoundError se restaurante não existir
 * @throws PermissionError se usuário não tiver permissão
 */
export const updateRestaurantUseCase = async (
	restaurantId: string,
	input: UpdateRestaurantInput,
	authContext: SessionAuthObject,
): Promise<Restaurant> => {
	const restaurant = await RestaurantRepository.findById(restaurantId);
	if (!restaurant) {
		throw new NotFoundError("Restaurant");
	}

	// Validar permissões: admin tem acesso total, member precisa ter permissão
	if (authContext.orgRole !== "admin") {
		if (!authContext.userId) {
			throw new PermissionError("User ID is required");
		}

		const member = await RestaurantMemberRepository.findByRestaurantAndUser(
			restaurantId,
			authContext.userId,
		);

		if (!member || !member.permissions?.restaurants?.update) {
			throw new PermissionError(
				"You do not have permission to update restaurants",
			);
		}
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
		throw new NotFoundError("Restaurant");
	}

	return updatedRestaurant;
};
