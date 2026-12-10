import { requirePermission } from "@/lib/auth/dal";
import { getDashboard } from "@/lib/dashboard";
import { PageHeader } from "@/components/ui";
import { DashboardView } from "./dashboard-view";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const ctx = await requirePermission("dashboard:view_all", "dashboard:view_division");
  const r = await getDashboard(ctx);
  if ("error" in r) throw new Error(r.error.message);
  const scopeText =
    r.data.scope === "all"
      ? "Pantau kesiapan acara, komposisi tugas, dan urgensi lintas divisi secara real-time."
      : "Pantau kesiapan acara, komposisi tugas, dan urgensi divisi Anda secara real-time.";
  return (
    <>
      <PageHeader eyebrow="Event Operations" title="Dashboard Progres IPMS" description={scopeText} />
      <DashboardView initial={r.data} />
    </>
  );
}
