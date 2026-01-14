import { type Static, t } from "elysia";

/**
 * Table Entity
 *
 * Represents a table in the restaurant.
 *
 * Main fields:
 * - number: Table identifier number (unique per restaurant)
 * - capacity: Maximum people capacity
 * - status: Current table status (available, occupied, reserved, maintenance)
 * - location: Table location in restaurant (JSONB) - e.g., { zone: "patio", section: "A", floor: 1 }
 * - isActive: Activation flag (for reservation management)
 *
 * Business rules:
 * - Table number must be unique per restaurant
 * - Minimum capacity of 1 person
 * - Status must be controlled by validation
 */
export const TableEntity = t.Object({
	id: t.String({
		format: "uuid",
		description: "Unique table ID",
	}),
	restaurantId: t.String({
		format: "uuid",
		description: "Owner restaurant ID",
	}),
	number: t.Number({
		minimum: 1,
		description: "Table identifier number (unique per restaurant)",
	}),
	capacity: t.Number({
		minimum: 1,
		description: "Maximum people capacity",
	}),
	status: t.Union(
		[
			t.Literal("available"),
			t.Literal("occupied"),
			t.Literal("reserved"),
			t.Literal("maintenance"),
		],
		{
			description: "Current table status",
		},
	),
	location: t.Nullable(
		t.Object(
			{
				zone: t.Optional(
					t.String({
						description: "Table zone (e.g., patio, main hall)",
					}),
				),
				section: t.Optional(
					t.String({
						description: "Table section (e.g., A, B, C)",
					}),
				),
				floor: t.Optional(
					t.Number({
						description: "Floor where table is located",
					}),
				),
				notes: t.Optional(
					t.String({
						description: "Additional location notes",
					}),
				),
			},
			{
				additionalProperties: true,
				description: "Detailed table location (JSONB)",
			},
		),
	),
	isActive: t.Boolean({
		default: true,
		description: "Flag indicating if table is active for use",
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

export type Table = Static<typeof TableEntity>;
