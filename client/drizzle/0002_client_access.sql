CREATE TYPE "public"."client_device_status" AS ENUM('pending', 'approved', 'denied', 'revoked');--> statement-breakpoint
CREATE TABLE "client_devices" (
	"workspace_id" uuid NOT NULL,
	"id" text NOT NULL,
	"client_id" text NOT NULL,
	"link_id" text NOT NULL,
	"status" "client_device_status" DEFAULT 'pending' NOT NULL,
	"pair_code" text,
	"session_hash" text NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"place" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"last_seen_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "client_devices_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
CREATE TABLE "client_links" (
	"workspace_id" uuid NOT NULL,
	"id" text NOT NULL,
	"client_id" text NOT NULL,
	"token" text NOT NULL,
	"token_hash" text NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "client_links_workspace_id_id_pk" PRIMARY KEY("workspace_id","id")
);
--> statement-breakpoint
ALTER TABLE "workspaces" ADD COLUMN "studio" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "client_devices" ADD CONSTRAINT "client_devices_workspace_id_link_id_client_links_workspace_id_id_fk" FOREIGN KEY ("workspace_id","link_id") REFERENCES "public"."client_links"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_links" ADD CONSTRAINT "client_links_workspace_id_client_id_clients_workspace_id_id_fk" FOREIGN KEY ("workspace_id","client_id") REFERENCES "public"."clients"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "client_devices_session_hash_key" ON "client_devices" USING btree ("session_hash");--> statement-breakpoint
CREATE INDEX "client_devices_client_idx" ON "client_devices" USING btree ("workspace_id","client_id","status");--> statement-breakpoint
CREATE INDEX "client_devices_link_created_idx" ON "client_devices" USING btree ("link_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "client_links_token_hash_key" ON "client_links" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "client_links_client_idx" ON "client_links" USING btree ("workspace_id","client_id");