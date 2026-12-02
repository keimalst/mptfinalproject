import { NextResponse, type NextRequest } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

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

  const canFullEdit = ctx.can("tasks:update_all", "tasks:update_division");
  const patch: Record<string, unknown> = {};

  if (typeof body.status === "string" && ["todo", "in_progress", "done"].includes(body.status)) {
    patch.status = body.status;
  }

  if (canFullEdit) {
    if (typeof body.title === "string" && body.title.trim().length >= 3) patch.title = body.title.trim();
    if ("description" in body) {
      patch.description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;
    }
    if ("assignee_id" in body) {
      patch.assignee_id = typeof body.assignee_id === "string" && body.assignee_id ? body.assignee_id : null;
    }
    if (typeof body.priority === "string" && ["low", "medium", "high", "critical"].includes(body.priority)) {
      patch.priority = body.priority;
    }
    if (typeof body.weight === "number" && body.weight >= 1 && body.weight <= 5) {
      patch.weight = Math.round(body.weight);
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

  const { data, error } = await ctx.supabase
    .from("tasks")
    .update(patch)
    .eq("id", id)
    .select("*")
    .single();

  if (error) return pgError(error);
  return NextResponse.json({ task: data });
}
