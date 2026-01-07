import { sql } from "drizzle-orm";
import {
	boolean,
	foreignKey,
	index,
	integer,
	jsonb,
	pgTable,
	smallint,
	text,
	timestamp,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { menuCategories } from "./menuCategories";
import { orderItems } from "./orderItems";
import { restaurants } from "./restaurants";

export const menuItems = pgTable(
	"MENU_ITEMS",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id").notNull(),
		categoryId: uuid("category_id"),
		name: varchar().notNull(),
		description: text(),
		priceInCents: integer("price_in_cents").notNull(),
		imageUrl: varchar("image_url"),
		imageThumbnailUrl: varchar("image_thumbnail_url"),
		options: jsonb(),
		allergens: text().array(),
		tags: text().array(),
		isAvailable: boolean("is_available").default(true).notNull(),
		isFeatured: boolean("is_featured").default(false).notNull(),
		displayOrder: smallint("display_order"),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
	},
	(table) => [
		index("idx_menu_items_category_available")
			.using(
				"btree",
				table.categoryId.asc().nullsLast().op("uuid_ops"),
				table.displayOrder.asc().nullsLast().op("int2_ops"),
			)
			.where(sql`(is_available = true)`),
		index("idx_menu_items_description_trgm").using(
			"gin",
			table.description.asc().nullsLast().op("gin_trgm_ops"),
		),
		index("idx_menu_items_name_trgm").using(
			"gin",
			table.name.asc().nullsLast().op("gin_trgm_ops"),
		),
		foreignKey({
			columns: [table.categoryId],
			foreignColumns: [menuCategories.id],
			name: "MENU_ITEMS_category_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("set null"),
		foreignKey({
			columns: [table.restaurantId],
			foreignColumns: [restaurants.id],
			name: "MENU_ITEMS_restaurant_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
	],
);

export const menuItemsRelations = relations(menuItems, ({ one, many }) => ({
	menuCategory: one(menuCategories, {
		fields: [menuItems.categoryId],
		references: [menuCategories.id],
	}),
	restaurant: one(restaurants, {
		fields: [menuItems.restaurantId],
		references: [restaurants.id],
	}),
	orderItems: many(orderItems),
}));
