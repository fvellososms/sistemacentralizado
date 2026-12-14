CREATE SCHEMA "portal_docs";
--> statement-breakpoint
CREATE TABLE "portal_docs"."acoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"usuario_id" integer,
	"usuario_nome" varchar(255) NOT NULL,
	"acao" varchar(60) NOT NULL,
	"entidade" varchar(40) NOT NULL,
	"entidade_id" varchar(40),
	"detalhes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."categorias" (
	"id" serial PRIMARY KEY NOT NULL,
	"nome" varchar(120) NOT NULL,
	"nome_normalizado" varchar(120) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."documentos" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"subcategoria_id" integer NOT NULL,
	"nome" varchar(200) NOT NULL,
	"busca" text NOT NULL,
	"criado_por" integer,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"excluido_por" integer,
	"excluido_em" timestamp with time zone,
	"motivo_exclusao" text
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."documentos_esperados" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"subcategoria_id" integer NOT NULL,
	"nome" varchar(200) NOT NULL,
	"nome_normalizado" varchar(200) NOT NULL,
	"documento_id" integer
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."membros" (
	"usuario_id" integer PRIMARY KEY NOT NULL,
	"perfil" varchar(20) NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."integracao_microsoft" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"conta" varchar(255) NOT NULL,
	"drive_id" varchar(120) NOT NULL,
	"token_cifrado" text NOT NULL,
	"conectado_por" integer,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."configuracoes_empreendimento" (
	"project_id" integer PRIMARY KEY NOT NULL,
	"dias_alerta" integer DEFAULT 30 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."revisoes" (
	"id" serial PRIMARY KEY NOT NULL,
	"documento_id" integer NOT NULL,
	"numero" integer NOT NULL,
	"descricao" text DEFAULT '' NOT NULL,
	"data_expiracao" date,
	"drive_id" varchar(120) NOT NULL,
	"item_id" varchar(200) NOT NULL,
	"pasta_id" varchar(200) NOT NULL,
	"arquivo_nome" varchar(200) NOT NULL,
	"extensao" varchar(10) NOT NULL,
	"tipo_mime" varchar(120) NOT NULL,
	"tamanho_bytes" bigint NOT NULL,
	"sha256" varchar(64) NOT NULL,
	"enviado_por" integer,
	"enviado_por_nome" varchar(255) NOT NULL,
	"enviado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."configuracoes" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"modulo_ativo" boolean DEFAULT true NOT NULL,
	"tamanho_max_mb" integer DEFAULT 100 NOT NULL,
	"tipos_permitidos" varchar(255) DEFAULT 'pdf,png,jpg,jpeg,docx,xlsx,pptx,zip,dwg' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."subcategorias" (
	"id" serial PRIMARY KEY NOT NULL,
	"categoria_id" integer NOT NULL,
	"nome" varchar(120) NOT NULL,
	"nome_normalizado" varchar(120) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_docs"."uploads" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"usuario_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"documento_id" integer,
	"dados" text NOT NULL,
	"sessao_cifrada" text NOT NULL,
	"tamanho_bytes" bigint NOT NULL,
	"bytes_recebidos" bigint DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos" ADD CONSTRAINT "documentos_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos" ADD CONSTRAINT "documentos_subcategoria_id_subcategorias_id_fk" FOREIGN KEY ("subcategoria_id") REFERENCES "portal_docs"."subcategorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos" ADD CONSTRAINT "documentos_criado_por_user_profiles_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos" ADD CONSTRAINT "documentos_excluido_por_user_profiles_id_fk" FOREIGN KEY ("excluido_por") REFERENCES "public"."user_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos_esperados" ADD CONSTRAINT "documentos_esperados_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos_esperados" ADD CONSTRAINT "documentos_esperados_subcategoria_id_subcategorias_id_fk" FOREIGN KEY ("subcategoria_id") REFERENCES "portal_docs"."subcategorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos_esperados" ADD CONSTRAINT "documentos_esperados_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "portal_docs"."documentos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."membros" ADD CONSTRAINT "membros_usuario_id_user_profiles_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."integracao_microsoft" ADD CONSTRAINT "integracao_microsoft_conectado_por_user_profiles_id_fk" FOREIGN KEY ("conectado_por") REFERENCES "public"."user_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."configuracoes_empreendimento" ADD CONSTRAINT "configuracoes_empreendimento_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."revisoes" ADD CONSTRAINT "revisoes_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "portal_docs"."documentos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."revisoes" ADD CONSTRAINT "revisoes_enviado_por_user_profiles_id_fk" FOREIGN KEY ("enviado_por") REFERENCES "public"."user_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."subcategorias" ADD CONSTRAINT "subcategorias_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "portal_docs"."categorias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."uploads" ADD CONSTRAINT "uploads_usuario_id_user_profiles_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."uploads" ADD CONSTRAINT "uploads_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_docs"."uploads" ADD CONSTRAINT "uploads_documento_id_documentos_id_fk" FOREIGN KEY ("documento_id") REFERENCES "portal_docs"."documentos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "acoes_criado_idx" ON "portal_docs"."acoes" USING btree ("criado_em");--> statement-breakpoint
CREATE UNIQUE INDEX "categorias_nome_idx" ON "portal_docs"."categorias" USING btree ("nome_normalizado");--> statement-breakpoint
CREATE INDEX "documentos_obra_idx" ON "portal_docs"."documentos" USING btree ("project_id","subcategoria_id");--> statement-breakpoint
CREATE UNIQUE INDEX "esperados_nome_idx" ON "portal_docs"."documentos_esperados" USING btree ("project_id","subcategoria_id","nome_normalizado");--> statement-breakpoint
CREATE UNIQUE INDEX "esperados_documento_idx" ON "portal_docs"."documentos_esperados" USING btree ("documento_id");--> statement-breakpoint
CREATE UNIQUE INDEX "revisoes_numero_idx" ON "portal_docs"."revisoes" USING btree ("documento_id","numero");--> statement-breakpoint
CREATE UNIQUE INDEX "subcategorias_nome_idx" ON "portal_docs"."subcategorias" USING btree ("categoria_id","nome_normalizado");
--> statement-breakpoint
-- Second barrier: with RLS on and no policy, only the owner (the server connection) reaches these tables.
ALTER TABLE "portal_docs"."acoes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."categorias" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."configuracoes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."configuracoes_empreendimento" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."documentos_esperados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."integracao_microsoft" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."membros" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."revisoes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."subcategorias" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "portal_docs"."uploads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- The audit trail only grows.
CREATE FUNCTION "portal_docs"."recusar_alteracao"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'portal_docs.%: registro protegido contra % ', TG_TABLE_NAME, TG_OP;
END $$;--> statement-breakpoint
CREATE TRIGGER "acoes_imutaveis" BEFORE UPDATE OR DELETE ON "portal_docs"."acoes"
  FOR EACH ROW EXECUTE FUNCTION "portal_docs"."recusar_alteracao"();--> statement-breakpoint
CREATE TRIGGER "acoes_sem_truncate" BEFORE TRUNCATE ON "portal_docs"."acoes"
  FOR EACH STATEMENT EXECUTE FUNCTION "portal_docs"."recusar_alteracao"();--> statement-breakpoint
-- A revision keeps its file forever: only description, expiry date and the uploader link may change.
CREATE TRIGGER "revisoes_arquivo_imutavel" BEFORE UPDATE OF "documento_id", "numero", "drive_id", "item_id", "pasta_id",
  "arquivo_nome", "extensao", "tipo_mime", "tamanho_bytes", "sha256", "enviado_por_nome", "enviado_em" ON "portal_docs"."revisoes"
  FOR EACH ROW EXECUTE FUNCTION "portal_docs"."recusar_alteracao"();--> statement-breakpoint
CREATE TRIGGER "revisoes_sem_exclusao" BEFORE DELETE ON "portal_docs"."revisoes"
  FOR EACH ROW EXECUTE FUNCTION "portal_docs"."recusar_alteracao"();
