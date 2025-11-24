import {
	boolean,
	foreignKey,
	index,
	jsonb,
	pgTable,
	timestamp,
	unique,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { auditLog } from "./auditLog";
import { menuCategories } from "./menuCategories";
import { menuItems } from "./menuItems";
import { orderItems } from "./orderItems";
import { orders } from "./orders";
import { qrCodes } from "./qrCodes";
import { reservations } from "./reservations";
import { restaurantMembers } from "./restaurantMembers";
import { tables } from "./tables";
import { usageTracking } from "./usageTracking";
import { users } from "./users";

export const restaurants = pgTable(
	"RESTAURANTS",
	{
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
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
		avatarUrl: varchar("avatar_url"),
	},
	(table) => [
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
	],
);

export const restaurantsRelations = relations(restaurants, ({ one, many }) => ({
	usageTrackings: many(usageTracking),
	tables: many(tables),
	qrCodes: many(qrCodes),
	menuItems: many(menuItems),
	user: one(users, {
		fields: [restaurants.ownerId],
		references: [users.id],
	}),
	restaurantMembers: many(restaurantMembers),
	reservations: many(reservations),
	orderItems: many(orderItems),
	auditLogs: many(auditLog),
	menuCategories: many(menuCategories),
	orders: many(orders),
}));
