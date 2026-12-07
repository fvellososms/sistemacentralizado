import { cookies } from "next/headers";
import { AppError } from "@/shared/errors/AppError";
import { getSessionUser } from "@/shared/security/current-session";
import { normalizeEmail } from "@/modules/users/server";
import { resolvePerfilApr } from "../domain/perfil";
import type { Perfil } from "../domain/types";
import { aprPeopleRepository as people } from "../infrastructure/people-repository";

/** @deprecated No longer read: the APR user comes from the signed session (see getUsuarioAtual). Name kept for the cookie contract. */
export const COOKIE_USUARIO = "fv_usuario";
/** Cookie with the site (obra) selected for the APR screens. */
export const COOKIE_OBRA = "fv_obra";

export interface UsuarioSessao {
  id: number;
  nome: string;
  email: string;
  cargo: string | null;
  perfil: Perfil;
}

export interface ObraSessao {
  id: number;
  codigo: string;
  nome: string;
  endereco: string | null;
}

export const DEFAULT_OBRA_SESSAO: ObraSessao = {
  id: 1,
  codigo: "HM-01",
  nome: "Hotel Marina",
  endereco: "Endereço Hotel Marina",
};

const SESSION_CACHE_TTL_MS = 30_000;
const usuarioCache = new Map<string, { value: UsuarioSessao; expiresAt: number }>();
const obraCache = new Map<string, { value: ObraSessao | null; expiresAt: number }>();

/**
 * APR user of the request, always derived from the signed login session: the APR row is found (or created)
 * by the session e-mail. The old fv_usuario cookie is no longer trusted, since any logged user could set it
 * to act as someone else.
 */
export async function getUsuarioAtual(): Promise<UsuarioSessao> {
  const sessao = await getSessionUser();
  if (!sessao) throw AppError.unauthorized("Sessão expirada. Entre novamente.");
  const email = normalizeEmail(sessao.email);
  const cacheKey = `${sessao.id}:${email}:${sessao.accessLevel}`;
  const cached = usuarioCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) return cached.value;

  try {
    let u = await people.findUsuarioByEmail(email);
    if (!u) {
      u = await people.insertUsuario({ nome: sessao.name, email, senhaHash: null, cargo: null, perfil: resolvePerfilApr(null, sessao.accessLevel) });
      u ??= await people.findUsuarioByEmail(email);
    }
    if (!u) throw new Error("Usuário da APR não encontrado após o cadastro.");
    const result: UsuarioSessao = {
      id: u.id,
      nome: u.nome,
      email: u.email,
      cargo: u.cargo,
      perfil: resolvePerfilApr(u.perfil, sessao.accessLevel),
    };
    usuarioCache.set(cacheKey, { value: result, expiresAt: Date.now() + SESSION_CACHE_TTL_MS });
    return result;
  } catch (error) {
    // Without the database nothing is saved anyway; the fallback never carries extra permissions.
    console.warn("getUsuarioAtual: banco indisponível, usando apenas a sessão.", error);
    return { id: 0, nome: sessao.name, email, cargo: null, perfil: "colaborador" };
  }
}

/**
 * The APR screens use their own table of projects (obras), matched to the header's project by code.
 * Returns the matching row, creating it the first time that project is used in the APR.
 */
export async function garantirObra(projeto: { codigo: string; nome: string; endereco: string | null }): Promise<number> {
  const existente = await people.findObraByCodigo(projeto.codigo);
  if (existente) return existente.id;
  await people.insertObra({ ...projeto, ativo: true });
  const criada = await people.findObraByCodigo(projeto.codigo);
  if (!criada) throw new Error("Obra da APR não encontrada após o cadastro.");
  return criada.id;
}

/** Site of the request: the one in the cookie, else the first active one, else (empty or unreachable database) a default. */
export async function getObraAtual(): Promise<ObraSessao | null> {
  try {
    const store = await cookies();
    const raw = store.get(COOKIE_OBRA)?.value;
    const cacheKey = raw ?? "__default__";
    const cached = obraCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) return cached.value;

    const id = raw ? Number(raw) : NaN;
    let row = Number.isFinite(id) ? await people.findObraById(id) : null;
    row ??= await people.findFirstActiveObra();

    if (!row) {
      try {
        const inserted = await people.insertObra({
          codigo: DEFAULT_OBRA_SESSAO.codigo,
          nome: DEFAULT_OBRA_SESSAO.nome,
          endereco: DEFAULT_OBRA_SESSAO.endereco,
          ativo: true,
        });
        if (inserted) {
          const result = { id: inserted.id, codigo: inserted.codigo, nome: inserted.nome, endereco: inserted.endereco };
          obraCache.set(cacheKey, { value: result, expiresAt: Date.now() + SESSION_CACHE_TTL_MS });
          return result;
        }
      } catch {
        // Fallback in case the database is unavailable
      }
      return DEFAULT_OBRA_SESSAO;
    }

    const result = { id: row.id, codigo: row.codigo, nome: row.nome, endereco: row.endereco };
    obraCache.set(cacheKey, { value: result, expiresAt: Date.now() + SESSION_CACHE_TTL_MS });
    return result;
  } catch (error) {
    console.warn("getObraAtual: banco indisponível, retornando fallback.", error);
    return DEFAULT_OBRA_SESSAO;
  }
}
