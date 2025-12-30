import { type Static, t } from "elysia";

/**
 * Filtros para listagem de membros
 */
export interface ListMembersFilters {
	name?: string;
	role?: string;
	isActive?: boolean;
}

/**
 * DTO para retorno de dados de RestaurantMember via API
 */
export const RestaurantMemberDTO = t.Object({
	id: t.String({ format: "uuid" }),
	restaurantId: t.String({ format: "uuid" }),
	userId: t.String({ format: "uuid" }),
	role: t.String(),
	permissions: t.Nullable(t.Record(t.String(), t.Unknown())),
	isActive: t.Boolean(),
	createdAt: t.String({ format: "date-time" }),
});

export type RestaurantMemberDTOType = Static<typeof RestaurantMemberDTO>;

/**
 * DTO estendido que inclui informações do restaurante
 */
export const RestaurantMemberWithRestaurantDTO = t.Object({
	id: t.String({ format: "uuid" }),
	restaurantId: t.String({ format: "uuid" }),
	restaurantName: t.String(),
	restaurantSlug: t.Nullable(t.String()),
	userId: t.String({ format: "uuid" }),
	role: t.String(),
	permissions: t.Nullable(t.Record(t.String(), t.Unknown())),
	isActive: t.Boolean(),
	createdAt: t.String({ format: "date-time" }),
});

export type RestaurantMemberWithRestaurantDTOType = Static<
	typeof RestaurantMemberWithRestaurantDTO
>;

/**
 * DTO para atualizar RestaurantMember
 * Separa campos do Clerk e campos do App
 *
 * Nota: Role é gerenciado pelo Clerk mas não tem API direta para update.
 * Updates de role devem ser feitos via Clerk Dashboard.
 * Para testes/MVP, permitimos update direto no DB.
 */
export const UpdateRestaurantMemberDTO = t.Object({
	// Campos do Clerk (nota: sem API direta, deve usar Dashboard)
	// Por enquanto permitido para testes/MVP
	clerkFields: t.Optional(
		t.Object({
			role: t.Optional(
				t.Union([
					t.Literal("owner"),
					t.Literal("admin"),
					t.Literal("manager"),
					t.Literal("staff"),
					t.Literal("member"),
				]),
			),
		}),
	),

	// Campos do app (update direto no DB)
	appFields: t.Optional(
		t.Object({
			permissions: t.Optional(t.Record(t.String(), t.Unknown())),
			isActive: t.Optional(t.Boolean()),
		}),
	),
});

export type UpdateRestaurantMemberInput = Static<
	typeof UpdateRestaurantMemberDTO
>;

/**
 * DTO para paginação e filtros de membros
 */
export const PaginationQueryDTO = t.Object({
	page: t.Optional(t.Number({ minimum: 1, default: 1 })),
	limit: t.Optional(t.Number({ minimum: 1, maximum: 100, default: 10 })),
	// Filtros
	name: t.Optional(t.String({ minLength: 1 })),
	role: t.Optional(t.String()),
	isActive: t.Optional(t.Boolean()),
});

export type PaginationQuery = Static<typeof PaginationQueryDTO>;

export const PaginatedRestaurantMembersDTO = t.Object({
	data: t.Array(RestaurantMemberDTO),
	meta: t.Object({
		total: t.Number(),
		page: t.Number(),
		limit: t.Number(),
		totalPages: t.Number(),
	}),
});

export type PaginatedRestaurantMembers = Static<
	typeof PaginatedRestaurantMembersDTO
>;
