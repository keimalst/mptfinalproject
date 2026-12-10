"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge, cx, Panel } from "@/components/ui";
import { dueLabel } from "@/lib/format";
import type { DashboardData, DivisionIpms, UrgencyTask } from "@/lib/dashboard";

const scoreTone = (s: number | null) =>
  s == null ? "text-ink-soft" : s >= 80 ? "text-ok" : s >= 60 ? "text-amber" : "text-signal";
const PRIORITY: Record<UrgencyTask["priority"], string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
  critical: "Kritis",
};

export function DashboardView({ initial }: { initial: DashboardData }) {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<"all" | "critical">("all");
  const [live, setLive] = useState(false);
  const [now, setNow] = useState(() => Date.parse(initial.generated_at));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetch = useCallback(async () => {
    const res = await fetch("/api/dashboard/ipms", { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as DashboardData;
      setData(next);
      setNow(Date.parse(next.generated_at));
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel("dashboard-tasks")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(refetch, 400);
      })
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(ch);
    };
  }, [refetch]);

  const tasks = useMemo(
    () => (filter === "critical" ? data.tasks.filter((t) => t.urgency === "critical") : data.tasks),
    [data.tasks, filter],
  );
  const o = data.overall;
  const criticalCount = data.tasks.filter((t) => t.urgency === "critical").length;

  if (!o || data.divisions.length === 0)
    return (
      <Panel className="p-8 text-sm text-ink-soft">
        Belum ada data divisi untuk ditampilkan. Pastikan akun Anda sudah ditetapkan ke sebuah divisi.
      </Panel>
    );

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={data.scope === "all" ? "Skor IPMS gabungan" : "Skor IPMS divisi"}
          value={o.ipms_score == null ? "—" : o.ipms_score.toFixed(1)}
          subtitle="Indeks kesiapan (0–100)"
          tone={scoreTone(o.ipms_score)}
          accent="border-t-petrol"
        />
        <KpiCard
          label="Progres tugas"
          value={`${o.progress_pct}%`}
          subtitle="Penyelesaian berbobot"
          accent="border-t-slate-700"
        />
        <KpiCard
          label="Tugas selesai"
          value={`${o.done_tasks} / ${o.total_tasks}`}
          subtitle="Total tugas terekam"
          accent="border-t-ok"
        />
        <KpiCard
          label="Urgensi kritis"
          value={String(o.critical_tasks)}
          subtitle={o.critical_tasks ? "Perlu tindakan segera" : "Tidak ada hambatan kritis"}
          tone={o.critical_tasks ? "text-signal" : "text-ok"}
          accent={o.critical_tasks ? "border-t-signal" : "border-t-ok"}
        />
      </dl>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">
              {data.scope === "all" ? "Progres per divisi" : "Progres divisi"}
            </h2>
            <p className="text-xs text-ink-soft">Distribusi status dan skor IPMS tiap unit kerja</p>
          </div>
          <span
            className="inline-flex items-center gap-2 rounded-full bg-paper px-3 py-1 text-xs font-medium text-ink-soft"
            aria-live="polite"
          >
            <span className={cx("size-2 rounded-full", live ? "live-dot bg-ok" : "bg-slate-400")} />
            {live ? "Pembaruan langsung aktif" : "Menghubungkan…"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-sm">
            <thead>
              <tr className="border-b border-line bg-paper/60 text-left text-xs font-semibold tracking-wider text-ink-soft uppercase">
                <th className="px-5 py-3">Divisi</th>
                <th className="px-4 py-3">Komposisi tugas</th>
                <th className="px-4 py-3 text-right">Progres</th>
                <th className="px-4 py-3 text-right">Kritis</th>
                <th className="px-5 py-3 text-right">Skor IPMS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {data.divisions.map((d) => (
                <DivisionRow key={d.division_id} d={d} />
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line bg-paper/40 px-5 py-3 text-xs text-ink-soft">
          Formula IPMS: 50% progres berbobot + 30% ketepatan waktu + 20% kesehatan jadwal · Hijau ≥ 80 · Kuning ≥ 60 · Merah &lt; 60.
        </p>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Tugas aktif & tenggat</h2>
            <p className="text-xs text-ink-soft">Daftar pekerjaan yang sedang berjalan atau mendekati batas waktu</p>
          </div>
          <div role="group" aria-label="Filter urgensi" className="inline-flex rounded-lg border border-line bg-paper p-0.5 text-xs font-semibold">
            {(
              [
                ["all", `Semua (${data.tasks.length})`],
                ["critical", `Kritis (${criticalCount})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setFilter(k)}
                aria-pressed={filter === k}
                className={cx(
                  "cursor-pointer rounded-md px-3 py-1.5 transition-all",
                  filter === k ? "bg-card text-ink shadow-2xs" : "text-ink-soft hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {tasks.length === 0 ? (
          <p className="px-5 py-9 text-center text-sm text-ink-soft">
            {filter === "critical" ? "Tidak ada tugas dengan urgensi kritis saat ini." : "Tidak ada tugas aktif."}
          </p>
        ) : (
          <ul className="divide-y divide-line/80">
            {tasks.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-paper/50"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={cx(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      t.urgency === "critical" ? "bg-signal" : t.urgency === "warning" ? "bg-amber-500" : "bg-slate-300",
                    )}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {t.division_name}
                      {t.assignee_name ? ` · ${t.assignee_name}` : ""} · Prioritas {PRIORITY[t.priority].toLowerCase()} · Bobot {t.weight}
                    </p>
                  </div>
                </div>
                <Badge tone={t.urgency === "critical" ? "bad" : t.urgency === "warning" ? "warn" : "neutral"} dot>
                  {dueLabel(t.due_date, now)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function KpiCard({
  label,
  value,
  subtitle,
  tone,
  accent,
}: {
  label: string;
  value: string;
  subtitle: string;
  tone?: string;
  accent: string;
}) {
  return (
    <div className={cx("surface-card rounded-xl border-t-4 px-5 py-4", accent)}>
      <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">{label}</dt>
      <dd className={cx("tabular mt-1.5 font-display text-3xl font-bold tracking-tight", tone ?? "text-ink")}>{value}</dd>
      <p className="mt-1 text-xs text-ink-soft">{subtitle}</p>
    </div>
  );
}

function DivisionRow({ d }: { d: DivisionIpms }) {
  const total = Math.max(d.total_tasks, 1);
  const open = d.total_tasks - d.done_tasks;
  const seg = [
    { n: d.done_tasks, cls: "bg-ok", label: "selesai" },
    { n: d.in_progress_tasks, cls: "bg-petrol", label: "berjalan" },
    { n: Math.max(open - d.in_progress_tasks, 0), cls: "bg-slate-200", label: "belum mulai" },
  ];
  return (
    <tr className="transition-colors hover:bg-paper/50">
      <td className="px-5 py-3.5 font-semibold text-ink">{d.division_name}</td>
      <td className="px-4 py-3.5">
        <div
          className="flex h-2 w-full min-w-44 overflow-hidden rounded-full bg-slate-100"
          role="img"
          aria-label={`${d.done_tasks} selesai, ${d.in_progress_tasks} berjalan dari ${d.total_tasks} tugas`}
        >
          {d.total_tasks > 0 &&
            seg.map((s) => (
              <span
                key={s.label}
                className={cx("transition-all duration-300", s.cls)}
                style={{ width: `${(100 * s.n) / total}%` }}
              />
            ))}
        </div>
        <p className="mt-1.5 text-xs text-ink-soft">
          {d.done_tasks}/{d.total_tasks} selesai
          {d.overdue_tasks ? ` · ${d.overdue_tasks} terlambat` : ""}
        </p>
      </td>
      <td className="tabular px-4 py-3.5 text-right text-sm font-semibold text-ink">{d.progress_pct}%</td>
      <td className={cx("tabular px-4 py-3.5 text-right text-sm font-semibold", d.critical_tasks ? "text-signal" : "text-ink-soft")}>
        {d.critical_tasks}
      </td>
      <td className={cx("tabular px-5 py-3.5 text-right font-display text-lg font-bold", scoreTone(d.ipms_score))}>
        {d.ipms_score == null ? "—" : d.ipms_score.toFixed(1)}
      </td>
    </tr>
  );
}
