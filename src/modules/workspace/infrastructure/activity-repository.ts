import { db } from "@/db";
import { workspaceActivities, workspaceActivityCollaborators, workspaceVisitPhotos } from "@/db/schema";
import { asc, count, desc, eq, inArray, max, sql } from "drizzle-orm";
import { AppError } from "@/shared/errors/AppError";
import { isMissingRelationError } from "@/shared/errors/database-errors";
import type { Activity, ActivityRecord, ActivitySource, ActivityStatus, Participant, VisitType } from "../domain/activities";

type ActivityRow = typeof workspaceActivities.$inferSelect;

export interface ActivityRepository {
  findMany(): Promise<Activity[]>;
  findById(id: number): Promise<Activity | null>;
  /** `extras` are the visit's collaborators after the main one (in `data`); leave it out for records with a single person. */
  create(data: ActivityRecord, extras?: Participant[]): Promise<Activity>;
  /** With `extras` (even empty) the visit's additional collaborators are replaced; without it they are left alone. */
  update(id: number, data: ActivityRecord, extras?: Participant[]): Promise<Activity | null>;
  delete(id: number): Promise<boolean>;
  /** Inserts or updates ESO records, matched by (source, externalId). */
  upsertExternal(records: ActivityRecord[]): Promise<number>;
  lastUpdatedAt(source: ActivitySource): Promise<string | null>;
  listPhotos(activityId: number): Promise<{ id: number; photoUrl: string }[]>;
  replacePhotos(activityId: number, photoUrls: string[]): Promise<void>;
}

const LIST_LIMIT = 50_000;
const UPSERT_CHUNK = 500;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const toActivity = (row: ActivityRow, photoCount = 0, extras: Participant[] = []): Activity => ({
  id: row.id,
  source: row.source as ActivitySource,
  externalId: row.externalId,
  occurredOn: row.occurredOn,
  company: row.company,
  collaboratorId: row.collaboratorId,
  collaborator: row.collaborator,
  category: row.category,
  eventCode: row.eventCode,
  quantity: row.quantity,
  submittedQuantity: row.submittedQuantity,
  status: row.status as ActivityStatus,
  notes: row.notes,
  projectId: row.projectId,
  projectName: row.projectName,
  visitType: row.visitType as VisitType | null,
  objective: row.objective,
  photoCount,
  participants: [{ id: row.collaboratorId, name: row.collaborator }, ...extras],
});

let activitiesTableUnavailableUntil = 0;
let extrasTableUnavailableUntil = 0;
const TABLE_COOLDOWN_MS = 60_000;

/**
 * The additional collaborators of visits, by activity. A failure here (e.g. the table is not created yet) never takes
 * the list down: the visits are shown with their main collaborator only.
 */
async function loadExtras(activityIds?: number[]): Promise<Map<number, Participant[]>> {
  const byActivity = new Map<number, Participant[]>();
  if (Date.now() < extrasTableUnavailableUntil || activityIds?.length === 0) return byActivity;
  try {
    const rows = await db
      .select()
      .from(workspaceActivityCollaborators)
      .where(activityIds ? inArray(workspaceActivityCollaborators.activityId, activityIds) : undefined)
      .orderBy(asc(workspaceActivityCollaborators.id));
    for (const r of rows) byActivity.set(r.activityId, [...(byActivity.get(r.activityId) ?? []), { id: r.collaboratorId, name: r.collaborator }]);
  } catch (error) {
    if (isMissingRelationError(error)) extrasTableUnavailableUntil = Date.now() + TABLE_COOLDOWN_MS;
    console.warn("Falha ao ler os colaboradores adicionais das visitas; mostrando só o principal:", error);
  }
  return byActivity;
}

/** Replaces the additional collaborators of a visit inside the transaction. */
async function replaceExtras(tx: Tx, activityId: number, extras: Participant[]): Promise<void> {
  if (extras.length === 0) {
    // Nothing to keep. If the table does not exist yet there is nothing to clear either; the savepoint keeps the
    // outer transaction alive when that delete fails.
    try {
      await tx.transaction((sp) => sp.delete(workspaceActivityCollaborators).where(eq(workspaceActivityCollaborators.activityId, activityId)));
    } catch (error) {
      if (!isMissingRelationError(error)) throw error;
    }
    return;
  }
  try {
    await tx.delete(workspaceActivityCollaborators).where(eq(workspaceActivityCollaborators.activityId, activityId));
    await tx.insert(workspaceActivityCollaborators).values(extras.map((p) => ({ activityId, collaboratorId: p.id, collaborator: p.name })));
  } catch (error) {
    if (isMissingRelationError(error))
      throw AppError.serviceUnavailable("Para registrar mais de um colaborador na visita falta aplicar uma atualização do banco de dados. Avise o administrador.", "MIGRACAO_PENDENTE");
    throw error;
  }
}

export class DrizzleActivityRepository implements ActivityRepository {
  async findMany(): Promise<Activity[]> {
    if (Date.now() < activitiesTableUnavailableUntil) {
      return [];
    }
    try {
      const [rows, photoCounts] = await Promise.all([
        db
          .select()
          .from(workspaceActivities)
          .orderBy(desc(workspaceActivities.occurredOn), desc(workspaceActivities.id))
          .limit(LIST_LIMIT),
        // Only the number of photos goes to the list; the images are loaded on demand.
        db
          .select({ activityId: workspaceVisitPhotos.activityId, total: count() })
          .from(workspaceVisitPhotos)
          .groupBy(workspaceVisitPhotos.activityId),
      ]);
      const totals = new Map(photoCounts.map((p) => [p.activityId, p.total]));
      const extras = await loadExtras();
      return rows.map((row) => toActivity(row, totals.get(row.id) ?? 0, extras.get(row.id)));
    } catch (error) {
      activitiesTableUnavailableUntil = Date.now() + TABLE_COOLDOWN_MS;
      console.warn("Falha ao listar atividades do espaço de trabalho; retornando lista vazia:", error);
      return [];
    }
  }

  async findById(id: number): Promise<Activity | null> {
    if (Date.now() < activitiesTableUnavailableUntil) {
      return null;
    }
    try {
      const [row] = await db.select().from(workspaceActivities).where(eq(workspaceActivities.id, id)).limit(1);
      return row ? toActivity(row, 0, (await loadExtras([id])).get(id)) : null;
    } catch (error) {
      activitiesTableUnavailableUntil = Date.now() + TABLE_COOLDOWN_MS;
      console.warn("Falha ao buscar atividade do espaço de trabalho:", error);
      return null;
    }
  }

  async create(data: ActivityRecord, extras: Participant[] = []): Promise<Activity> {
    return db.transaction(async (tx) => {
      const [row] = await tx.insert(workspaceActivities).values(data).returning();
      if (extras.length) await replaceExtras(tx, row.id, extras);
      return toActivity(row, 0, extras);
    });
  }

  async update(id: number, data: ActivityRecord, extras?: Participant[]): Promise<Activity | null> {
    return db.transaction(async (tx) => {
      const [row] = await tx
        .update(workspaceActivities)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(workspaceActivities.id, id))
        .returning();
      if (!row) return null;
      if (extras) await replaceExtras(tx, id, extras);
      return toActivity(row, 0, extras);
    });
  }

  async delete(id: number): Promise<boolean> {
    const rows = await db
      .delete(workspaceActivities)
      .where(eq(workspaceActivities.id, id))
      .returning({ id: workspaceActivities.id });
    return rows.length > 0;
  }

  async upsertExternal(records: ActivityRecord[]): Promise<number> {
    await db.transaction(async (tx) => {
      for (let i = 0; i < records.length; i += UPSERT_CHUNK) {
        await tx
          .insert(workspaceActivities)
          .values(records.slice(i, i + UPSERT_CHUNK))
          .onConflictDoUpdate({
            target: [workspaceActivities.source, workspaceActivities.externalId],
            set: {
              occurredOn: sql`excluded.occurred_on`,
              company: sql`excluded.company`,
              collaboratorId: sql`excluded.collaborator_id`,
              collaborator: sql`excluded.collaborator`,
              category: sql`excluded.category`,
              eventCode: sql`excluded.event_code`,
              quantity: sql`excluded.quantity`,
              submittedQuantity: sql`excluded.submitted_quantity`,
              status: sql`excluded.status`,
              notes: sql`excluded.notes`,
              updatedAt: new Date(),
            },
          });
      }
    });
    return records.length;
  }

  async lastUpdatedAt(source: ActivitySource): Promise<string | null> {
    try {
      const [row] = await db
        .select({ last: max(workspaceActivities.updatedAt) })
        .from(workspaceActivities)
        .where(eq(workspaceActivities.source, source));
      return row?.last ? new Date(row.last).toISOString() : null;
    } catch (error) {
      console.warn("Falha ao consultar a última importação:", error);
      return null;
    }
  }

  async listPhotos(activityId: number): Promise<{ id: number; photoUrl: string }[]> {
    return db
      .select({ id: workspaceVisitPhotos.id, photoUrl: workspaceVisitPhotos.photoUrl })
      .from(workspaceVisitPhotos)
      .where(eq(workspaceVisitPhotos.activityId, activityId))
      .orderBy(asc(workspaceVisitPhotos.id));
  }

  async replacePhotos(activityId: number, photoUrls: string[]): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.delete(workspaceVisitPhotos).where(eq(workspaceVisitPhotos.activityId, activityId));
      if (photoUrls.length) await tx.insert(workspaceVisitPhotos).values(photoUrls.map((photoUrl) => ({ activityId, photoUrl })));
    });
  }
}

export const defaultActivityRepository = new DrizzleActivityRepository();
