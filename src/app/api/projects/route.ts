import { NextResponse } from "next/server";
import { getProjects } from "@/modules/projects/server";
import { errorResponse } from "@/shared/http/route-error";

export async function GET() {
  try {
    return NextResponse.json({ projects: await getProjects() });
  } catch (error) {
    return errorResponse(error, "Não foi possível carregar as obras.", "GET /api/projects");
  }
}
