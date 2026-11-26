ALTER TABLE "workspace_tasks" ADD COLUMN "origin_key" varchar(40);--> statement-breakpoint
ALTER TABLE "workspace_tasks" ADD CONSTRAINT "workspace_tasks_origin_key_unique" UNIQUE("origin_key");