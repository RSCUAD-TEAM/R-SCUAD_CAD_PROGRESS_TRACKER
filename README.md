# R-SCUAD CAD Progress Tracker — PLM Workstation

Aplikasi web **Product Lifecycle Management (PLM)** bergaya *Swiss Industrial Engineering* untuk mengelola progres desain CAD SolidWorks (`.SLDPRT` & `.SLDASM`), melacak alasan perubahan (*Masalah Sebelumnya* & *Solusi/Revisi*), silsilah versi, audit kepatuhan penamaan global, ekspor laporan Excel (`.xlsx`), serta sinkronisasi file CAD & data tim **R-SCUAD (Robo Soccer Universitas Ahmad Dahlan)**.

**URL Live (GitHub Pages)**: **https://rscuad-team.github.io/R-SCUAD_CAD_PROGRESS_TRACKER/**

---

## Ringkasan Arsitektur & Cara Kerja

Aplikasi ini adalah **Single-Page Application (SPA)** tanpa server backend terpisah:
- **Autentikasi & Hak Akses**: Menggunakan **GitHub Fine-grained Personal Access Token (PAT)** yang diverifikasi langsung ke GitHub REST API (`GET /user` dan `GET /repos/{owner}/{repo}`).
- **Penyimpanan Lokal**: Perubahan sementara tersimpan otomatis di `localStorage` browser.
- **Penyimpanan Tim (Cloud)**: Database tracker (`2026/tracker_data.json`) dan file CAD fisik (`.SLDPRT`, `.SLDASM`, `.STEP`, `.DXF`) disimpan di repository GitHub Private yang dikunci melalui konstanta `LOCKED_REPO` di [`src/data/seed2026.js`](src/data/seed2026.js).

---

## Fitur Utama

### 1. Gerbang Login Repo Private & Role-Based Access (`PrivateRepoLoginGate`)
- Workspace terkunci sebelum pengguna masuk menggunakan **GitHub Fine-grained PAT**.
- Target repository terkunci ke **`RSCUAD-TEAM/R-SCUAD-BASE-DESIGN`** (branch `main`, file `2026/tracker_data.json`) melalui `LOCKED_REPO` di [`src/data/seed2026.js`](src/data/seed2026.js) agar pembagian role `Read` vs `Write` di GitHub Organization berlaku efektif.
- **Deteksi Role Otomatis**:
  - **Tim Mekanik (`permissions.push = true`)**: Akses penuh (Tambah, Edit, Hapus, Auto-Fix, Upload CAD, Impor, Push ke GitHub).
  - **Mode Viewer / Non-Mekanik (`permissions.push = false`)**: Otomatis masuk **Mode Viewer (Read-Only)** dengan badge `VIEWER (READ-ONLY)` di sebelah `@username` dan banner informasi. Tombol pengubah data/push disembunyikan, sementara **Lihat**, **Filter**, **Cari**, **Ekspor Excel/CSV/JSON**, **Unduh CAD/.STEP/.DXF**, dan **Unduh Repo (.ZIP)** tetap aktif penuh.
- Token PAT tidak pernah ditanam di source code dan langsung dihapus dari `localStorage` saat menekan tombol **Keluar**.

### 2. Tab 1 — Tracker Perkembangan
- **1. Struktur Assembly**: Penjelajah hierarki folder `R-SCUAD-BASE-DESIGN/<TAHUN>/` di panel kiri (disinkronkan otomatis langsung dari struktur folder asli di GitHub via `buildTreeFromGithubEntries` + tombol **Sync Folder**) dan **Inspector Properti CAD** di panel kanan, lengkap dengan blok **Masalah Sebelumnya** (aksen amber), **Solusi / Revisi**, status validasi penamaan, tombol **Unduh CAD**, **Unduh .STEP**, **Unduh .DXF**, dan **Unduh Repo (.ZIP)**.
- **2. Alur Versi (Tali)**: Visualisasi diagram kurva SVG rantai revisi (`V1 → V2 → V3` & cabang `KEEPER`) per keluarga part/assembly, menampilkan kotak **Masalah Sebelumnya** di atas **Solusi**, serta aksi tambah versi lanjutan, edit, dan hapus.
- **3. Tabel Tracker**: Filter multi-kriteria (Assembly, Tipe `.SLDASM`/`.SLDPRT`, Status, Desainer, Varian `BASE-ROBOT`/`BASE-ROBOT-KEEPER`), kolom **Masalah Sebelumnya**, pencarian cepat (termasuk kata kunci masalah/catatan), tombol unduh satuan, dan tombol **Ekspor Excel (.xlsx)**.

### 3. Tab 2 — Dashboard
- **4 KPI Utama**: Total Desain & Revisi, Tingkat Persetujuan (*Approved/Manufaktur*), Kepatuhan Penamaan Global, dan Kesiapan Manufaktur (`.STEP/.DXF`).
- **3 Grafik Interaktif (Recharts)**: *Progress Desain per Assembly* (dengan pemilih palet warna & palet kustom), *Kontribusi per Desainer*, dan *Tren Revisi Bulanan*.
- **Audit Kepatuhan Penamaan Global**: Deteksi pelanggaran otomatis (`spasi`, huruf kecil, akhiran `_V1`, dll.) disertai fitur **Perbaiki** satuan, **Perbaiki Semua**, dan **Undo**.

### 4. Tab 3 — Panduan & Data Diperlukan
- **Generator Nama File R-SCUAD Interaktif**: Membantu menyusun nama file `UPPER_SNAKE_CASE` sesuai standar tim.
- **Dokumentasi Global R-SCUAD & Catatan Perawatan SolidWorks**.
- **Manajemen Master Data & Backup**: Kelola daftar Desainer & Material, **Ekspor Excel (.xlsx)**, **Ekspor/Impor CSV** (kompatibel dengan Microsoft Excel & Google Sheets), serta **Ekspor/Impor JSON**.

### 5. Ekspor Excel (`.xlsx`) Multi-Sheet Profesional (`exceljs`)
Menghasilkan file `R-SCUAD_CAD_Tracker_<tahun>_<YYYY-MM-DD>.xlsx` yang rapi, siap cetak (*Landscape, fitToWidth*), dengan **3 sheet**:
1. **Tracker Perkembangan**: Judul & metadata merged, 16 kolom terstruktur, header gelap, border tipis, zebra striping, `wrapText`, warna semantik Status & Kepatuhan, **Freeze Panes**, dan **AutoFilter**.
2. **Ringkasan Dashboard**: Tabel KPI utama, Progress per Assembly, dan Kontribusi per Desainer.
3. **Audit Penamaan**: Daftar pelanggaran penamaan global beserta detail error dan rekomendasi perbaikan otomatis.

### 6. Sinkronisasi GitHub, Upload & Unduh File CAD Fisik
- **Auto-Pull & Sync Tree Otomatis**: Setelah login PAT berhasil, aplikasi otomatis menarik `2026/tracker_data.json` dan menyinkronkan pohon folder & file `.SLDASM` langsung dari Git Trees API `RSCUAD-TEAM/R-SCUAD-BASE-DESIGN` (`buildTreeFromGithubEntries` di `src/utils/namingValidator.js`), serta menyediakan tombol **Sync Folder** di panel Hierarki.
- **Upload File Fisik Langsung (Maks. 50 MB / file)**: Pada form *Tambah / Edit Desain*, lampirkan `.SLDPRT`/`.SLDASM`, `.STEP`, dan `.DXF` untuk langsung di-commit ke folder target di GitHub (ekstensi nama file otomatis disesuaikan dengan Tipe File).
- **Unduh File CAD & Paket `.ZIP`**: Unduh file satuan atau seluruh struktur repository (`R-SCUAD-BASE-DESIGN_main.zip`), dilengkapi deteksi pointer **Git LFS**.
- **Manajemen Tahun**: Kloning struktur tahun baru (`+ Tahun Baru`) dan kunci tahun lama dengan **Mode Arsip (Read-Only)**.

---

## Teknologi

- **React 19** + **Vite 8**
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Lucide React** (ikon) & **Recharts** (grafik)
- **ExcelJS** (ekspor `.xlsx` multi-sheet ber-styling, dimuat secara *lazy*)
- Font: **IBM Plex Sans** & **IBM Plex Mono**

---

## Struktur Folder

```text
├── .github/workflows/deploy.yml     # Workflow GitHub Actions untuk GitHub Pages
├── public/rscuad-logo.jpg           # Favicon & aset publik
├── src/
│   ├── assets/rscuad-logo.jpg       # Avatar logo R-SCUAD
│   ├── components/
│   │   ├── DashboardView.jsx        # KPI, grafik Recharts, audit & log
│   │   ├── GuideView.jsx            # Generator nama file, panduan, Excel/CSV/JSON
│   │   ├── LineageGraph.jsx         # Diagram alur versi (tali SVG)
│   │   ├── Modals.jsx               # Form desain (+upload CAD), GitHub Sync, Auto-Fix
│   │   ├── PrivateRepoLoginGate.jsx # Gerbang login PAT repo private
│   │   ├── StatusBadge.jsx          # Badge status desain
│   │   ├── TrackerTable.jsx         # Tabel tracker & filter
│   │   └── TreeExplorer.jsx         # Tree folder & Inspector Properti CAD
│   ├── data/seed2026.js             # LOCKED_REPO, palet warna, tree & seed data
│   ├── utils/
│   │   ├── csvHelper.js             # Ekspor & impor CSV (Excel / Google Sheets)
│   │   ├── excelExport.js           # Ekspor Excel (.xlsx) 3 sheet dengan ExcelJS
│   │   └── namingValidator.js       # Validasi penamaan, Auto-Fix & konversi Base64
│   ├── App.jsx                      # Komponen utama, state, dan integrasi GitHub API
│   ├── index.css                    # Konfigurasi Tailwind v4 & tema font
│   └── main.jsx                     # Entry point React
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

Buka di browser: **`http://localhost:5173/R-SCUAD_CAD_PROGRESS_TRACKER/`** *(sesuai `base` di `vite.config.js`)*.

Perintah lainnya:
- `npm run lint` — memeriksa kode menggunakan `oxlint`
- `npm run build` — membangun bundle produksi ke folder `dist/`
- `npm run preview` — pratinjau hasil build produksi

---

## Panduan Penggunaan Tim

### 1. Membuat Fine-grained PAT di GitHub
1. Buka **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Pada **Resource owner**, pilih **`RSCUAD-TEAM`**, lalu pada **Repository access**, pilih **Only select repositories** → **`R-SCUAD-BASE-DESIGN`**.
3. Pada **Permissions → Repository permissions**:
   - **Tim Mekanik (Write)**: **Contents: Read and write** + **Metadata: Read-only**.
   - **Non-Mekanik / Viewer (Read-Only)**: **Contents: Read-only** + **Metadata: Read-only**.
4. Salin token (`github_pat_...`), buka aplikasi, tempelkan ke kolom PAT, lalu klik **Masuk & Sinkronkan**.

### 2. Pengaturan Hak Akses Organization (`RSCUAD-TEAM`)
- **Base role**: Set ke **`Read`** pada repository `RSCUAD-TEAM/R-SCUAD-BASE-DESIGN` agar seluruh anggota organisasi otomatis bisa masuk ke **Mode Viewer (Read-Only)**.
- **Direct access / Team**: Tambahkan anggota Tim Mekanik dengan role **`Write`** agar bisa menambah/mengubah desain, upload CAD, dan Push ke GitHub.

### 3. Alur Kerja Desain & Sinkronisasi
- **Menambah/Revisi Part Satuan via Web**: Klik **`+ Desain Baru`**, isi **Masalah Sebelumnya** & **Catatan Revisi / Solusi**, lampirkan file `.SLDPRT`/`.STEP`/`.DXF` (opsional, maks. 50 MB), klik **Simpan Desain**, lalu klik **GitHub Sync → 3. Push ke GitHub** agar JSON tim terbarui.
- **Assembly Besar (`.SLDASM`) / File > 50 MB**: Push file SolidWorks melalui **GitHub Desktop** atau `git push` ke folder yang sesuai di repo, lalu catat metadatanya di website.

---

## Deploy Online (Gratis)

- **GitHub Pages (2 Repo: UI Public + Data Private — Aktif Saat Ini)**:
  Kode UI di-host di repo **Public** **`RSCUAD-TEAM/R-SCUAD_CAD_PROGRESS_TRACKER`** (dengan `base: '/R-SCUAD_CAD_PROGRESS_TRACKER/'` di `vite.config.js`) melalui `.github/workflows/deploy.yml` (**Settings → Pages → Source → GitHub Actions**), sehingga live di **`https://rscuad-team.github.io/R-SCUAD_CAD_PROGRESS_TRACKER/`**. Seluruh file CAD asli dan `2026/tracker_data.json` tetap tersimpan aman di repo **Private** **`RSCUAD-TEAM/R-SCUAD-BASE-DESIGN`**.
- **Vercel / Cloudflare Pages (Alternatif Gratis Tanpa GitHub Pages)**:
  Ubah `base` di `vite.config.js` menjadi `'/'`, lalu hubungkan repository ke Vercel atau Cloudflare Pages dengan build command `npm run build` dan output directory `dist`.
