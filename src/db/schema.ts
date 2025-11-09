import {
	bigint,
	boolean,
	check,
	date,
	foreignKey,
	index,
	integer,
	jsonb,
	numeric,
	pgPolicy,
	pgTable,
	smallint,
	text,
	time,
	timestamp,
	unique,
	uuid,
	varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const usageTracking = pgTable("USAGE_TRACKING", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	restaurantId: uuid("restaurant_id").notNull(),
	period: varchar().notNull(),
	ordersCount: integer("orders_count").default(0),
	tablesCount: integer("tables_count").default(0),
	menuItemsCount: integer("menu_items_count").default(0),
	reservationsCount: integer("reservations_count").default(0),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	storageUsedBytes: bigint("storage_used_bytes", { mode: "number" }).default(
		sql`'0'`,
	),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	apiCallsCount: bigint("api_calls_count", { mode: "number" }).default(
		sql`'0'`,
	),
	revenue: numeric().default("0"),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
		.defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
	index("idx_usage_tracking_restaurant_period").using(
		"btree",
		table.restaurantId.asc().nullsLast().op("text_ops"),
		table.period.asc().nullsLast().op("text_ops"),
	),
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "USAGE_TRACKING_restaurant_id_fkey",
	}).onDelete("cascade"),
	unique("usage_tracking_restaurant_period_unique").on(
		table.restaurantId,
		table.period,
	),
	pgPolicy("Owners can view usage tracking", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`(restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE (((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)) AND ((rm.role)::text = 'owner'::text))))`,
	}),
	pgPolicy("Service role can manage usage tracking", {
		as: "permissive",
		for: "all",
		to: ["public"],
	}),
]);

export const tables = pgTable("TABLES", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	restaurantId: uuid("restaurant_id"),
	number: smallint(),
	capacity: smallint(),
	qrCode: varchar("qr_code"),
	qrCodeUrl: varchar("qr_code_url"),
	status: varchar().default("available"),
	location: jsonb(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
		.defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
	index("idx_tables_qr_code").using(
		"btree",
		table.qrCode.asc().nullsLast().op("text_ops"),
	).where(sql`(is_active = true)`),
	index("idx_tables_restaurant_status").using(
		"btree",
		table.restaurantId.asc().nullsLast().op("text_ops"),
		table.status.asc().nullsLast().op("uuid_ops"),
	).where(sql`(is_active = true)`),
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "TABLES_restaurant_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	unique("tables_restaurant_number_unique").on(
		table.restaurantId,
		table.number,
	),
	unique("TABLES_qr_code_key").on(table.qrCode),
	pgPolicy("Public can view tables", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`true`,
	}),
	pgPolicy("Members can manage tables", {
		as: "permissive",
		for: "all",
		to: ["public"],
	}),
	check(
		"tables_status_check",
		sql`(status)::text = ANY ((ARRAY['available'::character varying, 'occupied'::character varying, 'reserved'::character varying, 'maintenance'::character varying])::text[])`,
	),
]);

export const qrCodes = pgTable("QR_CODES", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	restaurantId: uuid("restaurant_id").notNull(),
	tableId: uuid("table_id").notNull(),
	code: varchar().notNull(),
	type: varchar().notNull(),
	url: varchar().notNull(),
	imageUrl: varchar("image_url"),
	metadata: jsonb(),
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
	scanCount: bigint("scan_count", { mode: "number" }).default(sql`'0'`),
	lastScannedAt: timestamp("last_scanned_at", { mode: "string" }),
	isActive: boolean("is_active").default(true).notNull(),
	expiresAt: timestamp("expires_at", { mode: "string" }),
	createdAt: timestamp("created_at", { mode: "string" }).defaultNow(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "QR_CODES_restaurant_id_fkey",
	}).onDelete("cascade"),
	foreignKey({
		columns: [table.tableId],
		foreignColumns: [tables.id],
		name: "QR_CODES_table_id_fkey",
	}).onDelete("cascade"),
	unique("QR_CODES_code_key").on(table.code),
	pgPolicy("Public can view active QR codes", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using:
			sql`((is_active = true) AND ((expires_at IS NULL) OR (expires_at > now())))`,
	}),
	pgPolicy("Staff can create QR codes", {
		as: "permissive",
		for: "insert",
		to: ["public"],
	}),
	pgPolicy("Staff can update QR codes", {
		as: "permissive",
		for: "update",
		to: ["public"],
	}),
	pgPolicy("Owners can delete QR codes", {
		as: "permissive",
		for: "delete",
		to: ["public"],
	}),
	check(
		"qr_codes_type_check",
		sql`(type)::text = ANY ((ARRAY['table'::character varying, 'takeout'::character varying, 'general'::character varying])::text[])`,
	),
]);

export const menuItems = pgTable("MENU_ITEMS", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	restaurantId: uuid("restaurant_id").notNull(),
	categoryId: uuid("category_id"),
	name: varchar().notNull(),
	description: text(),
	price: numeric().notNull(),
	imageUrl: varchar("image_url"),
	imageThumbnailUrl: varchar("image_thumbnail_url"),
	options: jsonb(),
	allergens: text().array(),
	tags: text().array(),
	isAvailable: boolean("is_available").default(true).notNull(),
	isFeatured: boolean("is_featured").default(false).notNull(),
	displayOrder: smallint("display_order"),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
		.defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
	index("idx_menu_items_category_available").using(
		"btree",
		table.categoryId.asc().nullsLast().op("int2_ops"),
		table.displayOrder.asc().nullsLast().op("uuid_ops"),
	).where(sql`(is_available = true)`),
	index("idx_menu_items_description_trgm").using(
		"gin",
		table.description.asc().nullsLast().op("gin_trgm_ops"),
	),
	index("idx_menu_items_name_trgm").using(
		"gin",
		table.name.asc().nullsLast().op("gin_trgm_ops"),
	),
	foreignKey({
		columns: [table.categoryId],
		foreignColumns: [menuCategories.id],
		name: "MENU_ITEMS_category_id_fkey",
	}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "MENU_ITEMS_restaurant_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	pgPolicy("Public can view menu items", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`true`,
	}),
	pgPolicy("Members can manage menu items", {
		as: "permissive",
		for: "all",
		to: ["public"],
	}),
]);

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
	pgPolicy("Anyone can view restaurants", {
		as: "permissive",
		for: "select",
		to: ["authenticated"],
		using: sql`true`,
	}),
	pgPolicy("Owners can update their restaurants", {
		as: "permissive",
		for: "update",
		to: ["public"],
	}),
	check(
		"restaurants_subscription_plan_check",
		sql`(subscription_plan)::text = ANY ((ARRAY['free'::character varying, 'starter'::character varying, 'growth'::character varying, 'pro'::character varying])::text[])`,
	),
	check(
		"restaurants_subscription_status_check",
		sql`(subscription_status)::text = ANY ((ARRAY['trial'::character varying, 'active'::character varying, 'cancelled'::character varying, 'past_due'::character varying])::text[])`,
	),
]);

export const restaurantMembers = pgTable("RESTAURANT_MEMBERS", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	restaurantId: uuid("restaurant_id").defaultRandom().notNull(),
	userId: uuid("user_id").defaultRandom().notNull(),
	role: varchar().notNull(),
	permissions: jsonb(),
	isActive: boolean("is_active").default(true),
	createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
		.defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
	clerkMembershipId: varchar("clerk_membership_id").notNull(),
}, (table) => [
	index("idx_restaurant_members_restaurant").using(
		"btree",
		table.restaurantId.asc().nullsLast().op("text_ops"),
		table.role.asc().nullsLast().op("text_ops"),
	).where(sql`(is_active = true)`),
	index("idx_restaurant_members_user").using(
		"btree",
		table.userId.asc().nullsLast().op("uuid_ops"),
	).where(sql`(is_active = true)`),
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "RESTAURANT_MEMBERS_restaurant_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
		columns: [table.userId],
		foreignColumns: [users.id],
		name: "RESTAURANT_MEMBERS_user_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	unique("restaurant_members_restaurant_user_unique").on(
		table.restaurantId,
		table.userId,
	),
	unique("RESTAURANT_MEMBERS_clerk_membership_id_key").on(
		table.clerkMembershipId,
	),
	pgPolicy("Members can view restaurant members", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`(restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE ((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text))))`,
	}),
	pgPolicy("Owners can update member roles", {
		as: "permissive",
		for: "update",
		to: ["public"],
	}),
	check(
		"restaurant_members_role_check",
		sql`(role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying, 'manager'::character varying, 'staff'::character varying, 'waiter'::character varying])::text[])`,
	),
]);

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
	pgPolicy("Customers and Members can view their reservations", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`((customer_id IN ( SELECT "USERS".id
   FROM "USERS"
  WHERE (("USERS".clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))) OR (restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE ((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))))`,
	}),
	pgPolicy("Staff can manage reservations", {
		as: "permissive",
		for: "all",
		to: ["public"],
	}),
	pgPolicy("Authenticated users Or Staff can create reservations", {
		as: "permissive",
		for: "insert",
		to: ["public"],
	}),
	check(
		"reservations_status_check",
		sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'seated'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'no_show'::character varying])::text[])`,
	),
]);

export const orderItems = pgTable("ORDER_ITEMS", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	orderId: uuid("order_id").notNull(),
	menuItemId: uuid("menu_item_id").notNull(),
	restaurantId: uuid("restaurant_id").notNull(),
	name: varchar(),
	price: numeric(),
	quantity: integer().default(1),
	selectedOptions: jsonb("selected_options"),
	subtotal: numeric().notNull(),
	notes: text(),
	status: varchar().default("pending"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
		.defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
	index("idx_order_items_menu_item").using(
		"btree",
		table.menuItemId.asc().nullsLast().op("timestamptz_ops"),
		table.createdAt.asc().nullsLast().op("timestamptz_ops"),
	),
	foreignKey({
		columns: [table.menuItemId],
		foreignColumns: [menuItems.id],
		name: "ORDER_ITEMS_menu_item_id_fkey",
	}),
	foreignKey({
		columns: [table.orderId],
		foreignColumns: [orders.id],
		name: "ORDER_ITEMS_order_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "ORDER_ITEMS_restaurant_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	pgPolicy("Users or Staff can View order items", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`((order_id IN ( SELECT "ORDERS".id
   FROM "ORDERS"
  WHERE ("ORDERS".customer_id IN ( SELECT "USERS".id
           FROM "USERS"
          WHERE (("USERS".clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))))) OR (restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE ((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))) OR (order_id IN ( SELECT "ORDERS".id
   FROM "ORDERS"
  WHERE ("ORDERS".customer_id IS NULL))))`,
	}),
	pgPolicy("Users or Staff can Create order items", {
		as: "permissive",
		for: "insert",
		to: ["public"],
	}),
	pgPolicy("Staff can Update order items", {
		as: "permissive",
		for: "update",
		to: ["public"],
	}),
	pgPolicy("Users or Staff can Delete order items", {
		as: "permissive",
		for: "delete",
		to: ["public"],
	}),
	check(
		"order_items_status_check",
		sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'preparing'::character varying, 'ready'::character varying, 'served'::character varying])::text[])`,
	),
]);

export const auditLog = pgTable("AUDIT_LOG", {
	// You can use { mode: "bigint" } if numbers are exceeding js number limitations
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
	pgPolicy("Owners and admins can view audit logs", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`(restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE (((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)) AND ((rm.role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying])::text[])))))`,
	}),
	pgPolicy("Service role can insert audit logs", {
		as: "permissive",
		for: "insert",
		to: ["public"],
	}),
	pgPolicy("Audit logs are immutable", {
		as: "permissive",
		for: "update",
		to: ["public"],
	}),
	pgPolicy("Audit logs cannot be deleted", {
		as: "permissive",
		for: "delete",
		to: ["public"],
	}),
]);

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
	pgPolicy("Users can update own profile", {
		as: "permissive",
		for: "update",
		to: ["public"],
		using: sql`((clerk_user_id)::text = (auth.jwt() ->> 'sub'::text))`,
	}),
	pgPolicy("Users can view own profile", {
		as: "permissive",
		for: "select",
		to: ["public"],
	}),
]);

export const menuCategories = pgTable("MENU_CATEGORIES", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	restaurantId: uuid("restaurant_id").notNull(),
	name: varchar().notNull(),
	description: text(),
	imageUrl: varchar("image_url"),
	displayOrder: smallint("display_order").default(sql`'0'`),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: "string" })
		.defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: "string" }),
}, (table) => [
	index("idx_menu_categories_restaurant_order").using(
		"btree",
		table.restaurantId.asc().nullsLast().op("int2_ops"),
		table.displayOrder.asc().nullsLast().op("int2_ops"),
	).where(sql`(is_active = true)`),
	foreignKey({
		columns: [table.restaurantId],
		foreignColumns: [restaurants.id],
		name: "MENU_CATEGORIES_restaurant_id_fkey",
	}).onUpdate("cascade").onDelete("cascade"),
	unique("menu_categories_restaurant_name_unique").on(
		table.restaurantId,
		table.name,
	),
	pgPolicy("Public can view menu categories", {
		as: "permissive",
		for: "select",
		to: ["public"],
		using: sql`true`,
	}),
	pgPolicy("Members can manage menu categories", {
		as: "permissive",
		for: "all",
		to: ["public"],
	}),
]);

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
	pgPolicy("Staff can manage orders", {
		as: "permissive",
		for: "all",
		to: ["public"],
		using: sql`(restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE (((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)) AND ((rm.role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying, 'manager'::character varying, 'staff'::character varying, 'waiter'::character varying])::text[])))))`,
	}),
	pgPolicy("Qrcode or User or Staff can create orders", {
		as: "permissive",
		for: "insert",
		to: ["public"],
	}),
	check(
		"orders_payment_status_check",
		sql`(payment_status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'partially_paid'::character varying, 'refunded'::character varying, 'failed'::character varying])::text[])`,
	),
	check(
		"orders_status_check",
		sql`(status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'preparing'::character varying, 'ready'::character varying, 'delivered'::character varying, 'completed'::character varying, 'cancelled'::character varying])::text[])`,
	),
	check(
		"orders_type_check",
		sql`(type)::text = ANY ((ARRAY['dine_in'::character varying, 'takeout'::character varying, 'delivery'::character varying])::text[])`,
	),
]);
