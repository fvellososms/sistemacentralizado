import { notify } from "@/modules/notifications/application/notifications";
import { buildUserAccountNotices, buildUserLockedNotices } from "@/modules/notifications/domain/triggers";
import { LOCK_MINUTES } from "../domain/access";
import { defaultUserRepository, type UserRepository } from "../infrastructure/user-repository";
import { listManagerIds } from "./team";

/** An account was locked after too many wrong passwords: every manager is told. Never throws. */
export async function notifyUserLocked(user: { id: number; name: string }, repo: UserRepository = defaultUserRepository): Promise<void> {
  try {
    await notify(buildUserLockedNotices(user, LOCK_MINUTES, await listManagerIds(repo)));
  } catch (error) {
    console.warn("Falha ao avisar o bloqueio de usuário:", error);
  }
}

/** A user was created or deactivated: the other managers are told. Never throws. */
export async function notifyUserAccount(
  kind: "criado" | "desativado",
  user: { id: number; name: string },
  by: { id: number; name: string },
  repo: UserRepository = defaultUserRepository
): Promise<void> {
  try {
    await notify(buildUserAccountNotices(kind, user, by, await listManagerIds(repo)));
  } catch (error) {
    console.warn("Falha ao avisar a mudança de conta de usuário:", error);
  }
}
