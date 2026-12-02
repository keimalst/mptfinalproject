import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { ROLE_CODES } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  const auth = await guard();
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const includeUsers = request.nextUrl.searchParams.get("include") === "users";
  if (includeUsers && !ctx.can("users:manage_roles")) {
    return jsonError(403, "Role Anda tidak berwenang melihat daftar pengguna.");
  }

  const [rolesRes, permsRes, rpRes, usersRes] = await Promise.all([
    ctx.supabase.from("roles").select("code, name, description, rank").order("rank"),
    ctx.supabase.from("permissions").select("code, group_name, description").order("code"),
    ctx.supabase.from("role_permissions").select("role_code, permission_code"),
    includeUsers
      ? ctx.supabase
          .from("profiles")
          .select("id, email, full_name, role_code, division_id, is_active, created_at")
          .order("created_at")
      : Promise.resolve({ data: undefined, error: null }),
  ]);

  const err = rolesRes.error ?? permsRes.error ?? rpRes.error ?? usersRes.error;
  if (err) return pgError(err);

  return NextResponse.json({
    roles: rolesRes.data,
    permissions: permsRes.data,
    role_permissions: rpRes.data,
    ...(includeUsers ? { users: usersRes.data } : {}),
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await guard("users:manage_roles");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const userId = typeof body.user_id === "string" ? body.user_id : "";
  if (!userId) return jsonError(422, "user_id wajib diisi.");

  const patch: Record<string, unknown> = {};
  if (typeof body.role_code === "string") {
    if (!ROLE_CODES.includes(body.role_code as (typeof ROLE_CODES)[number])) {
      return jsonError(422, "role_code tidak valid.");
    }
    patch.role_code = body.role_code;
  }
  if ("division_id" in body) {
    patch.division_id = typeof body.division_id === "string" && body.division_id ? body.division_id : null;
  }
  if (typeof body.is_active === "boolean") {
    patch.is_active = body.is_active;
  }

  if (Object.keys(patch).length === 0) {
    return jsonError(422, "Tidak ada perubahan yang dikirim.");
  }

  const { data, error } = await ctx.supabase
    .from("profiles")
    .update(patch)
    .eq("id", userId)
    .select("id, email, full_name, role_code, division_id, is_active")
    .single();

  if (error) return pgError(error);
  return NextResponse.json({ user: data });
}
