# PL1 — Setup Proyek Frontend, Layout Shell, dan Komponen UI Dasar

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Branch Git:** `feature/pl1-setup-layout-komponen`
**Goal:** Menyiapkan proyek frontend `frontend/` (React + Vite + TypeScript + Tailwind CSS v3 + Inter + Font Awesome 6 + React Router + Vitest) lengkap dengan kerangka halaman `AppShell` dan 7 komponen UI dasar sesuai design token JobTrack.
**Architecture:** Proyek web SPA terstruktur per tanggung jawab (`components/ui/`, `components/layout/`, `pages/`). Semua warna, tipografi, spasi, dan status mengikuti `docs/design.md` secara ketat tanpa CDN eksternal.
**Tech Stack:** React 18, Vite 5, TypeScript 5, Tailwind CSS 3.4, `@fontsource/inter`, `@fortawesome/fontawesome-free`, `react-router-dom` 6, Vitest, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`.
**Spec:** `docs/design.md` (Bagian 1, 2, 3, 4.1, 4.4–4.8, 4.13, 4.14, 6, 10, 11.1, 11.3), `docs/PRD.md` (Bagian 1, 4, 8).

---

## Tujuan dan Batasan

### Tujuan
1. Menginisialisasi proyek Vite + React + TypeScript di direktori `frontend/`.
2. Mengonfigurasi Tailwind CSS v3 dengan token warna `brand` dan font `Inter` yang dipasang lewat npm (bukan CDN).
3. Memasang Font Awesome 6 lewat npm (`@fortawesome/fontawesome-free`).
4. Membangun kerangka halaman `AppShell` (Sidebar 240px desktop + Topbar mobile 56px + drawer menu responsif) dengan urutan 6 menu tetap.
5. Membangun 7 komponen UI dasar yang dipakai ulang di seluruh layar: `Button`, `StatusPill`, `MatchScoreBar`, `Banner`, `EmptyState`, `SlideOverPanel`, dan `Stepper`.
6. Menyiapkan routing React Router untuk seluruh 8 rute halaman dengan halaman placeholder sementara.

### Batasan (Apa yang TIDAK dikerjakan di plan ini)
- **TIDAK** membuat tipe domain bisnis penuh atau data dummy (`pl2`).
- **TIDAK** mengimplementasikan isi halaman Dashboard, Cari Lowongan, Screenshot, Tinjau Saran, Dokumen, Tracker, Profil, atau Pengaturan (`pl3`–`pl8`).
- **TIDAK** membuat folder `backend/` atau `shared/` (`pl6`, `pl9`).
- **TIDAK** menggunakan CDN untuk Tailwind, Google Fonts, atau Font Awesome.
- **TIDAK** menambahkan gradien, ilustrasi, `alert()`, `confirm()`, atau `prompt()`.

---

## Prasyarat
- Repository `JobTrack` sudah terinisialisasi dengan branch `main` bersih.
- Node.js >= 20 dan npm >= 10 terpasang di mesin lokal.

---

## Global Constraints
- Bahasa antarmuka seluruhnya **Bahasa Indonesia**.
- Hanya satu warna aksen brand: `brand` `#1E3A8A`, `brand-hover` `#1E40AF`, `brand-soft` `#EEF2FF`, `brand-line` `#C7D2FE`.
- Latar halaman `bg-slate-50`, permukaan `bg-white`, border 1px `border-slate-200`, radius `rounded-lg` (8px) untuk kartu/input/tombol dan `rounded-md` (6px) untuk chip/pill/tombol kecil.
- Warna 6 status aplikasi tetap di semua layar (Disimpan=slate, Disiapkan=amber, Terkirim=sky, Interview=violet, Diterima=emerald, Ditolak=rose) dan selalu disertai teks/dot.
- Target sentuh minimal `h-9` (36px) untuk tombol kecil dan `h-10` (40px) untuk tombol utama. Tombol ikon wajib memiliki `aria-label`.
- Tidak ada scroll horizontal pada viewport mobile maupun desktop.

## Review Focus
1. **Menu mobile drawer + tombol Esc:** Menekan `Escape` atau klik backdrop harus menutup drawer mobile dan `SlideOverPanel`.
2. **Aksesibilitas tombol ikon:** Tombol tutup panel dan tombol menu mobile wajib memiliki `aria-label` Bahasa Indonesia agar lulus pembaca layar.
3. **Skor kecocokan batas tepi (0, 59, 60, 79, 80, 100):** Warna `MatchScoreBar` harus tepat pada batas 0–59 (`slate`), 60–79 (`amber`), 80–100 (`emerald`), dan nilai di luar 0–100 harus di-clamp ke `[0, 100]`.
4. **Stepper jalur email vs portal:** Jalur `email` menampilkan langkah 4 `"Draft Gmail"`; jalur `portal` menampilkan `"Lamar di Portal"`.
5. **Highlight menu asal di sidebar:** `AppShell` mendukung prop `activeNavOverride` agar halaman Tinjau Saran dan Dokumen dapat menyorot `Cari Lowongan` atau `Tambah dari Screenshot`.

---

## File yang Dibuat atau Diubah

- Create: `frontend/package.json` — Konfigurasi dependensi dan script npm frontend.
- Create: `frontend/tsconfig.json` — Konfigurasi TypeScript strict.
- Create: `frontend/tsconfig.node.json` — Konfigurasi TypeScript untuk file Vite config.
- Create: `frontend/vite.config.ts` — Konfigurasi Vite + Vitest (`jsdom`).
- Create: `frontend/tailwind.config.js` — Token tema Tailwind v3 sesuai `docs/design.md` 11.1.
- Create: `frontend/postcss.config.js` — Plugin Tailwind + Autoprefixer.
- Create: `frontend/index.html` — Dokumen HTML `lang="id"` tanpa link CDN.
- Create: `frontend/src/index.css` — Import `@fontsource/inter`, `@fortawesome/fontawesome-free`, dan direktif Tailwind.
- Create: `frontend/src/test/setup.ts` — Setup `@testing-library/jest-dom` untuk Vitest.
- Create: `frontend/src/constants/status.ts` — Definisi label, warna pill, dan dot 6 status aplikasi serta helper warna skor kecocokan.
- Create: `frontend/src/components/ui/Button.tsx` — Komponen tombol (`primary`, `secondary`, `ghost`, `destructive`, ukuran `md`/`sm`, ikon kiri, disabled).
- Create: `frontend/src/components/ui/StatusPill.tsx` — Pill status 6 tahap dengan dot warna + teks.
- Create: `frontend/src/components/ui/MatchScoreBar.tsx` — Tampilan skor kecocokan 0–100 + bar progres 6px.
- Create: `frontend/src/components/ui/Banner.tsx` — Banner `error`, `warning`, dan `info` dengan judul, deskripsi 1 kalimat, dan slot maksimal 2 aksi.
- Create: `frontend/src/components/ui/EmptyState.tsx` — Kartu kondisi kosong (ikon lingkaran `brand-soft`, judul, 1 kalimat, slot aksi).
- Create: `frontend/src/components/ui/SlideOverPanel.tsx` — Panel samping kanan maks 480px (penuh mobile), tutup dengan tombol X / backdrop / `Esc`, footer menempel bawah.
- Create: `frontend/src/components/ui/Stepper.tsx` — Indikator 5 langkah untuk jalur `email` dan `portal`.
- Create: `frontend/src/components/layout/AppShell.tsx` — Kerangka halaman (Sidebar 240px + Topbar mobile 56px + Drawer + main `max-w-[1200px] mx-auto`).
- Create: `frontend/src/pages/PlaceholderPage.tsx` — Halaman sementara untuk rute sebelum layar asli dibangun di `pl3`–`pl8`.
- Create: `frontend/src/App.tsx` — Router 8 rute utama.
- Create: `frontend/src/main.tsx` — Entry point React.
- Create: `frontend/src/components/ui/__tests__/uiComponents.test.tsx` — Unit test 7 komponen UI dasar & kasus Review Focus.
- Create: `frontend/src/components/layout/__tests__/AppShell.test.tsx` — Unit test menu sidebar, activeNavOverride, dan drawer mobile.

---

## Bentuk Data dan Kontrak UI

```ts
// frontend/src/constants/status.ts
export type ApplicationStatus =
  | 'DISIMPAN'
  | 'DISIAPKAN'
  | 'TERKIRIM'
  | 'INTERVIEW'
  | 'DITERIMA'
  | 'DITOLAK';

export type NavKey =
  | 'dashboard'
  | 'cari'
  | 'screenshot'
  | 'tracker'
  | 'profil'
  | 'pengaturan';

export interface StatusMeta {
  value: ApplicationStatus;
  label: string;
  pillBg: string;
  pillText: string;
  dotClass: string;
}
```

Urutan tetap `NAV_ITEMS` pada Sidebar (`docs/design.md` 3.2):
1. `dashboard` → `"Dashboard"` — path `/` — ikon `fa-solid fa-table-cells-large`
2. `cari` → `"Cari Lowongan"` — path `/cari` — ikon `fa-solid fa-magnifying-glass`
3. `screenshot` → `"Tambah dari Screenshot"` — path `/screenshot` — ikon `fa-solid fa-image`
4. `tracker` → `"Tracker"` — path `/tracker` — ikon `fa-solid fa-columns`
5. `profil` → `"Profil"` — path `/profil` — ikon `fa-solid fa-user`
6. `pengaturan` → `"Pengaturan"` — path `/pengaturan` — ikon `fa-solid fa-gear`

Pemetaan Rute di `frontend/src/App.tsx`:
- `/` → Dashboard
- `/cari` → Cari Lowongan
- `/screenshot` → Tambah dari Screenshot
- `/lowongan/:jobId/saran` → Tinjau Saran
- `/lowongan/:jobId/dokumen` → Dokumen
- `/tracker` → Tracker
- `/profil` → Profil
- `/pengaturan` → Pengaturan

---

## Acuan PRD dan `design.md`
- `docs/design.md` Bagian 1 (Prinsip Desain), Bagian 2 (Warna, Tipografi, Bentuk & Spasi, Ikon), Bagian 3 (Layout, Sidebar, Topbar Mobile, Breakpoint), Bagian 4.1 (Tombol), 4.4 (Chip & Pill), 4.6 (Banner), 4.7 (Stepper), 4.8 (Progres), 4.13 (Kondisi Kosong), 4.14 (Panel Samping), Bagian 6 (Ikon Status), Bagian 10 (Aksesibilitas), Bagian 11.1 & 11.3 (Konfigurasi Tema & Aplikasi React).
- `docs/PRD.md` Bagian 1 (Overview), Bagian 4 (Scope MVP & Di luar scope), Bagian 8 (Arsitektur: React + Vite).

---

## Langkah Pengerjaan

### Task 1: Buat Branch & Inisialisasi Proyek Frontend

- [x] **Step 1: Buat branch git untuk plan ini**
  Jalankan:
  ```powershell
  git checkout main
  git checkout -b feature/pl1-setup-layout-komponen
  ```
  Expected: Berada di branch `feature/pl1-setup-layout-komponen`.

- [x] **Step 2: Buat `frontend/package.json` dan pasang dependensi**
  Buat `frontend/package.json` dengan:
  - `dependencies`: `react@^18.3.1`, `react-dom@^18.3.1`, `react-router-dom@^6.28.0`, `@fontsource/inter@^5.1.0`, `@fortawesome/fontawesome-free@^6.5.2`
  - `devDependencies`: `vite@^5.4.11`, `@vitejs/plugin-react@^4.3.4`, `typescript@^5.6.3`, `@types/react@^18.3.12`, `@types/react-dom@^18.3.1`, `tailwindcss@^3.4.15`, `postcss@^8.4.49`, `autoprefixer@^10.4.20`, `vitest@^2.1.8`, `@testing-library/react@^16.1.0`, `@testing-library/jest-dom@^6.6.3`, `@testing-library/user-event@^14.5.2`, `jsdom@^25.0.1`
  - `scripts`: `"dev": "vite"`, `"build": "tsc -b && vite build"`, `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`
  Jalankan dari `frontend/`:
  ```powershell
  npm install
  ```
  Expected: Exit code 0, `frontend/node_modules/` terbentuk tanpa error peer dependency.

- [x] **Step 3: Buat konfigurasi TypeScript, Vite, PostCSS, dan Tailwind CSS v3**
  - `frontend/tsconfig.json`: `strict: true`, `jsx: "react-jsx"`, `moduleResolution: "bundler"`, `types: ["vitest/globals", "@testing-library/jest-dom"]`, include `["src"]`.
  - `frontend/tsconfig.node.json`: untuk `vite.config.ts`.
  - `frontend/vite.config.ts`: plugin `react()`, konfigurasi `test: { environment: 'jsdom', globals: true, setupFiles: './src/test/setup.ts' }`.
  - `frontend/postcss.config.js`: `tailwindcss` dan `autoprefixer`.
  - `frontend/tailwind.config.js`: persis mengikuti `docs/design.md` 11.1 (`content: ['./index.html', './src/**/*.{ts,tsx}']`, `fontFamily: { sans: ['Inter', 'sans-serif'] }`, `colors.brand` = `#1E3A8A` / `#1E40AF` / `#EEF2FF` / `#C7D2FE`).

- [x] **Step 4: Buat `frontend/index.html`, `frontend/src/index.css`, dan `frontend/src/test/setup.ts`**
  - `frontend/index.html`: `<html lang="id">`, `<title>JobTrack — Asisten Lamaran Kerja</title>`, `<body class="bg-slate-50 text-slate-900 font-sans antialiased">`, tanpa tag `<link>` CDN eksternal.
  - `frontend/src/index.css`: import `@fontsource/inter/400.css`, `500.css`, `600.css`, `700.css`, `@fortawesome/fontawesome-free/css/all.min.css`, lalu `@tailwind base; @tailwind components; @tailwind utilities;`.
  - `frontend/src/test/setup.ts`: `import '@testing-library/jest-dom';`.

- [x] **Step 5: Commit konfigurasi awal frontend**
  ```powershell
  git add frontend/
  git commit -m "chore(frontend): inisialisasi Vite, React, TypeScript, dan Tailwind v3"
  ```

---

### Task 2: Konstanta Status & 7 Komponen UI Dasar (TDD)

**Interfaces:**
- Produces:
  - `STATUS_META`, `STATUS_ORDER`, `getMatchScoreStyle(score: number)` di `frontend/src/constants/status.ts`
  - `Button`, `StatusPill`, `MatchScoreBar`, `Banner`, `EmptyState`, `SlideOverPanel`, `Stepper` di `frontend/src/components/ui/*`

- [x] **Step 1: Tulis test yang gagal di `frontend/src/components/ui/__tests__/uiComponents.test.tsx`**
  Tulis test untuk memastikan:
  1. `StatusPill` merender label & warna kelas benar untuk semua 6 status (`Disimpan`..`Ditolak`) dan memiliki dot indikator.
  2. `MatchScoreBar` merender `emerald` untuk skor 80 & 100, `amber` untuk skor 60 & 79, `slate` untuk skor 0 & 59, serta melakukan clamp pada `-5` → `0` dan `120` → `100`.
  3. `Button` mendukung varian `primary`, `secondary`, `ghost`, `destructive`, ukuran `md` (`h-10`) & `sm` (`h-9`), dan kondisi `disabled`.
  4. `Banner` merender judul, deskripsi, dan aksi untuk varian `error` (`bg-rose-50`), `warning` (`bg-amber-50`), dan `info` (`bg-slate-50`).
  5. `EmptyState` merender judul, deskripsi, dan tombol aksi.
  6. `SlideOverPanel` terbuka saat `open={true}`, menutup saat tombol dengan `aria-label="Tutup panel"` diklik, dan menutup saat tombol `Escape` ditekan.
  7. `Stepper` menampilkan langkah 4 `"Draft Gmail"` untuk `channel="email"` dan `"Lamar di Portal"` untuk `channel="portal"`, serta menandai langkah selesai (`fa-check`) dan aktif (`bg-brand`).

- [x] **Step 2: Jalankan test dan pastikan gagal**
  ```powershell
  cd frontend; npm test -- uiComponents
  ```
  Expected: FAIL karena modul belum dibuat.

- [x] **Step 3: Implementasikan `frontend/src/constants/status.ts`**
  Ekspor `STATUS_ORDER`, `STATUS_META` (sesuai tabel warna status `docs/design.md` 2.1), dan `getMatchScoreStyle(score: number): { clamped: number; textClass: string; barClass: string }` (80–100: `text-emerald-700` / `bg-emerald-600`; 60–79: `text-amber-700` / `bg-amber-500`; 0–59: `text-slate-600` / `bg-slate-400`).

- [x] **Step 4: Implementasikan 7 komponen UI di `frontend/src/components/ui/`**
  - `Button.tsx`: props `variant?: 'primary' | 'secondary' | 'ghost' | 'destructive'`, `size?: 'md' | 'sm'`, `iconClass?: string`, plus `React.ButtonHTMLAttributes<HTMLButtonElement>`. Kelas sesuai `docs/design.md` 4.1 (`focus:outline-none focus:ring-2 focus:ring-brand-line`).
  - `StatusPill.tsx`: props `{ status: ApplicationStatus }`. Tinggi `h-6 px-2 rounded-md text-xs font-medium inline-flex items-center gap-1.5` dengan dot `w-1.5 h-1.5 rounded-full`.
  - `MatchScoreBar.tsx`: props `{ score: number; showLabel?: boolean; barWidthClass?: string }`. Bar tinggi `h-1.5` (`6px`), `rounded-full bg-slate-100`, lebar default `w-28` (`112px`).
  - `Banner.tsx`: props `{ variant: 'error' | 'warning' | 'info'; title: string; description: string; actions?: React.ReactNode; iconClass?: string }`. Styling sesuai `docs/design.md` 4.6.
  - `EmptyState.tsx`: props `{ iconClass: string; title: string; description: string; actions?: React.ReactNode }`. Kartu putih `bg-white border border-slate-200 rounded-lg p-6 text-center`, lingkaran 48px `bg-brand-soft text-brand`.
  - `SlideOverPanel.tsx`: props `{ open: boolean; title: string; subtitle?: string; onClose: () => void; footer?: React.ReactNode; children: React.ReactNode }`. Backdrop `bg-slate-900/30`, panel `w-full max-w-[480px] bg-white border-l border-slate-200 shadow-sm flex flex-col h-full`, listener `keydown` `Escape`, tombol tutup `aria-label="Tutup panel"`.
  - `Stepper.tsx`: props `{ currentStep: 1 | 2 | 3 | 4 | 5; channel: 'email' | 'portal' }`. Langkah 1–5 sesuai `docs/design.md` 4.7, pembungkus `bg-white border border-slate-200 rounded-lg px-5 py-3 overflow-x-auto`.

- [x] **Step 5: Jalankan test dan pastikan semua lulus**
  ```powershell
  cd frontend; npm test -- uiComponents
  ```
  Expected: PASS (semua test `uiComponents.test.tsx` hijau).

- [x] **Step 6: Commit konstanta & komponen UI dasar**
  ```powershell
  git add frontend/src/constants/status.ts frontend/src/components/ui/
  git commit -m "feat(frontend): tambah konstanta status dan 7 komponen UI dasar"
  ```

---

### Task 3: Layout `AppShell` dan Routing 8 Halaman

**Interfaces:**
- Consumes: `NavKey` dari `frontend/src/constants/status.ts`
- Produces: `AppShell` (`{ children, activeNavOverride?, userInitials?, userName?, userHeadline? }`) di `frontend/src/components/layout/AppShell.tsx`

- [x] **Step 1: Tulis test yang gagal di `frontend/src/components/layout/__tests__/AppShell.test.tsx`**
  Verifikasi:
  1. Menampilkan logo `"JobTrack"` dan tepat 6 item menu dengan urutan: Dashboard, Cari Lowongan, Tambah dari Screenshot, Tracker, Profil, Pengaturan.
  2. Ketika `activeNavOverride="screenshot"` diberikan pada rute `/lowongan/1/saran`, item `"Tambah dari Screenshot"` memiliki kelas aktif `bg-brand-soft text-brand`.
  3. Tombol menu mobile (`aria-label="Buka menu navigasi"`) membuka drawer dan tombol `Escape` menutupnya.
  4. Footer sidebar menampilkan inisial, nama, dan keterangan pengguna.

- [x] **Step 2: Jalankan test dan pastikan gagal**
  ```powershell
  cd frontend; npm test -- AppShell
  ```
  Expected: FAIL karena `AppShell` belum dibuat.

- [x] **Step 3: Implementasikan `frontend/src/components/layout/AppShell.tsx`**
  - Pembungkus: `min-h-screen bg-slate-50 lg:flex`.
  - Sidebar desktop: `hidden lg:flex lg:flex-col w-60 sticky top-0 h-screen bg-white border-r border-slate-200`.
  - Header logo `h-16 px-4 border-b border-slate-200 flex items-center gap-3`: kotak 32px `rounded-lg bg-brand text-white flex items-center justify-center` dengan `<i className="fa-solid fa-briefcase text-sm" />` dan teks `"JobTrack"`.
  - Nav item `h-10 px-3 rounded-lg flex items-center gap-3 text-sm`: aktif `bg-brand-soft text-brand font-medium`, tidak aktif `text-slate-600 hover:bg-slate-100 hover:text-slate-900`. Ikon `w-4 text-center`.
  - Footer sidebar: avatar 36px `rounded-full bg-brand-soft text-brand text-xs font-semibold`, nama default `"Dimas Pratama"`, keterangan default `"Fresh graduate Informatika"` (akan dihubungkan ke service profil di `pl2` & `pl8`).
  - Topbar mobile: `lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between`, tombol menu 36px `border border-slate-200 rounded-lg` dengan `aria-label="Buka menu navigasi"`.
  - Drawer mobile menampilkan menu yang sama + tutup saat pindah rute, klik backdrop, atau tekan `Escape`.
  - Area utama: `<main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8"><div className="max-w-[1200px] mx-auto">{children}</div></main>`.

- [x] **Step 4: Buat `PlaceholderPage.tsx`, `App.tsx`, dan `main.tsx`**
  - `App.tsx`: `BrowserRouter` + `Routes` untuk 8 rute (`/`, `/cari`, `/screenshot`, `/lowongan/:jobId/saran`, `/lowongan/:jobId/dokumen`, `/tracker`, `/profil`, `/pengaturan`) plus fallback `*` redirect ke `/`.
  - `main.tsx`: render `<App />` dengan `StrictMode` dan import `./index.css`.

- [x] **Step 5: Jalankan test, typecheck, dan build**
  ```powershell
  cd frontend; npm test; npm run typecheck; npm run build
  ```
  Expected: Semua test PASS, `tsc --noEmit` exit code 0, `vite build` menghasilkan bundle di `frontend/dist/` tanpa error.

- [x] **Step 6: Commit layout shell & routing**
  ```powershell
  git add frontend/src/
  git commit -m "feat(frontend): tambah AppShell responsif dan routing 8 halaman"
  ```

---

## Cara Verifikasi
Jalankan perintah berikut dari root repo (`c:\Users\USER\Development\JobTrack`):
```powershell
cd frontend; npm test
cd frontend; npm run typecheck
cd frontend; npm run build
```
Verifikasi visual (opsional dengan `npm run dev` lalu buka `http://localhost:5173`):
- Sidebar 240px tampil di lebar >= 1024px dengan 6 menu berurutan.
- Di lebar < 1024px, sidebar berubah menjadi topbar 56px dengan tombol menu.
- Tidak ada permintaan jaringan ke CDN luar (font Inter & Font Awesome dimuat dari bundle lokal).

---

## Kriteria Selesai
- [x] Branch `feature/pl1-setup-layout-komponen` bersih (tidak ada file tak ter-commit).
- [x] `npm test`, `npm run typecheck`, dan `npm run build` di `frontend/` seluruhnya lulus (exit code 0).
- [x] 7 komponen UI dasar dan `AppShell` teruji dengan unit test.
- [x] Seluruh token warna, tipografi, spasi, dan urutan menu sesuai `docs/design.md`.
