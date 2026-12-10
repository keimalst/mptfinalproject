import { NextRequest, NextResponse } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const auth = await guard("calendar:read", "calendar:manage");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const start = request.nextUrl.searchParams.get("start");
  const end = request.nextUrl.searchParams.get("end");

  let milestoneQuery = ctx.supabase
    .from("event_milestones")
    .select("*")
    .order("start_at", { ascending: true });

  if (start) milestoneQuery = milestoneQuery.gte("start_at", start);
  if (end) milestoneQuery = milestoneQuery.lte("start_at", end);

  const [{ data: milestones, error: mErr }, { data: taskDeadlines, error: tErr }] = await Promise.all([
    milestoneQuery,
    ctx.supabase
      .from("tasks")
      .select("id, title, status, priority, due_date, division_id")
      .not("due_date", "is", null)
      .order("due_date", { ascending: true }),
  ]);

  if (mErr) return pgError(mErr);
  if (tErr) return pgError(tErr);

  return NextResponse.json({
    data: {
      milestones: milestones ?? [],
      task_deadlines: taskDeadlines ?? [],
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await guard("calendar:manage");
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
  const milestoneType =
    typeof body.milestone_type === "string" && ["deadline", "plenary", "event_day", "evaluation"].includes(body.milestone_type)
      ? body.milestone_type
      : "deadline";
  const startAt = typeof body.start_at === "string" ? body.start_at : "";
  const endAt = typeof body.end_at === "string" && body.end_at ? body.end_at : null;
  const location = typeof body.location === "string" && body.location.trim() ? body.location.trim() : null;
  const divisionId = typeof body.division_id === "string" && body.division_id ? body.division_id : null;
  const isCritical = Boolean(body.is_critical);

  if (title.length < 2 || !startAt) {
    return jsonError(422, "Judul milestone minimal 2 karakter dan waktu mulai wajib diisi.");
  }

  const { data, error } = await ctx.supabase
    .from("event_milestones")
    .insert({
      title,
      description,
      milestone_type: milestoneType,
      start_at: startAt,
      end_at: endAt,
      location,
      division_id: divisionId,
      is_critical: isCritical,
      created_by: ctx.profile.id,
    })
    .select("*")
    .single();

  if (error) return pgError(error);

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    division_id: divisionId,
    action: "MILESTONE_CREATED",
    entity_type: "event_milestones",
    entity_id: data.id,
    summary: `Milestone ditambahkan: ${data.title}`,
    metadata: { title: data.title, start_at: data.start_at, is_critical: data.is_critical },
  });

  return NextResponse.json({ data }, { status: 201 });
}
