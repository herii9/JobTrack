# Rencana Implementasi JobTrack

Indeks seluruh rencana implementasi untuk aplikasi **JobTrack** (Asisten lamaran kerja pribadi untuk fresh graduate Informatika, satu pengguna tanpa login, web desktop-first responsif, antarmuka Bahasa Indonesia).

> **Aturan Kerja untuk Eksekutor:**
> - Setiap plan dikerjakan di **branch git tersendiri** (`feature/plN-nama`) yang dibuat dari `main` setelah plan prasyaratnya selesai dan di-merge.
> - Ikuti langkah berurutan dari atas ke bawah menggunakan checklist `- [ ]`, jalankan perintah verifikasi yang tertulis, dan **jangan** menambahkan fitur di luar batasan plan.
> - Gunakan sub-skill `superpowers:executing-plans` atau `superpowers:subagent-driven-development` saat mengeksekusi tiap plan.

---

## Keputusan Arsitektur yang Dikunci

Keputusan berikut menyelaraskan `docs/PRD.md` (v2), `docs/design.md`, dan stack proyek, serta berlaku untuk **semua** plan:

1. **Lingkup Produk & UI:** `docs/PRD.md` (v2) dan `docs/design.md` selaras sebagai aplikasi web pribadi **single-user tanpa login/registrasi** yang berjalan lokal (`bind` ke `127.0.0.1` / `localhost`), memiliki **6 status pipeline tetap** (`Disimpan`, `Disiapkan`, `Terkirim`, `Interview`, `Diterima`, `Ditolak`), alur **Tinjau Saran → Dokumen → Draft Gmail / Portal**, dan **tidak memiliki tombol kirim email** di seluruh aplikasi. Status `Terkirim` hanya diubah manual oleh pengguna.
2. **Stack Teknologi:**
   - **Frontend (`frontend/`):** React + Vite + TypeScript + Tailwind CSS v3 (`tailwind.config.js` sesuai `docs/design.md` Bagian 11.1) + `@fontsource/inter` + `@fortawesome/fontawesome-free` + React Router v6 + Vitest + React Testing Library.
   - **Shared Renderer (`shared/document-renderer/`):** Paket TypeScript murni (`@jobtrack/document-renderer`) yang dipakai bersama oleh Pratinjau Frontend dan Generator PDF Backend agar tampilan 100% identik serta PDF tetap **ramah ATS** (satu kolom, teks vektor dapat diseleksi).
   - **Backend (`backend/`):** Node.js (ESM) + Express (bind `127.0.0.1`) + TypeScript + Prisma + MySQL + Zod + Multer + client AI vision+teks yang model & base URL-nya dapat diganti lewat `.env` + Puppeteer (HTML ke PDF) + `googleapis` (scope `gmail.compose` saja) + Vitest + Supertest.
3. **Kejujuran Dokumen & Persetujuan Saran (PRD Bagian 2 & 6.4):**
   - Profil master adalah **satu-satunya sumber fakta** untuk CV dan Cover Letter (`0` skill atau pengalaman karangan).
   - **Tidak ada perubahan yang diterapkan tanpa persetujuan** (hanya item `APPROVED` dan `EDITED` yang masuk dokumen; `PENDING` dan `REJECTED` dikecualikan).
   - **Skill yang kurang tidak boleh ditambahkan ke CV.**
4. **Penyimpanan & Data Dummy:**
   - File screenshot disimpan lokal di `backend/uploads/screenshots/`; file PDF disimpan lokal di `backend/storage/pdfs/`.
   - Data contoh pada `docs/design.md` Bagian 8 (Dimas Pratama, 34 lamaran, kuota 143/200, 6 lowongan) **hanya dipakai di lapisan mock frontend** dan **tidak pernah di-seed ke database MySQL**.
5. **Pencarian Lowongan & Kuota (PRD Bagian 6.2 & 7):**
   - Mendukung filter **kata kunci, lokasi, tanggal**, dan tipe kerja; lowongan duplikat hanya tampil sekali; lowongan yang dilewati tidak muncul lagi.
   - Pencarian ke API eksternal (adapter `JSearch` / siap diganti `Careerjet`) dijalankan **manual** oleh pengguna dan hasilnya disimpan (plus cache 24 jam) untuk hemat kuota. Saat kuota habis atau API gagal, hasil tersimpan tetap tampil.
   - Batas kuota bulanan dibaca dari `.env`, sedangkan jumlah pemakaian dihitung dan disimpan di MySQL.
6. **Email & Draft Gmail (PRD Bagian 6.6, 7, & 11):**
   - Subjek dan body email mengikuti format subjek yang diminta lowongan (bila tersedia).
   - OAuth hanya meminta scope `https://www.googleapis.com/auth/gmail.compose` dan **dilarang** memanggil fungsi `send` (`messages.send` / `drafts.send`) di mana pun.
   - Lampiran PDF CV dan Cover Letter dapat dicentang/dilepas sebelum draft dibuat.
   - Bila pembuatan draft Gmail gagal atau otorisasi kedaluwarsa (~7 hari di mode Testing Google), UI menampilkan pesan hubungkan ulang beserta tombol **Salin Email** agar pengguna dapat menyalin isi email secara manual.
7. **Layar Pengaturan (disederhanakan):**
   - Preferensi (target posisi, lokasi, tipe kerja, slider skor minimum 0–100).
   - Status koneksi Gmail (Hubungkan / Putuskan).
   - Status sumber lowongan dan status AI (read-only dari `.env`, tanpa input API key dan tanpa toggle sumber).
   - Bahasa dokumen (`ID` / `EN`, tanpa pilihan gaya bahasa).

---

## Daftar Rencana, Urutan, Ketergantungan, dan Status

### Fase 1 — Frontend (Semua Layar & Kondisi Khusus dengan Data Dummy via 1 Lapisan Service)

| No | File Rencana | Branch Git | Ruang Lingkup | Prasyarat | Status |
|---|---|---|---|---|---|
| 1 | [pl1-setup-layout-komponen.md](./pl1-setup-layout-komponen.md) | `feature/pl1-setup-layout-komponen` | Init Vite + React + TS + Tailwind v3 + Inter + FA6 + Router + AppShell + 7 komponen UI dasar | — | Selesai |
| 2 | [pl2-kontrak-service-dummy.md](./pl2-kontrak-service-dummy.md) | `feature/pl2-kontrak-service-dummy` | Tipe domain TS, 1 kontrak `JobTrackService`, data dummy `design.md` Bagian 8, `MockJobTrackService` stateful + unit test | `pl1` | Belum dimulai |
| 3 | [pl3-fe-dashboard-cari-lowongan.md](./pl3-fe-dashboard-cari-lowongan.md) | `feature/pl3-fe-dashboard-cari-lowongan` | Layar Dashboard, Dashboard Kosong, Cari Lowongan, Cari Lowongan Kuota Habis, Panel Detail Lowongan | `pl2` | Belum dimulai |
| 4 | [pl4-fe-screenshot.md](./pl4-fe-screenshot.md) | `feature/pl4-fe-screenshot` | Layar Tambah dari Screenshot, kondisi Memproses (skeleton + langkah AI), kondisi Gagal Baca, form ekstraksi + keyakinan AI | `pl2` | Belum dimulai |
| 5 | [pl5-fe-tinjau-saran.md](./pl5-fe-tinjau-saran.md) | `feature/pl5-fe-tinjau-saran` | Layar Tinjau Saran (Stepper 5 langkah email/portal, skill cocok/kurang, Setuju/Edit/Tolak, progres keputusan, highlight sidebar asal) | `pl2` | Belum dimulai |
| 6 | [pl6-shared-renderer-fe-dokumen.md](./pl6-shared-renderer-fe-dokumen.md) | `feature/pl6-shared-renderer-fe-dokumen` | Paket `@jobtrack/document-renderer` (ATS single-column) + Layar Dokumen (editor toolbar Markdown, pratinjau, varian Email & Portal, checkbox lampiran, Gmail Belum Terhubung) | `pl5` | Belum dimulai |
| 7 | [pl7-fe-tracker.md](./pl7-fe-tracker.md) | `feature/pl7-fe-tracker` | Layar Tracker (Papan Kanban 6 kolom, Tampilan Tabel, toggle Papan/Tabel, Panel Detail Tracker) | `pl2` | Belum dimulai |
| 8 | [pl8-fe-profil-pengaturan.md](./pl8-fe-profil-pengaturan.md) | `feature/pl8-fe-profil-pengaturan` | Layar Profil (edit per bagian) + Layar Pengaturan (disederhanakan) + audit checklist `design.md` Bagian 12 | `pl3`, `pl4`, `pl6`, `pl7` | Belum dimulai |

### Fase 2 — Backend (Database, API, dan Integrasi ke Frontend per Fitur)

| No | File Rencana | Branch Git | Ruang Lingkup | Prasyarat | Status |
|---|---|---|---|---|---|
| 9 | [pl9-be-fondasi-database.md](./pl9-be-fondasi-database.md) | `feature/pl9-be-fondasi-database` | Init Express + TS + Prisma + MySQL (skema lengkap tanpa seed dummy), error handler, `/api/health`, `httpClient` & `hybridJobTrackService` di frontend | `pl8` | Belum dimulai |
| 10 | [pl10-be-profil-pengaturan.md](./pl10-be-profil-pengaturan.md) | `feature/pl10-be-profil-pengaturan` | Fitur #1: API Profil (identitas + CRUD pendidikan, skill, pengalaman, proyek) & Pengaturan + sambungkan ke frontend | `pl9` | Belum dimulai |
| 11 | [pl11-be-lowongan-tracker.md](./pl11-be-lowongan-tracker.md) | `feature/pl11-be-lowongan-tracker` | Fitur #2: API Dashboard, Lowongan (list/detail/create/save/skip), & Tracker (list/update status & catatan/delete) + sambungkan ke frontend | `pl10` | Belum dimulai |
| 12 | [pl12-be-screenshot.md](./pl12-be-screenshot.md) | `feature/pl12-be-screenshot` | Fitur #3: Upload multi-screenshot (Multer lokal), ekstraksi AI Vision + skor keyakinan + galat baca, konfirmasi jadi lowongan + sambungkan ke frontend | `pl11` | Belum dimulai |
| 13 | [pl13-be-saran-ai.md](./pl13-be-saran-ai.md) | `feature/pl13-be-saran-ai` | Fitur #4: Analisis kecocokan & saran AI (CV & CL), simpan keputusan Setuju/Edit/Tolak, generate & edit dokumen awal + sambungkan ke frontend | `pl12` | Belum dimulai |
| 14 | [pl14-be-pdf.md](./pl14-be-pdf.md) | `feature/pl14-be-pdf` | Fitur #5: Generate & unduh PDF ATS-friendly via Puppeteer + `@jobtrack/document-renderer`, simpan di `backend/storage/pdfs/` + sambungkan ke frontend | `pl13` | Belum dimulai |
| 15 | [pl15-be-draft-gmail.md](./pl15-be-draft-gmail.md) | `feature/pl15-be-draft-gmail` | Fitur #6: OAuth Gmail (`gmail.compose` saja, token lokal terenkripsi + tangani kedaluwarsa Testing 7 hari), buat Draft Gmail + lampiran CV/CL opsional + fallback salin email + sambungkan ke frontend | `pl14` | Belum dimulai |
| 16 | [pl16-be-pencarian-lowongan.md](./pl16-be-pencarian-lowongan.md) | `feature/pl16-be-pencarian-lowongan` | Fitur #7: Adapter pencarian lowongan (JSearch / siap Careerjet), filter tanggal, deduplikasi, pencarian manual + cache 24 jam + kuota DB, cutover 100% real API + verifikasi E2E | `pl15` | Belum dimulai |

---

## Peta Ketergantungan

```mermaid
flowchart TD
    PL1[pl1 Setup & Layout] --> PL2[pl2 Service Layer & Dummy]
    PL2 --> PL3[pl3 Dashboard & Cari Lowongan]
    PL2 --> PL4[pl4 Screenshot]
    PL2 --> PL5[pl5 Tinjau Saran]
    PL5 --> PL6[pl6 Shared Renderer & Dokumen]
    PL2 --> PL7[pl7 Tracker]
    PL3 --> PL8[pl8 Profil & Pengaturan]
    PL4 --> PL8
    PL6 --> PL8
    PL7 --> PL8
    PL8 --> PL9[pl9 Backend Fondasi & MySQL]
    PL9 --> PL10[pl10 BE Profil & Pengaturan]
    PL10 --> PL11[pl11 BE Lowongan & Tracker]
    PL11 --> PL12[pl12 BE Screenshot]
    PL12 --> PL13[pl13 BE Saran AI]
    PL13 --> PL14[pl14 BE PDF]
    PL14 --> PL15[pl15 BE Draft Gmail]
    PL15 --> PL16[pl16 BE Pencarian Lowongan & Cutover]
```

## Konvensi Status di Tabel

Perbarui kolom **Status** pada tabel di atas saat eksekusi:
- `Belum dimulai`
- `Sedang dikerjakan`
- `Selesai`
