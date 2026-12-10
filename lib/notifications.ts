import "server-only";
import type { AuthContext } from "@/lib/auth/dal";
import { extractMentionUsernames } from "@/lib/rbac";

export async function dispatchBlockedNotifications(
  ctx: AuthContext,
  task: { id: string; title: string; division_id?: string | null; created_by?: string | null; reporter_id?: string | null },
  blockerReason: string,
) {
  const { data: leadership } = await ctx.supabase
    .from("profiles")
    .select("id")
    .eq("is_active", true)
    .in("role_code", ["ketua", "pembina", "admin"]);

  const recipientIds = new Set<string>();
  for (const row of leadership ?? []) {
    if (row.id && row.id !== ctx.profile.id) recipientIds.add(row.id);
  }
  if (task.created_by && task.created_by !== ctx.profile.id) recipientIds.add(task.created_by);
  if (task.reporter_id && task.reporter_id !== ctx.profile.id) recipientIds.add(task.reporter_id);

  const targets = Array.from(recipientIds);
  if (targets.length === 0) return [];

  const title = "Eskalasi Tugas Blocked";
  const body = `${task.title} — Hambatan: ${blockerReason}`;
  const link = "/tasks";

  const rows = targets.map((userId) => ({
    user_id: userId,
    title,
    body,
    link,
  }));

  await ctx.supabase.from("notifications").insert(rows);
  return targets;
}

export async function dispatchMentionNotifications(
  ctx: AuthContext,
  commentText: string,
  taskTitle?: string | null,
) {
  const handles = extractMentionUsernames(commentText);
  if (handles.length === 0) return [];

  const { data: activeProfiles } = await ctx.supabase
    .from("profiles")
    .select("id, full_name, email")
    .eq("is_active", true);

  const matchedIds = new Set<string>();
  for (const p of activeProfiles ?? []) {
    if (!p.id || p.id === ctx.profile.id) continue;
    const emailHandle = (p.email ?? "").split("@")[0]?.toLowerCase() ?? "";
    const full = (p.full_name ?? "").toLowerCase();
    const compact = full.replace(/\s+/g, "");
    const dotted = full.replace(/\s+/g, ".");
    const underscored = full.replace(/\s+/g, "_");
    const firstName = full.trim().split(/\s+/)[0] ?? "";

    const hit = handles.some(
      (h) =>
        (emailHandle && emailHandle === h) ||
        (compact && compact === h) ||
        (dotted && dotted === h) ||
        (underscored && underscored === h) ||
        (firstName && firstName === h),
    );
    if (hit) matchedIds.add(p.id);
  }

  const targets = Array.from(matchedIds);
  if (targets.length === 0) return [];

  const title = "Anda Disebutkan (@mention) di Diskusi Tugas";
  const snippet = commentText.length > 140 ? `${commentText.slice(0, 140)}...` : commentText;
  const body = `${taskTitle ?? "Diskusi Tugas"}: ${snippet}`;
  const link = "/tasks";

  await ctx.supabase.from("notifications").insert(
    targets.map((userId) => ({
      user_id: userId,
      title,
      body,
      link,
    })),
  );

  return targets;
}
