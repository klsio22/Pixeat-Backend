import { sql } from "drizzle-orm";
import {
	boolean,
	foreignKey,
	index,
	pgTable,
	smallint,
	text,
	timestamp,
	unique,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { menuItems } from "./menuItems";
import { restaurants } from "./restaurants";

export const menuCategories = pgTable(
	"MENU_CATEGORIES",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id").notNull(),
		name: varchar().notNull(),
		description: text(),
		imageUrl: varchar("image_url"),
		displayOrder: smallint("display_order").default(sql`'0'`),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
	},
	(table) => [
		index("idx_menu_categories_restaurant_order")
			.using(
				"btree",
				table.restaurantId.asc().nullsLast().op("int2_ops"),
				table.displayOrder.asc().nullsLast().op("int2_ops"),
			)
			.where(sql`(is_active = true)`),
		foreignKey({
			columns: [table.restaurantId],
			foreignColumns: [restaurants.id],
			name: "MENU_CATEGORIES_restaurant_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		unique("menu_categories_restaurant_name_unique").on(
			table.restaurantId,
			table.name,
		),
	],
);

export const menuCategoriesRelations = relations(
	menuCategories,
	({ one, many }) => ({
		menuItems: many(menuItems),
		restaurant: one(restaurants, {
			fields: [menuCategories.restaurantId],
			references: [restaurants.id],
		}),
	}),
);
