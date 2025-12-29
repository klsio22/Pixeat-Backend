import { type Static, t } from "elysia";

/**
 * DTO para criação de mesa
 */
export const CreateTableDTO = t.Object({
	number: t.Number({ minimum: 1 }),
	capacity: t.Number({ minimum: 1 }),
	status: t.Optional(
		t.Union([
			t.Literal("available"),
			t.Literal("occupied"),
			t.Literal("reserved"),
			t.Literal("maintenance"),
		]),
	),
	location: t.Optional(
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
});

export type CreateTableInput = Static<typeof CreateTableDTO>;

/**
 * DTO para atualização de mesa
 */
export const UpdateTableDTO = t.Object({
	number: t.Optional(t.Number({ minimum: 1 })),
	capacity: t.Optional(t.Number({ minimum: 1 })),
	status: t.Optional(
		t.Union([
			t.Literal("available"),
			t.Literal("occupied"),
			t.Literal("reserved"),
			t.Literal("maintenance"),
		]),
	),
	location: t.Optional(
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
});

export type UpdateTableInput = Static<typeof UpdateTableDTO>;
