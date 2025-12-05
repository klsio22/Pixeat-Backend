import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	getRestaurantByClerkOrgIdUseCase,
	updateRestaurantUseCase,
} from "../application";
import { UpdateRestaurantDTO } from "../application/restaurant.dto";
import { RestaurantEntity } from "../domain/restaurant.entity";

/**
 * Restaurant Controller - MVP Version
 *
 * Rotas essenciais para o MVP:
 * - GET /restaurants/me - Retorna restaurante ativo (obtido via orgId do contexto de auth)
 * - PATCH /restaurants/me - Atualizar restaurante ativo (obtido via orgId do contexto de auth)
 */
export const RestaurantController = new Elysia({ prefix: "/restaurants" })
	.use(authPlugin)
	// ✅ MVP - Rota essencial: Obter restaurante ativo do usuário autenticado
	.get(
		"/me",
		async ({ auth, set }) => {
			const { userId, orgId } = auth();

			if (!userId) {
				set.status = 401;
				return { message: "Authentication required" };
			}

			if (!orgId) {
				set.status = 400;
				return {
					message: "No active organization. Please select a restaurant first.",
				};
			}

			try {
				// Buscar restaurante pelo orgId do contexto de autenticação
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					set.status = 404;
					return { message: "Restaurant not found" };
				}

				return restaurant;
			} catch (error) {
				console.error("Error fetching restaurant:", error);
				throw error;
			}
		},
		{
			response: {
				200: RestaurantEntity,
				400: t.Object({
					message: t.String({
						example:
							"No active organization. Please select a restaurant first.",
					}),
				}),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				404: t.Object({
					message: t.String({ example: "Restaurant not found" }),
				}),
			},
			detail: {
				tags: ["Restaurants"],
				summary: "Get active restaurant",
				description:
					"Returns the currently active restaurant (obtained from orgId in authentication context). User must have an active organization selected.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Atualizar restaurante do usuário autenticado
	.patch(
		"/me",
		async ({ auth, body, set }) => {
			const { userId, orgId } = auth();

			if (!userId) {
				set.status = 401;
				return { message: "Authentication required" };
			}

			if (!orgId) {
				set.status = 400;
				return {
					message: "No active organization. Please select a restaurant first.",
				};
			}

			try {
				// Buscar restaurante pelo orgId do contexto de autenticação
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					set.status = 404;
					return { message: "Restaurant not found" };
				}

				// Atualizar restaurante
				const updated = await updateRestaurantUseCase(restaurant.id, body);
				return updated;
			} catch (error) {
				console.error("Error updating restaurant:", error);
				throw error;
			}
		},
		{
			body: UpdateRestaurantDTO,
			response: {
				200: RestaurantEntity,
				400: t.Object({
					message: t.String({
						example:
							"No active organization. Please select a restaurant first.",
					}),
				}),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				404: t.Object({
					message: t.String({ example: "Restaurant not found" }),
				}),
			},
			detail: {
				tags: ["Restaurants"],
				summary: "Update active restaurant",
				description:
					"Updates the currently active restaurant (obtained from orgId in authentication context). User must have an active organization selected. Supports updating both Clerk fields (name, slug - synchronized via Clerk API and webhook) and application-specific fields (email, phone, address, etc. - updated directly in database).",
				security: [{ bearerAuth: [] }],
				responses: {
					200: {
						description: "Restaurant updated successfully",
					},
					400: {
						description:
							"Bad request - No active organization or invalid data format",
					},
					401: {
						description:
							"Unauthorized - Invalid or missing authentication token",
					},
					404: {
						description: "Restaurant not found in database",
					},
				},
			},
		},
	);
