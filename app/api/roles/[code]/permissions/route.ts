import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { ROLE_CODES } from "@/lib/rbac";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const auth = await guard("roles:manage_permissions");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { code } = await params;

  if (!ROLE_CODES.includes(code as (typeof ROLE_CODES)[number])) {
    return jsonError(404, "Role tidak ditemukan.");
  }

  let body: { permissions?: unknown };
  try {
    body = (await request.json()) as { permissions?: unknown };
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  if (!Array.isArray(body.permissions) || !body.permissions.every((p) => typeof p === "string")) {
    return jsonError(422, "permissions harus berupa array string.");
  }

  const { error } = await ctx.supabase.rpc("set_role_permissions", {
    p_role_code: code,
    p_permissions: body.permissions,
  });

  if (error) return pgError(error);
  return NextResponse.json({ ok: true, role_code: code, permissions: body.permissions });
}
