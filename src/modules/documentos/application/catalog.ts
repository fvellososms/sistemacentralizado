import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { AppError } from "@/shared/errors/AppError";
import { parseExpectedCsv } from "../domain/csv";
import { checkText, parseId } from "../domain/input";
import { normalizeText } from "../domain/text";
import { portalTx, record, type Tx } from "../infrastructure/portal-db";
import { categories, documents, expectedDocuments, subcategories } from "../infrastructure/schema";
import { requirePortal, unwrap } from "./access";

export async function listCategories() {
  await requirePortal("consultar");
  return portalTx((tx) => readTree(tx));
}

export async function readTree(tx: Tx) {
  const cats = await tx.select().from(categories).orderBy(asc(categories.normalizedName));
  const subs = await tx.select().from(subcategories).orderBy(asc(subcategories.normalizedName));
  return cats.map((c) => ({
    id: c.id,
    name: c.name,
    subcategories: subs.filter((s) => s.categoryId === c.id).map((s) => ({ id: s.id, name: s.name })),
  }));
}

const names = (input: unknown) => {
  const name = unwrap(checkText(input, "o nome", 120));
  return { name, normalizedName: normalizeText(name) };
};

/** Creates (id null) or renames a category. */
export async function saveCategory(id: number | null, body: { name?: unknown }) {
  const actor = await requirePortal("administrar");
  const values = names(body.name);
  return portalTx(async (tx) => {
    const [row] = id
      ? await tx.update(categories).set(values).where(eq(categories.id, id)).returning()
      : await tx.insert(categories).values(values).returning();
    if (!row) throw AppError.notFound("Categoria não encontrada.");
    await record(tx, actor, id ? "categoria_editada" : "categoria_criada", "categoria", row.id, row.name);
    return { id: row.id, name: row.name };
  });
}

/** Creates (id null, with categoryId) or renames a subcategory. */
export async function saveSubcategory(id: number | null, body: { name?: unknown; categoryId?: unknown }) {
  const actor = await requirePortal("administrar");
  const values = names(body.name);
  const categoryId = parseId(body.categoryId);
  if (!id && !categoryId) throw AppError.badRequest("Selecione a categoria.");
  return portalTx(async (tx) => {
    const [row] = id
      ? await tx.update(subcategories).set(values).where(eq(subcategories.id, id)).returning()
      : await tx.insert(subcategories).values({ ...values, categoryId: categoryId! }).returning();
    if (!row) throw AppError.notFound("Subcategoria não encontrada.");
    await record(tx, actor, id ? "subcategoria_editada" : "subcategoria_criada", "subcategoria", row.id, row.name);
    return { id: row.id, name: row.name };
  });
}

/** The database refuses the removal while anything (even a deleted document) still points to it. */
export async function removeCategory(kind: "categoria" | "subcategoria", id: number) {
  const actor = await requirePortal("administrar");
  const table = kind === "categoria" ? categories : subcategories;
  await portalTx(async (tx) => {
    const [row] = await tx.delete(table).where(eq(table.id, id)).returning();
    if (!row) throw AppError.notFound("Registro não encontrado.");
    await record(tx, actor, `${kind}_removida`, kind, id, row.name);
  });
}

/** Adds the expected list of a project from CSV, creating missing categories and linking existing documents. */
export async function importExpected(body: { projectId?: unknown; csv?: unknown }) {
  const actor = await requirePortal("administrar");
  const projectId = parseId(body.projectId);
  if (!projectId) throw AppError.badRequest("Selecione o empreendimento.");
  const csv = typeof body.csv === "string" ? body.csv : "";
  if (csv.length > 2_000_000) throw AppError.badRequest("Arquivo grande demais.");
  const { rows, errors } = parseExpectedCsv(csv);
  if (errors.length) throw new AppError(errors.slice(0, 10).join(" "), 422, "CSV_INVALIDO");
  if (!rows.length) throw new AppError("A lista está vazia.", 422, "CSV_INVALIDO");

  return portalTx(async (tx) => {
    const ids = new Map<string, number>();
    const items = [];
    for (const row of rows) {
      const key = `${normalizeText(row.category)}|${normalizeText(row.subcategory)}`;
      let subcategoryId = ids.get(key);
      if (!subcategoryId) {
        // "do update" with the same value returns the existing row without renaming it
        const [category] = await tx
          .insert(categories)
          .values({ name: row.category, normalizedName: normalizeText(row.category) })
          .onConflictDoUpdate({ target: categories.normalizedName, set: { normalizedName: sql`excluded.nome_normalizado` } })
          .returning({ id: categories.id });
        const [subcategory] = await tx
          .insert(subcategories)
          .values({ categoryId: category.id, name: row.subcategory, normalizedName: normalizeText(row.subcategory) })
          .onConflictDoUpdate({
            target: [subcategories.categoryId, subcategories.normalizedName],
            set: { normalizedName: sql`excluded.nome_normalizado` },
          })
          .returning({ id: subcategories.id });
        ids.set(key, (subcategoryId = subcategory.id));
      }
      items.push({ projectId, subcategoryId, name: row.name, normalizedName: normalizeText(row.name) });
    }
    const added = await tx.insert(expectedDocuments).values(items).onConflictDoNothing().returning({ id: expectedDocuments.id });
    await linkByName(tx, projectId);
    await record(tx, actor, "lista_esperados_importada", "empreendimento", projectId, `${added.length} documentos esperados novos`);
    return { added: added.length, repeated: rows.length - added.length };
  });
}

async function linkByName(tx: Tx, projectId: number) {
  const pending = await tx
    .select()
    .from(expectedDocuments)
    .where(and(eq(expectedDocuments.projectId, projectId), isNull(expectedDocuments.documentId)));
  const existing = await tx
    .select({ id: documents.id, name: documents.name, subcategoryId: documents.subcategoryId, linked: expectedDocuments.id })
    .from(documents)
    .leftJoin(expectedDocuments, eq(expectedDocuments.documentId, documents.id))
    .where(and(eq(documents.projectId, projectId), isNull(documents.deletedAt)));
  const free = new Map(existing.filter((d) => !d.linked).map((d) => [`${d.subcategoryId}|${normalizeText(d.name)}`, d.id]));
  for (const item of pending) {
    const key = `${item.subcategoryId}|${item.normalizedName}`;
    const documentId = free.get(key);
    if (!documentId) continue;
    free.delete(key);
    await tx.update(expectedDocuments).set({ documentId }).where(eq(expectedDocuments.id, item.id));
  }
}
