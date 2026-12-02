import { NextResponse } from "next/server";
import { guard, pgError } from "@/lib/api";
import { getDashboard } from "@/lib/dashboard";

export async function GET() {
  const auth = await guard("dashboard:view_all", "dashboard:view_division");
  if ("res" in auth) return auth.res;

  const res = await getDashboard(auth.ctx);
  if ("error" in res) return pgError(res.error as Parameters<typeof pgError>[0]);

  return NextResponse.json({
    generated_at: res.data.generated_at,
    scope: res.data.scope,
    overall: res.data.overall,
    divisions: res.data.divisions,
  });
}
