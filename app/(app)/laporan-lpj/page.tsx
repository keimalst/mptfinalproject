import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/ui";
import { LPJView } from "./lpj-view";

export const metadata = { title: "Laporan Pertanggungjawaban (LPJ)" };

export default async function LaporanLPJPage() {
  const ctx = await requirePermission("lpj:read", "lpj:export");

  const [tasksRes, divisionsRes] = await Promise.all([
    ctx.supabase.from("tasks").select("id, title, status, weight, story_points, blocker_reason"),
    ctx.supabase.from("divisions").select("id, code, name").order("sort_order"),
  ]);

  const allTasks = tasksRes.data ?? [];
  const totalTasks = allTasks.length;
  const completedTasks = allTasks.filter((t) => t.status === "done").length;
  const blockedTasks = allTasks
    .filter((t) => t.status === "blocked")
    .map((t) => ({ id: t.id, title: t.title, blocker_reason: t.blocker_reason ?? null }));
  const totalSP = allTasks.reduce((acc, t) => acc + (t.story_points || t.weight || 0), 0);
  const completedSP = allTasks
    .filter((t) => t.status === "done")
    .reduce((acc, t) => acc + (t.story_points || t.weight || 0), 0);

  return (
    <>
      <PageHeader
        eyebrow="Reporting & Accountability"
        title="Generator & Ekspor Laporan LPJ"
        description="Kompilasi otomatis capaian KPI tugas, log hambatan, milestone acara, dan arahan strategis pembina."
      />
      <LPJView
        initialMetrics={{
          total_tasks: totalTasks,
          completed_tasks: completedTasks,
          completion_rate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
          blocked_count: blockedTasks.length,
          total_story_points: totalSP,
          completed_story_points: completedSP,
        }}
        blockedTasks={blockedTasks}
        divisions={divisionsRes.data ?? []}
        canExport={ctx.can("lpj:export")}
      />
    </>
  );
}
