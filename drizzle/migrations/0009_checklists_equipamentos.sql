CREATE TABLE "checklist_fotos" (
	"id" serial PRIMARY KEY NOT NULL,
	"inspecao_id" integer NOT NULL,
	"ordem" integer NOT NULL,
	"caminho" varchar(255) NOT NULL,
	"tipo" varchar(40) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "checklist_inspecoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"client_id" varchar(36) NOT NULL,
	"modelo_id" integer,
	"modelo_nome" varchar(255) NOT NULL,
	"project_id" integer,
	"project_name" varchar(255),
	"empresa_cliente" varchar(180),
	"numero" varchar(255) DEFAULT '' NOT NULL,
	"revisao" varchar(255) DEFAULT '' NOT NULL,
	"contratada" varchar(255) DEFAULT '' NOT NULL,
	"subcontratada" varchar(255) DEFAULT '' NOT NULL,
	"local" varchar(255) DEFAULT '' NOT NULL,
	"grupo" varchar(255) DEFAULT '' NOT NULL,
	"frente" varchar(255) DEFAULT '' NOT NULL,
	"objeto" varchar(255) DEFAULT '' NOT NULL,
	"tag" varchar(255) DEFAULT '' NOT NULL,
	"periodicidade" varchar(255) DEFAULT '' NOT NULL,
	"inspetor" varchar(255) DEFAULT '' NOT NULL,
	"data_inspecao" varchar(10) NOT NULL,
	"nome_tecnico" varchar(255) DEFAULT '' NOT NULL,
	"nome_operador" varchar(255) DEFAULT '' NOT NULL,
	"assinatura_tecnico" text,
	"assinatura_operador" text,
	"criado_por_id" integer,
	"criado_por_nome" varchar(255),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "checklist_inspecoes_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "checklist_modelo_itens" (
	"id" serial PRIMARY KEY NOT NULL,
	"modelo_id" integer NOT NULL,
	"ordem" integer NOT NULL,
	"pergunta" text NOT NULL,
	"icone" varchar(120)
);
--> statement-breakpoint
CREATE TABLE "checklist_modelos" (
	"id" serial PRIMARY KEY NOT NULL,
	"nome" varchar(255) NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"atualizado_em" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "checklist_modelos_nome_unique" UNIQUE("nome")
);
--> statement-breakpoint
CREATE TABLE "checklist_respostas" (
	"id" serial PRIMARY KEY NOT NULL,
	"inspecao_id" integer NOT NULL,
	"ordem" integer NOT NULL,
	"pergunta" text NOT NULL,
	"icone" varchar(120),
	"resposta" varchar(20) NOT NULL,
	"comentario" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checklist_fotos" ADD CONSTRAINT "checklist_fotos_inspecao_id_checklist_inspecoes_id_fk" FOREIGN KEY ("inspecao_id") REFERENCES "public"."checklist_inspecoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_inspecoes" ADD CONSTRAINT "checklist_inspecoes_modelo_id_checklist_modelos_id_fk" FOREIGN KEY ("modelo_id") REFERENCES "public"."checklist_modelos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_modelo_itens" ADD CONSTRAINT "checklist_modelo_itens_modelo_id_checklist_modelos_id_fk" FOREIGN KEY ("modelo_id") REFERENCES "public"."checklist_modelos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "checklist_respostas" ADD CONSTRAINT "checklist_respostas_inspecao_id_checklist_inspecoes_id_fk" FOREIGN KEY ("inspecao_id") REFERENCES "public"."checklist_inspecoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "checklist_fotos_inspecao_ordem_idx" ON "checklist_fotos" USING btree ("inspecao_id","ordem");--> statement-breakpoint
CREATE INDEX "checklist_inspecoes_project_data_idx" ON "checklist_inspecoes" USING btree ("project_id","data_inspecao");--> statement-breakpoint
CREATE INDEX "checklist_modelo_itens_modelo_idx" ON "checklist_modelo_itens" USING btree ("modelo_id","ordem");--> statement-breakpoint
CREATE INDEX "checklist_respostas_inspecao_idx" ON "checklist_respostas" USING btree ("inspecao_id","ordem");

-- Os dados que ficavam aqui (modelos de checklist) saíram: um banco novo nasce vazio.
-- Em bancos que já aplicaram esta migração nada muda. Os modelos estão em drizzle/seeds/checklists-fvcheck.sql, para instalar só se quiser.
