import { requirePermission } from "@/lib/auth/dal";
import { getWorkloadReport } from "@/lib/workload";
import { PageHeader } from "@/components/ui";
import { WorkloadView } from "./workload-view";

export const metadata = { title: "Visibilitas Beban Kerja & Bottleneck" };

export default async function WorkloadPage() {
  const ctx = await requirePermission("workload:read_all", "workload:read_division");
  const r = await getWorkloadReport(ctx);
  if ("error" in r && r.error) throw new Error(r.error.message);

  return (
    <>
      <PageHeader
        eyebrow="Capacity & Resource"
        title="Visibilitas Beban Kerja & Bottleneck"
        description="Pemantauan kapasitas tugas aktif per divisi dan anggota panitia secara real-time berdasarkan ambang batas CHG-02."
      />
      <WorkloadView initial={r.data} />
    </>
  );
}
