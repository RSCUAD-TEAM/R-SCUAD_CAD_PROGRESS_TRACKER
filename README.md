# R-SCUAD CAD Progress Tracker — PLM Workstation

Aplikasi web **Product Lifecycle Management (PLM)** bergaya *Swiss Industrial Engineering* untuk mengelola progres desain CAD SolidWorks (`.SLDPRT` & `.SLDASM`), melacak alasan perubahan (*Masalah Sebelumnya* & *Catatan Revisi / Solusi*), silsilah versi, audit kepatuhan penamaan global, ekspor laporan Excel (`.xlsx`), serta sinkronisasi dua arah dengan repositori data CAD tim **R-SCUAD (Robo Soccer Universitas Ahmad Dahlan)**.

**URL Live (GitHub Pages)**: **https://rscuad-team.github.io/R-SCUAD_CAD_PROGRESS_TRACKER/**

---

## Ringkasan Arsitektur & Cara Kerja

Aplikasi ini adalah **Single-Page Application (SPA)** tanpa server backend terpisah:
- **Autentikasi & Hak Akses**: Menggunakan **GitHub Fine-grained Personal Access Token (PAT)** yang diverifikasi langsung ke GitHub REST API (`GET /user` dan `GET /repos/{owner}/{repo}`).
- **Penyimpanan Lokal & Persistensi Halaman**: Perubahan kerja sementara tersimpan di `localStorage`, sedangkan posisi halaman terakhir (tab aktif, sub-tab, tahun, node/keluarga terpilih, dan seluruh filter tabel) disimpan di `NAV_STATE_KEY` (`rscuad_plm_nav_v1`) sehingga **tidak reset saat halaman di-refresh**.
- **Penyimpanan Tim (Cloud)**: Database tracker (`2026/tracker_data.json`) dan file CAD fisik (`.SLDPRT`, `.SLDASM`, `.STEP`, `.DXF`, serta package `URDF/`) disimpan di repository GitHub Private yang dikunci permanen melalui konstanta `LOCKED_REPO` di [`src/data/seed2026.js`](src/data/seed2026.js).

---

## Fitur Utama

### 1. Gerbang Login Repo Private & Role-Based Access (`PrivateRepoLoginGate`)
- Workspace terkunci sebelum pengguna masuk menggunakan **GitHub Fine-grained PAT**.
- Target repository terkunci ke **`RSCUAD-TEAM/R-SCUAD-BASE-DESIGN`** (branch `main`, file `2026/tracker_data.json`) agar pembagian role `Read` vs `Write` di GitHub Organization berlaku efektif.
- **Deteksi Role Otomatis**:
  - **Tim Mekanik (`permissions.push = true`)**: Akses penuh (Tambah, Edit, Hapus, Auto-Fix, Upload CAD, Impor CSV/JSON, Push ke GitHub).
  - **Mode Viewer / Non-Mekanik (`permissions.push = false`)**: Otomatis masuk **Mode Viewer (Read-Only)** dengan badge `VIEWER (READ-ONLY)` di sebelah `@username` dan banner informasi. Tombol pengubah data/push disembunyikan, sementara **Lihat**, **Filter**, **Cari**, **Ekspor Excel/CSV/JSON**, **Unduh CAD/.STEP/.DXF**, dan **Unduh Repo (.ZIP)** tetap aktif penuh.
- Token PAT tidak pernah ditanam di source code dan langsung dihapus dari `localStorage` saat menekan tombol **Keluar**.

### 2. Tab 1 — Tracker Perkembangan
- **1. Struktur Assembly**:
  - Penjelajah hierarki folder `R-SCUAD-BASE-DESIGN/<TAHUN>/` (`ROBOT_ASSEMBLY.SLDASM`, `ROBOT_KEEPER_ASSEMBLY.SLDASM`, `ARCHIVE/`, `COMPONENT/{BODY, HAND, HEAD, LEG}`, dan `URDF/`) yang disinkronkan otomatis dari struktur folder asli GitHub via `buildTreeFromGithubEntries` + tombol **Sync Folder**.
  - **Inspector Properti CAD** di panel kanan menampilkan *Masalah Sebelumnya*, *Solusi / Revisi*, status validasi penamaan, tombol **Unduh CAD**, **Unduh .STEP**, **Unduh .DXF**, dan **Unduh Repo (.ZIP)**.
- **2. Alur Versi (Tali)**:
  - Visualisasi diagram kurva SVG rantai revisi (`V1 → V2 → V3` & cabang varian `KEEPER`) per keluarga part/assembly, menampilkan kotak *Masalah Sebelumnya* di atas *Solusi*, serta aksi tambah versi lanjutan, edit, dan hapus.
- **3. Tabel Tracker**:
  - Filter multi-kriteria: **Assembly** (`ROOT`, `BODY`, `HAND`, `HEAD`, `LEG`, `URDF`, `ARCHIVE`), **Tipe** (`.SLDASM`/`.SLDPRT`), **Status** (`Draft`, `In Progress`, `Review`, `Revisi`, `Approved`, `Manufaktur`), **Desainer**, dan **Varian** (`BASE-ROBOT`, `KEEPER`, `URDF`; part di `LEG/BALANCE` dipetakan ke `BASE-ROBOT`).
  - **Cek & Filter `Belum di GitHub`**: Mendeteksi item tracker yang `Folder Path + Nama File`-nya belum persis sama dengan file CAD fisik di repo `R-SCUAD-BASE-DESIGN`, menandainya dengan badge `BELUM DI GITHUB`, dan menyaringnya lewat tombol toggle **`Belum di GitHub (N)`**.
  - **Cek & Filter `Siap Push (Lolos Edit)`**: Menampilkan item yang telah diedit secara lokal dan kini `Folder Path + Nama File`-nya cocok persis dengan `R-SCUAD-BASE-DESIGN`, lengkap dengan badge `SIAP PUSH` dan tombol toggle **`Siap Push (N)`** sambil menunggu di-push ke GitHub.
  - Kolom **Masalah Sebelumnya** ringkas (`line-clamp-3`), kolom **Aksi** *sticky* di kanan agar tidak terpotong di layar sempit, pencarian cepat, tombol unduh satuan, dan **Ekspor Excel (.xlsx)**.
- **Form Tambah / Edit / Lanjutkan Desain (`DesignFormModal`)**:
  - Semua dropdown (**Folder Path**, **Induk / Tali Dari**, **Varian Robot**, **Status**, **Desainer**, dan **Material**) dilengkapi pencarian ketik langsung (`SearchableSelect`).
  - Kolom **Masalah Sebelumnya** dan **Catatan Revisi / Solusi (Changelog)** bersifat **opsional** untuk mengakomodasi desain lama.
  - Centang **Komponen Komersial** otomatis mengisi Desainer = `Pabrikan / COTS`, Material = `Komponen Komersial`, dan Status = `Approved` (untuk desain baru dari `Draft`).
  - **Auto-Gabung Saat Edit**: Jika path & nama file hasil edit disamakan dengan item repo yang sudah ada, duplikat otomatis digabung menjadi satu baris bersih tanpa konflik.

### 3. Tab 2 — Dashboard
- **4 KPI Utama**: Total Desain & Revisi, Tingkat Persetujuan (*Approved/Manufaktur*), Kepatuhan Penamaan Global, dan Kesiapan Manufaktur (`.STEP/.DXF`).
- **3 Grafik Interaktif (Recharts)**:
  - *Progress Desain per Assembly* (`BODY`, `HAND`, `HEAD`, `LEG`, `URDF`, `ARCHIVE`, `ROOT`) dengan pemilih palet warna & palet kustom.
  - *Kontribusi per Desainer* (otomatis mengecualikan komponen pabrikan `Pabrikan / COTS` agar hanya menghitung part custom tim). **Klik batang desainer** mana saja untuk membuka modal daftar CAD milik desainer tersebut beserta pencarian cepat dan tombol **`Buka di Tabel Tracker`**.
  - *Tren Revisi Bulanan (Januari – Desember `<tahun aktif>`)* dengan label nama bulan lengkap (Januari–Desember).
- **Audit Kepatuhan Penamaan Global**:
  - Standar slot penamaan `[SISI_] [POSISI_] [KETINGGIAN_] NAMA [_DETAIL]` (`UPPER_SNAKE_CASE`, larangan spasi, larangan titik desimal `5.2 → 5_2`, larangan `_V1`/`_V2`, larangan suffix sementara `_OLD`/`_NEW`/`_BACKUP`/`_COPY`).
  - Dukungan varian assembly resmi `.SLDASM`: `<NAMA>_ASSEMBLY.SLDASM` beserta suffix `_KEEPER`, `_BALANCE`, `_URDF` (`ROBOT_ASSEMBLY_URDF.SLDASM`, `BODY_KEEPER_ASSEMBLY.SLDASM`, `LEG_BALANCE_ASSEMBLY.SLDASM`).
  - **Whitelist COTS**: File pabrikan (`MX-28`, `MX-64`, `MX-106`, `HN07-N101`, `HN07-i101`, `HN05-i101`, `FR05-F101`, `NUC7i5BN-NUC7i7BN`, `Battery4S2200mAh40C`, `Battery3S`, `XT60MaleConnector`, dll.) atau bertanda komersial lolos audit otomatis.
  - **Pengecualian ROS / URDF (`2026/URDF/`)**: File `.urdf`, `.xacro`, `.yaml`, `.launch`, `.stl`, `.dae` diizinkan memakai konvensi ROS `lowercase_snake_case`.
  - Fitur **Perbaiki** satuan (`computeAutoFix` mempertahankan `_KEEPER`/`_BALANCE`/`_URDF`), **Perbaiki Semua**, dan **Undo**.

### 4. Tab 3 — Panduan & Data Diperlukan
- **Generator Nama File R-SCUAD Interaktif**: Input Nama Komponen default kosong dengan placeholder `COMPONENT`, mendukung opsi **Varian Assembly** (`_KEEPER`, `_BALANCE`, `_URDF`) untuk `.SLDASM` serta sanitasi titik desimal ke `_`.
- **Dokumentasi Global R-SCUAD**, **Catatan Perawatan SolidWorks** (`Lock All`/`Break All` External Reference, `Suppress` servo `MX-28`, perbaikan lisensi `(-15,10,10061)`), serta **Panduan Penggunaan Status Desain** (`Draft`, `In Progress`, `Review`, `Revisi`, `Approved`, `Manufaktur`).
- **Manajemen Master Data & Backup**: Kelola daftar Desainer (default reset: `Tim Mekanik (Alumni)`) & Material (default reset: `Komponen Komersial`), **Ekspor Excel (.xlsx)**, **Ekspor/Impor CSV** (termasuk **Template CSV**), **Ekspor/Impor JSON**, dan **Reset** bersih tanpa data dummy.

### 5. Ekspor Excel (`.xlsx`) Multi-Sheet (`exceljs`)
Menghasilkan file `R-SCUAD_CAD_Tracker_<tahun>_<YYYY-MM-DD>.xlsx` siap cetak (*Landscape, fitToWidth*) dengan **3 sheet**:
1. **Tracker Perkembangan**: 16 kolom terstruktur, header gelap, zebra striping, `wrapText`, warna semantik Status & Kepatuhan, **Freeze Panes**, dan **AutoFilter**.
2. **Ringkasan Dashboard**: Tabel KPI utama, Progress per Assembly, dan Kontribusi per Desainer.
3. **Audit Penamaan**: Daftar pelanggaran penamaan global beserta detail error dan rekomendasi perbaikan otomatis.

### 6. Sinkronisasi GitHub Dua Arah, CSV Ketat & Upload/Unduh CAD
- **Adapter JSON Dua Arah (`trackerJsonAdapter.js`)**: `parseTrackerJson` mendukung pembacaan format PLM (`designs`) maupun format flat `R-SCUAD-BASE-DESIGN` (`year`, `updated_at`, `summary`, `components`), sementara `serializeTrackerJson` menulis format ganda saat **3. Push ke GitHub** agar tetap kompatibel untuk web maupun pembacaan skrip.
- **Auto-Sync Tree & CAD (`syncDesignsWithGithubTree`)**: Saat login atau klik **Sync Folder**, file `.SLDPRT`/`.SLDASM` baru di GitHub otomatis masuk tracker (part non-komersial default `Tim Mekanik (Alumni)` / `In Progress`; part COTS default `Pabrikan / COTS` / `Approved`), flag `.STEP`/`.DXF` terdeteksi otomatis, file lock `~$` diabaikan, dan hanya item ber-path persis sama (`Folder Path + Nama File`) yang digabung — item berbeda path/nama tetap dipertahankan di filter `Belum di GitHub`.
- **Impor CSV Normalisasi & Mode Ketat (`csvHelper.js`)**: Menghapus BOM otomatis, menormalisasi `Assembly`, `Status`, `Varian`, dan format tanggal Excel (`DD/MM/YYYY` → `YYYY-MM-DD`), serta memperbarui item yang path & nama filenya cocok persis dengan repo.
- **Pengingat Perubahan Belum di-Push**: Menampilkan badge **`Belum di-Push`** yang berkedip di header, banner peringatan kuning di bagian atas dengan tombol satu klik **`Push ke GitHub Sekarang`**, serta konfirmasi browser (`beforeunload`) sebelum me-refresh atau menutup tab agar perubahan lokal tidak hilang tertimpa Auto-Pull.
- **Upload File Fisik Langsung (Maks. 50 MB / file)** & **Unduh CAD / Repo `.ZIP`** dengan deteksi pointer **Git LFS**.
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
├── .github/workflows/deploy.yml            # Workflow GitHub Actions untuk GitHub Pages
├── public/
│   ├── rscuad-logo.jpg                     # Favicon & aset publik
│   └── template_impor_cad_rscuad.csv       # Template CSV siap pakai untuk impor massal CAD
├── src/
│   ├── assets/rscuad-logo.jpg              # Avatar logo R-SCUAD
│   ├── components/
│   │   ├── DashboardView.jsx               # KPI, grafik Recharts, modal CAD desainer, audit & log
│   │   ├── GuideView.jsx                   # Generator nama file, panduan aturan/status, Excel/CSV/JSON
│   │   ├── LineageGraph.jsx                # Diagram alur versi (tali SVG)
│   │   ├── Modals.jsx                      # SearchableSelect, Form desain (+upload CAD), GitHub Sync, Auto-Fix
│   │   ├── PrivateRepoLoginGate.jsx        # Gerbang login PAT repo private
│   │   ├── StatusBadge.jsx                 # Badge status (Draft, In Progress, Review, Revisi, Approved, Manufaktur)
│   │   ├── TrackerTable.jsx                # Tabel tracker, filter Belum di GitHub & Siap Push, varian/status & kolom Aksi sticky
│   │   └── TreeExplorer.jsx                # Tree folder & Inspector Properti CAD
│   ├── data/seed2026.js                    # LOCKED_REPO, NAV_STATE_KEY, VARIANT_OPTIONS, COTS/DEFAULT_DESIGNER & tree 2026
│   ├── utils/
│   │   ├── csvHelper.js                    # Ekspor & impor CSV (normalisasi tanggal, status, assembly, varian)
│   │   ├── excelExport.js                  # Ekspor Excel (.xlsx) 3 sheet dengan ExcelJS
│   │   ├── namingValidator.js              # Validasi penamaan global, whitelist COTS/URDF, Auto-Fix & Base64
│   │   └── trackerJsonAdapter.js           # Adapter JSON dua arah (components ↔ PLM), pembersih seed lama & sync tree GitHub
│   ├── App.jsx                             # Komponen utama, state persisten, impor CSV ketat & integrasi GitHub API
│   ├── index.css                           # Konfigurasi Tailwind v4 & tema font
│   └── main.jsx                            # Entry point React
├── .oxlintrc.json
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
- **Push File CAD via Terminal / GitHub Desktop**: Disarankan untuk file besar (`> 50 MB`), `.SLDASM`, rename/pindah folder banyak file sekaligus, atau update `URDF/`. Setelah push ke `R-SCUAD-BASE-DESIGN`, buka/refresh Web Tracker agar daftar file otomatis tersinkron, lalu perbarui **Status** & **Desainer** di tabel dan klik **GitHub Sync → `3. Push ke GitHub`**.
- **Tambah / Edit / Impor Massal CSV via Web**: Gunakan **`+ Desain Baru`**, **Edit**, atau **Panduan → Impor CSV**, cek item dengan filter **`Belum di GitHub`** atau **`Siap Push`** bila ada path/nama yang baru disesuaikan dengan repo, lalu klik tombol **`Push ke GitHub Sekarang`** di banner atas (atau **GitHub Sync → `3. Push ke GitHub`**) sebelum me-refresh agar perubahan tersimpan permanen di `2026/tracker_data.json`.

---
*Catatan: Jangan me-push file SolidWorks langsung ke repository UI ini. Simpan seluruh file `.SLDPRT`, `.SLDASM`, `.STEP`, `.DXF`, dan `tracker_data.json` hanya di repository private `RSCUAD-TEAM/R-SCUAD-BASE-DESIGN`.*
