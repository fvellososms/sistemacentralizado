/**
 * Identity and options of ONE installation of the system: name, logo, colors, which modules are on, who the
 * main administrator is. Everything that used to be written in the code as "FVelloso" lives here.
 *
 * Two modes, chosen by NEXT_PUBLIC_INSTALACAO:
 *  - not set  -> the FVelloso installation: every value is exactly what the system always showed.
 *  - "cliente" -> a customer's installation: nothing of FVelloso is inherited; the name, logo and color come from
 *    the variables below, and the modules that hold FVelloso's own content are off.
 *
 * The NEXT_PUBLIC_ variables are read when the site is built, so each installation (its own Vercel project)
 * carries its own values. Pure: no imports, so domain files and tests can use it.
 */

export type ModuleName = "plano-acao" | "novidades" | "eso";
export const MODULE_NAMES: readonly ModuleName[] = ["plano-acao", "novidades", "eso"];

export interface Brand {
  /** Name of the system, as shown in the sidebar, titles, e-mails and PDFs. */
  name: string;
  /** Company that owns the installation. */
  company: string;
  tagline: string;
  /** Line under the name in the sidebar. */
  subtitle: string;
  /** Sentence under "Entrar na plataforma". */
  loginSlogan: string;
  pageTitle: string;
  pageDescription: string;
  /** Public path or https address of the logo; null = the built-in logo. */
  logo: string | null;
  documentLogo: string | null;
  /** "Desenvolvido por ..." line of the checklist PDF; null = none. */
  credit: string | null;
}

export interface Colors {
  accent: string;
  accentHover: string;
  accentLight: string;
  accentDark: string;
  accentGlow: string;
  accentSoft: string;
  accentActive: string;
  pdfBrand: string;
  pdfBrandDark: string;
  pdfBrandSoft: string;
}

export interface Installation {
  kind: "fvelloso" | "cliente";
  brand: Brand;
  colors: Colors;
  modules: Record<ModuleName, boolean>;
  /** E-mail of the account that is always administrator and cannot be demoted. Empty = none. */
  mainAdminEmail: string;
  /** Name shown for the main administrator before the real profile loads. */
  mainAdminName: string;
  /** Who the weekly report is addressed to ("Prezado X,"). Empty = "Prezado(a),". */
  reportRecipientName: string;
}

export type Env = Partial<Record<string, string | undefined>>;

const FVELLOSO_PRESET: Installation = {
  kind: "fvelloso",
  brand: {
    name: "FVelloso SMS",
    company: "FVelloso",
    tagline: "Consultoria em SMS",
    subtitle: "Gestão Tecnológica de Obras",
    loginSlogan: "Gestão de SMS e registro diário de obra.",
    pageTitle: "Sistema de Gestão Centralizada",
    pageDescription:
      "Sistema moderno e responsivo para gestão de registro diário de obra (RDO) e relatórios semanais (RSO) em canteiros de construção.",
    logo: null,
    documentLogo: null,
    credit: "Desenvolvido por FVelloso Consultoria em SMS",
  },
  colors: {
    accent: "#1372B9",
    accentHover: "#0F5F9C",
    accentLight: "#3B82F6",
    accentDark: "#1D4ED8",
    accentGlow: "#60A5FA",
    accentSoft: "#93C5FD",
    accentActive: "#2563EB",
    pdfBrand: "#1471B8",
    pdfBrandDark: "#0E4F82",
    pdfBrandSoft: "#EAF3FB",
  },
  modules: { "plano-acao": true, novidades: true, eso: true },
  mainAdminEmail: "fvellososms@gmail.com",
  mainAdminName: "Fábio Velloso",
  reportRecipientName: "Fábio",
};

const HEX = /^#[0-9a-fA-F]{6}$/;

function mix(hex: string, other: string, share: number): string {
  const channel = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const part = (i: number) => Math.round(channel(hex, i) * (1 - share) + channel(other, i) * share).toString(16).padStart(2, "0");
  return `#${part(0)}${part(1)}${part(2)}`.toUpperCase();
}

/** All the shades the interface and the PDFs need, derived from the one color of the customer. */
export function colorsFrom(accent: string): Colors {
  return {
    accent: accent.toUpperCase(),
    accentHover: mix(accent, "#000000", 0.2),
    accentLight: mix(accent, "#FFFFFF", 0.2),
    accentDark: mix(accent, "#000000", 0.25),
    accentGlow: mix(accent, "#FFFFFF", 0.4),
    accentSoft: mix(accent, "#FFFFFF", 0.55),
    accentActive: accent.toUpperCase(),
    pdfBrand: accent.toUpperCase(),
    pdfBrandDark: mix(accent, "#000000", 0.28),
    pdfBrandSoft: mix(accent, "#FFFFFF", 0.9),
  };
}

const text = (value: string | undefined) => value?.trim() ?? "";
const list = (value: string | undefined) => text(value).split(",").map((v) => v.trim().toLowerCase()).filter(Boolean);
/** A logo is a path inside /public or an https address; anything else is ignored. */
const logoPath = (value: string | undefined) => (/^(\/[\w./-]+|https:\/\/\S+)$/.test(text(value)) ? text(value) : null);

export function buildInstallation(env: Env): Installation {
  if (text(env.NEXT_PUBLIC_INSTALACAO) !== "cliente") return FVELLOSO_PRESET;

  const name = text(env.NEXT_PUBLIC_MARCA_NOME) || "Sistema";
  const company = text(env.NEXT_PUBLIC_MARCA_EMPRESA) || name;
  const color = text(env.NEXT_PUBLIC_MARCA_COR);
  const on = new Set(list(env.NEXT_PUBLIC_MODULOS_LIGADOS));
  const off = new Set(list(env.NEXT_PUBLIC_MODULOS_DESLIGADOS));
  // The modules that hold FVelloso's own content start off for a customer, and can be turned on by choice.
  const modules = Object.fromEntries(
    MODULE_NAMES.map((m) => [m, !off.has(m) && (on.has(m) || !(m === "plano-acao" || m === "novidades"))])
  ) as Record<ModuleName, boolean>;

  return {
    kind: "cliente",
    brand: {
      name,
      company,
      tagline: text(env.NEXT_PUBLIC_MARCA_SLOGAN),
      subtitle: text(env.NEXT_PUBLIC_MARCA_SUBTITULO) || FVELLOSO_PRESET.brand.subtitle,
      loginSlogan: text(env.NEXT_PUBLIC_MARCA_FRASE_LOGIN) || FVELLOSO_PRESET.brand.loginSlogan,
      pageTitle: name,
      pageDescription: FVELLOSO_PRESET.brand.pageDescription,
      logo: logoPath(env.NEXT_PUBLIC_MARCA_LOGO),
      documentLogo: logoPath(env.NEXT_PUBLIC_MARCA_LOGO_DOCUMENTO) ?? logoPath(env.NEXT_PUBLIC_MARCA_LOGO),
      credit: text(env.NEXT_PUBLIC_MARCA_CREDITO) || null,
    },
    colors: HEX.test(color) ? colorsFrom(color) : FVELLOSO_PRESET.colors,
    modules,
    mainAdminEmail: "",
    mainAdminName: "Usuário",
    reportRecipientName: "",
  };
}

/** The values of this build. Each NEXT_PUBLIC_ variable is named in full so that Next.js can inline it. */
export const installation: Installation = buildInstallation({
  NEXT_PUBLIC_INSTALACAO: process.env.NEXT_PUBLIC_INSTALACAO,
  NEXT_PUBLIC_MARCA_NOME: process.env.NEXT_PUBLIC_MARCA_NOME,
  NEXT_PUBLIC_MARCA_EMPRESA: process.env.NEXT_PUBLIC_MARCA_EMPRESA,
  NEXT_PUBLIC_MARCA_SLOGAN: process.env.NEXT_PUBLIC_MARCA_SLOGAN,
  NEXT_PUBLIC_MARCA_SUBTITULO: process.env.NEXT_PUBLIC_MARCA_SUBTITULO,
  NEXT_PUBLIC_MARCA_FRASE_LOGIN: process.env.NEXT_PUBLIC_MARCA_FRASE_LOGIN,
  NEXT_PUBLIC_MARCA_LOGO: process.env.NEXT_PUBLIC_MARCA_LOGO,
  NEXT_PUBLIC_MARCA_LOGO_DOCUMENTO: process.env.NEXT_PUBLIC_MARCA_LOGO_DOCUMENTO,
  NEXT_PUBLIC_MARCA_COR: process.env.NEXT_PUBLIC_MARCA_COR,
  NEXT_PUBLIC_MARCA_CREDITO: process.env.NEXT_PUBLIC_MARCA_CREDITO,
  NEXT_PUBLIC_MODULOS_LIGADOS: process.env.NEXT_PUBLIC_MODULOS_LIGADOS,
  NEXT_PUBLIC_MODULOS_DESLIGADOS: process.env.NEXT_PUBLIC_MODULOS_DESLIGADOS,
});

export const brand = installation.brand;
export const colors = installation.colors;
export const moduleEnabled = (name: ModuleName) => installation.modules[name];

/** "Name · Tagline", or only the name when there is no tagline. */
export const brandLine = (b: Brand = brand) => [b.name, b.tagline].filter(Boolean).join(" · ");
/** "Company Tagline" (e.g. "FVelloso Consultoria em SMS"). */
export const companyLine = (b: Brand = brand) => [b.company, b.tagline].filter(Boolean).join(" ");

/** Server side: ADMIN_PRINCIPAL_EMAIL replaces the built-in main administrator. */
export function mainAdminEmail(env: Env = process.env): string {
  return text(env.ADMIN_PRINCIPAL_EMAIL) || installation.mainAdminEmail;
}

/** Server side: who the weekly report is addressed to. */
export function reportRecipientName(env: Env = process.env): string {
  return env.RELATORIO_SEMANAL_NOME !== undefined ? text(env.RELATORIO_SEMANAL_NOME) : installation.reportRecipientName;
}

/**
 * CSS that replaces the interface colors with the customer's. Empty for FVelloso (and for a customer without a
 * color): the defaults of globals.css, which are the colors the system always had, then apply untouched.
 */
export function themeCss(inst: Installation = installation, hasColor = inst.kind === "cliente" && inst.colors !== FVELLOSO_PRESET.colors): string {
  if (!hasColor) return "";
  const c = inst.colors;
  return `html:root{--color-marca:${c.accent};--color-marca-hover:${c.accentHover};--color-marca-claro:${c.accentLight};--color-marca-escuro:${c.accentDark};--color-marca-realce:${c.accentGlow};--color-marca-suave:${c.accentSoft};--color-marca-ativo:${c.accentActive}}`;
}
