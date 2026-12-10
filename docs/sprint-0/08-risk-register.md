# Register Risiko Proyek CENTRA (R1–R6)

Diselaraskan dengan dokumen *Fieldwork Review & Sprint Readiness Assessment* (Kelompok 1 MPT-D).

| ID | Bagian Sprint Goal | Risiko | Kemungkinan | Dampak | Mitigasi |
|---|---|---|---|---|---|
| R1 | Analisis & Perencanaan | Kebutuhan berubah di tengah sprint | Medium | Rework dan keterlambatan deliverable | Validasi kebutuhan rutin bersama mitra Direktorat Pendidikan ITS dan manajemen perubahan terkontrol (`CHG-01` s.d. `CHG-03`). |
| R2 | Desain Sistem | Desain kurang sesuai dengan kebutuhan | Medium | Fitur tidak optimal dan revisi berulang | Review desain/demo video oleh stakeholder dan prototyping awal. |
| R3 | Pengembangan | Kompleksitas teknis tidak terantisipasi | High | Penundaan implementasi fitur | Spike teknis serta penyepakatan kontrak API sejak awal sprint. |
| R4 | Pengujian | Cakupan pengujian tidak memadai | Low | Bug lolos ke produksi dan penurunan kualitas | Perluas test case dan otomasi pengujian RLS (`supabase/tests/rls_test.sql` & `rls_test_sprint2.sql`). |
| R5 | Integrasi & Deployment | Masalah integrasi dengan layanan eksternal | Medium | Gangguan integrasi dan downtime | Pengujian integrasi Supabase Auth/Storage/Realtime lebih awal dan monitoring aktif. |
| R6 | Adopsi Pengguna | Pengguna kesulitan beradaptasi | High | Rendahnya adopsi dan efektivitas sistem | Antarmuka ringkas, pembaruan status cepat, auto-reminder tenggat, dan dokumentasi panduan pengguna. |
