CREATE TYPE "public"."message_kind" AS ENUM('text', 'revision', 'update');--> statement-breakpoint
CREATE TYPE "public"."message_sender" AS ENUM('studio', 'client');--> statement-breakpoint
CREATE TYPE "public"."revision_status" AS ENUM('open', 'done');--> statement-breakpoint
CREATE TABLE "messages" (
	"workspace_id" uuid NOT NULL,
	"id" text NOT NULL,
	"client_id" text NOT NULL,
	"sender" "message_sender" NOT NULL,
	"member_id" text,
	"author" text DEFAULT '' NOT NULL,
	"kind" "message_kind" DEFAULT 'text' NOT NULL,
	"body" text NOT NULL,
	"round" smallint,
	"status" "revision_status",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	CONSTRAINT "messages_workspace_id_id_pk" PRIMARY KEY("workspace_id","id"),
	CONSTRAINT "messages_body_length" CHECK (char_length("messages"."body") between 1 and 4000),
	CONSTRAINT "messages_revision_fields" CHECK (("messages"."kind" = 'revision') = ("messages"."round" is not null and "messages"."status" is not null))
);
--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_workspace_id_client_id_clients_workspace_id_id_fk" FOREIGN KEY ("workspace_id","client_id") REFERENCES "public"."clients"("workspace_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "messages_thread_idx" ON "messages" USING btree ("workspace_id","client_id","created_at");--> statement-breakpoint
-- Keep what was written in Clients → Chat: copy each client's chat document into messages
-- (in order, one second apart, before anything new, as already read) before the column goes.
INSERT INTO "messages" ("workspace_id", "id", "client_id", "sender", "author", "kind", "body", "created_at", "read_at")
SELECT c."workspace_id", 'm-' || gen_random_uuid()::text, c."id",
       CASE WHEN m.value ->> 'from' = 'them' THEN 'client'::"message_sender" ELSE 'studio'::"message_sender" END,
       CASE WHEN m.value ->> 'from' = 'them' THEN c."name" ELSE '' END,
       'text', left(m.value ->> 'text', 4000),
       least(c."created_at", now() - interval '1 hour') + make_interval(secs => m.n), now()
FROM "clients" c, jsonb_array_elements(c."chat") WITH ORDINALITY AS m(value, n)
WHERE length(btrim(coalesce(m.value ->> 'text', ''))) > 0;--> statement-breakpoint
ALTER TABLE "clients" DROP COLUMN "chat";