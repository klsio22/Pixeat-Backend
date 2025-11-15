import {
  bigint,
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
  text,
  index,
  foreignKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { users } from "./users";
import { restaurants } from "./restaurants";

export const auditLog = pgTable("AUDIT_LOG", {
  id: bigint({ mode: "number" }).primaryKey().generatedByDefaultAsIdentity({
    name: "AUDIT_LOG_id_seq",
    startWith: 1,
    increment: 1,
    minValue: 1,
    maxValue: 9223372036854775807,
  }),
  restaurantId: uuid("restaurant_id").notNull(),
  userId: uuid("user_id"),
  action: varchar(),
  entityType: varchar("entity_type"),
  entityId: uuid("entity_id").defaultRandom(),
  changes: jsonb(),
  ipAddress: varchar("ip_address"),
  userAgent: text("user_agent"),
  metadata: jsonb(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow().notNull(),
}, (table) => [
  index("idx_audit_log_entity").using(
    "btree",
    table.entityType.asc().nullsLast().op("text_ops"),
    table.entityId.asc().nullsLast().op("uuid_ops"),
  ),
  index("idx_audit_log_restaurant_created").using(
    "btree",
    table.restaurantId.asc().nullsLast().op("uuid_ops"),
    table.createdAt.desc().nullsFirst().op("timestamptz_ops"),
  ),
  foreignKey({
    columns: [table.restaurantId],
    foreignColumns: [restaurants.id],
    name: "AUDIT_LOG_restaurant_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [users.id],
    name: "AUDIT_LOG_user_id_fkey",
  }).onDelete("set null"),
]);

export const auditLogRelations = relations(auditLog, ({one}) => ({
  restaurant: one(restaurants, {
    fields: [auditLog.restaurantId],
    references: [restaurants.id]
  }),
  user: one(users, {
    fields: [auditLog.userId],
    references: [users.id]
  }),
}));
