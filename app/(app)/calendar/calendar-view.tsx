"use client";

import { useCallback, useState } from "react";
import { Badge, btn, cx, Field, inputCls, Panel } from "@/components/ui";
import { fmtDate, fmtDateTime } from "@/lib/format";
import type { EventMilestone } from "@/types/sprint3";

type TaskDeadlineItem = {
  id: string;
  title: string;
  status: string;
  priority: string;
  due_date: string;
  division_id: string | null;
};

type Props = {
  initialMilestones: EventMilestone[];
  initialDeadlines: TaskDeadlineItem[];
  divisions: { id: string; code: string; name: string }[];
  canManage: boolean;
};

const TYPE_META: Record<EventMilestone["milestone_type"], { label: string; tone: "neutral" | "info" | "warn" | "ok" }> = {
  plenary: { label: "Rapat Pleno", tone: "info" },
  deadline: { label: "Deadline Krusial", tone: "warn" },
  event_day: { label: "Hari-H Acara", tone: "ok" },
  evaluation: { label: "Evaluasi / LPJ", tone: "neutral" },
};

export function CalendarView({ initialMilestones, initialDeadlines, divisions, canManage }: Props) {
  const [milestones, setMilestones] = useState<EventMilestone[]>(initialMilestones);
  const [deadlines, setDeadlines] = useState<TaskDeadlineItem[]>(initialDeadlines);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [milestoneType, setMilestoneType] = useState<EventMilestone["milestone_type"]>("plenary");
  const [startAt, setStartAt] = useState("");
  const [location, setLocation] = useState("");
  const [divisionId, setDivisionId] = useState("");
  const [isCritical, setIsCritical] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const reloadCalendar = useCallback(async () => {
    const res = await fetch("/api/calendar", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setMilestones(json.data?.milestones ?? []);
      setDeadlines(json.data?.task_deadlines ?? []);
    }
  }, []);

  async function handleCreateMilestone(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          milestone_type: milestoneType,
          start_at: new Date(startAt).toISOString(),
          location: location || null,
          division_id: divisionId || null,
          is_critical: isCritical,
        }),
      });
      if (res.ok) {
        setTitle("");
        setDescription("");
        setStartAt("");
        setLocation("");
        setDivisionId("");
        setIsCritical(false);
        setIsModalOpen(false);
        await reloadCalendar();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/calendar/${id}`, { method: "DELETE" });
    if (res.ok) await reloadCalendar();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel className="p-5 sm:p-6 lg:col-span-2">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line/80 pb-4">
            <div>
              <h2 className="text-base font-bold text-ink">Agenda &amp; Milestone Utama</h2>
              <p className="text-xs text-ink-soft">Tonggak penting jadwal pelaksanaan acara dan rapat koordinasi</p>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className={cx(btn.base, btn.primary, "text-xs")}
              >
                + Tambah Milestone
              </button>
            )}
          </div>

          {milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-paper/50 py-10 text-center text-sm text-ink-soft">
              Belum ada milestone terjadwal.
            </p>
          ) : (
            <div className="space-y-3">
              {milestones.map((m) => {
                const meta = TYPE_META[m.milestone_type] ?? TYPE_META.deadline;
                return (
                  <div
                    key={m.id}
                    className={cx(
                      "flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors",
                      m.is_critical ? "border-amber/40 bg-amber-wash/35" : "border-line bg-paper/35 hover:bg-paper/60",
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={meta.tone} dot>{meta.label}</Badge>
                        {m.is_critical && <Badge tone="bad">Critical Path</Badge>}
                      </div>
                      <h3 className="text-base font-bold text-ink">{m.title}</h3>
                      {m.description && <p className="text-xs text-ink-soft">{m.description}</p>}
                      <p className="tabular text-xs font-medium text-ink-soft">
                        {fmtDateTime(m.start_at)}
                        {m.location ? ` · Lokasi: ${m.location}` : ""}
                      </p>
                    </div>

                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleDelete(m.id)}
                        className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold text-signal hover:bg-signal-wash"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel className="p-5 sm:p-6">
          <div className="mb-4 border-b border-line/80 pb-3.5">
            <h2 className="text-base font-bold text-ink">Tenggat Tugas Divisi</h2>
            <p className="text-xs text-ink-soft">Jadwal batas akhir pekerjaan aktif</p>
          </div>
          {deadlines.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-paper/50 py-8 text-center text-xs text-ink-soft">
              Tidak ada tugas dengan tenggat waktu.
            </p>
          ) : (
            <div className="space-y-2.5">
              {deadlines.map((t) => (
                <div key={t.id} className="space-y-1.5 rounded-xl border border-line bg-paper/35 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="tabular font-bold text-petrol-deep">{fmtDate(t.due_date)}</span>
                    <Badge tone={t.status === "blocked" ? "bad" : t.status === "done" ? "ok" : "neutral"} dot>
                      {t.status}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-ink leading-snug">{t.title}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      {isModalOpen && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-[#19172B]/55 p-4 backdrop-blur-[2px]">
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <form onSubmit={handleCreateMilestone} className="space-y-4">
              <div className="border-b border-line pb-3">
                <h2 className="text-lg font-bold text-ink">Tambah Milestone Event</h2>
                <p className="text-xs text-ink-soft">Catat jadwal rapat pleno, hari-H, atau deadline penting</p>
              </div>
              <Field label="Nama Agenda / Milestone" htmlFor="ms-title">
                <input
                  id="ms-title"
                  required
                  minLength={2}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Kategori" htmlFor="ms-type">
                  <select
                    id="ms-type"
                    value={milestoneType}
                    onChange={(e) => setMilestoneType(e.target.value as EventMilestone["milestone_type"])}
                    className={inputCls}
                  >
                    <option value="plenary">Rapat Pleno</option>
                    <option value="deadline">Deadline Krusial</option>
                    <option value="event_day">Hari-H Acara</option>
                    <option value="evaluation">Evaluasi / LPJ</option>
                  </select>
                </Field>
                <Field label="Waktu Mulai" htmlFor="ms-start">
                  <input
                    id="ms-start"
                    required
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
              <Field label="Divisi Terkait (Opsional)" htmlFor="ms-div">
                <select
                  id="ms-div"
                  value={divisionId}
                  onChange={(e) => setDivisionId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Seluruh Panitia</option>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Lokasi / Tautan Meeting" htmlFor="ms-loc">
                <input
                  id="ms-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className={inputCls}
                />
              </Field>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-paper/50 px-3 py-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  className="size-4 accent-petrol"
                  checked={isCritical}
                  onChange={(e) => setIsCritical(e.target.checked)}
                />
                Tandai sebagai Critical Path Milestone
              </label>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={cx(btn.base, btn.secondary)}
                >
                  Batal
                </button>
                <button type="submit" disabled={submitting} className={cx(btn.base, btn.primary)}>
                  {submitting ? "Menyimpan..." : "Simpan Milestone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
