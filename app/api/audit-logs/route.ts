import { NextResponse, type NextRequest } from "next/server";
import { guard, pgError } from "@/lib/api";
import { listAuditLogs } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const auth = await guard("audit:read");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const sp = request.nextUrl.searchParams;
  const entityType = sp.get("entity_type");
  const divisionId = sp.get("division_id");
  const limitRaw = Number(sp.get("limit") ?? "100");
  const limit = Number.isFinite(limitRaw) ? limitRaw : 100;

  const { data, error } = await listAuditLogs(ctx, { entityType, divisionId, limit });
  if (error) return pgError(error);

  return NextResponse.json({ logs: data });
}
