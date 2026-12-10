import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui";
import { CalendarView } from "./calendar-view";

export const metadata = { title: "Kalender Event & Milestone" };

export default async function CalendarPage() {
  const ctx = await requirePermission("calendar:read", "calendar:manage");

  const [milestonesRes, deadlinesRes, divisionsRes] = await Promise.all([
    ctx.supabase.from("event_milestones").select("*").order("start_at", { ascending: true }),
    ctx.supabase
      .from("tasks")
      .select("id, title, status, priority, due_date, division_id")
      .not("due_date", "is", null)
      .order("due_date", { ascending: true }),
    ctx.supabase.from("divisions").select("id, code, name").order("sort_order"),
  ]);

  if (milestonesRes.error) throw new Error(milestonesRes.error.message);

  return (
    <>
      <PageHeader
        eyebrow="Schedule & Timeline"
        title="Kalender Event & Milestone"
        description="Sinkronisasi jadwal rapat pleno, hari-H acara, dan tenggat waktu tugas lintas divisi dalam satu tampilan."
      />
      <CalendarView
        initialMilestones={milestonesRes.data ?? []}
        initialDeadlines={deadlinesRes.data ?? []}
        divisions={divisionsRes.data ?? []}
        canManage={ctx.can("calendar:manage")}
      />
    </>
  );
}
