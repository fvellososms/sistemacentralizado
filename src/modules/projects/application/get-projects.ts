import { withDatabase } from "@/shared/errors/with-database";
import type { Project } from "../domain/types";
import { defaultProjectRepository } from "../infrastructure/project-repository";

let cachedProjects: { data: Project[]; expiresAt: number } | null = null;
let lastKnownProjects: Project[] | null = null;
const PROJECTS_CACHE_TTL_MS = 15_000;

/** Called after admin changes, so the project selector shows them right away. */
export function invalidateProjectsCache() {
  cachedProjects = null;
}

/**
 * The projects registered in the database, and nothing else: there is no built-in list, so a new installation starts
 * with none. When the database fails, the last list read is served (stale but real); without one the failure is raised.
 */
export async function getProjects(): Promise<Project[]> {
  if (cachedProjects && Date.now() < cachedProjects.expiresAt) {
    return cachedProjects.data;
  }

  try {
    const list = await withDatabase(() => defaultProjectRepository.list());
    lastKnownProjects = list;
    cachedProjects = { data: list, expiresAt: Date.now() + PROJECTS_CACHE_TTL_MS };
    return list;
  } catch (error) {
    if (lastKnownProjects) {
      console.warn("getProjects: banco indisponível, usando a última lista de obras lida.");
      return lastKnownProjects;
    }
    throw error;
  }
}
