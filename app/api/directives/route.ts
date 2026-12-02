import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const auth = await guard("directives:read", "directives:create", "directives:resolve");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const status = request.nextUrl.searchParams.get("status");
  let query = ctx.supabase
    .from("strategic_directives")
    .select(
      "id, title, content, priority, status, created_by, acknowledged_by, acknowledged_at, resolved_by, resolved_at, resolution_note, created_at, updated_at, author:profiles!created_by(full_name)",
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (status && ["unread", "acknowledged", "resolved"].includes(status)) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) return pgError(error);

  return NextResponse.json({ directives: data });
}

export async function POST(request: NextRequest) {
  const auth = await guard("directives:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const priority =
    typeof body.priority === "string" && ["low", "medium", "high", "critical"].includes(body.priority)
      ? body.priority
      : "high";

  if (title.length < 3 || title.length > 200) {
    return jsonError(422, "Judul arahan harus 3–200 karakter.");
  }
  if (content.length < 5) {
    return jsonError(422, "Isi catatan arahan minimal 5 karakter.");
  }

  const { data, error } = await ctx.supabase
    .from("strategic_directives")
    .insert({
      title,
      content,
      priority,
      created_by: ctx.profile.id,
    })
    .select("*")
    .single();

  if (error) return pgError(error);
  return NextResponse.json({ directive: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await guard("directives:resolve");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const id = typeof body.id === "string" ? body.id : "";
  const status = typeof body.status === "string" ? body.status : "";
  const resolutionNote = typeof body.resolution_note === "string" ? body.resolution_note.trim() : null;

  if (!id) return jsonError(422, "id arahan wajib diisi.");
  if (!["acknowledged", "resolved"].includes(status)) {
    return jsonError(422, "Status tujuan harus acknowledged atau resolved.");
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = { status };
  if (status === "acknowledged") {
    patch.acknowledged_by = ctx.profile.id;
    patch.acknowledged_at = nowIso;
  } else {
    patch.resolved_by = ctx.profile.id;
    patch.resolved_at = nowIso;
    if (resolutionNote) patch.resolution_note = resolutionNote;
  }

  const { data, error } = await ctx.supabase
    .from("strategic_directives")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return pgError(error);
  return NextResponse.json({ directive: data });
}
