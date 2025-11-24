import { sql } from "drizzle-orm";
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
import { restaurants } from "./restaurants";
import { users } from "./users";

export const restaurantMembers = pgTable(
	"RESTAURANT_MEMBERS",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id").defaultRandom().notNull(),
		userId: uuid("user_id").defaultRandom().notNull(),
		role: varchar().notNull(),
		permissions: jsonb(),
		isActive: boolean("is_active").default(true),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
		clerkMembershipId: varchar("clerk_membership_id").notNull(),
	},
	(table) => [
		index("idx_restaurant_members_restaurant")
			.using(
				"btree",
				table.restaurantId.asc().nullsLast().op("text_ops"),
				table.role.asc().nullsLast().op("text_ops"),
			)
			.where(sql`(is_active = true)`),
		index("idx_restaurant_members_user")
			.using("btree", table.userId.asc().nullsLast().op("uuid_ops"))
			.where(sql`(is_active = true)`),
		foreignKey({
			columns: [table.restaurantId],
			foreignColumns: [restaurants.id],
			name: "RESTAURANT_MEMBERS_restaurant_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "RESTAURANT_MEMBERS_user_id_fkey",
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		unique("restaurant_members_restaurant_user_unique").on(
			table.restaurantId,
			table.userId,
		),
		unique("RESTAURANT_MEMBERS_clerk_membership_id_key").on(
			table.clerkMembershipId,
		),
	],
);

export const restaurantMembersRelations = relations(
	restaurantMembers,
	({ one }) => ({
		restaurant: one(restaurants, {
			fields: [restaurantMembers.restaurantId],
			references: [restaurants.id],
		}),
		user: one(users, {
			fields: [restaurantMembers.userId],
			references: [users.id],
		}),
	}),
);
