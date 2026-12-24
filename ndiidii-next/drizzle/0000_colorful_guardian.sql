CREATE TABLE "curated_sets" (
	"id" serial PRIMARY KEY NOT NULL,
	"collection" text NOT NULL,
	"slug" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "curated_sets_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "curated_slots" (
	"id" serial PRIMARY KEY NOT NULL,
	"set_id" integer NOT NULL,
	"position" integer NOT NULL,
	"scent_profile" text,
	"description" text,
	"perfume_name" text,
	"perfume_id" integer
);
--> statement-breakpoint
CREATE TABLE "gift_card_redemptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"amount" integer NOT NULL,
	"order_ref" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gift_cards" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"balance" integer NOT NULL,
	"initial" integer NOT NULL,
	"note" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "gift_cards_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "oils" (
	"id" serial PRIMARY KEY NOT NULL,
	"legacy_id" integer,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"gender" text,
	"category" text,
	"stock" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "oils_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"order_id" integer NOT NULL,
	"name" text NOT NULL,
	"qty" integer NOT NULL,
	"price" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"ref" text NOT NULL,
	"user_id" text,
	"email" text NOT NULL,
	"status" text DEFAULT 'paid' NOT NULL,
	"method" text NOT NULL,
	"subtotal" integer DEFAULT 0 NOT NULL,
	"shipping" integer DEFAULT 0 NOT NULL,
	"vat" integer DEFAULT 0 NOT NULL,
	"gift_card_credit" integer DEFAULT 0 NOT NULL,
	"grand_total" integer DEFAULT 0 NOT NULL,
	"amount_charged" integer DEFAULT 0 NOT NULL,
	"gift_card_code" text,
	"delivery_name" text,
	"delivery_phone" text,
	"delivery_address" text,
	"delivery_city" text,
	"delivery_state" text,
	"delivery_notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "orders_ref_unique" UNIQUE("ref")
);
--> statement-breakpoint
CREATE TABLE "perfumes" (
	"id" serial PRIMARY KEY NOT NULL,
	"legacy_id" integer,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"gender" text,
	"image_url" text,
	"stock" integer DEFAULT 0 NOT NULL,
	"tier" integer,
	"bottle_price" integer,
	"scent_profile" text,
	"inspired_by" text,
	"top_notes" text,
	"heart_notes" text,
	"base_notes" text,
	"season" text,
	"occasion" text,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "perfumes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "curated_slots" ADD CONSTRAINT "curated_slots_set_id_curated_sets_id_fk" FOREIGN KEY ("set_id") REFERENCES "public"."curated_sets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curated_slots" ADD CONSTRAINT "curated_slots_perfume_id_perfumes_id_fk" FOREIGN KEY ("perfume_id") REFERENCES "public"."perfumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gift_card_redemptions" ADD CONSTRAINT "gift_card_redemptions_code_gift_cards_code_fk" FOREIGN KEY ("code") REFERENCES "public"."gift_cards"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "oils_category_idx" ON "oils" USING btree ("category");--> statement-breakpoint
CREATE INDEX "orders_email_idx" ON "orders" USING btree ("email");--> statement-breakpoint
CREATE INDEX "orders_created_idx" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "perfumes_brand_idx" ON "perfumes" USING btree ("brand");--> statement-breakpoint
CREATE INDEX "perfumes_tier_idx" ON "perfumes" USING btree ("tier");