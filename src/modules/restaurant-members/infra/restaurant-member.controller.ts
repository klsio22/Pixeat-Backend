import Elysia, { t } from "elysia";
import { getRestaurantByClerkOrgIdUseCase } from "@/modules/restaurants/application";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import {
	AuthenticationError,
	NotFoundError,
	OrganizationError,
	PermissionError,
} from "@/modules/shared/infra/errors";
import { isAdmin, requirePermission } from "@/modules/shared/infra/permissions";
import { requireOrgContext } from "@/modules/shared/infra/validation.middleware";
import { UserRepository } from "@/modules/users/infra/user.repository";
import {
	deleteMemberUseCase,
	inviteMemberUseCase,
	listRestaurantMembersPaginatedUseCase,
	listRestaurantMembersUseCase,
	updateMemberPermissionsUseCase,
} from "../application";
import {
	PaginatedRestaurantMembersDTO,
	PaginationQueryDTO,
	RestaurantMemberDTO,
} from "../application/restaurant-member.dto";
import { RestaurantMemberEntity } from "../domain/restaurant-member.entity";

/**
 * RestaurantMember Controller - MVP Version
 *
 * Rotas essenciais para o MVP:
 * - GET /members - Listar membros do restaurante ativo
 * - GET /members/:id - Obter detalhes de um membro específico
 * - POST /members/invite - Criar convite para novo membro (admin ou autorizado)
 * - DELETE /members/:id - Remover membro do restaurante (admin ou autorizado)
 * - PATCH /members/:id/permissions - Atualizar permissões de um membro (admin ou autorizado)
 *
 * Nota: Operações via Clerk SDK (o webhook sincroniza com o banco automaticamente)
 */
export const RestaurantMemberController = new Elysia({ prefix: "/members" })
	.use(authPlugin)
	// ✅ MVP - Rota essencial: Listar membros do restaurante ativo (com paginação)
	.get(
		"/",
		async ({ auth, set, query }) => {
			try {
				// Validar contexto de organização
				const { orgId } = requireOrgContext({ auth, set });

				// Buscar restaurante pelo orgId
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Extrair parâmetros de paginação
				const page = query.page ?? 1;
				const limit = query.limit ?? 10;

				// Listar membros com paginação
				return await listRestaurantMembersPaginatedUseCase(
					restaurant.id,
					page,
					limit,
				);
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
				console.error("Error listing members:", error);
				throw error;
			}
		},
		{
			query: PaginationQueryDTO,
			response: {
				200: PaginatedRestaurantMembersDTO,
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
				tags: ["Restaurant Members"],
				summary: "List restaurant members (paginated)",
				description:
					"Returns paginated members of the currently active restaurant. Requires authenticated user with active organization context. Use query parameters 'page' (default: 1) and 'limit' (default: 10, max: 100).",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Obter detalhes de um membro específico
	.get(
		"/:id",
		async ({ auth, params, set }) => {
			try {
				// Validar contexto de organização
				const { orgId } = requireOrgContext({ auth, set });

				// Buscar restaurante pelo orgId
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Buscar todos os membros e filtrar pelo ID
				const members = await listRestaurantMembersUseCase(restaurant.id);
				const member = members.find((m) => m.id === params.id);

				if (!member) {
					throw new NotFoundError("Member");
				}

				// Mapear para DTO (createdAt como string)
				return {
					id: member.id,
					restaurantId: member.restaurantId,
					userId: member.userId,
					role: member.role,
					permissions: member.permissions,
					isActive: member.isActive,
					createdAt: member.createdAt.toISOString(),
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
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				console.error("Error fetching member:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			response: {
				200: RestaurantMemberDTO,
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
					message: t.String({ example: "Member not found" }),
				}),
			},
			detail: {
				tags: ["Restaurant Members"],
				summary: "Get member details",
				description:
					"Returns details of a specific member from the currently active restaurant.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Criar convite para novo membro
	.post(
		"/invite",
		async ({ auth, body, set }) => {
			try {
				// Validar contexto de organização
				const authContext = requireOrgContext({ auth, set });
				const { userId, orgId } = authContext;

				// Buscar restaurante pelo orgId
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Verificar permissão: admin ou member com permissão de update em restaurants
				if (!isAdmin(authContext)) {
					await requirePermission(
						authContext,
						restaurant.id,
						"restaurants",
						"update",
					);
				}

				// Buscar o usuário convidando
				const inviter = await UserRepository.findByClerkUserId(userId);
				if (!inviter) {
					throw new NotFoundError("User");
				}

				// Criar convite via Clerk SDK
				const invitation = await inviteMemberUseCase({
					restaurantId: restaurant.id,
					inviterUserId: inviter.id,
					emailAddress: body.emailAddress,
					role: body.role || "member",
					redirectUrl: body.redirectUrl,
				});

				return invitation;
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
				if (error instanceof PermissionError) {
					set.status = 403;
					return { message: error.message };
				}
				console.error("Error creating invitation:", error);
				throw error;
			}
		},
		{
			body: t.Object({
				emailAddress: t.String({ format: "email" }),
				role: t.Optional(t.Union([t.Literal("admin"), t.Literal("member")])),
				redirectUrl: t.Optional(t.String({ format: "uri" })),
			}),
			response: {
				200: t.Object({
					invitationId: t.String(),
					emailAddress: t.String(),
					role: t.String(),
					status: t.String(),
					createdAt: t.String(),
				}),
				400: t.Object({
					message: t.String(),
				}),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				403: t.Object({
					message: t.String({
						example: "Insufficient permissions to invite members.",
					}),
				}),
				404: t.Object({
					message: t.String({ example: "Restaurant not found" }),
				}),
			},
			detail: {
				tags: ["Restaurant Members"],
				summary: "Invite new member",
				description:
					"Creates an invitation for a new member to join the restaurant. Only admins or members with restaurants.update permission can invite. The webhook will automatically create the member record when the invitation is accepted.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Remover membro do restaurante
	.delete(
		"/:id",
		async ({ auth, params, set }) => {
			try {
				// Validar contexto de organização
				const authContext = requireOrgContext({ auth, set });
				const { orgId } = authContext;

				// Buscar restaurante pelo orgId
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Verificar se o membro existe no restaurante
				const members = await listRestaurantMembersUseCase(restaurant.id);
				const memberToDelete = members.find((m) => m.id === params.id);

				if (!memberToDelete) {
					throw new NotFoundError("Member");
				}

				// Verificar permissão: admin ou member com permissão de delete em restaurants
				if (!isAdmin(authContext)) {
					await requirePermission(
						authContext,
						restaurant.id,
						"restaurants",
						"delete",
					);
				}

				// Deletar membro via Clerk SDK (webhook irá remover do DB)
				await deleteMemberUseCase(params.id);

				return {
					message:
						"Member deleted successfully. Database will be updated via webhook.",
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
				if (error instanceof NotFoundError) {
					set.status = 404;
					return { message: error.message };
				}
				if (error instanceof PermissionError) {
					set.status = 403;
					return { message: error.message };
				}
				console.error("Error deleting member:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			response: {
				200: t.Object({
					message: t.String(),
				}),
				400: t.Object({
					message: t.String(),
				}),
				401: t.Object({
					message: t.String({ example: "Authentication required" }),
				}),
				403: t.Object({
					message: t.String({
						example: "Insufficient permissions to delete members.",
					}),
				}),
				404: t.Object({
					message: t.String({ example: "Member not found" }),
				}),
			},
			detail: {
				tags: ["Restaurant Members"],
				summary: "Delete member",
				description:
					"Removes a member from the restaurant via Clerk SDK. Only admins or members with restaurants.delete permission can delete. The webhook will automatically remove the member record from the database.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Rota essencial: Atualizar permissões de um membro (admin ou com permissão)
	.patch(
		"/:id/permissions",
		async ({ auth, params, body, set }) => {
			try {
				// Validar contexto de organização
				const authContext = requireOrgContext({ auth, set });
				const { orgId } = authContext;

				// Buscar restaurante pelo orgId
				const restaurant = await getRestaurantByClerkOrgIdUseCase(orgId);

				if (!restaurant) {
					throw new NotFoundError("Restaurant");
				}

				// Verificar se o membro existe no restaurante
				const members = await listRestaurantMembersUseCase(restaurant.id);
				const memberToUpdate = members.find((m) => m.id === params.id);

				if (!memberToUpdate) {
					throw new NotFoundError("Member");
				}

				// Verificar permissão: admin ou member com permissão de update em restaurants
				if (!isAdmin(authContext)) {
					// Member precisa ter permissão para atualizar restaurante (gerenciar membros)
					await requirePermission(
						authContext,
						restaurant.id,
						"restaurants",
						"update",
					);
				}

				// Atualizar permissões do membro
				const updatedMember = await updateMemberPermissionsUseCase(
					params.id,
					body.permissions,
				);

				return updatedMember;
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
				if (error instanceof PermissionError) {
					set.status = 403;
					return { message: error.message };
				}
				console.error("Error updating member permissions:", error);
				throw error;
			}
		},
		{
			params: t.Object({
				id: t.String({ format: "uuid" }),
			}),
			body: t.Object({
				permissions: t.Object({
					restaurants: t.Optional(
						t.Object({
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
					menuCategories: t.Optional(
						t.Object({
							create: t.Boolean(),
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
					menuItems: t.Optional(
						t.Object({
							create: t.Boolean(),
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
					orders: t.Optional(
						t.Object({
							create: t.Boolean(),
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
					tables: t.Optional(
						t.Object({
							create: t.Boolean(),
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
					qrCodes: t.Optional(
						t.Object({
							create: t.Boolean(),
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
					reservations: t.Optional(
						t.Object({
							create: t.Boolean(),
							update: t.Boolean(),
							delete: t.Boolean(),
						}),
					),
				}),
			}),
			response: {
				200: RestaurantMemberEntity,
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
						example:
							"Insufficient permissions. Only admins or members with restaurants.update permission can manage member permissions.",
					}),
				}),
				404: t.Object({
					message: t.String({ example: "Member not found" }),
				}),
			},
			detail: {
				tags: ["Restaurant Members"],
				summary: "Update member permissions",
				description:
					"Updates the granular permissions of a specific member. Only admins or members with restaurants.update permission can perform this operation.",
				security: [{ bearerAuth: [] }],
			},
		},
	);
