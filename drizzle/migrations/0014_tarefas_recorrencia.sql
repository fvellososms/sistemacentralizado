ALTER TABLE "workspace_tasks" ADD COLUMN "recurrence_frequency" varchar(10);--> statement-breakpoint
ALTER TABLE "workspace_tasks" ADD COLUMN "recurrence_interval" integer;--> statement-breakpoint
ALTER TABLE "workspace_tasks" ADD COLUMN "recurrence_month_day" integer;