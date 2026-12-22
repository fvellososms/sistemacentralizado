CREATE TABLE "nc_responsaveis" (
	"id" serial PRIMARY KEY NOT NULL,
	"nc_id" integer NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"nome" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nc_responsaveis" ADD CONSTRAINT "nc_responsaveis_nc_id_nao_conformidades_id_fk" FOREIGN KEY ("nc_id") REFERENCES "public"."nao_conformidades"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "nc_responsaveis_nc_idx" ON "nc_responsaveis" USING btree ("nc_id");