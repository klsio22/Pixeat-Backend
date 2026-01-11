import type { SessionAuthObject } from "elysia-clerk";
import { logAuditEvent } from "@/modules/shared/infra/audit-logger";
import { clerkClient } from "@/modules/shared/infra/clerkClient";
import { NotFoundError } from "@/modules/shared/infra/errors";
import {
	ensureActiveOrganization,
	requirePermission,
} from "@/modules/shared/infra/permissions";
import type { Restaurant } from "../domain/restaurant.entity";
import { RestaurantRepository } from "../infra/restaurant.repository";
import type { UpdateRestaurantInput } from "./restaurant.dto";

/**
 * Use case para atualizar restaurante
 *
 * Este use case é responsável por:
 * 1. Validar organização ativa
 * 2. Buscar restaurante pelo orgId do contexto
 * 3. Validar permissões do usuário (admin ou member com restaurants.update)
 * 4. Atualizar campos no Clerk (se fornecidos) - name, slug
 * 5. Atualizar campos no banco de dados (se fornecidos) - campos da aplicação
 * 6. Retornar restaurante atualizado
 *
 * Nota: Todas as validações de formato são feitas no DTO quando chamado via controller.
 * Este use case foca na orquestração das operações e validação de permissões.
 *
 * @param authContext Contexto de autenticação do usuário
 * @param input Dados para atualização (campos Clerk e/ou app)
 * @returns Promise<Restaurant> Restaurante atualizado
 * @throws OrganizationError se não houver organização ativa
 * @throws NotFoundError se restaurante não existir
 * @throws PermissionError se usuário não tiver permissão
 */
export const updateRestaurantUseCase = async (
	authContext: SessionAuthObject,
	input: UpdateRestaurantInput,
): Promise<Restaurant> => {
	// Validar organização ativa e obter orgId
	const orgId = ensureActiveOrganization(authContext.orgId);

	// Buscar restaurante pelo orgId
	const restaurant = await RestaurantRepository.findByClerkOrgId(orgId);
	if (!restaurant) {
		throw new NotFoundError("Restaurant");
	}

	// Validar permissões usando helper centralizado
	await requirePermission(authContext, restaurant.id, "restaurants", "update");

	// Capturar estado anterior para auditoria
	const { name, slug, email, phone, address, subscriptionStatus, subscriptionPlan, subscriptionEndsAt, trialEndsAt, settings, isActive } = restaurant;
	const beforeState = { name, slug, email, phone, address, subscriptionStatus, subscriptionPlan, subscriptionEndsAt, trialEndsAt, settings, isActive };

	const promises: Promise<unknown>[] = [];

	// Atualizar campos do Clerk
	if (input.clerkFields && Object.keys(input.clerkFields).length > 0) {
		const clerkUpdateData: Record<string, unknown> = {};
		if (input.clerkFields.name) clerkUpdateData.name = input.clerkFields.name;
		if (input.clerkFields.slug) clerkUpdateData.slug = input.clerkFields.slug;

		promises.push(
			clerkClient.organizations.updateOrganization(orgId, clerkUpdateData),
		);
	}

	// Atualizar campos do app
	if (input.appFields && Object.keys(input.appFields).length > 0) {
		promises.push(RestaurantRepository.update(restaurant.id, input.appFields));
	}

	await Promise.all(promises);

	// Buscar restaurante atualizado
	const updatedRestaurant = await RestaurantRepository.findById(restaurant.id);
	if (!updatedRestaurant) {
		throw new NotFoundError("Restaurant");
	}

	// Registrar auditoria com estado antes/depois
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: authContext.userId,
		action: "update",
		entityType: "restaurants",
		entityId: restaurant.id,
		changes: {
			before: beforeState,
			after: {
				...input.clerkFields,
				...input.appFields,
			},
		},
	});

	return updatedRestaurant;
};
