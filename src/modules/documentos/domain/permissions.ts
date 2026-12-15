export const PORTAL_PROFILES = {
  administrador: "Administrador",
  usuario: "Usuário",
  visualizador: "Visualizador",
} as const;

export type PortalProfile = keyof typeof PORTAL_PROFILES;

export type PortalAction = "consultar" | "publicar" | "excluir" | "administrar";

const ALLOWED: Record<PortalProfile, readonly PortalAction[]> = {
  administrador: ["consultar", "publicar", "excluir", "administrar"],
  usuario: ["consultar", "publicar"],
  visualizador: ["consultar"],
};

export interface Membership {
  profile: string;
  active: boolean;
}

/**
 * Profile of a logged-in person in the portal. null means no access at all: without an active membership
 * nobody gets in, not even to look. The system administrator is always a portal administrator.
 */
export function resolvePortalProfile(isSystemAdmin: boolean, membership: Membership | null): PortalProfile | null {
  if (isSystemAdmin) return "administrador";
  if (!membership?.active || !Object.hasOwn(PORTAL_PROFILES, membership.profile)) return null;
  return membership.profile as PortalProfile;
}

export const canPortal = (profile: PortalProfile | null, action: PortalAction) =>
  profile !== null && ALLOWED[profile].includes(action);
