import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const auth = await guard("tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const sp = request.nextUrl.searchParams;
  const divisionId = sp.get("division_id");
  const status = sp.get("status");
  const subEvent = sp.get("sub_event");
  const mine = sp.get("mine") === "1";

  let query = ctx.supabase
    .from("tasks")
    .select(
      "id, title, description, division_id, assignee_id, priority, status, weight, due_date, sub_event, created_at, division:divisions(id, code, name), assignee:profiles!assignee_id(id, full_name, email)",
    )
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(200);

  if (divisionId) query = query.eq("division_id", divisionId);
  if (status && ["todo", "in_progress", "done"].includes(status)) query = query.eq("status", status);
  if (subEvent) query = query.eq("sub_event", subEvent);
  if (mine) query = query.eq("assignee_id", ctx.profile.id);

  const { data, error } = await query;
  if (error) return pgError(error);

  return NextResponse.json({ tasks: data });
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
  const divisionId = typeof body.division_id === "string" ? body.division_id : (ctx.profile.divisionId ?? "");
  const assigneeId = typeof body.assignee_id === "string" && body.assignee_id ? body.assignee_id : null;
  const priority =
    typeof body.priority === "string" && ["low", "medium", "high", "critical"].includes(body.priority)
      ? body.priority
      : "medium";
  const weightRaw = Number(body.weight ?? 2);
  const weight = Number.isInteger(weightRaw) && weightRaw >= 1 && weightRaw <= 5 ? weightRaw : 2;
  const dueDate = typeof body.due_date === "string" && body.due_date ? body.due_date : null;
  const subEvent = typeof body.sub_event === "string" && body.sub_event.trim() ? body.sub_event.trim() : null;

  if (title.length < 3) return jsonError(422, "Judul tugas minimal 3 karakter.");
  if (!divisionId) return jsonError(422, "division_id wajib diisi.");

  const { data, error } = await ctx.supabase
    .from("tasks")
    .insert({
      title,
      description,
      division_id: divisionId,
      assignee_id: assigneeId,
      priority,
      weight,
      due_date: dueDate,
      sub_event: subEvent,
      created_by: ctx.profile.id,
    })
    .select("*")
    .single();

  if (error) return pgError(error);
  return NextResponse.json({ task: data }, { status: 201 });
}
