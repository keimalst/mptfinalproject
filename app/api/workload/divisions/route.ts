import { NextResponse, type NextRequest } from "next/server";
import { guard, pgError } from "@/lib/api";
import { getWorkloadReport } from "@/lib/workload";

export async function GET(request: NextRequest) {
  const auth = await guard("workload:read_all", "workload:read_division");
  if ("res" in auth) return auth.res;

  const divisionId = request.nextUrl.searchParams.get("division_id");
  const res = await getWorkloadReport(auth.ctx, divisionId);
  if ("error" in res) return pgError(res.error as Parameters<typeof pgError>[0]);

  return NextResponse.json(res.data);
}
