import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/dal";
import { cx, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { CATEGORIES, formatBytes, STATUS_META, type DocStatus } from "@/lib/documents/shared";
import { fmtDateTime } from "@/lib/format";
import { ActionPanel } from "./action-panel";
import { RealtimeRefresh } from "./realtime-refresh";

const FLOW: DocStatus[] = ["draft", "submitted", "reviewed", "approved"];

export async function generateMetadata() {
  return { title: "Detail Surat" };
}

export default async function DocumentDetail({ params }: PageProps<"/documents/[id]">) {
  const ctx = await requirePermission("documents:read_all", "documents:read_division", "documents:create");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [doc, history, avail] = await Promise.all([
    ctx.supabase
      .from("documents")
      .select("*, submitter:profiles!submitted_by(full_name), division:divisions(name)")
      .eq("id", id)
      .maybeSingle(),
    ctx.supabase
      .from("document_status_history")
      .select("id,from_status,to_status,note,created_at,actor:profiles!actor_id(full_name,role_code)")
      .eq("document_id", id)
      .order("created_at")
      .order("id"),
    ctx.supabase.rpc("document_available_transitions", { p_document_id: id }),
  ]);
  if (!doc.data) notFound();
  const d = doc.data as typeof doc.data & {
    submitter: { full_name: string } | null;
    division: { name: string } | null;
    status: DocStatus;
  };

  const reached = new Set(history.data?.map((h) => h.to_status as DocStatus));
  const closed = d.status === "rejected" ? "rejected" : d.status === "revision_needed" ? "revision_needed" : null;
  const catLabel = CATEGORIES.find((c) => c.value === d.category)?.label ?? d.category;

  return (
    <>
      <RealtimeRefresh documentId={id} />
      <Link href="/documents" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-petrol hover:underline">
        ← Kembali ke daftar surat
      </Link>
      <PageHeader
        eyebrow="Detail Persuratan"
        title={d.title}
        description={`${catLabel} · kepada ${d.recipient}${d.doc_number ? ` · No. ${d.doc_number}` : ""}`}
        actions={<StatusBadge status={d.status} />}
      />

      <ol className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Posisi surat dalam alur persetujuan">
        {FLOW.map((s, idx) => {
          const done = reached.has(s);
          const current = d.status === s;
          return (
            <li key={s} className="surface-card rounded-xl p-3 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="tabular font-semibold text-ink-soft">0{idx + 1}</span>
                <span className={cx("size-2 rounded-full", current ? "bg-petrol" : done ? "bg-ok" : "bg-slate-200")} />
              </div>
              <p className={cx("font-bold", current ? "text-petrol-deep" : done ? "text-ink" : "text-ink-soft")}>
                {STATUS_META[s].label}
              </p>
            </li>
          );
        })}
      </ol>

      {closed && (
        <div
          className={cx(
            "mb-6 rounded-xl border px-4 py-3 text-xs font-medium",
            closed === "rejected" ? "border-signal/30 bg-signal-wash text-signal" : "border-amber/30 bg-amber-wash text-amber",
          )}
        >
          {closed === "rejected"
            ? "Surat ini ditolak dan alur persetujuan dihentikan."
            : "Surat dikembalikan untuk revisi. Pengaju dapat mengajukan ulang dengan berkas terbaru."}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="space-y-6">
          <Panel className="space-y-4 p-6">
            <h2 className="text-base font-bold text-ink">Informasi surat</h2>
            <dl className="grid grid-cols-[100px_1fr] gap-x-4 gap-y-2.5 text-xs sm:text-sm">
              <dt className="text-ink-soft">Pengaju</dt>
              <dd className="font-semibold text-ink">
                {d.submitter?.full_name ?? "—"}
                {d.division ? ` · ${d.division.name}` : ""}
              </dd>
              <dt className="text-ink-soft">Dibuat</dt>
              <dd className="tabular text-ink">{fmtDateTime(d.created_at)}</dd>
              <dt className="text-ink-soft">Revisi</dt>
              <dd className="text-ink">{d.revision_no === 0 ? "Berkas awal" : `Revisi ke-${d.revision_no}`}</dd>
              {d.description && (
                <>
                  <dt className="text-ink-soft">Keterangan</dt>
                  <dd className="text-ink">{d.description}</dd>
                </>
              )}
            </dl>
            <a
              href={`/api/documents/${id}/file`}
              className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper/50 px-4 py-3 text-sm transition-colors hover:border-petrol/40 hover:bg-petrol-wash/50"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">{d.file_name}</span>
                <span className="tabular text-xs text-ink-soft">{formatBytes(d.file_size)} · Klik untuk mengunduh</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-petrol">Unduh ↓</span>
            </a>
          </Panel>

          <ActionPanel
            documentId={id}
            status={d.status}
            available={(avail.data ?? []) as { to_status: DocStatus; note_required: boolean }[]}
          />
        </div>

        <Panel className="p-6">
          <h2 className="mb-5 text-base font-bold text-ink">Riwayat persetujuan</h2>
          <ol className="relative space-y-5 border-l-2 border-line ml-2 pl-6">
            {(history.data ?? []).map((h) => {
              const actor = (Array.isArray(h.actor) ? h.actor[0] : h.actor) as { full_name: string } | null;
              const meta = STATUS_META[h.to_status as DocStatus];
              return (
                <li key={h.id} className="relative">
                  <span
                    className={cx(
                      "absolute -left-[31px] top-1 size-3 rounded-full ring-4 ring-card",
                      meta.tone === "ok"
                        ? "bg-ok"
                        : meta.tone === "bad"
                          ? "bg-signal"
                          : meta.tone === "warn"
                            ? "bg-amber-500"
                            : "bg-petrol",
                    )}
                  />
                  <p className="text-sm font-semibold text-ink">{meta.label}</p>
                  <p className="tabular text-xs text-ink-soft">
                    {actor?.full_name ?? "Sistem"} · {fmtDateTime(h.created_at)}
                  </p>
                  {h.note && (
                    <p className="mt-2 rounded-lg border border-line/80 bg-paper/70 px-3.5 py-2 text-xs text-ink">
                      {h.note}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </Panel>
      </div>
    </>
  );
}
