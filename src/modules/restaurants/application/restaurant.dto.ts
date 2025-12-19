import { type Static, t } from "elysia";

/**
 * DTO para retorno de dados de Restaurant via API
 *
 * Expõe apenas os campos necessários para o cliente
 */
export const RestaurantDTO = t.Object({
	id: t.String({ format: "uuid" }),
	clerkOrgId: t.String(),
	ownerId: t.String({ format: "uuid" }),
	name: t.String(),
	slug: t.Nullable(t.String()),
	email: t.Nullable(t.String({ format: "email" })),
	phone: t.Nullable(t.String()),
	address: t.Nullable(t.Record(t.String(), t.Unknown())),
	subscriptionStatus: t.Nullable(t.String()),
	subscriptionPlan: t.Nullable(t.String()),
	avatarUrl: t.Nullable(t.String({ format: "uri" })),
	isActive: t.Boolean(),
	createdAt: t.Date(),
});

export type RestaurantDTOType = Static<typeof RestaurantDTO>;

/**
 * DTO para atualizar Restaurant
 * Separa campos do Clerk (sync via Clerk API) e campos do App (update direto no DB)
 */
export const UpdateRestaurantDTO = t.Object({
	// Campos do Clerk (sync via Clerk Organization API)
	clerkFields: t.Optional(
		t.Object({
			name: t.Optional(t.String({ minLength: 2, maxLength: 100 })),
			slug: t.Optional(t.String({ minLength: 2, maxLength: 50 })),
		}),
	),

	// Campos do app (update direto no DB)
	appFields: t.Optional(
		t.Object({
			email: t.Optional(t.String({ format: "email" })),
			phone: t.Optional(t.String({ pattern: "^\\+55\\d{10,11}$" })),
			address: t.Optional(t.Record(t.String(), t.Unknown())),
			subscriptionStatus: t.Optional(t.String()),
			subscriptionPlan: t.Optional(t.String()),
			subscriptionEndsAt: t.Optional(t.String({ format: "date-time" })),
			trialEndsAt: t.Optional(t.String({ format: "date-time" })),
			settings: t.Optional(t.Record(t.String(), t.Unknown())),
			metadata: t.Optional(t.Record(t.String(), t.Unknown())),
			isActive: t.Optional(t.Boolean()),
		}),
	),
});

export type UpdateRestaurantInput = Static<typeof UpdateRestaurantDTO>;

/**
 * DTO para criar Restaurant via Clerk SDK
 * Usado pelos use cases que criam organizações no Clerk
 */
export const CreateRestaurantDTO = t.Object({
	name: t.String({ minLength: 2, maxLength: 100 }),
	slug: t.Optional(t.Nullable(t.String({ minLength: 2, maxLength: 50 }))),
	createdBy: t.String(), // Clerk User ID
	email: t.Optional(t.Nullable(t.String({ format: "email" }))),
	phone: t.Optional(t.String({ pattern: "^\\+55\\d{10,11}$" })),
	address: t.Optional(t.Nullable(t.Record(t.String(), t.Unknown()))),
	subscriptionStatus: t.Optional(t.Nullable(t.String())),
	subscriptionPlan: t.Optional(t.Nullable(t.String())),
	subscriptionEndsAt: t.Optional(t.Nullable(t.String({ format: "date-time" }))),
	trialEndsAt: t.Optional(t.Nullable(t.String({ format: "date-time" }))),
	settings: t.Optional(t.Nullable(t.Record(t.String(), t.Unknown()))),
	metadata: t.Optional(t.Nullable(t.Record(t.String(), t.Unknown()))),
});

export type CreateRestaurantInput = Static<typeof CreateRestaurantDTO>;
