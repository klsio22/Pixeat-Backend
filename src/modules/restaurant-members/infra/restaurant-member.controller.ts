import Elysia, { t } from "elysia";
import { authPlugin } from "@/modules/shared/infra/auth.middleware";
import { getActiveRestaurant } from "@/modules/shared/infra/restaurant.helper";
import {
	deleteMemberUseCase,
	getMemberByIdUseCase,
	inviteMemberUseCase,
	listRestaurantMembersPaginatedUseCase,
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
 * Essential routes for MVP:
 * - GET /members - List active restaurant members
 * - GET /members/:id - Get specific member details
 * - POST /members/invite - Create invite for new member (admin or authorized)
 * - DELETE /members/:id - Remove member from restaurant (admin or authorized)
 * - PATCH /members/:id/permissions - Update member permissions (admin or authorized)
 *
 * Note: Operations via Clerk SDK (webhook synchronizes with database automatically)
 */
export const RestaurantMemberController = new Elysia({ prefix: "/members" })
	.use(authPlugin)
	// ✅ MVP - Essential route: List active restaurant members (with pagination)
	.get(
		"/",
		async ({ auth, query }) => {
			const restaurant = await getActiveRestaurant(auth());

			const page = query.page ?? 1;
			const limit = query.limit ?? 10;

			return await listRestaurantMembersPaginatedUseCase(
				restaurant.id,
				page,
				limit,
			);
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
				tags: ["Restaurant Member"],
				summary: "List restaurant members (paginated)",
				description:
					"Returns paginated members of the currently active restaurant. Requires authenticated user with active organization context. Use query parameters 'page' (default: 1) and 'limit' (default: 10, max: 100).",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Get member details
	.get(
		"/:id",
		async ({ auth, params }) => {
			const restaurant = await getActiveRestaurant(auth());

			const member = await getMemberByIdUseCase(params.id, restaurant.id);

			return {
				id: member.id,
				restaurantId: member.restaurantId,
				userId: member.userId,
				role: member.role,
				permissions: member.permissions,
				isActive: member.isActive,
				createdAt: member.createdAt.toISOString(),
			};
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
				tags: ["Restaurant Member"],
				summary: "Get member details",
				description:
					"Returns details of a specific member from the currently active restaurant.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Create (invite) new member
	.post(
		"/",
		async ({ auth, body }) => {
			return await inviteMemberUseCase(auth(), {
				emailAddress: body.emailAddress,
				role: body.role || "member",
				redirectUrl: body.redirectUrl,
			});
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
				tags: ["Restaurant Member"],
				summary: "Create member (invite)",
				description:
					"Creates a new member by sending an invitation to join the restaurant. Only admins or members with restaurants.update permission can create members. The webhook will automatically create the member record when the invitation is accepted.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Remove restaurant member
	.delete(
		"/:id",
		async ({ auth, params }) => {
			await deleteMemberUseCase(params.id, auth());
			return {
				message:
					"Member deleted successfully. Database will be updated via webhook.",
			};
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
				tags: ["Restaurant Member"],
				summary: "Delete member",
				description:
					"Removes a member from the restaurant via Clerk SDK. Only admins or members with restaurants.delete permission can delete. The webhook will automatically remove the member record from the database.",
				security: [{ bearerAuth: [] }],
			},
		},
	)
	// ✅ MVP - Essential route: Update member permissions (admin or with permission)
	.patch(
		"/:id/permissions",
		async ({ auth, params, body }) => {
			const restaurant = await getActiveRestaurant(auth());

			return await updateMemberPermissionsUseCase(
				params.id,
				restaurant.id,
				body.permissions,
				auth(),
			);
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
				tags: ["Restaurant Member"],
				summary: "Update member permissions",
				description:
					"Updates the granular permissions of a specific member. Only admins or members with restaurants.update permission can perform this operation.",
				security: [{ bearerAuth: [] }],
			},
		},
	);
