CREATE TYPE "public"."reservation_status" AS ENUM('pending', 'confirmed', 'seated', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "AUDIT_LOG" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"user_id" uuid,
	"action" varchar,
	"entity_type" varchar,
	"entity_id" uuid,
	"changes" jsonb,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "IDEMPOTENCY_KEYS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"idempotency_key" varchar(255) NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"endpoint" varchar(100) NOT NULL,
	"request_hash" text NOT NULL,
	"response_status" integer NOT NULL,
	"response_body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_key_unique" UNIQUE("idempotency_key")
);
--> statement-breakpoint
CREATE TABLE "MENU_CATEGORIES" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"image_url" varchar,
	"display_order" smallint DEFAULT '0',
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "menu_categories_restaurant_name_unique" UNIQUE("restaurant_id","name")
);
--> statement-breakpoint
CREATE TABLE "MENU_ITEMS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"category_id" uuid,
	"name" varchar NOT NULL,
	"description" text,
	"price_in_cents" integer NOT NULL,
	"image_url" varchar,
	"image_thumbnail_url" varchar,
	"options" jsonb,
	"allergens" text[],
	"tags" text[],
	"is_available" boolean DEFAULT true NOT NULL,
	"is_featured" boolean DEFAULT false NOT NULL,
	"display_order" smallint,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ORDER_ITEMS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" varchar NOT NULL,
	"price_in_cents" integer NOT NULL,
	"quantity" integer DEFAULT 1,
	"selected_options" jsonb,
	"notes" text,
	"status" varchar DEFAULT 'pending',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ORDERS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" varchar NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"qr_code_id" uuid,
	"table_id" uuid,
	"customer_id" uuid,
	"type" varchar DEFAULT 'dine_in',
	"status" varchar DEFAULT 'pending',
	"total_in_cents" integer NOT NULL,
	"notes" text,
	"special_requests" text,
	"confirmed_at" timestamp,
	"preparing_at" timestamp,
	"ready_at" timestamp,
	"completed_at" timestamp,
	"cancelled_at" timestamp,
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "ORDERS_order_number_key" UNIQUE("order_number")
);
--> statement-breakpoint
CREATE TABLE "QR_CODES" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid,
	"code" varchar NOT NULL,
	"type" varchar NOT NULL,
	"url" varchar NOT NULL,
	"image_url" varchar,
	"metadata" jsonb,
	"scan_count" bigint DEFAULT '0',
	"last_scanned_at" timestamp,
	"is_active" boolean DEFAULT true NOT NULL,
	"expires_at" timestamp,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "QR_CODES_code_key" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "RESERVATIONS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid,
	"customer_id" uuid,
	"customer_info" jsonb,
	"party_size" smallint NOT NULL,
	"datetime" timestamp with time zone NOT NULL,
	"status" "reservation_status" DEFAULT 'pending' NOT NULL,
	"special_requests" text,
	"confirmed_at" timestamp with time zone,
	"seated_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancellation_reason" text,
	"reminder_sent" boolean DEFAULT false,
	"confirmation_code" varchar(8) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "RESERVATIONS_confirmation_code_unique" UNIQUE("confirmation_code")
);
--> statement-breakpoint
CREATE TABLE "RESTAURANT_MEMBERS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" varchar NOT NULL,
	"permissions" jsonb,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"clerk_membership_id" varchar NOT NULL,
	CONSTRAINT "restaurant_members_restaurant_user_unique" UNIQUE("restaurant_id","user_id"),
	CONSTRAINT "RESTAURANT_MEMBERS_clerk_membership_id_key" UNIQUE("clerk_membership_id")
);
--> statement-breakpoint
CREATE TABLE "RESTAURANTS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_org_id" varchar NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" varchar NOT NULL,
	"slug" varchar,
	"email" varchar,
	"phone" varchar,
	"address" jsonb,
	"subscription_status" varchar,
	"subscription_plan" varchar,
	"subscription_ends_at" timestamp,
	"trial_ends_at" timestamp,
	"settings" jsonb,
	"metadata" jsonb,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	"avatar_url" varchar,
	CONSTRAINT "RESTAURANTS_clerk_org_id_key" UNIQUE("clerk_org_id"),
	CONSTRAINT "RESTAURANTS_slug_key" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "TABLES" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"number" smallint NOT NULL,
	"capacity" smallint NOT NULL,
	"status" varchar DEFAULT 'available' NOT NULL,
	"location" jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "tables_restaurant_number_unique" UNIQUE("restaurant_id","number")
);
--> statement-breakpoint
CREATE TABLE "USAGE_TRACKING" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"period" varchar NOT NULL,
	"orders_count" integer DEFAULT 0,
	"tables_count" integer DEFAULT 0,
	"menu_items_count" integer DEFAULT 0,
	"reservations_count" integer DEFAULT 0,
	"storage_used_bytes" bigint DEFAULT '0',
	"api_calls_count" bigint DEFAULT '0',
	"revenue" numeric DEFAULT '0',
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "usage_tracking_restaurant_period_unique" UNIQUE("restaurant_id","period")
);
--> statement-breakpoint
CREATE TABLE "USERS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" varchar NOT NULL,
	"first_name" varchar NOT NULL,
	"last_name" varchar NOT NULL,
	"email" varchar NOT NULL,
	"avatar_url" varchar,
	"phone" varchar,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone,
	CONSTRAINT "Users_clerk_user_id_key" UNIQUE("clerk_user_id")
);
--> statement-breakpoint
ALTER TABLE "AUDIT_LOG" ADD CONSTRAINT "AUDIT_LOG_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AUDIT_LOG" ADD CONSTRAINT "AUDIT_LOG_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."USERS"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MENU_CATEGORIES" ADD CONSTRAINT "MENU_CATEGORIES_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MENU_ITEMS" ADD CONSTRAINT "MENU_ITEMS_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."MENU_CATEGORIES"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MENU_ITEMS" ADD CONSTRAINT "MENU_ITEMS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ADD CONSTRAINT "ORDER_ITEMS_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "public"."MENU_ITEMS"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ADD CONSTRAINT "ORDER_ITEMS_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."ORDERS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ADD CONSTRAINT "ORDER_ITEMS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."USERS"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_qr_code_id_fkey" FOREIGN KEY ("qr_code_id") REFERENCES "public"."QR_CODES"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."TABLES"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "QR_CODES" ADD CONSTRAINT "QR_CODES_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "QR_CODES" ADD CONSTRAINT "QR_CODES_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."TABLES"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ADD CONSTRAINT "RESERVATIONS_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."USERS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ADD CONSTRAINT "RESERVATIONS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ADD CONSTRAINT "RESERVATIONS_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."TABLES"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESTAURANT_MEMBERS" ADD CONSTRAINT "RESTAURANT_MEMBERS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESTAURANT_MEMBERS" ADD CONSTRAINT "RESTAURANT_MEMBERS_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."USERS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESTAURANTS" ADD CONSTRAINT "RESTAURANTS_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."USERS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TABLES" ADD CONSTRAINT "TABLES_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "USAGE_TRACKING" ADD CONSTRAINT "USAGE_TRACKING_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_audit_log_entity" ON "AUDIT_LOG" USING btree ("entity_type" text_ops,"entity_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_log_restaurant_created" ON "AUDIT_LOG" USING btree ("restaurant_id" uuid_ops,"created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "idx_idempotency_keys_key" ON "IDEMPOTENCY_KEYS" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "idx_idempotency_keys_expires" ON "IDEMPOTENCY_KEYS" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_idempotency_keys_restaurant" ON "IDEMPOTENCY_KEYS" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "idx_menu_categories_restaurant_order" ON "MENU_CATEGORIES" USING btree ("restaurant_id","display_order") WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_menu_items_category_available" ON "MENU_ITEMS" USING btree ("category_id" uuid_ops,"display_order" int2_ops) WHERE (is_available = true);--> statement-breakpoint
CREATE INDEX "idx_menu_items_description_trgm" ON "MENU_ITEMS" USING gin ("description" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_menu_items_name_trgm" ON "MENU_ITEMS" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_order_items_menu_item" ON "ORDER_ITEMS" USING btree ("menu_item_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_orders_customer" ON "ORDERS" USING btree ("customer_id" uuid_ops,"created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "idx_orders_restaurant_status_created" ON "ORDERS" USING btree ("restaurant_id" uuid_ops,"status" text_ops,"created_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "idx_orders_restaurant_updated" ON "ORDERS" USING btree ("restaurant_id" uuid_ops,"updated_at" DESC NULLS FIRST);--> statement-breakpoint
CREATE INDEX "idx_orders_table_status" ON "ORDERS" USING btree ("table_id" uuid_ops,"status" text_ops) WHERE table_id IS NOT NULL AND status != 'completed';--> statement-breakpoint
CREATE INDEX "idx_reservations_restaurant_datetime" ON "RESERVATIONS" USING btree ("restaurant_id","datetime","status");--> statement-breakpoint
CREATE INDEX "idx_restaurant_members_restaurant" ON "RESTAURANT_MEMBERS" USING btree ("restaurant_id","role") WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_restaurant_members_user" ON "RESTAURANT_MEMBERS" USING btree ("user_id") WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_restaurants_name_trgm" ON "RESTAURANTS" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_tables_restaurant_status" ON "TABLES" USING btree ("restaurant_id","status") WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_usage_tracking_restaurant_period" ON "USAGE_TRACKING" USING btree ("restaurant_id","period");--> statement-breakpoint
CREATE INDEX "idx_users_clerk_user_id" ON "USERS" USING btree ("clerk_user_id");