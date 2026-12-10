import Link from "next/link";
import { btn, cx } from "@/components/ui";

export const metadata = { title: "Akses ditolak" };

export default function Forbidden() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-6">
      <div className="surface-card max-w-md rounded-2xl p-8 text-center">
        <p className="font-display text-5xl font-bold text-petrol">403</p>
        <h1 className="mt-3 text-xl font-bold text-ink">Role Anda tidak memiliki akses ke halaman ini</h1>
        <p className="mt-2 text-sm text-ink-soft">Hubungi Admin Sistem bila Anda merasa seharusnya memiliki izin akses.</p>
        <Link href="/" className={cx(btn.base, btn.primary, "mt-6")}>
          Kembali ke beranda
        </Link>
      </div>
    </main>
  );
}
