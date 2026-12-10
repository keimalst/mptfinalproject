# Dokumentasi Teknis & Laporan Penyelesaian Sprint 3 — CENTRA (`mptfinalproject`)

## 1. Ringkasan Eksekutif Sprint 3
Sprint 3 menuntaskan seluruh modul operasional inti pada sistem **CENTRA (Integrated Committee & Event Management System)** berbasis **Next.js 15 (App Router)**, **TypeScript**, dan **Supabase (PostgreSQL + RLS)**:
1. **Modul Manajemen Tugas & Eskalasi Hambatan (`tasks`)**: Kanban Board 5 kolom (`todo`, `in_progress`, `review`, `blocked`, `done`), List View, modal wajib `blocker_reason` saat status berubah ke `blocked`, serta panel komentar dengan parsing otomatis `@mention` yang tercatat di `audit_logs`.
2. **Modul Kalender Event & Milestone (`calendar`)**: Integrasi jadwal `event_milestones` (Rapat Pleno, Deadline Krusial, Hari-H, Evaluasi) dengan tenggat waktu tugas (`tasks.due_date`), dilengkapi penanda *Critical Path*.
3. **Modul Kompilasi & Ekspor LPJ (`laporan-lpj`)**: Agregasi KPI real-time (total tugas, rasio penyelesaian, story points, daftar hambatan, log milestone, dan tindak lanjut `strategic_directives`) yang dapat diekspor langsung ke format **Markdown (`.md`)** maupun **CSV (`.csv`)**.

---

## 2. Spesifikasi API Endpoints (Next.js App Router)

| Method | Endpoint | Permission RBAC | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks` | `tasks:read` | Mengambil daftar tugas dengan filter `status`, `division_id`, `assignee_id`, dan pencarian `q`. |
| `POST` | `/api/tasks` | `tasks:create` | Membuat tugas baru dengan validasi `blocker_reason` jika status awal `blocked`. |
| `GET` | `/api/tasks/[id]` | `tasks:read` | Mengambil detail tugas beserta relasi `assignee` dan `division`. |
| `PATCH` | `/api/tasks/[id]` | `tasks:update` / `tasks:block` | Memperbarui field tugas, mencatat audit log eskalasi blocker, dan mereset `blocker_reason` saat status keluar dari `blocked`. |
| `DELETE` | `/api/tasks/[id]` | `tasks:delete` | Menghapus tugas (khusus `BPH_INTI`) dan mencatat `TASK_DELETED` di `audit_logs`. |
| `GET` | `/api/tasks/[id]/comments` | `tasks:read` | Mengambil utas diskusi tugas secara kronologis. |
| `POST` | `/api/tasks/[id]/comments` | Authenticated | Menambahkan komentar, mengekstrak `@mention`, dan memicu log `TASK_MENTION_TRIGGERED`. |
| `GET` | `/api/calendar` | `calendar:read` | Mengambil daftar `event_milestones` dan `task_deadlines`. |
| `POST` | `/api/calendar` | `calendar:manage` | Menambahkan milestone baru (`BPH_INTI`, `KADIV`). |
| `PATCH` | `/api/calendar/[id]` | `calendar:manage` | Memperbarui detail milestone event. |
| `DELETE` | `/api/calendar/[id]` | `calendar:manage` | Menghapus milestone event dan mencatat audit log. |
| `GET` | `/api/lpj/export` | `lpj:read` | Mengambil ringkasan metrik KPI, `v_division_workload`, hambatan aktif, milestone, dan arahan strategis. |
| `POST` | `/api/lpj/export` | `lpj:export` | Menghasilkan dokumen unduhan LPJ dalam format `.md` atau `.csv` serta mencatat `LPJ_EXPORTED`. |

---

## 3. Matriks Otorisasi RBAC Sprint 3

| Role | `tasks:read/update/block` | `tasks:delete` | `calendar:read` | `calendar:manage` | `lpj:read` | `lpj:export` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **PEMBINA** | Read Only | ❌ | ✅ | ❌ | ✅ | ✅ |
| **BPH_INTI** | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **KADIV** | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ |
| **STAFF** | ✅ | ❌ | ✅ | ❌ | ✅ | ❌ |

---

## 4. Panduan Integrasi & Verifikasi Build
1. Jalankan migrasi SQL `supabase/migrations/0008_sprint3_calendar_lpj_rbac.sql` pada Supabase SQL Editor.
2. Salin seluruh direktori `src/` ke dalam repository `mptfinalproject`.
3. Jalankan `npm run build` / `next lint` untuk memastikan tidak ada *type error* sebelum melakukan `git push origin main` ke Vercel.
