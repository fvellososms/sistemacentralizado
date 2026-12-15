import { readFile } from "node:fs/promises";
import path from "node:path";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { TeamWeeklyDocument } from "@/components/documents/team-weekly-document";
import type { WeeklyReport } from "../domain/report";

/** The logo is read from disk: on the server an imported image is only a path that the PDF engine cannot open. */
export const LOGO_FILE = path.join("src", "assets", "images", "logofvelloso-documento.png");

export async function renderWeeklyReportPdf(report: WeeklyReport, siteUrl: string): Promise<Buffer> {
  const logo = await readFile(path.join(process.cwd(), LOGO_FILE));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  return renderToBuffer(React.createElement(TeamWeeklyDocument, { report, siteUrl, logoSrc }) as never);
}
