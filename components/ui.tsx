import type { ReactNode } from "react";
import { STATUS_META, type DocStatus } from "@/lib/documents/shared";

export const btn = {
  base: "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold tracking-[-0.005em] transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
  primary: "bg-petrol text-white shadow-xs hover:bg-petrol-deep active:scale-[0.99]",
  secondary: "border border-line bg-card text-ink shadow-2xs hover:border-line-strong hover:bg-paper/70 active:scale-[0.99]",
  danger: "bg-signal text-white shadow-xs hover:bg-[#a82020] active:scale-[0.99]",
  ghost: "text-ink-soft hover:bg-paper hover:text-ink",
};

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export const inputCls =
  "w-full rounded-lg border border-line bg-card px-3.5 py-2 text-[15px] text-ink shadow-2xs placeholder:text-ink-soft/55 transition-colors hover:border-line-strong focus:border-petrol focus:outline-none aria-[invalid=true]:border-signal";

export function Field({
  label,
  error,
  hint,
  children,
  htmlFor,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-ink-soft">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-signal">
          {error}
        </p>
      )}
    </div>
  );
}

const TONES = {
  neutral: { pill: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200/80", dot: "bg-slate-400" },
  info: { pill: "bg-petrol-wash text-petrol-deep ring-1 ring-inset ring-petrol/20", dot: "bg-petrol" },
  warn: { pill: "bg-amber-wash text-amber ring-1 ring-inset ring-amber/20", dot: "bg-amber-500" },
  ok: { pill: "bg-ok-wash text-ok ring-1 ring-inset ring-ok/20", dot: "bg-ok" },
  bad: { pill: "bg-signal-wash text-signal ring-1 ring-inset ring-signal/20", dot: "bg-signal" },
};

export function Badge({
  tone = "neutral",
  dot = false,
  children,
}: {
  tone?: keyof typeof TONES;
  dot?: boolean;
  children: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", t.pill)}>
      {dot && <span className={cx("size-1.5 rounded-full", t.dot)} aria-hidden />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: DocStatus }) {
  const m = STATUS_META[status];
  return (
    <Badge tone={m.tone} dot>
      {m.label}
    </Badge>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 border-b border-line/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[11px] font-bold tracking-[0.08em] text-petrol uppercase">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("surface-card rounded-xl", className)}>{children}</section>;
}
