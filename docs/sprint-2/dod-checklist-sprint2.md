# Definition of Done — Verifikasi Sprint 1 & Sprint 2 (36/36 SP)

| # | Kriteria DoD | Cakupan Implementasi & Status |
|---|---|---|
| 1 | **Acceptance Criteria Terpenuhi** | Seluruh 6 User Stories (`US-01`, `US-04 [REV]`, `US-05`, `US-02`, `US-03`, `US-06`) terimplementasi lengkap. |
| 2 | **Kualitas Kode & Code Review** | TypeScript strict mode, modular DAL/API guards, bebas hardcoded secrets. |
| 3 | **Integrasi Real-time** | Route Handlers Next.js 16 terhubung ke PostgreSQL, RLS, Views (`security_invoker`), & Supabase Realtime. |
| 4 | **Keamanan Access Control** | RBAC 5 role ditegakkan berlapis di `proxy.ts`, API `guard()`, dan PostgreSQL RLS (`0002`–`0007`). |
| 5 | **Pengujian Sistem** | Skrip uji SQL otomatis `rls_test.sql` (Sprint 1) & `rls_test_sprint2.sql` (Sprint 2) tersedia di `supabase/tests/`. |
| 6 | **Responsivitas UI** | Layout responsif mobile & desktop berbasis Tailwind CSS v4 untuk seluruh halaman (`/dashboard`, `/pengawasan`, `/workload`, `/tasks`, `/documents`, `/admin/*`). |
| 7 | **Persetujuan Product Owner** | Disusun & divalidasi oleh Product Owner (Keimal Syah Tawurutubun · NRP 5026251108). |
