import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";
import { evaluateAssigneeCapacity } from "@/lib/workload";
import { dispatchBlockedNotifications } from "@/lib/notifications";

const VALID_STATUSES = ["todo", "in_progress", "review", "blocked", "done"];
const VALID_PRIORITIES = ["low", "medium", "high", "critical", "urgent"];

export async function GET(request: NextRequest) {
  const auth = await guard("tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const sp = request.nextUrl.searchParams;
  const divisionId = sp.get("division_id");
  const status = sp.get("status");
  const subEvent = sp.get("sub_event");
  const q = sp.get("q");
  const mine = sp.get("mine") === "1";

  let query = ctx.supabase
    .from("tasks")
    .select(
      "id, title, description, division_id, assignee_id, priority, status, weight, story_points, blocker_reason, due_date, sub_event, created_at, division:divisions(id, code, name), assignee:profiles!assignee_id(id, full_name, email)",
    )
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(200);

  if (divisionId) query = query.eq("division_id", divisionId);
  if (status && VALID_STATUSES.includes(status)) query = query.eq("status", status);
  if (subEvent) query = query.eq("sub_event", subEvent);
  if (q) query = query.ilike("title", `%${q}%`);
  if (mine) query = query.eq("assignee_id", ctx.profile.id);

  const { data, error } = await query;
  if (error) return pgError(error);

  return NextResponse.json({ tasks: data, data });
}

export async function POST(request: NextRequest) {
  const auth = await guard("tasks:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;
  const divisionId = typeof body.division_id === "string" && body.division_id ? body.division_id : (ctx.profile.divisionId ?? "");
  const assigneeId = typeof body.assignee_id === "string" && body.assignee_id ? body.assignee_id : null;
  const priority =
    typeof body.priority === "string" && VALID_PRIORITIES.includes(body.priority)
      ? body.priority
      : "medium";
  const status =
    typeof body.status === "string" && VALID_STATUSES.includes(body.status)
      ? body.status
      : "todo";
  const weightRaw = Number(body.weight ?? body.story_points ?? 2);
  const weight = Number.isInteger(weightRaw) && weightRaw >= 1 && weightRaw <= 5 ? weightRaw : Math.min(Math.max(Math.round(weightRaw) || 2, 1), 5);
  const storyPointsRaw = Number(body.story_points ?? weight);
  const storyPoints = Math.min(Math.max(Math.round(storyPointsRaw) || weight, 1), 13);
  const dueDate = typeof body.due_date === "string" && body.due_date ? body.due_date : null;
  const subEvent = typeof body.sub_event === "string" && body.sub_event.trim() ? body.sub_event.trim() : null;
  const blockerReason = typeof body.blocker_reason === "string" && body.blocker_reason.trim() ? body.blocker_reason.trim() : null;
  const confirmOverCapacity = Boolean(body.confirm_over_capacity);

  if (title.length < 3) return jsonError(422, "Judul tugas minimal 3 karakter.");
  if (!divisionId) return jsonError(422, "division_id wajib diisi.");
  if (status === "blocked" && !blockerReason) {
    return jsonError(422, "Alasan hambatan wajib diisi jika status blocked.");
  }

  let capacityWarning = null;
  if (assigneeId && status !== "done") {
    capacityWarning = await evaluateAssigneeCapacity(ctx, assigneeId, weight);
    if (capacityWarning?.is_over_capacity && !confirmOverCapacity) {
      return jsonError(409, capacityWarning.message ?? "Assignee melebihi kapasitas beban kerja aktif.", {
        code: "OVER_CAPACITY",
        over_capacity: capacityWarning,
      });
    }
  }

  const { data, error } = await ctx.supabase
    .from("tasks")
    .insert({
      title,
      description,
      division_id: divisionId,
      assignee_id: assigneeId,
      priority,
      status,
      weight,
      story_points: storyPoints,
      blocker_reason: status === "blocked" ? blockerReason : null,
      due_date: dueDate,
      sub_event: subEvent,
      created_by: ctx.profile.id,
      reporter_id: ctx.profile.id,
    })
    .select("*")
    .single();

  if (error) return pgError(error);

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    division_id: divisionId,
    action: capacityWarning?.is_over_capacity ? "TASK_CREATED_OVER_CAPACITY" : "TASK_CREATED",
    entity_type: "tasks",
    entity_id: data.id,
    summary: capacityWarning?.is_over_capacity
      ? `Tugas dibuat dengan peringatan over-capacity: ${data.title}`
      : `Tugas dibuat: ${data.title}`,
    metadata: {
      title: data.title,
      status: data.status,
      priority: data.priority,
      over_capacity: capacityWarning,
    },
  });

  if (status === "blocked" && blockerReason) {
    await dispatchBlockedNotifications(ctx, data, blockerReason);
  }

  return NextResponse.json(
    { task: data, data, over_capacity: capacityWarning },
    { status: 201 },
  );
}
