import {
	boolean,
	foreignKey,
	index,
	jsonb,
	pgEnum,
	pgTable,
	smallint,
	text,
	timestamp,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm/relations";
import { restaurants } from "./restaurants";
import { tables } from "./tables";
import { users } from "./users";

export const reservationStatusEnum = pgEnum("reservation_status", [
	"pending",
	"confirmed",
	"seated",
	"completed",
	"cancelled",
]);

export const reservations = pgTable(
	"RESERVATIONS",
	{
		id: uuid().defaultRandom().primaryKey().notNull(),
		restaurantId: uuid("restaurant_id").notNull(),
		tableId: uuid("table_id"),
		customerId: uuid("customer_id"),
		customerInfo: jsonb("customer_info"),
		partySize: smallint("party_size").notNull(),
		datetime: timestamp({ withTimezone: true, mode: "date" }).notNull(),
		status: reservationStatusEnum("status").default("pending").notNull(),
		specialRequests: text("special_requests"),
		confirmedAt: timestamp("confirmed_at", { withTimezone: true, mode: "date" }),
		seatedAt: timestamp("seated_at", { withTimezone: true, mode: "date" }),
		completedAt: timestamp("completed_at", { withTimezone: true, mode: "date" }),
		cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
		cancellationReason: text("cancellation_reason"),
		reminderSent: boolean("reminder_sent").default(false),
		confirmationCode: varchar("confirmation_code", { length: 8 })
			.notNull()
			.unique(),
		createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }),
	},
	(table) => [
		index("idx_reservations_restaurant_datetime").using(
			"btree",
			table.restaurantId.asc().nullsLast().op("uuid_ops"),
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
		})
			.onUpdate("cascade")
			.onDelete("cascade"),
		foreignKey({
			columns: [table.tableId],
			foreignColumns: [tables.id],
			name: "RESERVATIONS_table_id_fkey",
		}).onUpdate("cascade"),
	],
);

export const reservationsRelations = relations(reservations, ({ one }) => ({
	user: one(users, {
		fields: [reservations.customerId],
		references: [users.id],
	}),
	restaurant: one(restaurants, {
		fields: [reservations.restaurantId],
		references: [restaurants.id],
	}),
	table: one(tables, {
		fields: [reservations.tableId],
		references: [tables.id],
	}),
}));
