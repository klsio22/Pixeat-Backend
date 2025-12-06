import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	AuthenticationError,
	NotFoundError,
	OrganizationError,
	PermissionError,
} from "@/modules/shared/infra/errors";
import { isAdmin, requirePermission } from "@/modules/shared/infra/permissions";
import { requireOrgContext } from "@/modules/shared/infra/validation.middleware";
import {
	deleteRestaurantFromClerkUseCase,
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
 * - DELETE /restaurants/me - Deletar restaurante ativo (somente admin via Clerk SDK)
 */
export const RestaurantController = new Elysia({ prefix: "/restaurants" })
	.use(authPlugin)
	// ✅ MVP - Rota essencial: Obter restaurante ativo do usuário autenticado
	.get(
		"/me",
		async ({ auth, set }) => {
			try {
				// Validar contexto de organização
				const { orgId } = requireOrgContext({ auth, set });

				// Buscar restaurante pelo orgId do contexto de autenticação
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				return restaurant;
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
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
			try {
				// Validar contexto de organização
				const authContext = requireOrgContext({ auth, set });
				const { orgId, orgRole } = authContext;

				// Buscar restaurante e verificar permissão em paralelo (se não for admin)
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Verificar permissão: admin tem acesso total, member precisa ter permissão
				if (orgRole !== "admin") {
					await requirePermission(
						authContext,
						restaurant.id,
						"restaurants",
						"update",
					);
				}

				// Atualizar restaurante
				const updated = await updateRestaurantUseCase(restaurant.id, body);
				return updated;
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				if (error instanceof Error && error.message.includes("permissão")) {
					set.status = 403;
					return { message: error.message };
				}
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
				403: t.Object({
					message: t.String({
						example: "you do not have permission to update restaurants",
					}),
				}),
				404: t.Object({
					message: t.String({ example: "Restaurant not found" }),
				}),
			},
			detail: {
				tags: ["Restaurants"],
				summary: "Update active restaurant",
				description:
					"Updates the currently active restaurant (obtained from orgId in authentication context). User must have an active organization selected and appropriate permissions. Admins have full access. Members need 'restaurants.update' permission. Supports updating both Clerk fields (name, slug - synchronized via Clerk API and webhook) and application-specific fields (email, phone, address, etc. - updated directly in database).",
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
					403: {
						description:
							"Forbidden - User does not have permission to update restaurant",
					},
					404: {
						description: "Restaurant not found in database",
					},
				},
			},
		},
	)
	// ✅ MVP - Rota essencial: Deletar restaurante ativo (somente admin)
	.delete(
		"/me",
		async ({ auth, set }) => {
			try {
				// Validar contexto de organização
				const authContext = requireOrgContext({ auth, set });
				const { orgId } = authContext;

				// Verificar se é admin (somente admin pode deletar organização)
				if (!isAdmin(authContext)) {
					throw new PermissionError(
						"Only organization admins can delete the restaurant",
					);
				}

				// Buscar restaurante pelo orgId
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Deletar organização via Clerk SDK (webhook irá remover do DB)
				await deleteRestaurantFromClerkUseCase({ clerkOrgId: orgId });

				return {
					message:
						"Restaurant deleted successfully. Database will be updated via webhook.",
				};
			} catch (error) {
				if (error instanceof AuthenticationError) {
					set.status = 401;
					return { message: error.message };
				}
				if (error instanceof OrganizationError) {
					set.status = 400;
					return { message: error.message };
				}
				if (error instanceof PermissionError) {
					set.status = 403;
					return { message: error.message };
				}
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				console.error("Error deleting restaurant:", error);
				throw error;
			}
		},
		{
			response: {
				200: t.Object({
					message: t.String(),
				}),
				400: t.Object({
					message: t.String({
						example:
							"No active organization. Please select a restaurant first.",
					}),
				}),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				403: t.Object({
					message: t.String({
						example: "Only organization admins can delete the restaurant",
					}),
				}),
				404: t.Object({
					message: t.String({ example: "Restaurant not found" }),
				}),
			},
			detail: {
				tags: ["Restaurants"],
				summary: "Delete current restaurant",
				description:
					"Deletes the currently active restaurant (organization) via Clerk SDK. Only organization admins can delete the restaurant. The webhook will automatically remove all associated data from the database including members, menus, orders, etc.",
				security: [{ bearerAuth: [] }],
			},
		},
	);
