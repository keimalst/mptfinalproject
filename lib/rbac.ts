export const ROLE_CODES = ["admin", "pembina", "ketua", "kadiv", "staff"] as const;
export type RoleCode = (typeof ROLE_CODES)[number];

export type PermissionCode =
  | "users:read" | "users:manage_roles" | "roles:manage_permissions"
  | "divisions:read" | "divisions:manage"
  | "dashboard:view_all" | "dashboard:view_division"
  | "tasks:read_all" | "tasks:read_division" | "tasks:read_own"
  | "tasks:create" | "tasks:update_all" | "tasks:update_division" | "tasks:update_own"
  | "documents:create" | "documents:read_all" | "documents:read_division"
  | "documents:review" | "documents:approve"
  | "audit:read" | "directives:create" | "directives:read" | "directives:resolve"
  | "workload:read_all" | "workload:read_division"
  | "calendar:read" | "calendar:manage"
  | "lpj:read" | "lpj:export";

type Rule = { prefix: string; any: PermissionCode[] };

/**
 * Aturan akses per route (halaman & API). Urutan penting: yang paling spesifik lebih dulu.
 * Dipakai oleh proxy.ts (403 cepat) dan navigasi sidebar (conditional rendering).
 * Penegakan sesungguhnya tetap di database (RLS) dan di tiap Route Handler.
 */
export const ROUTE_RULES: Rule[] = [
  { prefix: "/dashboard", any: ["dashboard:view_all", "dashboard:view_division"] },
  { prefix: "/api/dashboard", any: ["dashboard:view_all", "dashboard:view_division"] },
  { prefix: "/pengawasan", any: ["audit:read", "directives:read", "directives:create", "directives:resolve"] },
  { prefix: "/api/audit-logs", any: ["audit:read"] },
  { prefix: "/api/directives", any: ["directives:read", "directives:create", "directives:resolve"] },
  { prefix: "/workload", any: ["workload:read_all", "workload:read_division"] },
  { prefix: "/api/workload", any: ["workload:read_all", "workload:read_division"] },
  { prefix: "/tasks", any: ["tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create"] },
  { prefix: "/api/tasks", any: ["tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create"] },
  { prefix: "/calendar", any: ["calendar:read", "calendar:manage"] },
  { prefix: "/api/calendar", any: ["calendar:read", "calendar:manage"] },
  { prefix: "/documents/new", any: ["documents:create"] },
  { prefix: "/documents", any: ["documents:read_all", "documents:read_division", "documents:create"] },
  { prefix: "/api/documents", any: ["documents:read_all", "documents:read_division", "documents:create"] },
  { prefix: "/laporan-lpj", any: ["lpj:read", "lpj:export"] },
  { prefix: "/api/lpj", any: ["lpj:read", "lpj:export"] },
  { prefix: "/admin/users", any: ["users:manage_roles"] },
  { prefix: "/admin/roles", any: ["roles:manage_permissions"] },
];

export function matchRule(pathname: string): Rule | undefined {
  return ROUTE_RULES.find((r) => pathname === r.prefix || pathname.startsWith(r.prefix + "/"));
}

export function hasAny(perms: ReadonlySet<string> | readonly string[], needed: readonly string[]) {
  const set = perms instanceof Set ? perms : new Set(perms);
  return needed.some((p) => set.has(p));
}

export type NavItem = { href: string; label: string; any: PermissionCode[] };
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard IPMS", any: ["dashboard:view_all", "dashboard:view_division"] },
  { href: "/pengawasan", label: "Pengawasan", any: ["audit:read", "directives:read", "directives:create", "directives:resolve"] },
  { href: "/workload", label: "Beban Kerja", any: ["workload:read_all", "workload:read_division"] },
  { href: "/tasks", label: "Tugas & Sub-Event", any: ["tasks:read_all", "tasks:read_division", "tasks:read_own", "tasks:create"] },
  { href: "/calendar", label: "Kalender Event", any: ["calendar:read", "calendar:manage"] },
  { href: "/documents", label: "Persuratan", any: ["documents:read_all", "documents:read_division", "documents:create"] },
  { href: "/laporan-lpj", label: "Laporan LPJ", any: ["lpj:read", "lpj:export"] },
  { href: "/admin/users", label: "Pengguna & Role", any: ["users:manage_roles"] },
  { href: "/admin/roles", label: "Matriks Hak Akses", any: ["roles:manage_permissions"] },
  { href: "/akun", label: "Akun Saya", any: [] },
];

export function homeFor(perms: ReadonlySet<string>) {
  if (hasAny(perms, ["dashboard:view_all", "dashboard:view_division"])) return "/dashboard";
  if (hasAny(perms, ["tasks:read_own"])) return "/tasks";
  return "/akun";
}

export function extractMentionUsernames(content: string): string[] {
  const matches = content.match(/@([a-zA-Z0-9._-]+)/g);
  if (!matches) return [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}
