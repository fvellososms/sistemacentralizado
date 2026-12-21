import { readFile } from "node:fs/promises";
import path from "node:path";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { brand } from "@/config/installation";
import { TeamWeeklyDocument } from "@/components/documents/team-weekly-document";
import type { WeeklyReport } from "../domain/report";

/** The built-in logo. */
export const LOGO_FILE = path.join("src", "assets", "images", "logofvelloso-documento.png");

const MIME: Record<string, string> = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg" };

/**
 * The logo as a data URL: on the server an imported image is only a path that the PDF engine cannot open.
 * A customer's logo is a file in /public (read through the site address: on the host those files are not inside the
 * function) or an https address; if it cannot be read the PDF goes without one.
 */
async function logoDataUrl(siteUrl: string): Promise<string | undefined> {
  const custom = brand.documentLogo;
  try {
    if (!custom) return `data:image/png;base64,${(await readFile(path.join(process.cwd(), LOGO_FILE))).toString("base64")}`;
    const ext = path.extname(new URL(custom, "https://x.invalid").pathname).toLowerCase();
    if (!MIME[ext]) return undefined; // the PDF engine reads only PNG and JPEG
    const address = custom.startsWith("https://") ? custom : `${siteUrl.replace(/\/+$/, "")}${custom}`;
    const response = await fetch(address, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    return `data:${MIME[ext]};base64,${bytes.toString("base64")}`;
  } catch (error) {
    console.warn("Não foi possível ler a logo do relatório semanal:", error);
    return undefined;
  }
}

export async function renderWeeklyReportPdf(report: WeeklyReport, siteUrl: string): Promise<Buffer> {
  const logoSrc = await logoDataUrl(siteUrl);
  return renderToBuffer(React.createElement(TeamWeeklyDocument, { report, siteUrl, logoSrc }) as never);
}
