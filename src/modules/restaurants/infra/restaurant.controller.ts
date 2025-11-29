import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import { getUserByClerkIdUseCase } from "@/modules/users/application";
import {
	listUserRestaurantsUseCase,
	updateRestaurantUseCase,
} from "../application";
import { UpdateRestaurantDTO } from "../application/restaurant.dto";
import { RestaurantEntity } from "../domain/restaurant.entity";

/**
 * Restaurant Controller - MVP Version
 *
 * Rotas essenciais para o MVP:
 * - GET /restaurants/me - Lista restaurantes do usuário autenticado (como owner)
 * - PATCH /restaurants/:id - Atualizar restaurante do usuário autenticado
 */
export const RestaurantController = new Elysia({ prefix: "/restaurants" })
	.use(authPlugin)
	// ✅ MVP - Rota essencial: Listar restaurantes do usuário autenticado
	.get(
		"/me",
		async ({ auth, set }) => {
			const { userId } = auth();

			if (!userId) {
				set.status = 401;
				return { message: "Authentication required" };
			}

			try {
				// Buscar usuário para obter ID interno
				const user = await getUserByClerkIdUseCase(userId);

				// Buscar restaurantes onde o usuário é owner
				const restaurants = await listUserRestaurantsUseCase(user.id);

				return restaurants;
			} catch (error) {
				console.error("Error fetching user restaurants:", error);
				throw error;
			}
		},
		{
			response: {
				200: t.Array(RestaurantEntity),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
			},
			detail: {
				tags: ["Restaurants"],
				summary: "Get current user's restaurants",
				description:
					"Returns all restaurants where the authenticated user is the owner",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Atualizar restaurante do usuário autenticado
	.patch(
		"/:id",
		async ({ auth, params, body, set }) => {
			const { userId } = auth();

			if (!userId) {
				set.status = 401;
				return { message: "Authentication required" };
			}

			try {
				// Buscar usuário para obter ID interno
				const user = await getUserByClerkIdUseCase(userId);

				// Buscar restaurantes do usuário para verificar ownership
				const userRestaurants = await listUserRestaurantsUseCase(user.id);
				const restaurant = userRestaurants.find((r) => r.id === params.id);

				if (!restaurant) {
					set.status = 404;
					return { message: "Restaurant not found or access denied" };
				}

				// Atualizar restaurante
				const updated = await updateRestaurantUseCase(params.id, body);
				return updated;
			} catch (error) {
				console.error("Error updating restaurant:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({
					format: "uuid",
					description: "Restaurant's internal UUID",
				}),
			}),
			body: UpdateRestaurantDTO,
			response: {
				200: RestaurantEntity,
				400: t.Object({
					message: t.String({ example: "Invalid data format" }),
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
				summary: "Update restaurant",
				description:
					"Updates a restaurant owned by the authenticated user. Supports updating both Clerk fields (name, slug - synchronized via Clerk API and webhook) and application-specific fields (email, phone, address, etc. - updated directly in database).",
				security: [{ bearerAuth: [] }],
				responses: {
					200: {
						description: "Restaurant updated successfully",
					},
					400: {
						description:
							"Bad request - Invalid data format or validation error",
					},
					401: {
						description:
							"Unauthorized - Invalid or missing authentication token",
					},
					404: {
						description:
							"Restaurant not found or user doesn't own this restaurant",
					},
				},
			},
		},
	);
