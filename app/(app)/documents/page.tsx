import Link from "next/link";
import { requirePermission } from "@/lib/auth/dal";
import { btn, cx, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { CATEGORIES, STATUS_META, type DocStatus } from "@/lib/documents/shared";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Persuratan" };

type Row = {
  id: string;
  title: string;
  category: string;
  recipient: string;
  status: DocStatus;
  revision_no: number;
  updated_at: string;
  submitter: { full_name: string } | null;
  division: { name: string } | null;
};

export default async function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  const ctx = await requirePermission("documents:read_all", "documents:read_division", "documents:create");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in STATUS_META ? (sp.status as DocStatus) : null;

  let q = ctx.supabase
    .from("documents")
    .select("id,title,category,recipient,status,revision_no,updated_at,submitter:profiles!submitted_by(full_name),division:divisions(name)")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const catLabel = (v: string) => CATEGORIES.find((c) => c.value === v)?.label ?? v;

  return (
    <>
      <PageHeader
        eyebrow="Administration & Compliance"
        title="Persuratan Birokrasi"
        description="Pantau posisi setiap dokumen operasional dalam alur Draft → Diajukan → Direview → Disetujui."
        actions={
          ctx.can("documents:create") ? (
            <Link href="/documents/new" className={cx(btn.base, btn.primary)}>
              + Ajukan surat baru
            </Link>
          ) : null
        }
      />

      <nav aria-label="Filter status" className="mb-5 flex flex-wrap gap-2">
        {[{ k: null, l: "Semua" }, ...Object.entries(STATUS_META).map(([k, m]) => ({ k, l: m.label }))].map(
          ({ k, l }) => (
            <Link
              key={l}
              href={k ? `/documents?status=${k}` : "/documents"}
              aria-current={status === k ? "true" : undefined}
              className={cx(
                "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all",
                status === k
                  ? "border-petrol bg-petrol text-white shadow-2xs"
                  : "border-line bg-card text-ink-soft hover:border-line-strong hover:text-ink",
              )}
            >
              {l}
            </Link>
          ),
        )}
      </nav>

      <Panel className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="p-9 text-center text-sm text-ink-soft">
            Belum ada surat{status ? ` berstatus “${STATUS_META[status].label}”` : ""}.
          </p>
        ) : (
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-line bg-paper/60 text-left text-xs font-semibold tracking-wider text-ink-soft uppercase">
                <th className="px-5 py-3">Perihal</th>
                <th className="px-4 py-3">Pengaju</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Diperbarui</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {rows.map((d) => (
                <tr key={d.id} className="transition-colors hover:bg-paper/50">
                  <td className="px-5 py-3.5">
                    <Link
                      href={`/documents/${d.id}`}
                      className="font-semibold text-ink underline-offset-4 hover:text-petrol hover:underline"
                    >
                      {d.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {catLabel(d.category)} · kepada {d.recipient}
                      {d.revision_no ? ` · revisi ke-${d.revision_no}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm font-medium text-ink">{d.submitter?.full_name ?? "—"}</p>
                    <p className="text-xs text-ink-soft">{d.division?.name ?? "—"}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="tabular px-5 py-3.5 text-right text-xs text-ink-soft">{fmtDate(d.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </>
  );
}
