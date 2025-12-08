import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	foreignKey,
	jsonb,
	pgTable,
	timestamp,
	unique,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { restaurants } from "./restaurants";
import { tables } from "./tables";

export const qrCodes = pgTable(
	"QR_CODES",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id").notNull(),
		tableId: uuid("table_id"),
		code: varchar().notNull(),
		type: varchar().notNull(),
		url: varchar().notNull(),
		imageUrl: varchar("image_url"),
		metadata: jsonb(),
		scanCount: bigint("scan_count", { mode: "number" }).default(sql`'0'`),
		lastScannedAt: timestamp("last_scanned_at", { mode: "string" }),
		isActive: boolean("is_active").default(true).notNull(),
		expiresAt: timestamp("expires_at", { mode: "string" }),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
	},
	(table) => [
		foreignKey({
			columns: [table.restaurantId],
			foreignColumns: [restaurants.id],
			name: "QR_CODES_restaurant_id_fkey",
		}).onDelete("cascade"),
		foreignKey({
			columns: [table.tableId],
			foreignColumns: [tables.id],
			name: "QR_CODES_table_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		unique("QR_CODES_code_key").on(table.code),
	],
);

export const qrCodesRelations = relations(qrCodes, ({ one }) => ({
	restaurant: one(restaurants, {
		fields: [qrCodes.restaurantId],
		references: [restaurants.id],
	}),
	table: one(tables, {
		fields: [qrCodes.tableId],
		references: [tables.id],
	}),
}));
