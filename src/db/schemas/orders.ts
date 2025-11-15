import {
  pgTable,
  timestamp,
  uuid,
  varchar,
  jsonb,
  numeric,
  text,
  index,
  unique,
  foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/relations";
import { users } from "./users";
import { restaurants } from "./restaurants";
import { tables } from "./tables";
import { orderItems } from "./orderItems";

export const orders = pgTable("ORDERS", {
  id: uuid().defaultRandom().primaryKey().notNull(),
  orderNumber: varchar("order_number").notNull(),
  restaurantId: uuid("restaurant_id").notNull(),
  tableId: uuid("table_id"),
  customerId: uuid("customer_id"),
  customerInfo: jsonb("customer_info"),
  type: varchar().default("dine_in"),
  status: varchar().default("pending"),
  paymentStatus: varchar("payment_status").default("pending"),
  paymentMethod: varchar("payment_method"),
  paymentMetadata: jsonb("payment_metadata"),
  subtotal: numeric().notNull(),
  tax: numeric().default("0"),
  serviceFee: numeric("service_fee").default("0"),
  discount: numeric().default("0"),
  total: numeric().notNull(),
  notes: text(),
  specialRequests: text("special_requests"),
  confirmedAt: timestamp("confirmed_at", { mode: "string" }),
  preparedAt: timestamp("prepared_at", { mode: "string" }),
  completedAt: timestamp("completed_at", { mode: "string" }),
  cancelledAt: timestamp("cancelled_at", { mode: "string" }),
  cancellationReason: text("cancellation_reason"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
  index("idx_orders_customer").using(
    "btree",
    table.customerId.asc().nullsLast().op("uuid_ops"),
    table.createdAt.desc().nullsFirst().op("timestamptz_ops"),
  ),
  index("idx_orders_restaurant_status_created").using(
    "btree",
    table.restaurantId.asc().nullsLast().op("text_ops"),
    table.status.asc().nullsLast().op("uuid_ops"),
    table.createdAt.desc().nullsFirst().op("timestamptz_ops"),
  ),
  index("idx_orders_restaurant_updated").using(
    "btree",
    table.restaurantId.asc().nullsLast().op("uuid_ops"),
    table.updatedAt.desc().nullsFirst().op("uuid_ops"),
  ),
  foreignKey({
    columns: [table.customerId],
    foreignColumns: [users.id],
    name: "ORDERS_customer_id_fkey",
  }).onUpdate("cascade").onDelete("set null"),
  foreignKey({
    columns: [table.restaurantId],
    foreignColumns: [restaurants.id],
    name: "ORDERS_restaurant_id_fkey",
  }).onUpdate("cascade").onDelete("cascade"),
  foreignKey({
    columns: [table.tableId],
    foreignColumns: [tables.id],
    name: "ORDERS_table_id_fkey",
  }),
  unique("ORDERS_order_number_key").on(table.orderNumber),
]);

export const ordersRelations = relations(orders, ({one, many}) => ({
  orderItems: many(orderItems),
  user: one(users, {
    fields: [orders.customerId],
    references: [users.id]
  }),
  restaurant: one(restaurants, {
    fields: [orders.restaurantId],
    references: [restaurants.id]
  }),
  table: one(tables, {
    fields: [orders.tableId],
    references: [tables.id]
  }),
}));
