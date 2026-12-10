import { NextRequest, NextResponse } from "next/server";
import { guard, jsonError, pgError } from "@/lib/api";

export async function GET(request: NextRequest) {
  const auth = await guard("lpj:read", "lpj:export");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  const divisionId = request.nextUrl.searchParams.get("division_id");

  let taskQuery = ctx.supabase
    .from("tasks")
    .select("id, title, status, priority, weight, story_points, blocker_reason, division:divisions(id, name, code)");

  if (divisionId) taskQuery = taskQuery.eq("division_id", divisionId);

  const [tasksRes, workloadRes, milestonesRes, directivesRes] = await Promise.all([
    taskQuery,
    ctx.supabase.from("v_division_workload").select("*"),
    ctx.supabase.from("event_milestones").select("*").order("start_at", { ascending: true }),
    ctx.supabase.from("strategic_directives").select("*").order("created_at", { ascending: false }).limit(20),
  ]);

  if (tasksRes.error) return pgError(tasksRes.error);

  const allTasks = tasksRes.data ?? [];
  const totalTasks = allTasks.length;
  const completedTasks = allTasks.filter((t) => t.status === "done").length;
  const blockedTasks = allTasks.filter((t) => t.status === "blocked");
  const totalSP = allTasks.reduce((acc, t) => acc + (t.story_points || t.weight || 0), 0);
  const completedSP = allTasks
    .filter((t) => t.status === "done")
    .reduce((acc, t) => acc + (t.story_points || t.weight || 0), 0);

  return NextResponse.json({
    data: {
      metrics: {
        total_tasks: totalTasks,
        completed_tasks: completedTasks,
        completion_rate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        blocked_count: blockedTasks.length,
        total_story_points: totalSP,
        completed_story_points: completedSP,
      },
      workload: workloadRes.data ?? [],
      blocked_tasks: blockedTasks,
      milestones: milestonesRes.data ?? [],
      strategic_directives: directivesRes.data ?? [],
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await guard("lpj:export");
  if ("res" in auth) return auth.res;
  const { ctx } = auth;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError(400, "Payload JSON tidak valid.");
  }

  const format = typeof body.format === "string" ? body.format : "markdown";
  const periodStart = typeof body.period_start === "string" ? body.period_start : "";
  const periodEnd = typeof body.period_end === "string" ? body.period_end : "";
  const divisionId = typeof body.division_id === "string" && body.division_id ? body.division_id : null;
  const executiveSummary = typeof body.executive_summary === "string" ? body.executive_summary : "";
  const recommendations = typeof body.recommendations === "string" ? body.recommendations : "";

  let taskQuery = ctx.supabase
    .from("tasks")
    .select("id, title, status, priority, weight, story_points, blocker_reason, division:divisions(name, code), assignee:profiles!assignee_id(full_name)");

  if (divisionId) taskQuery = taskQuery.eq("division_id", divisionId);

  const [tasksRes, milestonesRes, directivesRes, docsRes] = await Promise.all([
    taskQuery,
    ctx.supabase.from("event_milestones").select("*").order("start_at", { ascending: true }),
    ctx.supabase.from("strategic_directives").select("*").order("created_at", { ascending: false }).limit(15),
    ctx.supabase.from("documents").select("id, title, doc_number, category, status, updated_at").order("created_at", { ascending: false }).limit(50),
  ]);

  if (tasksRes.error) return pgError(tasksRes.error);

  const list = tasksRes.data ?? [];
  const doneCount = list.filter((t) => t.status === "done").length;
  const blockedList = list.filter((t) => t.status === "blocked");
  const rate = list.length > 0 ? ((doneCount / list.length) * 100).toFixed(1) : "0.0";

  await ctx.supabase.from("audit_logs").insert({
    actor_id: ctx.profile.id,
    division_id: divisionId,
    action: "LPJ_EXPORTED",
    entity_type: "lpj_reports",
    entity_id: ctx.profile.id,
    summary: `Ekspor Laporan LPJ (${format.toUpperCase()})`,
    metadata: { format, period_start: periodStart, period_end: periodEnd, division_id: divisionId ?? "ALL" },
  });

  if (format === "csv") {
    const header = "ID,Judul Tugas,Divisi,PIC,Status,Prioritas,Bobot/SP,Catatan Hambatan";
    const rows = list.map((t) => {
      const divName = Array.isArray(t.division)
        ? t.division[0]?.name
        : (t.division as { name?: string } | null)?.name ?? "Umum";
      const picName = Array.isArray(t.assignee)
        ? t.assignee[0]?.full_name
        : (t.assignee as { full_name?: string } | null)?.full_name ?? "Belum ada";
      const safeTitle = `"${String(t.title).replace(/"/g, '""')}"`;
      const safeBlocker = `"${String(t.blocker_reason ?? "").replace(/"/g, '""')}"`;
      return `${t.id},${safeTitle},"${divName}","${picName}",${t.status},${t.priority},${t.story_points ?? t.weight ?? 1},${safeBlocker}`;
    });

    const csvContent = [header, ...rows].join("\n");
    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="LPJ_CENTRA_${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const mdLines = [
    "# LAPORAN PERTANGGUNGJAWABAN (LPJ) KEPANITIAAN — CENTRA IPMS",
    "",
    `- **Periode Pelaporan:** ${periodStart || "Awal Kepanitiaan"} s.d. ${periodEnd || new Date().toISOString().slice(0, 10)}`,
    `- **Diekspor Oleh:** ${ctx.profile.fullName || ctx.profile.email} (${ctx.profile.roleName})`,
    `- **Waktu Generate:** ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
    "",
    "## 1. Ringkasan Eksekutif",
    executiveSummary || "Seluruh divisi telah menjalankan program kerja sesuai linimasa strategis.",
    "",
    "## 2. Rekapitulasi Capaian Kinerja (KPI)",
    `- **Total Tugas Terdaftar:** ${list.length}`,
    `- **Tugas Selesai (Done):** ${doneCount} (${rate}%)`,
    `- **Tugas Terhambat (Blocked):** ${blockedList.length}`,
    `- **Total Persuratan Tercatat:** ${(docsRes.data ?? []).length}`,
    "",
    "## 3. Daftar Hambatan & Eskalasi (Blocked Items)",
    ...(blockedList.length === 0
      ? ["- Tidak ada tugas berstatus blocked saat laporan ini dibuat."]
      : blockedList.map((b) => `- **${b.title}**: ${b.blocker_reason ?? "Perlu tindak lanjut"}`)),
    "",
    "## 4. Log Milestone Kepanitiaan",
    ...((milestonesRes.data ?? []).length === 0
      ? ["- Belum ada milestone tercatat."]
      : (milestonesRes.data ?? []).map(
          (m) => `- [${new Date(m.start_at).toLocaleDateString("id-ID")}] **${m.title}** (${m.milestone_type})`,
        )),
    "",
    "## 5. Tindak Lanjut Arahan Strategis Pembina",
    ...((directivesRes.data ?? []).length === 0
      ? ["- Tidak ada arahan strategis tercatat."]
      : (directivesRes.data ?? []).map((d) => `- **${d.title ?? "Arahan"}** (${d.status ?? "unread"}): ${d.content ?? ""}`)),
    "",
    "## 6. Rekomendasi & Evaluasi Keberlanjutan",
    recommendations || "Pertahankan sinkronisasi mingguan lintas divisi dan dokumentasi terpusat di CENTRA.",
  ];

  const markdown = mdLines.join("\n");
  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="LPJ_CENTRA_${new Date().toISOString().slice(0, 10)}.md"`,
    },
  });
}
