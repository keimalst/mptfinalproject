import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { evaluateAssigneeCapacity } from "@/lib/workload";
import { dispatchBlockedNotifications } from "@/lib/notifications";

const VALID_STATUSES = ["todo", "in_progress", "review", "blocked", "done"];
const VALID_PRIORITIES = ["low", "medium", "high", "critical", "urgent"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("tasks:update_all", "tasks:update_division", "tasks:update_own");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const { data: existingTask } = await ctx.supabase
    .from("tasks")
    .select("id, title, status, weight, assignee_id, division_id, created_by, reporter_id")
    .eq("id", id)
    .maybeSingle();

  const canFullEdit = ctx.can("tasks:update_all", "tasks:update_division");
  const confirmOverCapacity = Boolean(body.confirm_over_capacity);
  const patch: Record<string, unknown> = {};

  if (typeof body.status === "string" && VALID_STATUSES.includes(body.status)) {
    if (body.status === "blocked") {
      const reason = typeof body.blocker_reason === "string" ? body.blocker_reason.trim() : "";
      if (!reason) {
        return jsonError(422, "Alasan hambatan (blocker_reason) wajib diisi saat status diubah menjadi Blocked.");
      }
      patch.status = "blocked";
      patch.blocker_reason = reason;
    } else {
      patch.status = body.status;
      patch.blocker_reason = null;
    }
  } else if ("blocker_reason" in body && canFullEdit) {
    patch.blocker_reason = typeof body.blocker_reason === "string" && body.blocker_reason.trim() ? body.blocker_reason.trim() : null;
  }

  if (canFullEdit) {
    if (typeof body.title === "string" && body.title.trim().length >= 3) patch.title = body.title.trim();
    if ("description" in body) {
      patch.description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;
    }
    if ("assignee_id" in body) {
      patch.assignee_id = typeof body.assignee_id === "string" && body.assignee_id ? body.assignee_id : null;
    }
    if (typeof body.priority === "string" && VALID_PRIORITIES.includes(body.priority)) {
      patch.priority = body.priority;
    }
    if (typeof body.weight === "number" && body.weight >= 1 && body.weight <= 5) {
      patch.weight = Math.round(body.weight);
    }
    if (typeof body.story_points === "number" && body.story_points >= 1 && body.story_points <= 13) {
      patch.story_points = Math.round(body.story_points);
    }
    if ("due_date" in body) {
      patch.due_date = typeof body.due_date === "string" && body.due_date ? body.due_date : null;
    }
    if ("sub_event" in body) {
      patch.sub_event = typeof body.sub_event === "string" && body.sub_event.trim() ? body.sub_event.trim() : null;
    }
  }

  if (Object.keys(patch).length === 0) {
    return jsonError(422, "Tidak ada pembaruan tugas yang valid.");
  }

  const nextStatus = (patch.status as string | undefined) ?? existingTask?.status ?? "todo";
  const nextAssignee = "assignee_id" in patch ? (patch.assignee_id as string | null) : (existingTask?.assignee_id ?? null);
  const nextWeight = Number(patch.weight ?? existingTask?.weight ?? 2);

  let capacityWarning = null;
  const assigneeChanged = "assignee_id" in patch && nextAssignee && nextAssignee !== existingTask?.assignee_id;
  if (nextAssignee && nextStatus !== "done" && (assigneeChanged || ("weight" in patch && nextWeight !== existingTask?.weight))) {
    capacityWarning = await evaluateAssigneeCapacity(ctx, nextAssignee, nextWeight, id);
    if (capacityWarning?.is_over_capacity && !confirmOverCapacity) {
      return jsonError(409, capacityWarning.message ?? "Assignee melebihi kapasitas beban kerja aktif.", {
        code: "OVER_CAPACITY",
        over_capacity: capacityWarning,
      });
    }
  }

  const { data, error } = await ctx.supabase
    .from("tasks")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return pgError(error);

  const becameBlocked = patch.status === "blocked" && existingTask?.status !== "blocked";

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    division_id: data.division_id ?? null,
    action: becameBlocked ? "TASK_BLOCKED" : "TASK_UPDATED",
    entity_type: "tasks",
    entity_id: id,
    summary: becameBlocked ? `Tugas terhambat (Blocked): ${data.title}` : `Tugas diperbarui: ${data.title}`,
    metadata: { ...patch, over_capacity: capacityWarning },
  });

  if (becameBlocked && typeof patch.blocker_reason === "string") {
    await dispatchBlockedNotifications(ctx, data, patch.blocker_reason);
  }

  return NextResponse.json({ task: data, data, over_capacity: capacityWarning });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await guard("tasks:update_all", "tasks:update_division");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;
  const { id } = await params;

  const { error } = await ctx.supabase.from("tasks").delete().eq("id", id);
  if (error) return pgError(error);

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    action: "TASK_DELETED",
    entity_type: "tasks",
    entity_id: id,
    summary: `Tugas dihapus (${id})`,
    metadata: {},
  });

  return NextResponse.json({ success: true });
}
