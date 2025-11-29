import { type Static, t } from "elysia";

/**
 * Entidade Restaurant seguindo Domain-Driven Design
 * Representa um restaurante no sistema
 *
 * Campos gerenciados pelo Clerk (via Organization API):
 * - name: Nome da organização
 * - slug: Slug único da organização
 * - avatarUrl: URL da imagem (imageUrl no Clerk)
 * - clerkOrgId: ID da organização no Clerk
 * - ownerId: ID do criador (createdBy no Clerk)
 *
 * Campos gerenciados pela Aplicação:
 * - email: Email de contato do restaurante
 * - phone: Telefone de contato
 * - address: Endereço completo (JSONB)
 * - subscriptionStatus: Status da assinatura
 * - subscriptionPlan: Plano contratado
 * - subscriptionEndsAt: Data de término da assinatura
 * - trialEndsAt: Data de término do trial
 * - settings: Configurações customizadas (JSONB)
 * - metadata: Metadados adicionais (JSONB)
 * - isActive: Flag de ativação
 */
export const RestaurantEntity = t.Object({
	id: t.String({ format: "uuid" }),
	clerkOrgId: t.String(),
	ownerId: t.String({ format: "uuid" }),

	// Campos sincronizados com Clerk (via Organization API)
	name: t.String(),
	slug: t.Nullable(t.String()),
	avatarUrl: t.Nullable(t.String({ format: "uri" })),

	// Campos exclusivos da aplicação
	email: t.Nullable(t.String({ format: "email" })),
	phone: t.Nullable(t.String()),
	address: t.Nullable(t.Record(t.String(), t.Unknown())),
	subscriptionStatus: t.Nullable(t.String()),
	subscriptionPlan: t.Nullable(t.String()),
	subscriptionEndsAt: t.Nullable(t.String({ format: "date-time" })),
	trialEndsAt: t.Nullable(t.String({ format: "date-time" })),
	settings: t.Nullable(t.Record(t.String(), t.Unknown())),
	metadata: t.Nullable(t.Record(t.String(), t.Unknown())),
	isActive: t.Boolean({ default: true }),

	createdAt: t.String({ format: "date-time" }),
	updatedAt: t.Nullable(t.String({ format: "date-time" })),
});

export type Restaurant = Static<typeof RestaurantEntity>;
