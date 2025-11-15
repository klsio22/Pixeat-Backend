import {
  integer,
  pgTable,
  timestamp,
  uuid,
  varchar,
  numeric,
  text,
  jsonb,
  index,
  foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/relations";
import { menuItems } from "./menuItems";
import { orders } from "./orders";
import { restaurants } from "./restaurants";

export const orderItems = pgTable("ORDER_ITEMS", {
  id: uuid().defaultRandom().primaryKey().notNull(),
  orderId: uuid("order_id").notNull(),
  menuItemId: uuid("menu_item_id").notNull(),
  restaurantId: uuid("restaurant_id").notNull(),
  name: varchar(),
  price: numeric(),
  quantity: integer().default(1),
  selectedOptions: jsonb("selected_options"),
  subtotal: numeric().notNull(),
  notes: text(),
  status: varchar().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
  index("idx_order_items_menu_item").using(
    "btree",
    table.menuItemId.asc().nullsLast().op("timestamptz_ops"),
    table.createdAt.asc().nullsLast().op("timestamptz_ops"),
  ),
  foreignKey({
    columns: [table.menuItemId],
    foreignColumns: [menuItems.id],
    name: "ORDER_ITEMS_menu_item_id_fkey",
  }),
  foreignKey({
    columns: [table.orderId],
    foreignColumns: [orders.id],
    name: "ORDER_ITEMS_order_id_fkey",
  }).onUpdate("cascade").onDelete("cascade"),
  foreignKey({
    columns: [table.restaurantId],
    foreignColumns: [restaurants.id],
    name: "ORDER_ITEMS_restaurant_id_fkey",
  }).onUpdate("cascade").onDelete("cascade"),
]);

export const orderItemsRelations = relations(orderItems, ({one}) => ({
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id]
  }),
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id]
  }),
  restaurant: one(restaurants, {
    fields: [orderItems.restaurantId],
    references: [restaurants.id]
  }),
}));
