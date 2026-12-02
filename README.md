# CENTRA — Backend Package (`mptfinalproject_be.zip`)

Berisi seluruh artefak Backend CENTRA (Sprint 0, Sprint 1 & Sprint 2):
- **Database & Security (`supabase/`):** Migrasi lengkap `0001_core_schema.sql` s.d. `0007_tasks_collaboration.sql`, `seed.sql`, `seed_demo.sql`, serta suite pengujian RLS & State Machine (`supabase/tests/rls_test.sql`, `rls_test_sprint2.sql`, `run.sh`).
- **REST API Route Handlers (`app/api/`):**
  - `/api/roles` & `/api/roles/[code]/permissions` (`US-01`)
  - `/api/dashboard/summary` & `/api/dashboard/ipms` (`US-04 [REV]`)
  - `/api/documents`, `/api/documents/submit`, `/api/documents/[id]/status`, `/api/documents/[id]/file` (`US-05`)
  - `/api/audit-logs` & `/api/directives` (`US-02`)
  - `/api/workload/divisions` (`US-03`)
  - `/api/tasks`, `/api/tasks/[id]`, `/api/tasks/[id]/comments`, `/api/cron/reminders` (`US-06`)
- **Edge Guard & Server Helpers:** `proxy.ts`, `lib/api.ts`, `lib/documents/upload.ts`, serta shared data layer (`lib/rbac.ts`, `lib/auth/*`, `lib/dashboard.ts`, `lib/audit.ts`, `lib/workload.ts`, `lib/documents/shared.ts`, `lib/supabase/*`).
- **Dokumentasi Proyek (`docs/`):** Sprint 0, Sprint 1, dan Sprint 2.

## Cara Integrasi dengan Frontend (`mptfinalproject_fe.zip`)
1. Ekstrak `mptfinalproject_fe.zip` dan `mptfinalproject_be.zip` ke folder proyek yang sama.
2. Jalankan `pnpm install` dan salin `.env.example` menjadi `.env.local`.
3. Jalankan migrasi `0001` s.d. `0007` serta `supabase/seed.sql` pada Supabase SQL Editor.
4. Jalankan `pnpm dev` atau `pnpm build`.
