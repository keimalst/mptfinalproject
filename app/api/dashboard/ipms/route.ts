import { NextResponse, type NextRequest } from "next/server";
import { guard, pgError } from "@/lib/api";
import { getDashboard } from "@/lib/dashboard";

export async function GET(request: NextRequest) {
  const auth = await guard("dashboard:view_all", "dashboard:view_division");
  if ("res" in auth) return auth.res;

  const sp = request.nextUrl.searchParams;
  const urgency = sp.get("urgency") === "critical" ? "critical" : "all";
  const division = sp.get("division");

  const res = await getDashboard(auth.ctx, { urgency, division });
  if ("error" in res) return pgError(res.error as Parameters<typeof pgError>[0]);

  return NextResponse.json(res.data);
}
