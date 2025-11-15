import {
  date,
  pgTable,
  smallint,
  time,
  timestamp,
  uuid,
  varchar,
  text,
  boolean,
  jsonb,
  index,
  foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/relations";
import { users } from "./users";
import { restaurants } from "./restaurants";
import { tables } from "./tables";

export const reservations = pgTable("RESERVATIONS", {
  id: uuid().defaultRandom().primaryKey().notNull(),
  restaurantId: uuid("restaurant_id").notNull(),
  tableId: uuid("table_id"),
  customerId: uuid("customer_id").notNull(),
  customerInfo: jsonb("customer_info"),
  partySize: smallint("party_size").notNull(),
  date: date().notNull(),
  time: time().notNull(),
  datetime: timestamp({ mode: "string" }).notNull(),
  status: varchar().default("pending"),
  specialRequests: text("special_requests"),
  confirmedAt: timestamp("confirmed_at", { mode: "string" }),
  seatedAt: timestamp("seated_at", { mode: "string" }),
  completedAt: timestamp("completed_at", { mode: "string" }),
  cancelledAt: timestamp("cancelled_at", { mode: "string" }),
  cancellationReason: text("cancellation_reason"),
  reminderSent: boolean("reminder_sent").default(false),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
  index("idx_reservations_restaurant_datetime").using(
    "btree",
    table.restaurantId.asc().nullsLast().op("timestamp_ops"),
    table.datetime.asc().nullsLast().op("timestamp_ops"),
    table.status.asc().nullsLast().op("text_ops"),
  ),
  foreignKey({
    columns: [table.customerId],
    foreignColumns: [users.id],
    name: "RESERVATIONS_customer_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.restaurantId],
    foreignColumns: [restaurants.id],
    name: "RESERVATIONS_restaurant_id_fkey",
  }).onUpdate("cascade").onDelete("cascade"),
  foreignKey({
    columns: [table.tableId],
    foreignColumns: [tables.id],
    name: "RESERVATIONS_table_id_fkey",
  }).onUpdate("cascade"),
]);

export const reservationsRelations = relations(reservations, ({one}) => ({
  user: one(users, {
    fields: [reservations.customerId],
    references: [users.id]
  }),
  restaurant: one(restaurants, {
    fields: [reservations.restaurantId],
    references: [restaurants.id]
  }),
  table: one(tables, {
    fields: [reservations.tableId],
    references: [tables.id]
  }),
}));
