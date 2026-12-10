"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge, btn, cx, Field, inputCls, Panel } from "@/components/ui";
import { dueLabel, fmtDateTime } from "@/lib/format";

export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  division_id: string;
  assignee_id: string | null;
  priority: "low" | "medium" | "high" | "critical" | "urgent";
  status: "todo" | "in_progress" | "review" | "blocked" | "done";
  weight: number;
  story_points?: number;
  blocker_reason?: string | null;
  due_date: string | null;
  sub_event: string | null;
  created_at: string;
  division: { id: string; code: string; name: string } | null;
  assignee: { id: string; full_name: string; email: string | null } | null;
};

export type MemberOption = {
  id: string;
  full_name: string;
  role_code: string;
  division_id: string | null;
  active_weight?: number;
  capacity_weight?: number;
};

type CommentRow = {
  id: string | number;
  body: string;
  content?: string | null;
  mentions?: string[];
  created_at: string;
  author: { full_name: string; role_code: string } | null;
};

type Props = {
  initialTasks: TaskRow[];
  divisions: { id: string; code: string; name: string }[];
  members: MemberOption[];
  defaultDivisionId: string;
  permissions: {
    canCreate: boolean;
    canFullEdit: boolean;
    canUpdateOwn: boolean;
  };
};

const PRIORITY_META: Record<TaskRow["priority"], { label: string; tone: "neutral" | "info" | "warn" | "bad" }> = {
  low: { label: "Rendah", tone: "neutral" },
  medium: { label: "Sedang", tone: "info" },
  high: { label: "Tinggi", tone: "warn" },
  critical: { label: "Kritis", tone: "bad" },
  urgent: { label: "Urgent", tone: "bad" },
};

const COLUMNS: { key: TaskRow["status"]; label: string; dot: string }[] = [
  { key: "todo", label: "To Do", dot: "bg-[#9E9AB2]" },
  { key: "in_progress", label: "In Progress", dot: "bg-petrol" },
  { key: "review", label: "In Review", dot: "bg-amber-500" },
  { key: "blocked", label: "Blocked", dot: "bg-signal" },
  { key: "done", label: "Done", dot: "bg-ok" },
];

const QUICK_BLOCKER_REASONS = [
  "Menunggu persetujuan / tanda tangan",
  "Dokumen pendukung belum lengkap",
  "Ketergantungan vendor / pihak eksternal",
];

export function TasksView({
  initialTasks,
  divisions,
  members,
  defaultDivisionId,
  permissions,
}: Props) {
  const [tasks, setTasks] = useState<TaskRow[]>(initialTasks);
  const [divisionFilter, setDivisionFilter] = useState<string>("all");
  const [subEventFilter, setSubEventFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [divisionId, setDivisionId] = useState(defaultDivisionId || (divisions[0]?.id ?? ""));
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<TaskRow["priority"]>("medium");
  const [weight, setWeight] = useState(2);
  const [dueDate, setDueDate] = useState("");
  const [subEvent, setSubEvent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [capacityNotice, setCapacityNotice] = useState<string | null>(null);
  const [pendingOverCapacityPayload, setPendingOverCapacityPayload] = useState<Record<string, unknown> | null>(null);

  const [blockingTask, setBlockingTask] = useState<TaskRow | null>(null);
  const [blockerReason, setBlockerReason] = useState("");

  const [activeTask, setActiveTask] = useState<TaskRow | null>(null);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [sendingComment, setSendingComment] = useState(false);

  const subEvents = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.sub_event) set.add(t.sub_event);
    });
    return Array.from(set).sort();
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (divisionFilter !== "all" && t.division_id !== divisionFilter) return false;
      if (subEventFilter !== "all" && (t.sub_event ?? "") !== subEventFilter) return false;
      return true;
    });
  }, [tasks, divisionFilter, subEventFilter]);

  const availableMembers = useMemo(() => {
    if (!divisionId) return members;
    return members.filter((m) => !m.division_id || m.division_id === divisionId);
  }, [members, divisionId]);

  const selectedMemberPreview = useMemo(() => {
    if (!assigneeId) return null;
    const m = members.find((item) => item.id === assigneeId);
    if (!m) return null;
    const current = m.active_weight ?? 0;
    const cap = m.capacity_weight ?? 10;
    const projected = current + Number(weight || 0);
    return {
      name: m.full_name,
      current,
      projected,
      cap,
      over: projected > cap,
    };
  }, [assigneeId, members, weight]);

  async function reloadTasks() {
    const res = await fetch("/api/tasks", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { tasks: TaskRow[] };
      setTasks(json.tasks ?? []);
    }
  }

  async function submitCreatePayload(payload: Record<string, unknown>) {
    setFormError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.status === 409 && json.code === "OVER_CAPACITY") {
        setPendingOverCapacityPayload(payload);
        setFormError(json.error ?? "Assignee berpotensi over-capacity.");
        return;
      }
      if (!res.ok) {
        setFormError(json.error ?? "Gagal membuat tugas.");
        return;
      }
      setPendingOverCapacityPayload(null);
      setTitle("");
      setDescription("");
      setAssigneeId("");
      setDueDate("");
      setSubEvent("");
      if (json.over_capacity?.message) {
        setCapacityNotice(json.over_capacity.message);
      } else {
        setCapacityNotice(null);
      }
      await reloadTasks();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    const payload: Record<string, unknown> = {
      title,
      description: description || null,
      division_id: divisionId,
      assignee_id: assigneeId || null,
      priority,
      weight,
      due_date: dueDate ? new Date(dueDate).toISOString() : null,
      sub_event: subEvent || null,
    };
    await submitCreatePayload(payload);
  }

  async function handleConfirmOverCapacity() {
    if (!pendingOverCapacityPayload) return;
    await submitCreatePayload({ ...pendingOverCapacityPayload, confirm_over_capacity: true });
  }

  async function handleUpdateStatus(task: TaskRow, status: TaskRow["status"]) {
    if (status === "blocked") {
      setBlockingTask(task);
      setBlockerReason(task.blocker_reason ?? "");
      return;
    }

    const prev = tasks;
    setTasks((cur) => cur.map((t) => (t.id === task.id ? { ...t, status, blocker_reason: null } : t)));
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setTasks(prev);
    } else {
      await reloadTasks();
    }
  }

  async function submitBlocker(e: React.FormEvent) {
    e.preventDefault();
    if (!blockingTask || !blockerReason.trim()) return;
    const targetId = blockingTask.id;
    const reason = blockerReason.trim();
    setBlockingTask(null);
    setBlockerReason("");

    const prev = tasks;
    setTasks((cur) => cur.map((t) => (t.id === targetId ? { ...t, status: "blocked", blocker_reason: reason } : t)));
    const res = await fetch(`/api/tasks/${targetId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "blocked", blocker_reason: reason }),
    });
    if (!res.ok) {
      setTasks(prev);
    } else {
      await reloadTasks();
    }
  }

  async function openDiscussion(task: TaskRow) {
    setActiveTask(task);
    setLoadingComments(true);
    setComments([]);
    try {
      const res = await fetch(`/api/tasks/${task.id}/comments`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { comments: CommentRow[] };
        setComments(json.comments ?? []);
      }
    } finally {
      setLoadingComments(false);
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTask || !commentText.trim()) return;
    setSendingComment(true);
    try {
      const res = await fetch(`/api/tasks/${activeTask.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentText }),
      });
      if (res.ok) {
        const json = (await res.json()) as { comment: CommentRow };
        setComments((cur) => [...cur, json.comment]);
        setCommentText("");
      }
    } finally {
      setSendingComment(false);
    }
  }

  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
  }, []);
  const canMove = permissions.canFullEdit || permissions.canUpdateOwn;

  return (
    <div className="space-y-6">
      {capacityNotice && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-amber/30 bg-amber-wash px-4 py-3 text-xs text-amber">
          <span>
            <strong className="font-semibold">Peringatan Kapasitas:</strong> {capacityNotice}
          </span>
          <button
            type="button"
            onClick={() => setCapacityNotice(null)}
            className="cursor-pointer font-semibold underline underline-offset-2"
          >
            Tutup
          </button>
        </div>
      )}

      {permissions.canCreate && (
        <Panel className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-line/70 pb-3">
            <div>
              <h2 className="text-base font-bold text-ink">Delegasi tugas baru</h2>
              <p className="text-xs text-ink-soft">Tetapkan divisi, PIC pelaksana, prioritas, dan tenggat penyelesaian</p>
            </div>
          </div>

          <form onSubmit={handleCreateTask} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="md:col-span-2">
              <Field label="Judul tugas" htmlFor="task-title" error={formError ?? undefined}>
                <input
                  id="task-title"
                  className={inputCls}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setPendingOverCapacityPayload(null);
                  }}
                  placeholder="Contoh: Finalisasi rundown Grand Opening"
                  required
                  minLength={3}
                />
              </Field>
            </div>

            <Field label="Divisi tujuan" htmlFor="task-div">
              <select
                id="task-div"
                className={inputCls}
                value={divisionId}
                onChange={(e) => {
                  setDivisionId(e.target.value);
                  setAssigneeId("");
                  setPendingOverCapacityPayload(null);
                }}
                required
              >
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="PIC / Staf pelaksana" htmlFor="task-assignee">
              <select
                id="task-assignee"
                className={inputCls}
                value={assigneeId}
                onChange={(e) => {
                  setAssigneeId(e.target.value);
                  setPendingOverCapacityPayload(null);
                }}
              >
                <option value="">Belum ditetapkan</option>
                {availableMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({m.role_code}) · Beban {m.active_weight ?? 0}/{m.capacity_weight ?? 10}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Sub-event / Klaster" htmlFor="task-subevent">
              <input
                id="task-subevent"
                className={inputCls}
                value={subEvent}
                onChange={(e) => setSubEvent(e.target.value)}
                placeholder="Contoh: Open Campus, Roadshow"
              />
            </Field>

            <Field label="Prioritas" htmlFor="task-priority">
              <select
                id="task-priority"
                className={inputCls}
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskRow["priority"])}
              >
                <option value="low">Rendah</option>
                <option value="medium">Sedang</option>
                <option value="high">Tinggi</option>
                <option value="critical">Kritis</option>
              </select>
            </Field>

            <Field label="Bobot beban (1–5)" htmlFor="task-weight">
              <input
                id="task-weight"
                type="number"
                min={1}
                max={5}
                className={inputCls}
                value={weight}
                onChange={(e) => {
                  setWeight(Number(e.target.value));
                  setPendingOverCapacityPayload(null);
                }}
              />
            </Field>

            <Field label="Tenggat waktu" htmlFor="task-due">
              <input
                id="task-due"
                type="datetime-local"
                className={inputCls}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </Field>

            <div className="md:col-span-2 lg:col-span-3">
              <Field label="Deskripsi / Instruksi singkat" htmlFor="task-desc">
                <input
                  id="task-desc"
                  className={inputCls}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Rincian deliverable atau tautan referensi..."
                />
              </Field>
            </div>

            <div className="flex items-end">
              <button type="submit" disabled={submitting} className={cx(btn.base, btn.primary, "w-full")}>
                {submitting ? "Menyimpan..." : "+ Buat tugas"}
              </button>
            </div>
          </form>

          {selectedMemberPreview && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-petrol/20 bg-petrol-wash/50 px-3.5 py-2.5 text-xs text-ink">
              <span>
                Estimasi beban <strong>{selectedMemberPreview.name}</strong>:{" "}
                <strong className="tabular">
                  {selectedMemberPreview.projected}/{selectedMemberPreview.cap}
                </strong>{" "}
                poin bobot aktif.
              </span>
              {selectedMemberPreview.over ? (
                <Badge tone="bad" dot>
                  Over-Capacity (&gt; {selectedMemberPreview.cap})
                </Badge>
              ) : (
                <Badge tone="ok" dot>
                  Dalam Kapasitas
                </Badge>
              )}
            </div>
          )}

          {pendingOverCapacityPayload && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-signal/30 bg-signal-wash px-4 py-3 text-xs text-ink">
              <span>
                Penugasan ini melewati batas kapasitas staf. Tetap tetapkan dan catat ke audit log?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingOverCapacityPayload(null)}
                  className={cx(btn.base, btn.secondary, "px-3 py-1.5 text-xs")}
                >
                  Batalkan
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOverCapacity}
                  className={cx(btn.base, btn.danger, "px-3 py-1.5 text-xs")}
                >
                  Tetap Assign
                </button>
              </div>
            </div>
          )}
        </Panel>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter divisi"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-ink shadow-2xs hover:border-line-strong"
          >
            <option value="all">Semua Divisi</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter sub-event"
            value={subEventFilter}
            onChange={(e) => setSubEventFilter(e.target.value)}
            className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-ink shadow-2xs hover:border-line-strong"
          >
            <option value="all">Semua Sub-Event</option>
            {subEvents.map((se) => (
              <option key={se} value={se}>
                {se}
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex rounded-lg border border-line bg-card p-0.5 text-xs font-semibold shadow-2xs">
          <button
            type="button"
            onClick={() => setViewMode("kanban")}
            className={cx(
              "cursor-pointer rounded-md px-3 py-1.5 transition-all",
              viewMode === "kanban" ? "bg-petrol text-white shadow-2xs" : "text-ink-soft hover:text-ink",
            )}
          >
            Papan Kanban
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={cx(
              "cursor-pointer rounded-md px-3 py-1.5 transition-all",
              viewMode === "list" ? "bg-petrol text-white shadow-2xs" : "text-ink-soft hover:text-ink",
            )}
          >
            Daftar Tabel
          </button>
        </div>
      </div>

      {viewMode === "kanban" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {COLUMNS.map((col) => {
            const items = filteredTasks.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className={cx(
                  "flex flex-col rounded-xl border p-3.5",
                  col.key === "blocked" ? "border-signal/30 bg-signal-wash/35" : "border-line bg-card/70",
                )}
              >
                <div className="mb-3 flex items-center justify-between border-b border-line/80 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className={cx("size-2 rounded-full", col.dot)} aria-hidden />
                    <h3 className={cx("text-xs font-bold tracking-wide uppercase", col.key === "blocked" ? "text-signal" : "text-ink")}>
                      {col.label}
                    </h3>
                  </div>
                  <span className="tabular rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink-soft">
                    {items.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {items.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-line py-7 text-center text-xs text-ink-soft">
                      Tidak ada tugas
                    </p>
                  ) : (
                    items.map((task) => {
                      const pMeta = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                      const overdue =
                        task.status !== "done" &&
                        task.due_date != null &&
                        now !== null &&
                        new Date(task.due_date).getTime() < now;
                      return (
                        <div
                          key={task.id}
                          className={cx(
                            "surface-card space-y-2.5 rounded-xl p-3.5 transition-all hover:border-line-strong",
                            task.status === "blocked" && "border-signal/40 bg-card",
                          )}
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={pMeta.tone}>{pMeta.label}</Badge>
                            {task.division && <Badge tone="info">{task.division.code}</Badge>}
                            {task.sub_event && <Badge tone="neutral">{task.sub_event}</Badge>}
                          </div>

                          <div>
                            <p className="text-sm font-semibold text-ink leading-snug">{task.title}</p>
                            {task.description && (
                              <p className="mt-1 line-clamp-2 text-xs text-ink-soft">{task.description}</p>
                            )}
                          </div>

                          {task.status === "blocked" && task.blocker_reason && (
                            <div className="rounded-lg border border-signal/20 bg-signal-wash px-2.5 py-2 text-xs text-signal">
                              <span className="font-semibold">Hambatan: </span>
                              {task.blocker_reason}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 text-[11.5px] text-ink-soft">
                            <span className="truncate">{task.assignee?.full_name ?? "Belum ada PIC"}</span>
                            <span className={cx("tabular shrink-0", overdue && "font-semibold text-signal")}>
                              {dueLabel(task.due_date, now ?? 0)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-line/70 pt-2.5">
                            {canMove ? (
                              <select
                                aria-label={`Ubah status ${task.title}`}
                                value={task.status}
                                onChange={(e) => handleUpdateStatus(task, e.target.value as TaskRow["status"])}
                                className="rounded-md border border-line bg-paper/60 px-2 py-1 text-xs font-medium text-ink hover:border-line-strong"
                              >
                                {COLUMNS.map((c) => (
                                  <option key={c.key} value={c.key}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="tabular text-xs text-ink-soft">Bobot {task.weight}</span>
                            )}

                            <button
                              type="button"
                              onClick={() => openDiscussion(task)}
                              className="cursor-pointer text-xs font-semibold text-petrol hover:text-petrol-deep hover:underline"
                            >
                              Diskusi →
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-paper/60 text-xs font-semibold tracking-wider text-ink-soft uppercase">
                <th className="px-4 py-3">Tugas</th>
                <th className="px-4 py-3">Divisi / Sub-Event</th>
                <th className="px-4 py-3">PIC</th>
                <th className="px-4 py-3">Prioritas</th>
                <th className="px-4 py-3">Tenggat</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Hambatan</th>
                <th className="px-4 py-3 text-right">Diskusi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-ink-soft">
                    Tidak ada tugas yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredTasks.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-paper/50">
                    <td className="px-4 py-3 font-semibold text-ink">{t.title}</td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      {t.division?.name ?? "—"}
                      {t.sub_event ? ` · ${t.sub_event}` : ""}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">{t.assignee?.full_name ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge tone={(PRIORITY_META[t.priority] ?? PRIORITY_META.medium).tone}>
                        {(PRIORITY_META[t.priority] ?? PRIORITY_META.medium).label}
                      </Badge>
                    </td>
                    <td className="tabular px-4 py-3 text-xs text-ink-soft">{dueLabel(t.due_date, now ?? 0)}</td>
                    <td className="px-4 py-3">
                      {canMove ? (
                        <select
                          value={t.status}
                          onChange={(e) => handleUpdateStatus(t, e.target.value as TaskRow["status"])}
                          className="rounded-md border border-line bg-card px-2 py-1 text-xs font-medium text-ink"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge>{t.status}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-signal">{t.blocker_reason ?? "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDiscussion(t)}
                        className="cursor-pointer text-xs font-semibold text-petrol hover:underline"
                      >
                        Buka
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Panel>
      )}

      {blockingTask && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#19172B]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="surface-elevated w-full max-w-md rounded-2xl p-6">
            <form onSubmit={submitBlocker} className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-signal-wash text-signal">
                  <svg className="size-5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M5 3v14M5 4h9.5l-1.8 3 1.8 3H5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink">Eskalasi hambatan tugas</h2>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    Tugas: <strong className="text-ink">{blockingTask.title}</strong>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_BLOCKER_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setBlockerReason(r)}
                    className={cx(
                      "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                      blockerReason === r
                        ? "border-petrol bg-petrol-wash text-petrol-deep"
                        : "border-line bg-paper/70 text-ink-soft hover:text-ink",
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <Field label="Rincian hambatan" htmlFor="blocker-reason">
                <textarea
                  id="blocker-reason"
                  required
                  rows={3}
                  placeholder="Jelaskan penyebab terhambatnya tugas agar segera ditindaklanjuti..."
                  value={blockerReason}
                  onChange={(e) => setBlockerReason(e.target.value)}
                  className={inputCls}
                />
              </Field>

              <div className="flex justify-end gap-2.5 pt-1">
                <button type="button" onClick={() => setBlockingTask(null)} className={cx(btn.base, btn.secondary)}>
                  Batal
                </button>
                <button type="submit" className={cx(btn.base, btn.danger)}>
                  Tandai Blocked
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTask && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#19172B]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="surface-elevated flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3.5">
              <div>
                <p className="text-[11px] font-bold tracking-wider text-petrol uppercase">
                  {activeTask.division?.name}
                  {activeTask.sub_event ? ` · ${activeTask.sub_event}` : ""}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-ink">{activeTask.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveTask(null)}
                className={cx(btn.base, btn.ghost, "px-2.5 py-1 text-xs")}
              >
                Tutup
              </button>
            </div>

            <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
              {loadingComments ? (
                <p className="py-6 text-center text-xs text-ink-soft">Memuat riwayat diskusi...</p>
              ) : comments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line bg-paper/60 p-5 text-center text-xs text-ink-soft">
                  Belum ada catatan koordinasi pada tugas ini. Ketik <code className="font-semibold text-ink">@nama</code> untuk menandai anggota tim.
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="rounded-xl border border-line bg-paper/40 p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{c.author?.full_name ?? "Anggota Panitia"}</span>
                      <span className="tabular text-[11px] text-ink-soft">{fmtDateTime(c.created_at)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink">{c.body || c.content}</p>
                    {c.mentions && c.mentions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {c.mentions.map((m) => (
                          <Badge key={m} tone="info">
                            @{m}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handlePostComment} className="flex gap-2.5 border-t border-line pt-3.5">
              <input
                type="text"
                className={inputCls}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Tulis catatan koordinasi atau @mention anggota..."
                maxLength={2000}
                required
              />
              <button type="submit" disabled={sendingComment} className={cx(btn.base, btn.primary, "shrink-0")}>
                {sendingComment ? "..." : "Kirim"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
