import Link from "next/link";
import { requirePermission } from "@/lib/auth/dal";
import { getDashboard } from "@/lib/dashboard";
import { btn, cx, PageHeader } from "@/components/ui";
import { DashboardView } from "./dashboard-view";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const ctx = await requirePermission("dashboard:view_all", "dashboard:view_division");
  const r = await getDashboard(ctx);
  if ("error" in r) throw new Error(r.error.message);

  const canExportLpj = ctx.can("lpj:read", "lpj:export");
  const canSeeDirectives = ctx.can("directives:read", "directives:create", "directives:resolve");

  const directivesRes = canSeeDirectives
    ? await ctx.supabase
        .from("strategic_directives")
        .select("id,title,content,priority,status,created_at")
        .neq("status", "resolved")
        .order("created_at", { ascending: false })
        .limit(4)
    : { data: [] };

  const scopeText =
    r.data.scope === "all"
      ? "Track event readiness and see where teams need support across all divisions."
      : "Track division readiness, task progress, and urgent blockers in real time.";

  return (
    <>
      <PageHeader
        eyebrow="Event Operations"
        title="IPMS Dashboard"
        description={scopeText}
        actions={
          canExportLpj ? (
            <Link href="/laporan-lpj" className={cx(btn.base, btn.primary)}>
              <svg className="size-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
                <path d="M10 3v10m0 0l-3.5-3.5M10 13l3.5-3.5M4 16.5h12" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Export LPJ Report</span>
            </Link>
          ) : null
        }
      />
      <DashboardView initial={r.data} initialDirectives={directivesRes.data ?? []} />
    </>
  );
}
