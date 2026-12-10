import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui";
import { TasksView, type TaskRow, type MemberOption } from "./tasks-view";

export const metadata = { title: "Manajemen Tugas & Sub-Event" };

export default async function TasksPage() {
  const ctx = await requirePermission(
    "tasks:read_all",
    "tasks:read_division",
    "tasks:read_own",
    "tasks:create",
  );

  const canAssignCrossDivision = ctx.can("tasks:update_all");
  const canCreate = ctx.can("tasks:create");

  let divQuery = ctx.supabase.from("divisions").select("id, code, name").order("sort_order");
  let memQuery = ctx.supabase
    .from("profiles")
    .select("id, full_name, role_code, division_id")
    .eq("is_active", true)
    .order("full_name");

  if (!canAssignCrossDivision && ctx.profile.divisionId) {
    divQuery = divQuery.eq("id", ctx.profile.divisionId);
    memQuery = memQuery.eq("division_id", ctx.profile.divisionId);
  }

  const [tasksRes, divRes, memRes, activeTasksWeightRes] = await Promise.all([
    ctx.supabase
      .from("tasks")
      .select(
        "id, title, description, division_id, assignee_id, priority, status, weight, story_points, blocker_reason, due_date, sub_event, created_at, division:divisions(id, code, name), assignee:profiles!assignee_id(id, full_name, email)",
      )
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(200),
    divQuery,
    memQuery,
    ctx.supabase
      .from("tasks")
      .select("assignee_id, weight, status")
      .neq("status", "done")
      .not("assignee_id", "is", null),
  ]);

  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (divRes.error) throw new Error(divRes.error.message);
  if (memRes.error) throw new Error(memRes.error.message);

  const weightByUser = new Map<string, number>();
  for (const row of activeTasksWeightRes.data ?? []) {
    if (row.assignee_id) {
      weightByUser.set(row.assignee_id, (weightByUser.get(row.assignee_id) ?? 0) + Number(row.weight ?? 0));
    }
  }

  const members: MemberOption[] = (memRes.data ?? []).map((m) => ({
    ...m,
    active_weight: weightByUser.get(m.id) ?? 0,
    capacity_weight: 10,
  }));

  const rawTasks = (tasksRes.data ?? []) as unknown as Array<
    Omit<TaskRow, "division" | "assignee"> & {
      division: { id: string; code: string; name: string } | { id: string; code: string; name: string }[] | null;
      assignee: { id: string; full_name: string; email: string | null } | { id: string; full_name: string; email: string | null }[] | null;
    }
  >;

  const tasks: TaskRow[] = rawTasks.map((t) => ({
    ...t,
    division: Array.isArray(t.division) ? (t.division[0] ?? null) : t.division,
    assignee: Array.isArray(t.assignee) ? (t.assignee[0] ?? null) : t.assignee,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Event Operations"
        title="Manajemen Tugas & Sub-Event"
        description="Delegasi pekerjaan panitia, pantau kapasitas staf, eskalasi hambatan (blocked), dan berkoordinasi via @mention."
      />
      <TasksView
        initialTasks={tasks}
        divisions={divRes.data ?? []}
        members={members}
        defaultDivisionId={ctx.profile.divisionId ?? ""}
        permissions={{
          canCreate,
          canFullEdit: ctx.can("tasks:update_all", "tasks:update_division"),
          canUpdateOwn: ctx.can("tasks:update_own"),
        }}
      />
    </>
  );
}
