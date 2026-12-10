import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { requireAuth } from "@/lib/auth/dal";
import { NAV_ITEMS } from "@/lib/rbac";
import { signOut } from "@/app/login/actions";
import { SidebarNav } from "@/components/sidebar-nav";
import { Badge } from "@/components/ui";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-paper" aria-busy="true" />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: ReactNode }) {
  const { profile, can } = await requireAuth();
  const items = NAV_ITEMS.filter((i) => i.any.length === 0 || can(...i.any));
  const initials = (profile.fullName || profile.email || "U")
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-paper lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-5 border-b border-white/[0.08] bg-sidebar px-4 py-3.5 text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:gap-7 lg:border-r lg:border-b-0 lg:px-4 lg:py-6">
        <div className="flex items-center justify-between lg:justify-start lg:px-2">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-petrol text-white shadow-sm">
              <svg className="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                <polygon points="12 3 21 12 12 21 3 12 12 3" />
                <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <div>
              <span className="block font-display text-[17px] font-bold tracking-tight text-white leading-none">CENTRA</span>
              <span className="mt-1 block text-[9.5px] font-semibold tracking-[0.12em] text-[#8E8AA3] uppercase">
                University Events
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-2 lg:hidden">
            <Badge tone="info">{profile.roleName}</Badge>
            <form action={signOut}>
              <button className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#C5C1D8] hover:bg-white/10 hover:text-white">
                Keluar
              </button>
            </form>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <p className="mb-2.5 hidden px-3.5 text-[10.5px] font-bold tracking-[0.1em] text-[#6E6A85] uppercase lg:block">
            Workspace
          </p>
          <SidebarNav items={items} />
        </div>

        <div className="hidden border-t border-white/[0.08] pt-4 lg:block">
          <div className="flex items-center gap-3 rounded-xl bg-[#24213A] px-3 py-2.5 ring-1 ring-inset ring-white/[0.06]">
            <div className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-petrol/25 text-xs font-bold text-[#B39FF9]">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">{profile.fullName || profile.email}</p>
              <p className="truncate text-[11px] text-[#9893AD]">{profile.roleName}</p>
            </div>
          </div>
          <form action={signOut} className="mt-2.5 px-1">
            <button className="w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#9893AD] transition-colors hover:bg-white/[0.06] hover:text-white">
              Keluar dari sesi
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
