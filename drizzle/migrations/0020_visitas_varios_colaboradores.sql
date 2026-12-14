CREATE TABLE "workspace_activity_collaborators" (
	"id" serial PRIMARY KEY NOT NULL,
	"activity_id" integer NOT NULL,
	"collaborator_id" integer,
	"collaborator" varchar(180) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_activity_collaborators" ADD CONSTRAINT "workspace_activity_collaborators_activity_id_workspace_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."workspace_activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_activity_collaborators" ADD CONSTRAINT "workspace_activity_collaborators_collaborator_id_user_profiles_id_fk" FOREIGN KEY ("collaborator_id") REFERENCES "public"."user_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workspace_activity_collaborators_activity_idx" ON "workspace_activity_collaborators" USING btree ("activity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_activity_collaborators_unique_idx" ON "workspace_activity_collaborators" USING btree ("activity_id","collaborator_id");