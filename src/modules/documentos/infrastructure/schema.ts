/**
 * Tables of the document portal, in their own PostgreSQL schema: apart from the other modules and not
 * exposed by the Supabase data API. Only this module reads or writes them.
 */
import { bigint, boolean, date, index, integer, pgSchema, serial, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/pg-core";
import { projects, userProfiles } from "../../../db/schema";

export const portalDocs = pgSchema("portal_docs");

const user = (name: string) => integer(name).references(() => userProfiles.id, { onDelete: "set null" });
const moment = (name: string) => timestamp(name, { withTimezone: true });

export const members = portalDocs.table("membros", {
  userId: integer("usuario_id").primaryKey().references(() => userProfiles.id, { onDelete: "cascade" }),
  profile: varchar("perfil", { length: 20 }).notNull(), // administrador, usuario, visualizador
  active: boolean("ativo").notNull().default(true),
  updatedAt: moment("atualizado_em").notNull().defaultNow(),
});

export const categories = portalDocs.table("categorias", {
  id: serial("id").primaryKey(),
  name: varchar("nome", { length: 120 }).notNull(),
  normalizedName: varchar("nome_normalizado", { length: 120 }).notNull(),
}, (t) => [uniqueIndex("categorias_nome_idx").on(t.normalizedName)]);

export const subcategories = portalDocs.table("subcategorias", {
  id: serial("id").primaryKey(),
  categoryId: integer("categoria_id").notNull().references(() => categories.id, { onDelete: "restrict" }),
  name: varchar("nome", { length: 120 }).notNull(),
  normalizedName: varchar("nome_normalizado", { length: 120 }).notNull(),
}, (t) => [uniqueIndex("subcategorias_nome_idx").on(t.categoryId, t.normalizedName)]);

export const documents = portalDocs.table("documentos", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "restrict" }),
  subcategoryId: integer("subcategoria_id").notNull().references(() => subcategories.id, { onDelete: "restrict" }),
  name: varchar("nome", { length: 200 }).notNull(),
  searchText: text("busca").notNull(), // normalized name and current description, for accent-free search
  createdBy: user("criado_por"),
  createdAt: moment("criado_em").notNull().defaultNow(),
  deletedBy: user("excluido_por"),
  deletedAt: moment("excluido_em"),
  deletionReason: text("motivo_exclusao"),
}, (t) => [index("documentos_obra_idx").on(t.projectId, t.subcategoryId)]);

export const revisions = portalDocs.table("revisoes", {
  id: serial("id").primaryKey(),
  documentId: integer("documento_id").notNull().references(() => documents.id, { onDelete: "restrict" }),
  number: integer("numero").notNull(),
  description: text("descricao").notNull().default(""),
  expiresOn: date("data_expiracao"),
  driveId: varchar("drive_id", { length: 120 }).notNull(),
  itemId: varchar("item_id", { length: 200 }).notNull(),
  folderId: varchar("pasta_id", { length: 200 }).notNull(),
  fileName: varchar("arquivo_nome", { length: 200 }).notNull(),
  extension: varchar("extensao", { length: 10 }).notNull(),
  mimeType: varchar("tipo_mime", { length: 120 }).notNull(),
  sizeBytes: bigint("tamanho_bytes", { mode: "number" }).notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  uploadedBy: user("enviado_por"),
  uploadedByName: varchar("enviado_por_nome", { length: 255 }).notNull(),
  uploadedAt: moment("enviado_em").notNull().defaultNow(),
}, (t) => [uniqueIndex("revisoes_numero_idx").on(t.documentId, t.number)]);

export const expectedDocuments = portalDocs.table("documentos_esperados", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "restrict" }),
  subcategoryId: integer("subcategoria_id").notNull().references(() => subcategories.id, { onDelete: "restrict" }),
  name: varchar("nome", { length: 200 }).notNull(),
  normalizedName: varchar("nome_normalizado", { length: 200 }).notNull(),
  documentId: integer("documento_id").references(() => documents.id, { onDelete: "set null" }),
}, (t) => [
  uniqueIndex("esperados_nome_idx").on(t.projectId, t.subcategoryId, t.normalizedName),
  uniqueIndex("esperados_documento_idx").on(t.documentId),
]);

/** Uploads in progress. The Graph session address is encrypted and never leaves the server. */
export const uploads = portalDocs.table("uploads", {
  id: varchar("id", { length: 36 }).primaryKey(),
  userId: integer("usuario_id").notNull().references(() => userProfiles.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  documentId: integer("documento_id").references(() => documents.id, { onDelete: "cascade" }), // null: new document
  payload: text("dados").notNull(), // JSON of the metadata to save when the upload ends
  sessionCipher: text("sessao_cifrada").notNull(),
  sizeBytes: bigint("tamanho_bytes", { mode: "number" }).notNull(),
  receivedBytes: bigint("bytes_recebidos", { mode: "number" }).notNull().default(0),
  createdAt: moment("criado_em").notNull().defaultNow(),
});

/** Audit trail of the portal. Only inserts: a database trigger refuses changes and deletions. */
export const actions = portalDocs.table("acoes", {
  id: serial("id").primaryKey(),
  userId: integer("usuario_id"), // no foreign key: the history outlives the account
  userName: varchar("usuario_nome", { length: 255 }).notNull(),
  action: varchar("acao", { length: 60 }).notNull(),
  entity: varchar("entidade", { length: 40 }).notNull(),
  entityId: varchar("entidade_id", { length: 40 }),
  details: text("detalhes"),
  createdAt: moment("criado_em").notNull().defaultNow(),
}, (t) => [index("acoes_criado_idx").on(t.createdAt)]);

/** Single row (id = 1) with what applies to the whole installation. */
export const settings = portalDocs.table("configuracoes", {
  id: integer("id").primaryKey().default(1),
  enabled: boolean("modulo_ativo").notNull().default(true),
  maxFileMb: integer("tamanho_max_mb").notNull().default(100),
  allowedExtensions: varchar("tipos_permitidos", { length: 255 }).notNull().default("pdf,png,jpg,jpeg,docx,xlsx,pptx,zip,dwg"),
});

export const projectSettings = portalDocs.table("configuracoes_empreendimento", {
  projectId: integer("project_id").primaryKey().references(() => projects.id, { onDelete: "cascade" }),
  alertDays: integer("dias_alerta").notNull().default(30),
});

/** Single row (id = 1): the connected Microsoft account. Tokens are stored encrypted. */
export const microsoftConnection = portalDocs.table("integracao_microsoft", {
  id: integer("id").primaryKey().default(1),
  accountName: varchar("conta", { length: 255 }).notNull(),
  driveId: varchar("drive_id", { length: 120 }).notNull(),
  tokenCipher: text("token_cifrado").notNull(),
  connectedBy: user("conectado_por"),
  updatedAt: moment("atualizado_em").notNull().defaultNow(),
});
