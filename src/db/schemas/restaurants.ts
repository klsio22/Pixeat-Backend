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
import { relations } from "drizzle-orm/relations";
import { users } from "./users";
import { usageTracking } from "./usageTracking";
import { tables } from "./tables";
import { qrCodes } from "./qrCodes";
import { menuItems } from "./menuItems";
import { restaurantMembers } from "./restaurantMembers";
import { reservations } from "./reservations";
import { orderItems } from "./orderItems";
import { auditLog } from "./auditLog";
import { menuCategories } from "./menuCategories";
import { orders } from "./orders";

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

export const restaurantsRelations = relations(restaurants, ({one, many}) => ({
  usageTrackings: many(usageTracking),
  tables: many(tables),
  qrCodes: many(qrCodes),
  menuItems: many(menuItems),
  user: one(users, {
    fields: [restaurants.ownerId],
    references: [users.id]
  }),
  restaurantMembers: many(restaurantMembers),
  reservations: many(reservations),
  orderItems: many(orderItems),
  auditLogs: many(auditLog),
  menuCategories: many(menuCategories),
  orders: many(orders),
}));
