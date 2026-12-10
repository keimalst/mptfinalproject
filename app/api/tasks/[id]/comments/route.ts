import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { extractMentionUsernames } from "@/lib/rbac";
import { dispatchMentionNotifications } from "@/lib/notifications";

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
    .select("id, body, content, mentions, created_at, author:profiles!author_id(full_name, role_code)")
    .eq("task_id", id)
    .order("created_at", { ascending: true });

  if (error) return pgError(error);
  return NextResponse.json({ comments: data, data });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  let body: { body?: unknown; content?: unknown };
  try {
    body = (await request.json()) as { body?: unknown; content?: unknown };
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const rawText = typeof body.body === "string" ? body.body : typeof body.content === "string" ? body.content : "";
  const text = rawText.trim();
  if (text.length < 1 || text.length > 2000) {
    return jsonError(422, "Komentar harus 1–2000 karakter.");
  }

  const mentions = extractMentionUsernames(text);

  const { data, error } = await ctx.supabase
    .from("task_comments")
    .insert({
      task_id: id,
      author_id: ctx.profile.id,
      body: text,
      content: text,
      mentions,
    })
    .select("id, body, content, mentions, created_at, author:profiles!author_id(full_name, role_code)")
    .single();

  if (error) return pgError(error);

  const { data: taskInfo } = await ctx.supabase
    .from("tasks")
    .select("title")
    .eq("id", id)
    .maybeSingle();

  const notifiedIds = await dispatchMentionNotifications(ctx, text, taskInfo?.title);

  if (mentions.length > 0) {
    await ctx.supabase.from("audit_logs").insert({
      actor_id: ctx.profile.id,
      action: "TASK_MENTION_TRIGGERED",
      entity_type: "task_comments",
      entity_id: String(data.id),
      summary: `Mention @${mentions.join(", @")} pada diskusi tugas (${notifiedIds.length} notifikasi dikirim)`,
      metadata: { task_id: id, mentions, notified_user_ids: notifiedIds },
    });
  }

  return NextResponse.json({ comment: data, data, notified_count: notifiedIds.length }, { status: 201 });
}
