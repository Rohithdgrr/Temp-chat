CREATE TABLE IF NOT EXISTS "files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"user_id" uuid,
	"message_id" uuid,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"size" integer NOT NULL,
	"mime" varchar(255) NOT NULL,
	"kind" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "files_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "share_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"size" integer NOT NULL,
	"mime" varchar(255) NOT NULL,
	"kind" varchar(20) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "share_files_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "client_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "messages" SET "updated_at" = "created_at";--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "last_typing_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "files_room_idx" ON "files" ("room_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "files_status_created_idx" ON "files" ("status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "files_user_idx" ON "files" ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "share_files_status_created_idx" ON "share_files" ("status","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "messages_room_created_idx" ON "messages" ("room_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "messages_room_updated_idx" ON "messages" ("room_id","updated_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "messages_room_client_idx" ON "messages" ("room_id","client_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "users_room_active_idx" ON "users" ("room_id","left_at");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "files" ADD CONSTRAINT "files_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "files" ADD CONSTRAINT "files_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
