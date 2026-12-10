"use client";

import { useState } from "react";
import { btn, cx, Field, inputCls, Panel } from "@/components/ui";

type Metrics = {
  total_tasks: number;
  completed_tasks: number;
  completion_rate: number;
  blocked_count: number;
  total_story_points: number;
  completed_story_points: number;
};

type Props = {
  initialMetrics: Metrics;
  blockedTasks: { id: string; title: string; blocker_reason: string | null }[];
  divisions: { id: string; code: string; name: string }[];
  canExport: boolean;
};

export function LPJView({ initialMetrics, blockedTasks, divisions, canExport }: Props) {
  const [periodStart, setPeriodStart] = useState("2026-10-01");
  const [periodEnd, setPeriodEnd] = useState("2026-12-09");
  const [divisionId, setDivisionId] = useState("");
  const [executiveSummary, setExecutiveSummary] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [exporting, setExporting] = useState(false);

  const selectedDivisionName =
    divisions.find((d) => d.id === divisionId)?.name ?? "Seluruh Divisi";

  async function handleExport(format: "markdown" | "csv") {
    setExporting(true);
    try {
      const res = await fetch("/api/lpj/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format,
          period_start: periodStart,
          period_end: periodEnd,
          division_id: divisionId || null,
          executive_summary: executiveSummary,
          recommendations,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Gagal mengekspor LPJ");
        return;
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LPJ_CENTRA_${new Date().toISOString().slice(0, 10)}.${format === "csv" ? "csv" : "md"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  function handlePrintPdf() {
    window.print();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card rounded-xl border-t-4 border-t-slate-700 px-5 py-4">
          <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Total Tugas</p>
          <p className="tabular mt-1.5 font-display text-3xl font-bold text-ink">{initialMetrics.total_tasks}</p>
        </div>
        <div className="surface-card rounded-xl border-t-4 border-t-ok px-5 py-4">
          <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Tingkat Penyelesaian</p>
          <p className="tabular mt-1.5 font-display text-3xl font-bold text-ok">{initialMetrics.completion_rate}%</p>
        </div>
        <div className="surface-card rounded-xl border-t-4 border-t-petrol px-5 py-4">
          <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Poin Bobot Selesai</p>
          <p className="tabular mt-1.5 font-display text-3xl font-bold text-ink">
            {initialMetrics.completed_story_points} / {initialMetrics.total_story_points}
          </p>
        </div>
        <div className="surface-card rounded-xl border-t-4 border-t-signal px-5 py-4">
          <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Tugas Blocked</p>
          <p className="tabular mt-1.5 font-display text-3xl font-bold text-signal">{initialMetrics.blocked_count}</p>
        </div>
      </div>

      {blockedTasks.length > 0 && (
        <Panel className="space-y-2.5 border-signal/30 bg-signal-wash/50 p-5">
          <h2 className="text-sm font-bold text-signal">Catatan Eskalasi Hambatan Aktif</h2>
          <ul className="list-inside list-disc space-y-1 text-xs text-ink">
            {blockedTasks.map((b) => (
              <li key={b.id}>
                <strong>{b.title}:</strong> {b.blocker_reason ?? "Menunggu tindak lanjut"}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel className="space-y-5 p-6 print:hidden">
        <div className="border-b border-line/80 pb-3">
          <h2 className="text-base font-bold text-ink">Parameter Dokumen LPJ</h2>
          <p className="text-xs text-ink-soft">Tentukan periode pelaporan, cakupan divisi, dan narasi evaluasi</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label="Tanggal Mulai Periode" htmlFor="lpj-start">
            <input
              id="lpj-start"
              type="date"
              value={periodStart}
              onChange={(e) => setPeriodStart(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Tanggal Akhir Periode" htmlFor="lpj-end">
            <input
              id="lpj-end"
              type="date"
              value={periodEnd}
              onChange={(e) => setPeriodEnd(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Cakupan Divisi" htmlFor="lpj-div">
            <select
              id="lpj-div"
              value={divisionId}
              onChange={(e) => setDivisionId(e.target.value)}
              className={inputCls}
            >
              <option value="">Seluruh Divisi</option>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Ringkasan Eksekutif Kepanitiaan" htmlFor="lpj-exec">
          <textarea
            id="lpj-exec"
            rows={4}
            placeholder="Tuliskan sorotan utama pelaksanaan acara, capaian target peserta/sponsor, dan sinergi antar divisi..."
            value={executiveSummary}
            onChange={(e) => setExecutiveSummary(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Evaluasi & Rekomendasi Kepengurusan Berikutnya" htmlFor="lpj-rec">
          <textarea
            id="lpj-rec"
            rows={3}
            placeholder="Tuliskan catatan perbaikan SOP, manajemen risiko, dan rekomendasi strategis..."
            value={recommendations}
            onChange={(e) => setRecommendations(e.target.value)}
            className={inputCls}
          />
        </Field>

        {canExport ? (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="button" onClick={handlePrintPdf} className={cx(btn.base, btn.primary)}>
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport("markdown")}
              className={cx(btn.base, btn.secondary)}
            >
              {exporting ? "Memproses..." : "Ekspor Dokumen LPJ (.md)"}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => handleExport("csv")}
              className={cx(btn.base, btn.secondary)}
            >
              Ekspor Rekapitulasi Tugas (.csv)
            </button>
          </div>
        ) : (
          <p className="text-xs text-ink-soft">Role Anda hanya memiliki izin baca pada ringkasan LPJ.</p>
        )}
      </Panel>

      <Panel className="space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
          <div>
            <h2 className="text-base font-bold text-ink">Pratinjau Lembar Laporan LPJ</h2>
            <p className="tabular text-xs text-ink-soft">
              Periode: {periodStart} s.d. {periodEnd} · Cakupan: {selectedDivisionName}
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrintPdf}
            className={cx(btn.base, btn.secondary, "px-3 py-1.5 text-xs print:hidden")}
          >
            Cetak PDF
          </button>
        </div>

        <div className="space-y-4 text-sm text-ink">
          <div className="rounded-xl border border-line/80 bg-paper/40 p-4">
            <h3 className="text-[11px] font-bold tracking-wider text-petrol uppercase">Ringkasan Eksekutif</h3>
            <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
              {executiveSummary.trim() || "Seluruh divisi telah menjalankan program kerja sesuai linimasa strategis."}
            </p>
          </div>
          <div className="rounded-xl border border-line/80 bg-paper/40 p-4">
            <h3 className="text-[11px] font-bold tracking-wider text-petrol uppercase">Evaluasi &amp; Rekomendasi</h3>
            <p className="mt-1.5 whitespace-pre-wrap leading-relaxed">
              {recommendations.trim() || "Pertahankan sinkronisasi mingguan lintas divisi dan dokumentasi terpusat di CENTRA."}
            </p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
