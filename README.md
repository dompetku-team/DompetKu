# DompetKu - Modern E-Wallet Kantin Kampus

Aplikasi e-wallet terintegrasi dan modern untuk transaksi mahasiswa di kantin kampus (top-up saldo, transfer instan ber-PIN, pembayaran merchant kantin kampus via kode/QR, manajemen limit harian, riwayat lengkap & ekspor CSV).

Dirancang dengan standar UI setara aplikasi fintech modern (GoPay / DANA / OVO), arsitektur modular, keamanan level transaksi, serta siap di-Dockerize dan dideploy melalui pipeline CI/CD Jenkins.

---

## Fitur Unggulan Aplikasi

###  Frontend (Modern E-Wallet Experience)
- **Desain Mobile-First & Desktop Dua Kolom**: Dilengkapi bottom navigation bar di layar mobile (Beranda, Bayar, Riwayat, Profil) dan sidebar kiri elegan di layar desktop.
- **Dark Mode Penuh**: Mendukung tema gelap (*Dark Mode*) dengan toggle instan, tersimpan otomatis di `localStorage`, serta sinkron dengan preferensi sistem operasi.
- **Visualisasi Arus Kas (Grafik Recharts)**: Bar chart interaktif perbandingan uang masuk vs uang keluar dengan filter periode 7 hari dan 30 hari terakhir.
- **Indikator Batas Transfer Harian**: Progress bar visual untuk memantau sisa limit harian (maks. Rp2.000.000 / hari) secara *real-time*.
- **Keamanan PIN 6-Digit (PinPad)**: Keypad numerik interaktif beranimasi (mendukung klik tombol dan keyboard fisik) dengan proteksi 5x salah dikunci 15 menit.
- **Wizard Transfer 3 Langkah**:
  1. Pencarian nomor dompet 10-digit / pilih dari kontak favorit -> nama penerima tersamarkan secara otomatis (*masked*).
  2. Masukkan nominal & catatan transfer.
  3. Konfirmasi ringkasan & PIN 6-digit -> Tampilan sukses dengan pintasan "Lihat Struk" dan "Simpan ke Kontak".
- **Pembayaran Kantin Kampus**:
  - Kartu daftar merchant aktif (Kantin Bu Sri, Kopi Pojok, Warung Geprek, Fotokopi Kampus).
  - Tombol Pindai QR / Masukkan Kode Merchant manual.
  - Pembayaran tidak mengurangi batas transfer harian mahasiswa.
- **Terima Saldo & Kode QR (QR Code)**: Menampilkan QR code dompet dinamis (`qrcode.react`), tombol salin nomor, dan integrasi Web Share API.
- **Riwayat Mutasi & Ekspor CSV**: Filter tipe mutasi, rentang tanggal, pencarian catatan (*search*), pengelompokan tanggal cerdas (*Hari ini, Kemarin*), pagination, serta tombol **Export CSV** dengan proteksi formula injection.
- **Struk Transaksi Digital**: Tampilan bukti transaksi formal lengkap dengan Reference ID (UUID), detail saldo sebelum/sesudah, dan tombol cetak struk (`window.print()`).
- **Kelola Kontak Favorit & Akun**: Manajemen kontak rekan kampus, ganti nama, ubah password, dan ubah PIN.
- **Halaman Status Diagnostik (`/status`)**: Menampilkan uptime, status backend Express, dan status koneksi database MySQL dengan auto-refresh setiap 10 detik.

###  Backend (Keamanan & Ketahanan Bisnis)
- **Node.js 20, Express 4, CommonJS**.
- **MySQL 8 via Knex & mysql2** dengan migrasi skema dan seeder.
- **Aturan Bisnis Ketat**:
  - Saldo tidak pernah negatif (`CHECK balance >= 0`).
  - Transfer dan pembayaran atomik (`SELECT ... FOR UPDATE` berurutan mencegah *deadlock* & *race condition*).
  - Minimal transaksi Rp1.000.
  - Limit harian Rp2.000.000 (zona waktu Asia/Jakarta).
  - Idempotency-Key (UUID) per aksi submit mencegah transaksi ganda.
  - Rate limiting & proteksi brute-force PIN.
- **100% In-Memory Test Suite**: 34 unit test berjalan tanpa database eksternal (`npm test`).

---

## Arsitektur & Teknologi

```text
DompetKu/
├── backend/
│   ├── src/
│   │   ├── app.js               # Express app (export tanpa listen, siap di-test)
│   │   ├── server.js            # Entry point listener pada PORT (default 8000)
│   │   ├── config/env.js        # Konfigurasi dotenv
│   │   ├── db/                  # Migrasi & Seeder Knex
│   │   ├── middleware/          # JWT auth, error handler, rate limiter, validasi Zod
│   │   ├── repositories/        # Data access: MySQL & In-Memory (dual-mode)
│   │   ├── services/            # Logika bisnis (auth, wallet, contact)
│   │   ├── utils/               # Masking, CSV, security, date timezone
│   │   └── routes/              # Health, Auth, Profile, Wallet, Merchant, Contact
│   ├── public/                  # Berkas build frontend yang disajikan oleh Express
│   ├── tests/                   # 34 unit test Jest (100% in-memory)
│   ├── knexfile.js
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/          # Button, Input, AmountInput, Modal, PinPad, Badge, Skeleton, EmptyState, Navbar, Sidebar, BottomNav
│   │   ├── context/             # AuthContext, ThemeContext (Dark Mode), ToastContext
│   │   ├── pages/               # Landing (/), Login, Register, Dashboard, Riwayat, TransactionReceipt, Profil, Status, NotFound
│   │   ├── services/api.js      # Axios instance, interceptor 401, auto Idempotency-Key
│   │   └── utils/               # formatRupiah, formatDate, errorHandler (pesan Indonesia ramah)
│   ├── scripts/copy-dist.js     # Build & copy script ke backend/public
│   ├── vite.config.js
│   ├── tailwind.config.js       # Palette teal/emerald, dark mode 'class'
│   └── package.json
└── README.md
```

---

## Akun Demo Pengujian (dari Seeder)

| Nama Mahasiswa | Email | Password | No. Dompet | Saldo Awal | Status PIN |
|---|---|---|---|---|---|
| **Budi Santoso** | `budi@kampus.id` | `password123` | `1000000001` | Rp500.000 | Belum Atur PIN |
| **Sari Dewi** | `sari@kampus.id` | `password123` | `1000000002` | Rp250.000 | Belum Atur PIN |
| **Andi Wijaya** | `andi@kampus.id` | `password123` | `1000000003` | Rp100.000 | Belum Atur PIN |

---

## Daftar Merchant Kantin Kampus (Seeder)

| Nama Merchant | Kode Merchant | No. Dompet Merchant |
|---|---|---|
| **Kantin Bu Sri** | `KANTIN-001` | `2000000001` |
| **Kopi Pojok** | `KANTIN-002` | `2000000002` |
| **Warung Geprek** | `KANTIN-003` | `2000000003` |
| **Fotokopi Kampus** | `KANTIN-004` | `2000000004` |

---

## Cara Menjalankan & Menguji Aplikasi

### Opsi 1: Menjalankan Fullstack Terintegrasi (Rekomendasi)
Backend Express menyajikan API di `/api` sekaligus menyajikan frontend statis di origin yang sama (`http://localhost:8000`):

1. **Build Frontend**:
   ```bash
   cd frontend
   npm run build:copy
   ```
2. **Jalankan Backend Server**:
   ```bash
   cd ../backend
   npm start
   ```
3. Buka browser di: **`http://localhost:8000`**

---

### Opsi 2: Mode Development (Hot Reload Frontend)
Jika ingin mengedit antarmuka secara *live*:
1. Jalankan backend:
   ```bash
   cd backend
   npm start
   ```
2. Di terminal terpisah, jalankan Vite dev server:
   ```bash
   cd frontend
   npm run dev
   ```
3. Buka: **`http://localhost:5173`** (request API otomatis di-proxy ke port 8000).

---

## Skenario Pengujian Alur Lengkap (User Journey)

1. **Akses Beranda Publik (`/`)**:
   - Buka `http://localhost:8000/`. Perhatikan hero modern "Dompet digital kantin kampus" dan 3 fitur keunggulan.
2. **Masuk / Login**:
   - Klik **Masuk**, masukkan email `budi@kampus.id` dan password `password123`.
3. **Banner Onboarding PIN**:
   - Pada Dashboard, perhatikan banner peringatan oranye: *"Amankan Dompet: Atur PIN Transaksi 6-Digit"*.
   - Klik **Atur PIN Sekarang**, masukkan 6 digit PIN (misal: `123456`) dan konfirmasi ulang.
4. **Top-Up Saldo**:
   - Klik aksi cepat **Top Up**.
   - Pilih preset chip `Rp50.000` atau ketik nominal.
   - Klik **Top-up Sekarang**. Saldo akun langsung bertambah secara *real-time*.
5. **Transfer Saldo Antar Teman**:
   - Klik tombol **Transfer**.
   - Masukkan nomor dompet Sari Dewi: `1000000002`.
   - Klik **Cek Penerima**, nama penerima tampil otomatis tersamarkan (`S*** D***`).
   - Masukkan nominal transfer (misal: `Rp25.000`) dan catatan *"Uang makan siang"*.
   - Masukkan PIN 6-digit pada PinPad.
   - Transaksi sukses! Klik **Simpan ke Kontak Favorit** dan **Lihat Struk Transaksi**.
6. **Pembayaran Merchant Kantin**:
   - Klik tombol **Bayar** (pada dashboard, bottom nav, atau sidebar).
   - Pilih merchant *"Warung Geprek"* (atau masukkan kode `KANTIN-003`).
   - Masukkan nominal pembayaran (misal: `Rp18.000`) dan catatan *"Ayam geprek level 2"*.
   - Masukkan PIN 6-digit.
   - Pembayaran sukses dan saldo terpotong tanpa mengurangi batas limit transfer harian!
7. **Pantau Arus Kas & Limit Harian**:
   - Perhatikan **Progress Bar Batas Transfer Harian** ter-update sesuai transfer keluar yang dilakukan.
   - Perhatikan **Grafik Batang (Recharts)** menampilkan perbandingan Total Masuk vs Total Keluar.
8. **Riwayat & Ekspor CSV**:
   - Buka menu **Riwayat Transaksi**.
   - Coba filter transaksi berdasarkan jenis (*Top Up, Transfer Masuk, Transfer Keluar, Pembayaran*).
   - Klik tombol **Export Laporan (.CSV)** untuk mengunduh mutasi ledger dalam format spreadsheet.
9. **Uji Dark Mode**:
   - Klik ikon Bulan/Matahari pada navbar atas atau toggle di menu **Profil**. Seluruh elemen beralih ke palet gelap (*Dark Teal/Slate*) yang nyaman di mata.

---

## Screenshot Antarmuka (Preview)

| Halaman | Deskripsi |
|---|---|
| **Landing Page** | `[Screenshot: Hero modern, 3 keunggulan, dark mode toggle, CTA buttons]` |
| **Login & Register** | `[Screenshot: Split screen dengan ilustrasi, password strength meter]` |
| **Dashboard** | `[Screenshot: Kartu saldo gradien, tombol aksi cepat, progress bar limit, grafik arus kas, kontak favorit]` |
| **PinPad & Transfer Wizard** | `[Screenshot: Keypad 6-digit interaktif, masked lookup penerima, bukti sukses]` |
| **Bayar Kantin** | `[Screenshot: Katalog merchant kantin, modal QR code, pembayaran instan]` |
| **Struk Transaksi** | `[Screenshot: Layout struk digital, reference ID audit trail, tombol cetak]` |
| **Riwayat & CSV** | `[Screenshot: Grouping tanggal, badge berwarna, pagination, export CSV]` |
| **Status Diagnostik** | `[Screenshot: GET /health status backend & database dengan auto-refresh 10 detik]` |

---

## Lisensi
Proyek ini dibuat untuk keperluan akademik dan sistem kantin kampus.
