# R-SCUAD CAD Progress Tracker — PLM Workstation

Aplikasi web **Product Lifecycle Management (PLM)** bergaya *Swiss Industrial Engineering* untuk melacak progres desain CAD SolidWorks (`.SLDPRT` & `.SLDASM`), silsilah revisi, kepatuhan penamaan global, serta sinkronisasi data tim **R-SCUAD (Robo Soccer Universitas Ahmad Dahlan)**.

---

## Fitur Utama

1. **Gerbang Login Repo Private (`PrivateRepoLoginGate`) & Role-Based Access**
   - Workspace terkunci sebelum pengguna login menggunakan **GitHub Fine-grained Personal Access Token (PAT)**.
   - Target repository dikunci ke `arvinmahmud24/R-SCUAD_CAD_Progress_Tracker` (branch `main`, file `2026/tracker_data.json`) melalui `LOCKED_REPO` di `src/data/seed2026.js` *(dapat diarahkan ke GitHub Organization tim agar pembagian role `Read` vs `Write` aktif)*.
   - **Mode Viewer (Read-Only) Otomatis**: Aplikasi membaca `permissions.push` dari GitHub API. Anggota dengan akses **Read** otomatis masuk ke Mode Viewer (menampilkan badge `VIEWER (READ-ONLY)` di samping `@username` dan banner info), sehingga tombol ubah/hapus/push disembunyikan sementara fitur **Lihat**, **Filter**, **Cari**, **Ekspor CSV/JSON**, **Unduh File CAD**, dan **Unduh Repo (.ZIP)** tetap aktif penuh.
   - Token tidak pernah disimpan di source code — hanya disimpan di `localStorage` browser lokal dan otomatis dihapus saat menekan tombol **Keluar**.

2. **Tab 1 — Tracker Perkembangan**
   - **1. Struktur Assembly**: Penjelajah hierarki folder `R-SCUAD-BASE-DESIGN/<TAHUN>/` dan panel **Inspector Properti CAD** di sebelah kanan (menampilkan blok **Alasan / Masalah Sebelumnya** di atas **Solusi / Revisi** pada tiap kartu revisi).
   - **2. Alur Versi (Tali)**: Visualisasi diagram SVG rantai revisi (`V1 → V2 → V3`) tiap keluarga part/assembly lengkap dengan kotak **Alasan / Masalah** & **Solusi**, serta aksi tambah versi lanjutan, edit, dan hapus.
   - **3. Tabel Tracker**: Filter berdasarkan Assembly (`ROOT`, `BODY`, `HAND`, `HEAD`, `LEG`, `DESIGN_KEEPER`), Tipe File (`.SLDASM`/`.SLDPRT`), Status (`Draft`, `Review`, `Revisi`, `Approved`, `Manufaktur`), Desainer, Varian (`BASE-ROBOT` / `BASE-ROBOT-KEEPER`), kolom **Alasan / Masalah Sebelumnya**, dan pencarian cepat (termasuk kata kunci masalah/revisi).

3. **Tab 2 — Dashboard**
   - 4 KPI utama (Total Desain & Revisi, Tingkat Persetujuan, Kepatuhan Penamaan Global, Kesiapan Manufaktur `.STEP/.DXF`).
   - 3 grafik interaktif (Recharts): *Progress Desain per Assembly* (dengan pemilih palet warna & palet kustom), *Kontribusi per Desainer*, dan *Tren Revisi Bulanan*.
   - **Audit Kepatuhan Penamaan Global** dengan perbaikan otomatis satuan maupun massal (*Auto-Fix* + *Undo*).

4. **Tab 3 — Panduan & Data Diperlukan**
   - **Generator Nama File Interaktif** sesuai aturan `SNAKE_CASE` R-SCUAD.
   - **Dokumentasi Global R-SCUAD & Perawatan SolidWorks**.
   - **Manajemen Master Data & Backup**: Kelola daftar Desainer & Material, **Ekspor/Impor CSV** (kompatibel dengan Microsoft Excel & Google Sheets), serta **Ekspor/Impor JSON**.

5. **Sinkronisasi GitHub, Upload & Unduh File CAD Fisik**
   - **Auto-Pull** otomatis setelah login berhasil.
   - **Upload File Fisik Langsung (Maks. 50 MB / file)**: Pada form *Tambah / Edit Desain*, anggota tim dapat melampirkan file `.SLDPRT`/`.SLDASM`, `.STEP`, dan `.DXF` untuk langsung di-commit ke folder target di GitHub (ekstensi nama file otomatis disesuaikan dengan Tipe File).
   - **Unduh File CAD & Paket `.ZIP`**: Unduh file `.SLDPRT`/`.SLDASM`, `.STEP`, `.DXF` satuan dari **Inspector Properti CAD** maupun **Tabel Tracker**, atau unduh seluruh struktur folder repository sebagai `.ZIP` (dilengkapi deteksi pointer **Git LFS**).
   - Modal **GitHub Sync**: *1. Scan Struktur Folder*, *2. Pull Data JSON*, *3. Push ke GitHub*, dan *Unduh Repo (.ZIP)*.
   - Dukungan multi-tahun (`+ Tahun Baru`) dan **Mode Arsip (Read-Only)**.

---

## Teknologi

- **React 19** + **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** (ikon) & **Recharts** (grafik)
- Font: **IBM Plex Sans** & **IBM Plex Mono**

---

## Struktur Folder

```text
├── .github/workflows/deploy.yml   # Workflow GitHub Actions untuk GitHub Pages
├── public/rscuad-logo.jpg         # Favicon & aset publik
├── src/
│   ├── assets/rscuad-logo.jpg     # Avatar logo R-SCUAD
│   ├── components/
│   │   ├── DashboardView.jsx      # KPI, grafik Recharts, audit & log
│   │   ├── GuideView.jsx          # Generator nama file, panduan, CSV/JSON
│   │   ├── LineageGraph.jsx       # Diagram alur versi (tali SVG)
│   │   ├── Modals.jsx             # Modal form desain, GitHub Sync, Auto-Fix
│   │   ├── PrivateRepoLoginGate.jsx # Gerbang login PAT repo private
│   │   ├── StatusBadge.jsx        # Badge status desain
│   │   ├── TrackerTable.jsx       # Tabel tracker & filter
│   │   └── TreeExplorer.jsx       # Tree folder & Inspector Properti CAD
│   ├── data/seed2026.js           # Konstanta, palet warna, tree & seed data
│   ├── utils/
│   │   ├── csvHelper.js           # Ekspor & impor CSV (Excel / Google Sheets)
│   │   └── namingValidator.js     # Validasi penamaan & Auto-Fix
│   ├── App.jsx                    # Komponen utama & state aplikasi
│   ├── index.css                  # Konfigurasi Tailwind v4 & tema font
│   └── main.jsx                   # Entry point React
├── index.html
├── package.json
└── vite.config.js
```

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka di browser: **`http://localhost:5173/rscuad-cad-tracker/`** *(sesuai `base` di `vite.config.js`)*.

Perintah lainnya:
- `npm run lint` — memeriksa kode menggunakan `oxlint`
- `npm run build` — membangun bundle produksi ke folder `dist/`
- `npm run preview` — pratinjau hasil build produksi

---

## Cara Membuat PAT & Menggunakan Aplikasi

1. Di GitHub, buka **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Pada **Repository access**, pilih **Only select repositories** → `arvinmahmud24/R-SCUAD_CAD_Progress_Tracker`.
3. Pada **Permissions → Repository permissions**:
   - **Tim Mekanik (Write)**: aktifkan **Contents: Read and write** (dan **Metadata: Read-only**).
   - **Non-Mekanik / Viewer (Read-Only)**: cukup **Contents: Read-only** (dan **Metadata: Read-only**) — aplikasi otomatis masuk ke **Mode Viewer (Read-Only)**.
4. Salin token (`github_pat_...`), buka aplikasi, tempelkan pada kolom PAT, lalu klik **Masuk & Sinkronkan**.
5. Untuk menyimpan perubahan data ke repository tim (khusus akses Write), klik **GitHub Sync → 3. Push ke GitHub**.

---

## Deploy Online (Gratis)

- **Vercel / Cloudflare Pages (Repo Tetap Private)**:
  Ubah `base` di `vite.config.js` menjadi `'/'`, hubungkan repo ke Vercel/Cloudflare Pages dengan build command `npm run build` dan output directory `dist`.
- **GitHub Pages (2 Repo: UI Public + Data Private)**:
  Push kode UI ini ke repo **Public** bernama `rscuad-cad-tracker` (dengan `base: '/rscuad-cad-tracker/'`), lalu aktifkan **Settings → Pages → Source → GitHub Actions**. Data `2026/tracker_data.json` tetap aman di repo **Private** `R-SCUAD_CAD_Progress_Tracker`.
