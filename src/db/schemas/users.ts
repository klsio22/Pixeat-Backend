import {
  pgTable,
  timestamp,
  uuid,
  varchar,
  jsonb,
  index,
  unique,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable("USERS", {
  id: uuid().defaultRandom().primaryKey().notNull(),
  clerkUserId: varchar("clerk_user_id").notNull(),
  firstName: varchar("first_name").notNull(),
  avatarUrl: varchar("avatar_url"),
  phone: varchar(),
  metadata: jsonb(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }),
  lastName: varchar("last_name").notNull(),
  email: varchar(),
}, (table) => [
  index("idx_users_clerk_user_id").using(
    "btree",
    table.clerkUserId.asc().nullsLast().op("text_ops"),
  ),
  unique("Users_clerk_user_id_key").on(table.clerkUserId),
]);
