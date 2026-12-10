import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk" };

const ROLES = ["Admin", "Pembina", "Ketua", "Kadiv", "Staff"];

export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-paper lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-xl bg-petrol text-white shadow-sm">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <polygon points="12 3 21 12 12 21 3 12 12 3" />
              <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <div>
            <p className="font-display text-2xl font-bold tracking-tight leading-none">CENTRA</p>
            <p className="mt-0.5 text-[10px] font-semibold tracking-[0.12em] text-[#8E8AA3] uppercase">University Events</p>
          </div>
        </div>

        <div>
          <svg viewBox="0 0 420 260" className="mb-10 w-full max-w-md" role="img" aria-label="Bagan hierarki lima role CENTRA">
            <g stroke="#3A355C" strokeWidth="1.5" fill="none">
              <path d="M210 44v30M210 74H70M210 74h140M70 74v30M350 74v30M210 74v30" />
              <path d="M70 140v34M210 140v34M350 140v34M70 174h280" />
              <path d="M210 174v30" />
            </g>
            {[
              ["Admin", 210, 28, "#6544DB"],
              ["Pembina", 70, 122, "#24213A"],
              ["Ketua", 210, 122, "#24213A"],
              ["Kadiv", 350, 122, "#24213A"],
              ["Staff", 210, 222, "#24213A"],
            ].map(([n, x, y, f]) => (
              <g key={String(n)}>
                <rect x={Number(x) - 52} y={Number(y) - 18} width="104" height="36" rx="10" fill={String(f)} stroke="#4C4575" />
                <text x={Number(x)} y={Number(y) + 5} textAnchor="middle" fill="#F4F2FC" fontSize="13.5" fontWeight="600">
                  {n}
                </text>
              </g>
            ))}
          </svg>
          <h1 className="max-w-md text-4xl font-bold leading-tight">Satu pusat kendali untuk seluruh kepanitiaan.</h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A7A3BC]">
            Hak akses jelas, progres divisi terukur lewat IPMS, dan persuratan birokrasi terlacak dari draft hingga persetujuan.
          </p>
        </div>
        <p className="text-xs font-medium tracking-wide text-[#7D7896]">{ROLES.join(" · ")}</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="surface-card w-full max-w-md rounded-2xl p-8">
          <div className="mb-6">
            <p className="font-display text-xl font-bold text-petrol lg:hidden">CENTRA</p>
            <h2 className="mt-1 text-2xl font-bold text-ink lg:mt-0">Masuk ke akun Anda</h2>
            <p className="mt-1 text-xs text-ink-soft">Gunakan kredensial yang telah didaftarkan oleh Admin Sistem.</p>
          </div>
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
