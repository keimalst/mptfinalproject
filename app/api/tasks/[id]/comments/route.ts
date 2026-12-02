import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  const { data, error } = await ctx.supabase
    .from("task_comments")
    .select("id, body, created_at, author:profiles!author_id(full_name, role_code)")
    .eq("task_id", id)
    .order("created_at", { ascending: true });

  if (error) return pgError(error);
  return NextResponse.json({ comments: data });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  let body: { body?: unknown };
  try {
    body = (await request.json()) as { body?: unknown };
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (text.length < 1 || text.length > 2000) {
    return jsonError(422, "Komentar harus 1–2000 karakter.");
  }

  const { data, error } = await ctx.supabase
    .from("task_comments")
    .insert({ task_id: id, author_id: ctx.profile.id, body: text })
    .select("id, body, created_at, author:profiles!author_id(full_name, role_code)")
    .single();

  if (error) return pgError(error);
  return NextResponse.json({ comment: data }, { status: 201 });
}
