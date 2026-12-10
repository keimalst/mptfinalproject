import { NextRequest, NextResponse } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const auth = await guard("calendar:manage");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const allowed = ["title", "description", "milestone_type", "start_at", "end_at", "location", "division_id", "is_critical"];
  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  if (Object.keys(updates).length === 0) {
    return jsonError(422, "Tidak ada pembaruan milestone yang valid.");
  }

  const { data, error } = await ctx.supabase
    .from("event_milestones")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return pgError(error);

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    division_id: data.division_id ?? null,
    action: "MILESTONE_UPDATED",
    entity_type: "event_milestones",
    entity_id: id,
    summary: `Milestone diperbarui: ${data.title}`,
    metadata: updates,
  });

  return NextResponse.json({ data });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const auth = await guard("calendar:manage");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const { error } = await ctx.supabase.from("event_milestones").delete().eq("id", id);
  if (error) return pgError(error);

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    action: "MILESTONE_DELETED",
    entity_type: "event_milestones",
    entity_id: id,
    summary: `Milestone dihapus (${id})`,
    metadata: {},
  });

  return NextResponse.json({ success: true });
}
