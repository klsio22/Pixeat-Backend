import type { SessionAuthObject } from "elysia-clerk";
import {
	getInternalUserId,
	logAuditEvent,
} from "@/modules/shared/infra/audit-logger";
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
 * Use case to update restaurant
 *
 * This use case is responsible for:
 * 1. Validate active organization
 * 2. Fetch restaurant by context orgId
 * 3. Validate user permissions (admin or member with restaurants.update)
 * 4. Update Clerk fields (if provided) - name, slug
 * 5. Update database fields (if provided) - application fields
 * 6. Return updated restaurant
 *
 * Note: All format validations are done in DTO when called via controller.
 * This use case focuses on operation orchestration and permission validation.
 *
 * @param authContext User authentication context
 * @param input Update data (Clerk and/or app fields)
 * @returns Promise<Restaurant> Updated restaurant
 * @throws OrganizationError if no active organization
 * @throws NotFoundError if restaurant doesn't exist
 * @throws PermissionError if user doesn't have permission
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
	const {
		name,
		slug,
		email,
		phone,
		address,
		subscriptionStatus,
		subscriptionPlan,
		subscriptionEndsAt,
		trialEndsAt,
		settings,
		isActive,
	} = restaurant;
	const beforeState = {
		name,
		slug,
		email,
		phone,
		address,
		subscriptionStatus,
		subscriptionPlan,
		subscriptionEndsAt,
		trialEndsAt,
		settings,
		isActive,
	};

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

	// Register audit log with before/after state
	const internalUserId = await getInternalUserId(authContext);
	await logAuditEvent({
		restaurantId: restaurant.id,
		userId: internalUserId,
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
