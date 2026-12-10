# CENTRA (`mptfinalproject`) — Sprint 3 Final Deliverable

Paket ini berisi seluruh sisa modul Sprint 3 yang siap diintegrasikan ke dalam struktur `src/` Next.js App Router:

- `src/types/sprint3.ts` — Definisi TypeScript untuk Task, Comment, Milestone, dan LPJ.
- `src/lib/rbac.ts` — Matriks izin RBAC (`calendar:manage`, `lpj:export`, `tasks:block`) & parser `@mention`.
- `src/lib/supabase/server.ts` — Helper Supabase SSR & konteks profil terautentikasi.
- `src/app/api/tasks/*` — REST API Route Handlers untuk CRUD tugas, eskalasi blocker, dan komentar `@mention`.
- `src/app/(app)/tasks/page.tsx` — Antarmuka Kanban Board, List View, Modal Blocker, dan Drawer Diskusi.
- `src/app/api/calendar/*` — REST API Route Handlers untuk manajemen `event_milestones` & sinkronisasi deadline.
- `src/app/(app)/calendar/page.tsx` — Antarmuka Kalender Event, Milestone Critical Path, dan Tenggat Tugas.
- `src/app/api/lpj/export/route.ts` — Endpoint kompilasi KPI & generator unduhan LPJ (`.md` & `.csv`).
- `src/app/(app)/laporan-lpj/page.tsx` — Antarmuka pratinjau KPI LPJ dan ekspor laporan.
- `supabase/migrations/0008_sprint3_calendar_lpj_rbac.sql` — Skema tabel `event_milestones`, RLS policies, dan kolom pendukung.
- `docs/SPRINT_3_DOCUMENTATION.md` — Dokumentasi teknis lengkap Sprint 3, spesifikasi API, dan matriks RBAC.
