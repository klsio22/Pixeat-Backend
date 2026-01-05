import { type Static, t } from "elysia";

/**
 * Entidade Table seguindo Domain-Driven Design
 * Representa uma mesa no restaurante
 *
 * Campos principais:
 * - number: Número identificador da mesa (único por restaurante)
 * - capacity: Capacidade máxima de pessoas
 * - status: Status atual da mesa (available, occupied, reserved, maintenance)
 * - location: Localização da mesa no restaurante (JSONB) - ex: { zone: "patio", section: "A", floor: 1 }
 * - isActive: Flag de ativação (para gerenciamento de reservas)
 *
 * Regras de negócio:
 * - Número da mesa deve ser único por restaurante
 * - Capacidade mínima de 1 pessoa
 * - Status deve ser controlado por validação
 */
export const TableEntity = t.Object({
	id: t.String({ format: "uuid" }),
	restaurantId: t.String({ format: "uuid" }),
	number: t.Number({ minimum: 1 }),
	capacity: t.Number({ minimum: 1 }),
	status: t.Union([
		t.Literal("available"),
		t.Literal("occupied"),
		t.Literal("reserved"),
		t.Literal("maintenance"),
	]),
	location: t.Nullable(
		t.Object(
			{
				zone: t.Optional(t.String()),
				section: t.Optional(t.String()),
				floor: t.Optional(t.Number()),
				notes: t.Optional(t.String()),
			},
			{
				additionalProperties: true,
			},
		),
	),
	isActive: t.Boolean({ default: true }),
	createdAt: t.Date(),
	updatedAt: t.Nullable(t.Date()),
});

export type Table = Static<typeof TableEntity>;
