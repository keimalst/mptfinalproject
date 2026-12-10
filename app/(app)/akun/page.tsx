import { requireAuth } from "@/lib/auth/dal";
import { Badge, PageHeader, Panel } from "@/components/ui";

export const metadata = { title: "Akun Saya" };

export default async function AccountPage() {
  const { supabase, profile } = await requireAuth();
  const [perms, division] = await Promise.all([
    supabase.from("permissions").select("code,group_name,description").in("code", profile.permissions.length ? profile.permissions : ["-"]).order("group_name"),
    profile.divisionId ? supabase.from("divisions").select("name").eq("id", profile.divisionId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const groups = new Map<string, { code: string; description: string }[]>();
  perms.data?.forEach((p) => groups.set(p.group_name, [...(groups.get(p.group_name) ?? []), p]));

  return (
    <>
      <PageHeader eyebrow="Profile & Permissions" title="Akun Saya" description="Ringkasan identitas dan hak akses role Anda di workspace CENTRA." />
      <Panel className="mb-7 grid gap-5 p-6 sm:grid-cols-3">
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">Nama Lengkap</p>
          <p className="mt-1 text-base font-bold text-ink">{profile.fullName || "—"}</p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">Email Institusi</p>
          <p className="mt-1 break-all text-base font-bold text-ink">{profile.email}</p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">Role &amp; Divisi</p>
          <p className="mt-1 text-base font-bold text-ink">
            {profile.roleName}
            {division.data ? ` · ${division.data.name}` : ""}
          </p>
        </div>
      </Panel>

      <h2 className="mb-3.5 text-base font-bold text-ink">Matriks Hak Akses Aktif</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {[...groups].map(([group, list]) => (
          <Panel key={group} className="p-5">
            <h3 className="mb-2.5 text-xs font-bold tracking-wider text-petrol uppercase">{group}</h3>
            <ul className="space-y-2 text-sm text-ink-soft">
              {list.map((p) => (
                <li key={p.code} className="flex items-start gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-petrol" aria-hidden />
                  <span>{p.description}</span>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
        {groups.size === 0 && <Badge>Belum ada izin</Badge>}
      </div>
    </>
  );
}
