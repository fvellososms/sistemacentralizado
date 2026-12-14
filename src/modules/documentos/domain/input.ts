/** Validation of what reaches the portal from the browser. Each function returns the clean value or a message. */
import { isIsoDate } from "../../../shared/dates/iso-date.ts";
import { FILE_TYPES } from "./files.ts";

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });
const done = <T>(value: T) => ({ ok: true as const, value });

export function checkText(input: unknown, label: string, max: number, required = true): Checked<string> {
  const value = typeof input === "string" ? input.trim() : "";
  if (required && !value) return fail(`Informe ${label}.`);
  if (value.length > max) return fail(`O texto de ${label} passa de ${max} caracteres.`);
  return done(value);
}

export function parseId(input: unknown): number | null {
  const n = typeof input === "number" ? input : /^\d{1,9}$/.test(String(input ?? "")) ? Number(input) : NaN;
  return Number.isSafeInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}

export interface DocumentFields {
  name: string;
  subcategoryId: number;
  description: string;
  expiresOn: string | null;
}

export function checkDocumentFields(input: unknown): Checked<DocumentFields> {
  const data = (input ?? {}) as Record<string, unknown>;
  const name = checkText(data.name, "o nome do documento", 200);
  if (!name.ok) return name;
  const description = checkText(data.description, "a descrição", 2000, false);
  if (!description.ok) return description;
  const subcategoryId = parseId(data.subcategoryId);
  if (!subcategoryId) return fail("Selecione a categoria e a subcategoria.");
  const expiresOn = data.expiresOn || null;
  if (expiresOn !== null && !isIsoDate(expiresOn)) return fail("Data de expiração inválida.");
  return done({ name: name.value, subcategoryId, description: description.value, expiresOn });
}

export interface PortalSettings {
  enabled: boolean;
  maxFileMb: number;
  allowedExtensions: string[];
}

export function checkSettings(input: unknown): Checked<PortalSettings> {
  const data = (input ?? {}) as Record<string, unknown>;
  const maxFileMb = data.maxFileMb;
  if (typeof data.enabled !== "boolean") return fail("Informe se o módulo está ativo.");
  if (typeof maxFileMb !== "number" || !Number.isInteger(maxFileMb) || maxFileMb < 1 || maxFileMb > 500)
    return fail("O tamanho máximo deve ficar entre 1 e 500 MB.");
  const list = Array.isArray(data.allowedExtensions) ? data.allowedExtensions : [];
  if (!list.length || list.some((e) => typeof e !== "string" || !Object.hasOwn(FILE_TYPES, e)))
    return fail("Escolha ao menos um tipo de arquivo válido.");
  return done({ enabled: data.enabled, maxFileMb, allowedExtensions: [...new Set(list as string[])] });
}

export const checkAlertDays = (input: unknown): Checked<number> =>
  typeof input === "number" && Number.isInteger(input) && input >= 1 && input <= 365
    ? done(input)
    : fail("O prazo de alerta deve ficar entre 1 e 365 dias.");

/** Text for a LIKE search: the wildcards typed by the person are literal characters. */
export const likePattern = (term: string) => `%${term.replace(/[\\%_]/g, "\\$&")}%`;
