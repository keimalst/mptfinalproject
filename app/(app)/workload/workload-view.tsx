"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Badge, cx, Panel } from "@/components/ui";
import type { DivisionWorkload, MemberWorkload, WorkloadStatus } from "@/lib/workload";

type WorkloadPayload = {
  divisions: DivisionWorkload[];
  members: MemberWorkload[];
  bottlenecks: DivisionWorkload[];
  thresholds: {
    warningUtilizationPct: number;
    bottleneckUtilizationPct: number;
    bottleneckCriticalTasks: number;
    bottleneckOverdueTasks: number;
    memberCapacityWeight: number;
  };
};

const STATUS_META: Record<WorkloadStatus, { label: string; tone: "ok" | "warn" | "bad"; bar: string }> = {
  normal: { label: "Optimal", tone: "ok", bar: "bg-petrol" },
  warning: { label: "Padat", tone: "warn", bar: "bg-amber-500" },
  bottleneck: { label: "Bottleneck", tone: "bad", bar: "bg-signal" },
};

export function WorkloadView({ initial }: { initial: WorkloadPayload }) {
  const [data, setData] = useState<WorkloadPayload>(initial);
  const [selectedDiv, setSelectedDiv] = useState<string>("all");
  const [live, setLive] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetch = useCallback(async () => {
    const res = await fetch("/api/workload/divisions", { cache: "no-store" });
    if (res.ok) {
      const next = (await res.json()) as WorkloadPayload;
      setData(next);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel("workload-tasks")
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

  const filteredMembers =
    selectedDiv === "all"
      ? data.members
      : data.members.filter((m) => m.division_id === selectedDiv);

  const totalActiveTasks = data.divisions.reduce((acc, d) => acc + d.active_tasks, 0);
  const totalCriticalTasks = data.divisions.reduce((acc, d) => acc + d.critical_tasks, 0);

  return (
    <div className="space-y-6">
      {data.bottlenecks.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-signal/30 bg-signal-wash px-4 py-3.5 text-sm text-signal"
        >
          <p className="font-bold">
            Peringatan Bottleneck Terdeteksi ({data.bottlenecks.length} Divisi)
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink">
            Divisi{" "}
            <span className="font-semibold text-signal">
              {data.bottlenecks.map((b) => `${b.division_name} (${b.utilization_pct}%)`).join(", ")}
            </span>{" "}
            melampaui ambang batas kapasitas (&ge;{data.thresholds.bottleneckUtilizationPct}% utilisasi, &ge;
            {data.thresholds.bottleneckCriticalTasks} tugas kritis, atau &ge;
            {data.thresholds.bottleneckOverdueTasks} tugas terlambat). Lakukan relokasi tugas sebelum
            menambah mandat baru.
          </p>
        </div>
      )}

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card rounded-xl border-t-4 border-t-petrol px-5 py-4">
          <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Total Divisi Dipantau</dt>
          <dd className="tabular mt-1.5 font-display text-3xl font-bold text-ink">{data.divisions.length}</dd>
          <p className="mt-1 text-xs text-ink-soft">Unit kerja aktif</p>
        </div>
        <div
          className={cx(
            "surface-card rounded-xl border-t-4 px-5 py-4",
            data.bottlenecks.length > 0 ? "border-t-signal" : "border-t-ok",
          )}
        >
          <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Divisi Bottleneck</dt>
          <dd className={cx("tabular mt-1.5 font-display text-3xl font-bold", data.bottlenecks.length > 0 ? "text-signal" : "text-ok")}>
            {data.bottlenecks.length}
          </dd>
          <p className="mt-1 text-xs text-ink-soft">
            {data.bottlenecks.length > 0 ? "Membutuhkan relokasi beban" : "Semua divisi terkendali"}
          </p>
        </div>
        <div className="surface-card rounded-xl border-t-4 border-t-slate-700 px-5 py-4">
          <dt className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Total Tugas Aktif</dt>
          <dd className="tabular mt-1.5 font-display text-3xl font-bold text-ink">{totalActiveTasks}</dd>
          <p className="mt-1 text-xs text-ink-soft">Belum berstatus selesai</p>
        </div>
        <div
          className={cx(
            "surface-card rounded-xl border-t-4 px-5 py-4",
            totalCriticalTasks > 0 ? "border-t-amber-500" : "border-t-ok",
          )}
        >
          <dt className="flex items-center justify-between text-xs font-semibold tracking-wide text-ink-soft uppercase">
            <span>Tugas Kritis</span>
            <span
              className={cx("size-2 rounded-full", live ? "live-dot bg-ok" : "bg-slate-400")}
              title={live ? "Realtime aktif" : "Offline"}
            />
          </dt>
          <dd className={cx("tabular mt-1.5 font-display text-3xl font-bold", totalCriticalTasks > 0 ? "text-amber" : "text-ink")}>
            {totalCriticalTasks}
          </dd>
          <p className="mt-1 text-xs text-ink-soft">Prioritas tinggi &amp; kritis</p>
        </div>
      </dl>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-ink">Heatmap Beban Kerja per Divisi</h2>
            <p className="text-xs text-ink-soft">
              Ambang: Normal &lt;{data.thresholds.warningUtilizationPct}% · Padat &ge;{data.thresholds.warningUtilizationPct}% · Bottleneck &ge;{data.thresholds.bottleneckUtilizationPct}%
            </p>
          </div>
        </div>

        {data.divisions.length === 0 ? (
          <Panel className="p-8 text-center text-sm text-ink-soft">Belum ada data beban kerja divisi.</Panel>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.divisions.map((div) => {
              const meta = STATUS_META[div.workload_status] ?? STATUS_META.normal;
              const pct = Math.min(100, Math.max(0, Number(div.utilization_pct) || 0));
              return (
                <Panel
                  key={div.division_id}
                  className={cx(
                    "flex flex-col justify-between p-5 transition-all hover:border-line-strong",
                    div.is_bottleneck && "border-signal/45",
                  )}
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold tracking-wider text-petrol uppercase">
                          {div.division_code}
                        </p>
                        <h3 className="mt-0.5 text-base font-bold text-ink">{div.division_name}</h3>
                      </div>
                      <Badge tone={meta.tone} dot>{meta.label}</Badge>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs text-ink-soft">
                        <span>Utilisasi ({div.active_weight}/{div.effective_capacity_weight} poin)</span>
                        <span className="tabular font-bold text-ink">{div.utilization_pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className={cx("h-full rounded-full transition-all duration-300", meta.bar)} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-4 rounded-lg bg-paper/70 py-2.5 text-center text-xs">
                    <div>
                      <p className="text-[11px] text-ink-soft">Anggota</p>
                      <p className="tabular mt-0.5 font-bold text-ink">{div.active_members}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-soft">Aktif</p>
                      <p className="tabular mt-0.5 font-bold text-ink">{div.active_tasks}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-soft">Kritis</p>
                      <p className="tabular mt-0.5 font-bold text-amber">{div.critical_tasks}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-ink-soft">Telat</p>
                      <p className="tabular mt-0.5 font-bold text-signal">{div.overdue_tasks}</p>
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </section>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Distribusi Beban Kerja Staf / Panitia</h2>
            <p className="text-xs text-ink-soft">Rincian kapasitas poin bobot aktif per individu</p>
          </div>
          <select
            aria-label="Filter divisi"
            value={selectedDiv}
            onChange={(e) => setSelectedDiv(e.target.value)}
            className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-ink shadow-2xs hover:border-line-strong"
          >
            <option value="all">Semua Divisi</option>
            {data.divisions.map((d) => (
              <option key={d.division_id} value={d.division_id}>
                {d.division_name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-paper/60 text-xs font-semibold tracking-wider text-ink-soft uppercase">
                <th className="px-5 py-3">Anggota</th>
                <th className="px-4 py-3">Divisi</th>
                <th className="px-4 py-3 text-center">Tugas Aktif</th>
                <th className="px-4 py-3 text-center">Bobot</th>
                <th className="px-4 py-3 text-center">Kritis / Telat</th>
                <th className="px-4 py-3">Utilisasi</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-ink-soft">
                    Belum ada data anggota pada filter ini.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => (
                  <tr key={m.user_id} className="transition-colors hover:bg-paper/50">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-ink">{m.full_name}</p>
                      <p className="text-xs text-ink-soft uppercase">{m.role_code}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-soft">{m.division_name ?? "—"}</td>
                    <td className="tabular px-4 py-3.5 text-center font-semibold text-ink">{m.active_tasks}</td>
                    <td className="tabular px-4 py-3.5 text-center text-xs text-ink">
                      {m.active_weight}/{m.member_capacity_weight}
                    </td>
                    <td className="tabular px-4 py-3.5 text-center text-xs">
                      <span className="font-semibold text-amber">{m.critical_tasks}</span> /{" "}
                      <span className="font-semibold text-signal">{m.overdue_tasks}</span>
                    </td>
                    <td className="tabular px-4 py-3.5 font-semibold text-ink">{m.utilization_pct}%</td>
                    <td className="px-5 py-3.5 text-right">
                      <Badge tone={m.is_overloaded ? "bad" : Number(m.utilization_pct) >= 65 ? "warn" : "ok"} dot>
                        {m.is_overloaded ? "Overload" : Number(m.utilization_pct) >= 65 ? "Padat" : "Normal"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
