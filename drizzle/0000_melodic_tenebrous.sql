-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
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
	"updated_at" timestamp,
	CONSTRAINT "usage_tracking_restaurant_period_unique" UNIQUE("restaurant_id","period")
);
--> statement-breakpoint
ALTER TABLE "USAGE_TRACKING" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "TABLES" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid,
	"number" smallint,
	"capacity" smallint,
	"qr_code" varchar,
	"qr_code_url" varchar,
	"status" varchar DEFAULT 'available',
	"location" jsonb,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "tables_restaurant_number_unique" UNIQUE("restaurant_id","number"),
	CONSTRAINT "TABLES_qr_code_key" UNIQUE("qr_code"),
	CONSTRAINT "tables_status_check" CHECK ((status)::text = ANY ((ARRAY['available'::character varying, 'occupied'::character varying, 'reserved'::character varying, 'maintenance'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "TABLES" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "QR_CODES" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid NOT NULL,
	"code" varchar NOT NULL,
	"type" varchar NOT NULL,
	"url" varchar NOT NULL,
	"image_url" varchar,
	"metadata" jsonb,
	"scan_count" bigint DEFAULT '0',
	"last_scanned_at" timestamp,
	"is_active" boolean DEFAULT true NOT NULL,
	"expires_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp,
	CONSTRAINT "QR_CODES_code_key" UNIQUE("code"),
	CONSTRAINT "qr_codes_type_check" CHECK ((type)::text = ANY ((ARRAY['table'::character varying, 'takeout'::character varying, 'general'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "QR_CODES" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "MENU_ITEMS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"category_id" uuid,
	"name" varchar NOT NULL,
	"description" text,
	"price" numeric NOT NULL,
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
	"updated_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "MENU_ITEMS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "RESTAURANTS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_org_id" varchar NOT NULL,
	"owner_id" uuid DEFAULT gen_random_uuid() NOT NULL,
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
	"updated_at" timestamp,
	"avatar_url" varchar,
	CONSTRAINT "RESTAURANTS_clerk_org_id_key" UNIQUE("clerk_org_id"),
	CONSTRAINT "RESTAURANTS_slug_key" UNIQUE("slug"),
	CONSTRAINT "restaurants_subscription_plan_check" CHECK ((subscription_plan)::text = ANY ((ARRAY['free'::character varying, 'starter'::character varying, 'growth'::character varying, 'pro'::character varying])::text[])),
	CONSTRAINT "restaurants_subscription_status_check" CHECK ((subscription_status)::text = ANY ((ARRAY['trial'::character varying, 'active'::character varying, 'cancelled'::character varying, 'past_due'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "RESTAURANTS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "RESTAURANT_MEMBERS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"role" varchar NOT NULL,
	"permissions" jsonb,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	"clerk_membership_id" varchar NOT NULL,
	CONSTRAINT "restaurant_members_restaurant_user_unique" UNIQUE("restaurant_id","user_id"),
	CONSTRAINT "RESTAURANT_MEMBERS_clerk_membership_id_key" UNIQUE("clerk_membership_id"),
	CONSTRAINT "restaurant_members_role_check" CHECK ((role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying, 'manager'::character varying, 'staff'::character varying, 'waiter'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "RESTAURANT_MEMBERS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "RESERVATIONS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid,
	"customer_id" uuid NOT NULL,
	"customer_info" jsonb,
	"party_size" smallint NOT NULL,
	"date" date NOT NULL,
	"time" time NOT NULL,
	"datetime" timestamp NOT NULL,
	"status" varchar DEFAULT 'pending',
	"special_requests" text,
	"confirmed_at" timestamp,
	"seated_at" timestamp,
	"completed_at" timestamp,
	"cancelled_at" timestamp,
	"cancellation_reason" text,
	"reminder_sent" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "reservations_status_check" CHECK ((status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'seated'::character varying, 'completed'::character varying, 'cancelled'::character varying, 'no_show'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ORDER_ITEMS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"menu_item_id" uuid NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" varchar,
	"price" numeric,
	"quantity" integer DEFAULT 1,
	"selected_options" jsonb,
	"subtotal" numeric NOT NULL,
	"notes" text,
	"status" varchar DEFAULT 'pending',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "order_items_status_check" CHECK ((status)::text = ANY ((ARRAY['pending'::character varying, 'preparing'::character varying, 'ready'::character varying, 'served'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "AUDIT_LOG" (
	"id" bigint PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name ""AUDIT_LOG_id_seq"" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1),
	"restaurant_id" uuid NOT NULL,
	"user_id" uuid,
	"action" varchar,
	"entity_type" varchar,
	"entity_id" uuid DEFAULT gen_random_uuid(),
	"changes" jsonb,
	"ip_address" varchar,
	"user_agent" text,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "AUDIT_LOG" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "USERS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clerk_user_id" varchar NOT NULL,
	"first_name" varchar NOT NULL,
	"avatar_url" varchar,
	"phone" varchar,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	"last_name" varchar NOT NULL,
	"email" varchar,
	CONSTRAINT "Users_clerk_user_id_key" UNIQUE("clerk_user_id")
);
--> statement-breakpoint
ALTER TABLE "USERS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "MENU_CATEGORIES" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" varchar NOT NULL,
	"description" text,
	"image_url" varchar,
	"display_order" smallint DEFAULT '0',
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "menu_categories_restaurant_name_unique" UNIQUE("restaurant_id","name")
);
--> statement-breakpoint
ALTER TABLE "MENU_CATEGORIES" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ORDERS" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" varchar NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid,
	"customer_id" uuid,
	"customer_info" jsonb,
	"type" varchar DEFAULT 'dine_in',
	"status" varchar DEFAULT 'pending',
	"payment_status" varchar DEFAULT 'pending',
	"payment_method" varchar,
	"payment_metadata" jsonb,
	"subtotal" numeric NOT NULL,
	"tax" numeric DEFAULT '0',
	"service_fee" numeric DEFAULT '0',
	"discount" numeric DEFAULT '0',
	"total" numeric NOT NULL,
	"notes" text,
	"special_requests" text,
	"confirmed_at" timestamp,
	"prepared_at" timestamp,
	"completed_at" timestamp,
	"cancelled_at" timestamp,
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp,
	CONSTRAINT "ORDERS_order_number_key" UNIQUE("order_number"),
	CONSTRAINT "orders_payment_status_check" CHECK ((payment_status)::text = ANY ((ARRAY['pending'::character varying, 'paid'::character varying, 'partially_paid'::character varying, 'refunded'::character varying, 'failed'::character varying])::text[])),
	CONSTRAINT "orders_status_check" CHECK ((status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'preparing'::character varying, 'ready'::character varying, 'delivered'::character varying, 'completed'::character varying, 'cancelled'::character varying])::text[])),
	CONSTRAINT "orders_type_check" CHECK ((type)::text = ANY ((ARRAY['dine_in'::character varying, 'takeout'::character varying, 'delivery'::character varying])::text[]))
);
--> statement-breakpoint
ALTER TABLE "ORDERS" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "USAGE_TRACKING" ADD CONSTRAINT "USAGE_TRACKING_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "TABLES" ADD CONSTRAINT "TABLES_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "QR_CODES" ADD CONSTRAINT "QR_CODES_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "QR_CODES" ADD CONSTRAINT "QR_CODES_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."TABLES"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MENU_ITEMS" ADD CONSTRAINT "MENU_ITEMS_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."MENU_CATEGORIES"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "MENU_ITEMS" ADD CONSTRAINT "MENU_ITEMS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESTAURANTS" ADD CONSTRAINT "RESTAURANTS_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."USERS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "RESTAURANT_MEMBERS" ADD CONSTRAINT "RESTAURANT_MEMBERS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESTAURANT_MEMBERS" ADD CONSTRAINT "RESTAURANT_MEMBERS_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."USERS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ADD CONSTRAINT "RESERVATIONS_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."USERS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ADD CONSTRAINT "RESERVATIONS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "RESERVATIONS" ADD CONSTRAINT "RESERVATIONS_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."TABLES"("id") ON DELETE no action ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ADD CONSTRAINT "ORDER_ITEMS_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "public"."MENU_ITEMS"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ADD CONSTRAINT "ORDER_ITEMS_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."ORDERS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDER_ITEMS" ADD CONSTRAINT "ORDER_ITEMS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "AUDIT_LOG" ADD CONSTRAINT "AUDIT_LOG_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "AUDIT_LOG" ADD CONSTRAINT "AUDIT_LOG_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."USERS"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "MENU_CATEGORIES" ADD CONSTRAINT "MENU_CATEGORIES_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."USERS"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "public"."RESTAURANTS"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ORDERS" ADD CONSTRAINT "ORDERS_table_id_fkey" FOREIGN KEY ("table_id") REFERENCES "public"."TABLES"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_usage_tracking_restaurant_period" ON "USAGE_TRACKING" USING btree ("restaurant_id" text_ops,"period" text_ops);--> statement-breakpoint
CREATE INDEX "idx_tables_qr_code" ON "TABLES" USING btree ("qr_code" text_ops) WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_tables_restaurant_status" ON "TABLES" USING btree ("restaurant_id" text_ops,"status" uuid_ops) WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_menu_items_category_available" ON "MENU_ITEMS" USING btree ("category_id" int2_ops,"display_order" uuid_ops) WHERE (is_available = true);--> statement-breakpoint
CREATE INDEX "idx_menu_items_description_trgm" ON "MENU_ITEMS" USING gin ("description" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_menu_items_name_trgm" ON "MENU_ITEMS" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_restaurants_name_trgm" ON "RESTAURANTS" USING gin ("name" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_restaurant_members_restaurant" ON "RESTAURANT_MEMBERS" USING btree ("restaurant_id" text_ops,"role" text_ops) WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_restaurant_members_user" ON "RESTAURANT_MEMBERS" USING btree ("user_id" uuid_ops) WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_reservations_restaurant_datetime" ON "RESERVATIONS" USING btree ("restaurant_id" timestamp_ops,"datetime" timestamp_ops,"status" text_ops);--> statement-breakpoint
CREATE INDEX "idx_order_items_menu_item" ON "ORDER_ITEMS" USING btree ("menu_item_id" timestamptz_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_log_entity" ON "AUDIT_LOG" USING btree ("entity_type" text_ops,"entity_id" uuid_ops);--> statement-breakpoint
CREATE INDEX "idx_audit_log_restaurant_created" ON "AUDIT_LOG" USING btree ("restaurant_id" uuid_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_users_clerk_user_id" ON "USERS" USING btree ("clerk_user_id" text_ops);--> statement-breakpoint
CREATE INDEX "idx_menu_categories_restaurant_order" ON "MENU_CATEGORIES" USING btree ("restaurant_id" int2_ops,"display_order" int2_ops) WHERE (is_active = true);--> statement-breakpoint
CREATE INDEX "idx_orders_customer" ON "ORDERS" USING btree ("customer_id" uuid_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_orders_restaurant_status_created" ON "ORDERS" USING btree ("restaurant_id" text_ops,"status" uuid_ops,"created_at" timestamptz_ops);--> statement-breakpoint
CREATE INDEX "idx_orders_restaurant_updated" ON "ORDERS" USING btree ("restaurant_id" uuid_ops,"updated_at" uuid_ops);--> statement-breakpoint
CREATE POLICY "Owners can view usage tracking" ON "USAGE_TRACKING" AS PERMISSIVE FOR SELECT TO public USING ((restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE (((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)) AND ((rm.role)::text = 'owner'::text)))));--> statement-breakpoint
CREATE POLICY "Service role can manage usage tracking" ON "USAGE_TRACKING" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "Public can view tables" ON "TABLES" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Members can manage tables" ON "TABLES" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "Public can view active QR codes" ON "QR_CODES" AS PERMISSIVE FOR SELECT TO public USING (((is_active = true) AND ((expires_at IS NULL) OR (expires_at > now()))));--> statement-breakpoint
CREATE POLICY "Staff can create QR codes" ON "QR_CODES" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Staff can update QR codes" ON "QR_CODES" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Owners can delete QR codes" ON "QR_CODES" AS PERMISSIVE FOR DELETE TO public;--> statement-breakpoint
CREATE POLICY "Public can view menu items" ON "MENU_ITEMS" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Members can manage menu items" ON "MENU_ITEMS" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "Anyone can view restaurants" ON "RESTAURANTS" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);--> statement-breakpoint
CREATE POLICY "Owners can update their restaurants" ON "RESTAURANTS" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Members can view restaurant members" ON "RESTAURANT_MEMBERS" AS PERMISSIVE FOR SELECT TO public USING ((restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE ((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))));--> statement-breakpoint
CREATE POLICY "Owners can update member roles" ON "RESTAURANT_MEMBERS" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Customers and Members can view their reservations" ON "RESERVATIONS" AS PERMISSIVE FOR SELECT TO public USING (((customer_id IN ( SELECT "USERS".id
   FROM "USERS"
  WHERE (("USERS".clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))) OR (restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE ((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text))))));--> statement-breakpoint
CREATE POLICY "Staff can manage reservations" ON "RESERVATIONS" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "Authenticated users Or Staff can create reservations" ON "RESERVATIONS" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Users or Staff can View order items" ON "ORDER_ITEMS" AS PERMISSIVE FOR SELECT TO public USING (((order_id IN ( SELECT "ORDERS".id
   FROM "ORDERS"
  WHERE ("ORDERS".customer_id IN ( SELECT "USERS".id
           FROM "USERS"
          WHERE (("USERS".clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))))) OR (restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE ((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)))) OR (order_id IN ( SELECT "ORDERS".id
   FROM "ORDERS"
  WHERE ("ORDERS".customer_id IS NULL)))));--> statement-breakpoint
CREATE POLICY "Users or Staff can Create order items" ON "ORDER_ITEMS" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Staff can Update order items" ON "ORDER_ITEMS" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Users or Staff can Delete order items" ON "ORDER_ITEMS" AS PERMISSIVE FOR DELETE TO public;--> statement-breakpoint
CREATE POLICY "Owners and admins can view audit logs" ON "AUDIT_LOG" AS PERMISSIVE FOR SELECT TO public USING ((restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE (((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)) AND ((rm.role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying])::text[]))))));--> statement-breakpoint
CREATE POLICY "Service role can insert audit logs" ON "AUDIT_LOG" AS PERMISSIVE FOR INSERT TO public;--> statement-breakpoint
CREATE POLICY "Audit logs are immutable" ON "AUDIT_LOG" AS PERMISSIVE FOR UPDATE TO public;--> statement-breakpoint
CREATE POLICY "Audit logs cannot be deleted" ON "AUDIT_LOG" AS PERMISSIVE FOR DELETE TO public;--> statement-breakpoint
CREATE POLICY "Users can update own profile" ON "USERS" AS PERMISSIVE FOR UPDATE TO public USING (((clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)));--> statement-breakpoint
CREATE POLICY "Users can view own profile" ON "USERS" AS PERMISSIVE FOR SELECT TO public;--> statement-breakpoint
CREATE POLICY "Public can view menu categories" ON "MENU_CATEGORIES" AS PERMISSIVE FOR SELECT TO public USING (true);--> statement-breakpoint
CREATE POLICY "Members can manage menu categories" ON "MENU_CATEGORIES" AS PERMISSIVE FOR ALL TO public;--> statement-breakpoint
CREATE POLICY "Staff can manage orders" ON "ORDERS" AS PERMISSIVE FOR ALL TO public USING ((restaurant_id IN ( SELECT rm.restaurant_id
   FROM ("RESTAURANT_MEMBERS" rm
     JOIN "USERS" u ON ((rm.user_id = u.id)))
  WHERE (((u.clerk_user_id)::text = (auth.jwt() ->> 'sub'::text)) AND ((rm.role)::text = ANY ((ARRAY['owner'::character varying, 'admin'::character varying, 'manager'::character varying, 'staff'::character varying, 'waiter'::character varying])::text[]))))));--> statement-breakpoint
CREATE POLICY "Qrcode or User or Staff can create orders" ON "ORDERS" AS PERMISSIVE FOR INSERT TO public;
*/