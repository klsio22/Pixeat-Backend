import { sql } from "drizzle-orm";
import {
	bigint,
	foreignKey,
	index,
	integer,
	jsonb,
	numeric,
	pgTable,
	timestamp,
	unique,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { restaurants } from "./restaurants";

export const usageTracking = pgTable(
	"USAGE_TRACKING",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id").notNull(),
		period: varchar().notNull(),
		ordersCount: integer("orders_count").default(0),
		tablesCount: integer("tables_count").default(0),
		menuItemsCount: integer("menu_items_count").default(0),
		reservationsCount: integer("reservations_count").default(0),
		storageUsedBytes: bigint("storage_used_bytes", { mode: "number" }).default(
			sql`'0'`,
		),
		apiCallsCount: bigint("api_calls_count", { mode: "number" }).default(
			sql`'0'`,
		),
		revenue: numeric().default("0"),
		metadata: jsonb(),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
	},
	(table) => [
		index("idx_usage_tracking_restaurant_period").using(
			"btree",
			table.restaurantId.asc().nullsLast().op("text_ops"),
			table.period.asc().nullsLast().op("text_ops"),
		),
		foreignKey({
			columns: [table.restaurantId],
			foreignColumns: [restaurants.id],
			name: "USAGE_TRACKING_restaurant_id_fkey",
		}).onDelete("cascade"),
		unique("usage_tracking_restaurant_period_unique").on(
			table.restaurantId,
			table.period,
		),
	],
);

export const usageTrackingRelations = relations(usageTracking, ({ one }) => ({
	restaurant: one(restaurants, {
		fields: [usageTracking.restaurantId],
		references: [restaurants.id],
	}),
}));
