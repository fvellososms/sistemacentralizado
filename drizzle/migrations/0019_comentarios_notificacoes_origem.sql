CREATE TABLE "comentarios" (
	"id" serial PRIMARY KEY NOT NULL,
	"entidade" varchar(20) NOT NULL,
	"entidade_id" integer NOT NULL,
	"autor_id" integer,
	"autor_nome" varchar(255) NOT NULL,
	"texto" text NOT NULL,
	"removido_em" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notificacoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"usuario_id" integer NOT NULL,
	"tipo" varchar(30) NOT NULL,
	"titulo" varchar(180) NOT NULL,
	"texto" text DEFAULT '' NOT NULL,
	"link" varchar(255),
	"chave" varchar(120),
	"lida_em" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nao_conformidades" ADD COLUMN "origem" varchar(40);--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_usuario_id_user_profiles_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "comentarios_entidade_idx" ON "comentarios" USING btree ("entidade","entidade_id","created_at");--> statement-breakpoint
CREATE INDEX "notificacoes_usuario_idx" ON "notificacoes" USING btree ("usuario_id","lida_em","created_at");--> statement-breakpoint
ALTER TABLE "nao_conformidades" ADD CONSTRAINT "nao_conformidades_origem_unique" UNIQUE("origem");