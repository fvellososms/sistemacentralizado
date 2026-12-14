import { and, asc, count, desc, eq, gt, gte, isNull, lt, lte, or, sql, type SQL } from "drizzle-orm";
import { AppError } from "@/shared/errors/AppError";
import { todayInSaoPaulo } from "@/shared/dates/sao-paulo";
import { checkDocumentFields, checkText, likePattern, parseId, type DocumentFields } from "../domain/input";
import { firstRevisionNumber, nameWithRevision, nextRevisionNumber } from "../domain/revisions";
import { normalizeText } from "../domain/text";
import { addDays, DEFAULT_ALERT_DAYS, validityOf, VALIDITY, type Validity } from "../domain/validity";
import { portalTx, record, type Actor, type Tx } from "../infrastructure/portal-db";
import { categories, documents, expectedDocuments, projectSettings, revisions, subcategories } from "../infrastructure/schema";
import { requirePortal } from "./access";

export const PAGE_SIZE = 10;

export async function alertDaysOf(tx: Tx, projectId: number): Promise<number> {
  const [row] = await tx.select().from(projectSettings).where(eq(projectSettings.projectId, projectId));
  return row?.alertDays ?? DEFAULT_ALERT_DAYS;
}

/** Joins each document with its newest revision only. */
export const currentRevision = and(
  eq(revisions.documentId, documents.id),
  sql`${revisions.number} = (select max(r.numero) from portal_docs.revisoes r where r.documento_id = ${documents.id})`
);

function validityCondition(validity: Validity, today: string, alertDays: number): SQL {
  const limit = addDays(today, alertDays);
  if (validity === "vencido") return lt(revisions.expiresOn, today);
  if (validity === "a_vencer") return and(gte(revisions.expiresOn, today), lte(revisions.expiresOn, limit))!;
  return or(isNull(revisions.expiresOn), gt(revisions.expiresOn, limit))!;
}

export async function listDocuments(params: URLSearchParams) {
  await requirePortal("consultar");
  const projectId = parseId(params.get("projectId"));
  if (!projectId) throw AppError.badRequest("Selecione o empreendimento.");
  const search = normalizeText((params.get("busca") ?? "").slice(0, 200));
  const categoryId = parseId(params.get("categoria"));
  const subcategoryId = parseId(params.get("subcategoria"));
  const validity = params.get("situacao") ?? "";
  const page = parseId(params.get("pagina")) ?? 1;
  const today = todayInSaoPaulo();

  return portalTx(async (tx) => {
    const alertDays = await alertDaysOf(tx, projectId);
    const where = and(
      eq(documents.projectId, projectId),
      isNull(documents.deletedAt),
      search ? sql`${documents.searchText} like ${likePattern(search)}` : undefined,
      categoryId ? eq(subcategories.categoryId, categoryId) : undefined,
      subcategoryId ? eq(documents.subcategoryId, subcategoryId) : undefined,
      Object.hasOwn(VALIDITY, validity) ? validityCondition(validity as Validity, today, alertDays) : undefined
    );
    const base = () =>
      tx
        .select({
          id: documents.id,
          name: documents.name,
          category: categories.name,
          subcategory: subcategories.name,
          revision: revisions.number,
          expiresOn: revisions.expiresOn,
          createdAt: documents.createdAt,
        })
        .from(documents)
        .innerJoin(subcategories, eq(subcategories.id, documents.subcategoryId))
        .innerJoin(categories, eq(categories.id, subcategories.categoryId))
        .innerJoin(revisions, currentRevision)
        .where(where);
    const [{ total }] = await tx
      .select({ total: count() })
      .from(documents)
      .innerJoin(subcategories, eq(subcategories.id, documents.subcategoryId))
      .innerJoin(revisions, currentRevision)
      .where(where);
    const rows = await base().orderBy(asc(documents.name), asc(documents.id)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE);
    return {
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      items: rows.map((r) => ({
        ...r,
        name: nameWithRevision(r.name, r.revision),
        validity: validityOf(r.expiresOn, today, alertDays),
      })),
    };
  });
}

async function findActive(tx: Tx, id: number, lock = false) {
  const query = tx.select().from(documents).where(and(eq(documents.id, id), isNull(documents.deletedAt)));
  const [row] = await (lock ? query.for("update") : query);
  if (!row) throw AppError.notFound("Documento não encontrado.");
  return row;
}

export async function getDocument(id: number) {
  await requirePortal("consultar");
  return portalTx(async (tx) => {
    const doc = await findActive(tx, id);
    const [place] = await tx
      .select({ categoryId: categories.id, category: categories.name, subcategory: subcategories.name })
      .from(subcategories)
      .innerJoin(categories, eq(categories.id, subcategories.categoryId))
      .where(eq(subcategories.id, doc.subcategoryId));
    const history = await tx.select().from(revisions).where(eq(revisions.documentId, id)).orderBy(desc(revisions.number));
    const alertDays = await alertDaysOf(tx, doc.projectId);
    return {
      id: doc.id,
      projectId: doc.projectId,
      name: doc.name,
      subcategoryId: doc.subcategoryId,
      ...place,
      createdAt: doc.createdAt,
      validity: validityOf(history[0]?.expiresOn ?? null, todayInSaoPaulo(), alertDays),
      revisions: history.map((r) => ({
        number: r.number,
        name: nameWithRevision(doc.name, r.number),
        description: r.description,
        expiresOn: r.expiresOn,
        fileName: r.fileName,
        mimeType: r.mimeType,
        sizeBytes: r.sizeBytes,
        uploadedByName: r.uploadedByName,
        uploadedAt: r.uploadedAt,
      })),
    };
  });
}

const searchTextOf = (name: string, description: string) => normalizeText(`${name} ${description}`);

function fieldsOrThrow(body: unknown): DocumentFields {
  const checked = checkDocumentFields(body);
  if (!checked.ok) throw new AppError(checked.error, 422, "DADOS_INVALIDOS");
  return checked.value;
}

/** Edits the information of the document. It never creates a revision. */
export async function updateDocument(id: number, body: unknown) {
  const actor = await requirePortal("publicar");
  const fields = fieldsOrThrow(body);
  await portalTx(async (tx) => {
    const doc = await findActive(tx, id, true);
    await tx
      .update(documents)
      .set({ name: fields.name, subcategoryId: fields.subcategoryId, searchText: searchTextOf(fields.name, fields.description) })
      .where(eq(documents.id, id));
    const [{ last }] = await tx
      .select({ last: sql<number>`max(${revisions.number})` })
      .from(revisions)
      .where(eq(revisions.documentId, id));
    await tx
      .update(revisions)
      .set({ description: fields.description, expiresOn: fields.expiresOn })
      .where(and(eq(revisions.documentId, id), eq(revisions.number, last)));
    // the expected item belongs to a subcategory: moving the document leaves it missing there
    if (doc.subcategoryId !== fields.subcategoryId)
      await tx.update(expectedDocuments).set({ documentId: null }).where(eq(expectedDocuments.documentId, id));
    await record(tx, actor, "documento_editado", "documento", id, fields.name);
  });
}

/** Logical deletion: the history and the files stay. */
export async function deleteDocument(id: number, body: { reason?: unknown }) {
  const actor = await requirePortal("excluir");
  const reason = checkText(body.reason, "o motivo da exclusão", 500);
  if (!reason.ok) throw new AppError(reason.error, 422, "DADOS_INVALIDOS");
  await portalTx(async (tx) => {
    const doc = await findActive(tx, id, true);
    await tx
      .update(documents)
      .set({ deletedAt: new Date(), deletedBy: actor.id, deletionReason: reason.value })
      .where(eq(documents.id, id));
    await tx.update(expectedDocuments).set({ documentId: null }).where(eq(expectedDocuments.documentId, id));
    await record(tx, actor, "documento_excluido", "documento", id, `${doc.name} · motivo: ${reason.value}`);
  });
}

export interface StoredFile {
  driveId: string;
  itemId: string;
  folderId: string;
  fileName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}

/**
 * Saves a file that is already stored and checked: a new document (documentId null) or a new revision.
 * Only the upload flow calls this; it has no route of its own.
 */
export async function publishRevision(
  tx: Tx,
  actor: Actor,
  target: { projectId: number; documentId: number | null; expectedId: number | null },
  fields: DocumentFields,
  file: StoredFile
) {
  let documentId = target.documentId;
  let number: number;
  if (documentId === null) {
    const [created] = await tx
      .insert(documents)
      .values({
        projectId: target.projectId,
        subcategoryId: fields.subcategoryId,
        name: fields.name,
        searchText: searchTextOf(fields.name, fields.description),
        createdBy: actor.id,
      })
      .returning({ id: documents.id });
    documentId = created.id;
    number = firstRevisionNumber(fields.name);
    // links the chosen expected item, or the one with the same name, if still free
    const [item] = await tx
      .select({ id: expectedDocuments.id })
      .from(expectedDocuments)
      .where(
        and(
          eq(expectedDocuments.projectId, target.projectId),
          eq(expectedDocuments.subcategoryId, fields.subcategoryId),
          isNull(expectedDocuments.documentId),
          target.expectedId
            ? eq(expectedDocuments.id, target.expectedId)
            : eq(expectedDocuments.normalizedName, normalizeText(fields.name))
        )
      )
      .for("update");
    if (item) await tx.update(expectedDocuments).set({ documentId }).where(eq(expectedDocuments.id, item.id));
  } else {
    const doc = await findActive(tx, documentId, true);
    const existing = await tx.select({ number: revisions.number }).from(revisions).where(eq(revisions.documentId, documentId));
    number = nextRevisionNumber(existing.map((r) => r.number));
    await tx
      .update(documents)
      .set({ searchText: searchTextOf(doc.name, fields.description) })
      .where(eq(documents.id, documentId));
  }
  await tx.insert(revisions).values({
    ...file,
    documentId,
    number,
    description: fields.description,
    expiresOn: fields.expiresOn,
    uploadedBy: actor.id,
    uploadedByName: actor.name,
  });
  await record(tx, actor, number > 1 && target.documentId ? "revisao_criada" : "documento_criado", "documento", documentId,
    `${nameWithRevision(fields.name, number)} · ${file.fileName}`);
  return { documentId, number };
}
