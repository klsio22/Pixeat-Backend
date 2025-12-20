import {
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
import { orders } from "./orders";
import { reservations } from "./reservations";
import { restaurantMembers } from "./restaurantMembers";
import { restaurants } from "./restaurants";

export const users = pgTable(
	"USERS",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		clerkUserId: varchar("clerk_user_id").notNull(),
		firstName: varchar("first_name").notNull(),
		lastName: varchar("last_name").notNull(),
		email: varchar().notNull(),
		avatarUrl: varchar("avatar_url"),
		phone: varchar(),
		metadata: jsonb(),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
	},
	(table) => [
		index("idx_users_clerk_user_id").using(
			"btree",
			table.clerkUserId.asc().nullsLast().op("text_ops"),
		),
		unique("Users_clerk_user_id_key").on(table.clerkUserId),
	],
);

export const usersRelations = relations(users, ({ many }) => ({
	restaurants: many(restaurants),
	restaurantMembers: many(restaurantMembers),
	reservations: many(reservations),
	auditLogs: many(auditLog),
	orders: many(orders),
}));
