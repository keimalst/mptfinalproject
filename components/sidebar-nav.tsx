"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

function NavIcon({ href }: { href: string }) {
  const cls = "size-4 shrink-0";
  if (href.startsWith("/dashboard"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <rect x="3" y="3" width="6" height="6" rx="1.5" />
        <rect x="11" y="3" width="6" height="4" rx="1.5" />
        <rect x="11" y="9" width="6" height="8" rx="1.5" />
        <rect x="3" y="11" width="6" height="6" rx="1.5" />
      </svg>
    );
  if (href.startsWith("/pengawasan"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <path d="M10 3l6 2.5v4.5c0 4-2.5 6.5-6 7.5-3.5-1-6-3.5-6-7.5V5.5L10 3z" />
        <path d="M7.5 10l1.8 1.8L13 8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (href.startsWith("/workload"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <path d="M4 16V9M10 16V4M16 16v-5" strokeLinecap="round" />
      </svg>
    );
  if (href.startsWith("/tasks"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <rect x="3.5" y="3.5" width="13" height="13" rx="2.5" />
        <path d="M7 10l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  if (href.startsWith("/calendar"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
        <path d="M3 8.5h14M7 2.5v3M13 2.5v3" strokeLinecap="round" />
      </svg>
    );
  if (href.startsWith("/documents"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <path d="M6 3h5.5L15 6.5V17H6a1.5 1.5 0 01-1.5-1.5v-11A1.5 1.5 0 016 3z" />
        <path d="M11 3v4h4M7.5 10.5h5M7.5 13.5h3.5" strokeLinecap="round" />
      </svg>
    );
  if (href.startsWith("/laporan-lpj"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <path d="M5 3.5h10v13H5z" rx="1.5" />
        <path d="M8 7.5h4M8 10.5h4M8 13.5h2.5" strokeLinecap="round" />
      </svg>
    );
  if (href.startsWith("/admin/users"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <circle cx="8" cy="7" r="2.5" />
        <path d="M3.5 15.5c0-2.2 2-3.5 4.5-3.5s4.5 1.3 4.5 3.5" strokeLinecap="round" />
        <path d="M14 8v4M12 10h4" strokeLinecap="round" />
      </svg>
    );
  if (href.startsWith("/admin/roles"))
    return (
      <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
        <rect x="4" y="9" width="12" height="8" rx="2" />
        <path d="M7 9V6.5a3 3 0 016 0V9" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="10" cy="7" r="3" />
      <path d="M4.5 16.5c0-2.5 2.5-4 5.5-4s5.5 1.5 5.5 4" strokeLinecap="round" />
    </svg>
  );
}

export function SidebarNav({ items }: { items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigasi utama" className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map((i) => {
        const active = pathname === i.href || pathname.startsWith(i.href + "/");
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "group flex items-center justify-between gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-all duration-150",
              active
                ? "bg-[#2C2847] text-white shadow-xs ring-1 ring-inset ring-white/10"
                : "text-[#A7A3BC] hover:bg-white/[0.05] hover:text-white",
            )}
          >
            <span className="flex items-center gap-2.5">
              <span className={cx(active ? "text-[#9A82F5]" : "text-[#8B86A3] group-hover:text-white")}>
                <NavIcon href={i.href} />
              </span>
              <span>{i.label}</span>
            </span>
            {active && <span className="hidden size-1.5 rounded-full bg-[#9A82F5] lg:block" aria-hidden />}
          </Link>
        );
      })}
    </nav>
  );
}
