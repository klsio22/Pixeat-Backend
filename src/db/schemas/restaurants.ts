import {
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
  boolean,
  index,
  unique,
  foreignKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";

export const restaurants = pgTable("RESTAURANTS", {
  id: uuid().defaultRandom().primaryKey().notNull(),
  clerkOrgId: varchar("clerk_org_id").notNull(),
  ownerId: uuid("owner_id").defaultRandom().notNull(),
  name: varchar().notNull(),
  slug: varchar(),
  email: varchar(),
  phone: varchar(),
  address: jsonb(),
  subscriptionStatus: varchar("subscription_status"),
  subscriptionPlan: varchar("subscription_plan"),
  subscriptionEndsAt: timestamp("subscription_ends_at", { mode: "string" }),
  trialEndsAt: timestamp("trial_ends_at", { mode: "string" }),
  settings: jsonb(),
  metadata: jsonb(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
    .defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: "string" }),
  avatarUrl: varchar("avatar_url"),
}, (table) => [
  index("idx_restaurants_name_trgm").using(
    "gin",
    table.name.asc().nullsLast().op("gin_trgm_ops"),
  ),
  foreignKey({
    columns: [table.ownerId],
    foreignColumns: [users.id],
    name: "RESTAURANTS_owner_id_fkey",
  }).onDelete("cascade"),
  unique("RESTAURANTS_clerk_org_id_key").on(table.clerkOrgId),
  unique("RESTAURANTS_slug_key").on(table.slug),
]);
