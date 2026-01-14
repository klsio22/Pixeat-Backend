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
	id: t.String({
		format: "uuid",
		description: "Unique restaurant ID in the system",
	}),
	clerkOrgId: t.String({
		description: "Organization ID in Clerk",
	}),
	ownerId: t.String({
		format: "uuid",
		description: "User ID of the restaurant owner",
	}),

	// Campos sincronizados com Clerk (via Organization API)
	name: t.String({
		description: "Restaurant name",
	}),
	slug: t.Nullable(
		t.String({
			description: "Unique slug for friendly URLs",
		}),
	),
	avatarUrl: t.Nullable(
		t.String({
			format: "uri",
			description: "Restaurant logo URL",
		}),
	),

	// Campos exclusivos da aplicação
	email: t.Nullable(
		t.String({
			format: "email",
			description: "Restaurant contact email",
		}),
	),
	phone: t.Nullable(
		t.String({
			pattern: "^\\+55\\d{10,11}$",
			description: "Contact phone number in Brazilian format (+55XXXXXXXXXXX)",
		}),
	),
	address: t.Nullable(
		t.Record(t.String(), t.Unknown(), {
			description: "Complete restaurant address (JSONB)",
		}),
	),
	subscriptionStatus: t.Nullable(
		t.String({
			description: "Subscription status (active, cancelled, past_due, etc.)",
		}),
	),
	subscriptionPlan: t.Nullable(
		t.String({
			description: "Subscribed plan (free, basic, premium)",
		}),
	),
	subscriptionEndsAt: t.Nullable(
		t.String({
			format: "date-time",
			description: "Subscription end date",
		}),
	),
	trialEndsAt: t.Nullable(
		t.String({
			format: "date-time",
			description: "Trial period end date",
		}),
	),
	settings: t.Nullable(
		t.Record(t.String(), t.Unknown(), {
			description: "Custom restaurant settings (JSONB)",
		}),
	),
	metadata: t.Nullable(
		t.Record(t.String(), t.Unknown(), {
			description: "Additional metadata (JSONB)",
		}),
	),
	isActive: t.Boolean({
		default: true,
		description: "Flag indicating if restaurant is active",
	}),

	createdAt: t.Date({
		description: "Record creation timestamp",
	}),
	updatedAt: t.Nullable(
		t.Date({
			description: "Last update timestamp",
		}),
	),
});

export type Restaurant = Static<typeof RestaurantEntity>;
