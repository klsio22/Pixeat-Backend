import {
	boolean,
	index,
	jsonb,
	pgTable,
	smallint,
	timestamp,
	unique,
	uuid,
	varchar,
	foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/relations";
import { restaurants } from "./restaurants";
import { qrCodes } from "./qrCodes";
import { reservations } from "./reservations";
import { orders } from "./orders";

export const tables = pgTable(
	"TABLES",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id"),
		number: smallint(),
		capacity: smallint(),
		qrCode: varchar("qr_code"),
		qrCodeUrl: varchar("qr_code_url"),
		status: varchar().default("available"),
		location: jsonb(),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { mode: "string" }),
	},
	(table) => [
		index("idx_tables_qr_code")
			.using("btree", table.qrCode.asc().nullsLast().op("text_ops"))
			.where(sql`(is_active = true)`),
		index("idx_tables_restaurant_status")
			.using(
				"btree",
				table.restaurantId.asc().nullsLast().op("text_ops"),
				table.status.asc().nullsLast().op("uuid_ops"),
			)
			.where(sql`(is_active = true)`),
		foreignKey({
			columns: [table.restaurantId],
			foreignColumns: [restaurants.id],
			name: "TABLES_restaurant_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		unique("tables_restaurant_number_unique").on(
			table.restaurantId,
			table.number,
		),
		unique("TABLES_qr_code_key").on(table.qrCode),
	],
);

export const tablesRelations = relations(tables, ({ one, many }) => ({
	restaurant: one(restaurants, {
		fields: [tables.restaurantId],
		references: [restaurants.id],
	}),
	qrCodes: many(qrCodes),
	reservations: many(reservations),
	orders: many(orders),
}));
