"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Badge, cx, Panel } from "@/components/ui";
import { dueLabel, fmtDate } from "@/lib/format";
import type { DashboardData, DivisionIpms, UrgencyTask } from "@/lib/dashboard";

export type DashboardDirective = {
  id: string;
  title: string;
  content: string;
  priority: "low" | "medium" | "high" | "critical";
  status: "unread" | "acknowledged" | "resolved";
  created_at: string;
};

const scoreTone = (s: number | null) =>
  s == null ? "text-ink-soft" : s >= 80 ? "text-ok" : s >= 60 ? "text-amber" : "text-signal";

const PRIORITY: Record<UrgencyTask["priority"], string> = {
  low: "Rendah",
  medium: "Sedang",
  high: "Tinggi",
  critical: "Kritis",
};

const DIR_PRIORITY_META: Record<DashboardDirective["priority"], { label: string; tone: "neutral" | "info" | "warn" | "bad" }> = {
  low: { label: "Reminder", tone: "info" },
  medium: { label: "Normal", tone: "neutral" },
  high: { label: "High priority", tone: "warn" },
  critical: { label: "Critical", tone: "bad" },
};

export function DashboardView({
  initial,
  initialDirectives = [],
}: {
  initial: DashboardData;
  initialDirectives?: DashboardDirective[];
}) {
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

  const totalInProgress = data.divisions.reduce((acc, d) => acc + d.in_progress_tasks, 0);
  const totalBlockedOrCritical = o.critical_tasks;
  const ringPct = Math.max(0, Math.min(100, Math.round(o.progress_pct)));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (ringPct / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Hero Banner Card matching CENTRA reference */}
      <section className="hero-banner-gradient relative overflow-hidden rounded-2xl px-6 py-6 text-white sm:px-8 sm:py-7">
        <div
          className="pointer-events-none absolute -right-12 -top-16 size-64 rounded-full bg-white/[0.06] blur-2xl"
          aria-hidden
        />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold tracking-[0.08em] text-white/95 uppercase backdrop-blur-xs">
              <span className={cx("size-1.5 rounded-full", live ? "live-dot bg-[#A7F3D0]" : "bg-white/70")} />
              <span>Execution Phase</span>
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-[1.65rem]">
              {data.scope === "all" ? "Overall IPMS progress" : "Division IPMS progress"}
            </h2>
            <p className="text-sm text-white/80">
              {o.done_tasks} of {o.total_tasks} tasks complete across {data.divisions.length}{" "}
              {data.divisions.length === 1 ? "division" : "divisions"} · IPMS Score{" "}
              <strong className="font-semibold text-white">
                {o.ipms_score == null ? "—" : o.ipms_score.toFixed(1)}
              </strong>
            </p>
          </div>

          <div className="flex items-center gap-4 self-start sm:self-center">
            <div className="relative flex size-22 shrink-0 items-center justify-center">
              <svg className="size-22 -rotate-90" viewBox="0 0 80 80" aria-hidden>
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="6.5"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <span className="tabular absolute font-display text-lg font-bold text-white">{ringPct}%</span>
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-[0.08em] text-white/75 uppercase">Tasks Complete</p>
              <p className="tabular mt-0.5 font-display text-base font-bold text-white">
                {o.done_tasks} of {o.total_tasks}
              </p>
              <p className="mt-0.5 text-xs text-white/75">
                {live ? "Live sync active" : "Connecting…"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Card Status Row matching CENTRA reference */}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="surface-card rounded-2xl px-5 py-4.5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <span className="flex size-5 items-center justify-center rounded-full bg-petrol-wash text-petrol">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <circle cx="8" cy="8" r="5.5" />
                <path d="M8 5v3l2 1.5" strokeLinecap="round" />
              </svg>
            </span>
            <span>In Progress</span>
          </dt>
          <dd className="mt-2.5 flex items-baseline gap-2.5">
            <span className="tabular font-display text-3xl font-bold tracking-tight text-ink">{totalInProgress}</span>
            <span className="text-xs font-medium text-ink-soft">Tasks underway</span>
          </dd>
        </div>

        <div className="surface-card rounded-2xl px-5 py-4.5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <span className="flex size-5 items-center justify-center rounded-full bg-ok-wash text-ok">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <circle cx="8" cy="8" r="5.5" />
                <path d="M5.5 8l1.7 1.7L10.8 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>Done</span>
          </dt>
          <dd className="mt-2.5 flex items-baseline gap-2.5">
            <span className="tabular font-display text-3xl font-bold tracking-tight text-ink">{o.done_tasks}</span>
            <span className="text-xs font-medium text-ink-soft">Tasks completed</span>
          </dd>
        </div>

        <div className="surface-card rounded-2xl px-5 py-4.5">
          <dt className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <span className="flex size-5 items-center justify-center rounded-full bg-signal-wash text-signal">
              <svg className="size-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M8 2.5L14 13H2L8 2.5z" strokeLinejoin="round" />
                <path d="M8 6.5v3M8 11.2h.01" strokeLinecap="round" />
              </svg>
            </span>
            <span>Urgent / Blocked</span>
          </dt>
          <dd className="mt-2.5 flex items-baseline gap-2.5">
            <span className={cx("tabular font-display text-3xl font-bold tracking-tight", totalBlockedOrCritical ? "text-ink" : "text-ink")}>
              {totalBlockedOrCritical}
            </span>
            <span className={cx("text-xs font-semibold", totalBlockedOrCritical ? "text-signal" : "text-ink-soft")}>
              {totalBlockedOrCritical ? "Tasks need attention" : "All clear"}
            </span>
          </dd>
        </div>
      </dl>

      {/* Main Split Grid: Division Breakdown + Supervisor Strategic Directives */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.55fr_1fr]">
        <Panel className="flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-6 py-4.5">
            <div>
              <h2 className="text-base font-bold text-ink">
                {data.scope === "all" ? "Division breakdown" : "Division performance"}
              </h2>
              <p className="text-xs text-ink-soft">Task status and IPMS readiness score by division</p>
            </div>
            <span className="rounded-full bg-paper px-3 py-1 text-xs font-semibold text-ink-soft ring-1 ring-inset ring-line">
              {data.divisions.length} {data.divisions.length === 1 ? "division" : "divisions"}
            </span>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-line bg-paper/60 text-left text-[11px] font-semibold tracking-wider text-ink-soft uppercase">
                  <th className="px-6 py-3">Division</th>
                  <th className="px-3 py-3 text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-petrol" /> In Progress
                    </span>
                  </th>
                  <th className="px-3 py-3 text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-ok" /> Done
                    </span>
                  </th>
                  <th className="px-3 py-3 text-center">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-signal" /> Critical
                    </span>
                  </th>
                  <th className="px-6 py-3 text-right">IPMS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/80">
                {data.divisions.map((d) => (
                  <DivisionRow key={d.division_id} d={d} />
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper/45 px-6 py-3.5 text-xs">
            <Link href="/workload" className="font-semibold text-petrol hover:text-petrol-deep hover:underline">
              View all divisions →
            </Link>
            <span className="text-ink-soft">
              IPMS = 50% progress + 30% timeliness + 20% schedule
            </span>
          </div>
        </Panel>

        <Panel className="flex flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-line px-6 py-4.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-petrol-wash text-petrol">
              <svg className="size-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M5 3v14M5 4h10l-2 3.5L15 11H5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">Supervisor Strategic Directives</h2>
              <p className="text-xs text-ink-soft">{initialDirectives.length} open directives</p>
            </div>
          </div>

          <div className="flex-1 divide-y divide-line/80">
            {initialDirectives.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs text-ink-soft">
                Tidak ada arahan strategis terbuka saat ini.
              </div>
            ) : (
              initialDirectives.map((dir) => {
                const meta = DIR_PRIORITY_META[dir.priority];
                return (
                  <div key={dir.id} className="px-6 py-4 transition-colors hover:bg-paper/50">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="tabular text-[11px] font-medium text-ink-soft">
                        {fmtDate(dir.created_at)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-bold text-ink">{dir.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">{dir.content}</p>
                  </div>
                );
              })
            )}
          </div>

          <div className="border-t border-line bg-paper/45 px-6 py-3.5 text-xs">
            <Link href="/pengawasan" className="font-semibold text-petrol hover:text-petrol-deep hover:underline">
              View all directives →
            </Link>
          </div>
        </Panel>
      </div>

      {/* Active Tasks & Deadlines */}
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4.5">
          <div>
            <h2 className="text-base font-bold text-ink">Active Tasks &amp; Deadlines</h2>
            <p className="text-xs text-ink-soft">Daftar pekerjaan yang sedang berjalan atau mendekati batas waktu</p>
          </div>
          <div role="group" aria-label="Filter urgensi" className="inline-flex rounded-xl border border-line bg-paper p-0.5 text-xs font-semibold">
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
                  "cursor-pointer rounded-lg px-3 py-1.5 transition-all",
                  filter === k ? "bg-card text-ink shadow-2xs" : "text-ink-soft hover:text-ink",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {tasks.length === 0 ? (
          <p className="px-6 py-9 text-center text-sm text-ink-soft">
            {filter === "critical" ? "Tidak ada tugas dengan urgensi kritis saat ini." : "Tidak ada tugas aktif."}
          </p>
        ) : (
          <ul className="divide-y divide-line/80">
            {tasks.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-3.5 transition-colors hover:bg-paper/50"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={cx(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      t.urgency === "critical" ? "bg-signal" : t.urgency === "warning" ? "bg-amber-500" : "bg-petrol/40",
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

function DivisionRow({ d }: { d: DivisionIpms }) {
  const total = Math.max(d.total_tasks, 1);
  const pct = Math.round((100 * d.done_tasks) / total);
  return (
    <tr className="transition-colors hover:bg-paper/50">
      <td className="px-6 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-petrol-wash text-xs font-bold text-petrol">
            {d.division_code || d.division_name.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{d.division_name}</p>
            <div className="mt-1 flex items-center gap-2">
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-paper">
                <div className="h-full rounded-full bg-petrol transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>
              <span className="tabular text-[11px] text-ink-soft">
                {d.done_tasks}/{d.total_tasks}
              </span>
            </div>
          </div>
        </div>
      </td>
      <td className="tabular px-3 py-3.5 text-center text-sm font-semibold text-ink">{d.in_progress_tasks}</td>
      <td className="tabular px-3 py-3.5 text-center text-sm font-semibold text-ink">{d.done_tasks}</td>
      <td className="tabular px-3 py-3.5 text-center text-sm">
        {d.critical_tasks > 0 ? (
          <Badge tone="bad" dot>
            {d.critical_tasks} urgent
          </Badge>
        ) : (
          <span className="font-medium text-ink-soft">0</span>
        )}
      </td>
      <td className={cx("tabular px-6 py-3.5 text-right font-display text-base font-bold", scoreTone(d.ipms_score))}>
        {d.ipms_score == null ? "—" : d.ipms_score.toFixed(1)}
      </td>
    </tr>
  );
}
