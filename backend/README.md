# DompetKu - Backend Service (Upgraded)

Backend aplikasi e-wallet untuk kantin kampus "DompetKu" yang dibangun dengan Node.js, Express, Knex, dan MySQL 8. Layanan ini mendukung manajemen saldo, top-up, transfer atomik antar-mahasiswa, pembayaran merchant kantin kampus, PIN transaksi 6 digit, buku kontak tersimpan, ekspor ledger CSV (aman dari CSV injection), dan monitoring limit harian.

---

## Daftar Isi
- [Teknologi](#teknologi)
- [Struktur Folder](#struktur-folder)
- [Instalasi dan Konfigurasi](#instalasi-dan-konfigurasi)
- [Migrasi & Seeder Database](#migrasi--seeder-database)
- [Menjalankan Pengujian (Testing)](#menjalankan-pengujian-testing)
- [Fitur Baru & Aturan Bisnis](#fitur-baru--aturan-bisnis)
- [Daftar Endpoint & Contoh cURL](#daftar-endpoint--contoh-curl)

---

## Teknologi
- **Runtime & Framework**: Node.js 20, Express 4 (CommonJS)
- **Database**: MySQL 8 via `mysql2` & `knex`
- **Autentikasi & Keamanan**: `jsonwebtoken` (JWT), `bcryptjs`, `express-rate-limit` (20 req/menit pada `/api/auth/*`)
- **Validasi Data**: `zod`
- **Testing**: `jest` + `supertest` (100% In-memory testing tanpa dependency DB)

---

## Struktur Folder
```text
backend/
├── src/
│   ├── app.js               # Inisialisasi Express & Dependency Injection
│   ├── server.js            # Entry point listener server (PORT 8000)
│   ├── config/
│   │   └── env.js           # Konfigurasi environment variables
│   ├── db/
│   │   ├── knex.js          # Inisialisasi Knex instance
│   │   ├── migrations/      # Skrip migrasi tabel knex
│   │   └── seeds/           # Data seeder idempotent akun demo & merchant
│   ├── middleware/
│   │   ├── auth.js          # Verifikasi JWT Bearer Token
│   │   ├── errorHandler.js  # Format error JSON standar konsisten
│   │   ├── rateLimiter.js   # Rate limiting auth (20 req/menit)
│   │   └── validate.js      # Middleware validasi Zod
│   ├── repositories/
│   │   ├── walletRepository.mysql.js   # Akses database MySQL (Produksi)
│   │   ├── walletRepository.memory.js  # In-memory repo dengan snapshot/rollback (Testing)
│   │   └── index.js
│   ├── services/
│   │   ├── authService.js   # Autentikasi, PIN 6 digit, & profil
│   │   ├── walletService.js # Aturan bisnis transfer, bayar merchant, ledger, summary
│   │   ├── contactService.js# Manajemen kontak tersimpan & lookup
│   │   └── healthService.js # Pemeriksaan koneksi database
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── profileRoutes.js
│   │   ├── walletRoutes.js
│   │   ├── merchantRoutes.js
│   │   ├── contactRoutes.js
│   │   └── healthRoutes.js
│   └── utils/
│       ├── date.js          # Perhitungan zona waktu Asia/Jakarta (WIB)
│       ├── masking.js       # Penyamaran nama pemilik dompet
│       ├── csv.js           # Generator CSV & pencegahan CSV injection
│       └── security.js      # Hashing bcrypt (rounds 4 saat test, 10 di dev/prod)
├── tests/
│   ├── businessRules.test.js # Test aturan bisnis transfer & saldo
│   ├── apiEndpoints.test.js  # Test integrasi endpoint dasar
│   └── newFeatures.test.js   # 16 test fitur baru (PIN, Bayar, Kontak, CSV, Summary)
├── knexfile.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

---

## Instalasi dan Konfigurasi

1. Masuk ke direktori `backend`:
   ```bash
   cd backend
   npm install
   ```

2. Salin berkas `.env.example` ke `.env` lalu sesuaikan kredensial:
   ```bash
   cp .env.example .env
   ```

### Pengaturan deployment

- Server bind ke `0.0.0.0` dan memakai `PORT` (fallback `8000`). Docker Compose memakai `APP_PORT` untuk port HTTP host.
- `DB_SSL` default `false`. Untuk MySQL Flexible Server, set `DB_SSL=true`; koneksi memverifikasi sertifikat server. Isi `DB_SSL_CA_PATH` dengan path file CA bila CA khusus diperlukan. Opsi ini berlaku untuk runtime, migrasi, dan seeder.
- `TRUST_PROXY` kosong secara default. Di App Service, set sesuai jumlah hop proxy tepercaya (umumnya `1`) agar alamat klien dan rate limit dibaca dengan benar.
- `FORCE_HTTPS=true` hanya bila HTTPS dipaksakan di depan aplikasi; ini mengaktifkan header HSTS. Biarkan tidak aktif untuk akses HTTP langsung di VM.

---

## Migrasi & Seeder Database

> **Penting**: Migrasi tidak berjalan otomatis saat server start agar aman saat diorkestrasi via Docker / CI-CD pipeline.

- Menjalankan migrasi database:
  ```bash
  npm run migrate
  ```
- Menjalankan seeder (idempotent, aman dijalankan berulang kali):
  ```bash
  npm run seed
  ```

### Data Akun Seeder
| Tipe | Nama | Identifikasi / Email | Password | PIN | No. Dompet | Saldo Awal |
|---|---|---|---|---|---|---|
| User | Budi Santoso | `budi@kampus.id` | `password123` | `123456` | `1000000001` | Rp 500.000 |
| User | Sari Dewi | `sari@kampus.id` | `password123` | `123456` | `1000000002` | Rp 250.000 |
| User | Andi Wijaya | `andi@kampus.id` | `password123` | `123456` | `1000000003` | Rp 100.000 |
| Merchant | Kantin Bu Sri | Kode: `KANTIN-001` | - | - | `9000000001` | Rp 150.000 |
| Merchant | Kopi Pojok | Kode: `KANTIN-002` | - | - | `9000000002` | Rp 80.000 |
| Merchant | Warung Geprek | Kode: `KANTIN-003` | - | - | `9000000003` | Rp 250.000 |
| Merchant | Fotokopi Kampus | Kode: `KANTIN-004` | - | - | `9000000004` | Rp 50.000 |

---

## Menjalankan Pengujian (Testing)

Semua pengujian berjalan di memori tanpa membutuhkan database MySQL aktif:
```bash
npm test
```
*Hasil: 34 tests passed (100% green).*

---

## Fitur Baru & Aturan Bisnis

1. **PIN Transaksi 6 Digit**:
   - Transfer dan Pembayaran merchant WAJIB menyertakan field `pin`.
   - Top-up saldo TIDAK membutuhkan PIN.
   - PIN salah mengembalikan status `403` kode `INVALID_PIN` beserta sisa percobaan.
   - 5 kali salah berturut-turut mengunci akun selama 15 menit (`423`, `PIN_LOCKED`, menyertakan `locked_until`).
   - PIN yang benar mereset counter percobaan ke 0.
   - Pengguna yang belum mengatur PIN ditolak dengan `403` kode `PIN_NOT_SET`.
   - Verifikasi PIN dilakukan sebelum mutasi saldo dan kegagalan PIN tidak menghabiskan Idempotency-Key.

2. **Pembayaran Merchant Kantin (`/api/wallet/pay`)**:
   - Bersifat atomik (kunci kedua wallet urut ID menaik `SELECT ... FOR UPDATE`).
   - Menghasilkan ledger `PAYMENT` untuk pembeli dan `PAYMENT_IN` untuk merchant dengan `reference_id` UUID yang sama.
   - **Catatan Penting**: Pembayaran merchant **TIDAK dihitung ke limit transfer harian** (limit Rp2.000.000 hanya mengakumulasi `TRANSFER_OUT`).

3. **Aturan Masking Nama Pemilik Dompet**:
   - Tiap kata dalam nama menampilkan 2 huruf pertama lalu sisanya diganti tanda bintang (contoh: "Sari Wulandari" menjadi `Sa** Wu*******`).
   - Kata dengan panjang ≤ 2 huruf menampilkan 1 huruf lalu bintang (contoh: "Li" menjadi `L*`, "Al" menjadi `A*`).

4. **Pencegahan CSV Injection**:
   - Kolom keterangan pada file ekspor CSV yang diawali karakter formula berbahaya (`=`, `+`, `-`, `@`) secara otomatis diberi prefix petik satu (`'`) agar aman saat dibuka di spreadsheet.

---

## Daftar Endpoint & Contoh cURL

Semua response error mengikuti format standar:
```json
{
  "error": {
    "code": "KODE_ERROR",
    "message": "Pesan deskripsi kesalahan"
  }
}
```

### 1. Autentikasi & PIN
- **Set/Ubah PIN Transaksi**: `POST /api/auth/pin`
  ```bash
  curl -X POST http://localhost:8000/api/auth/pin \
    -H "Authorization: Bearer <TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{ "pin": "123456", "old_pin": "000000" }'
  ```

### 2. Profil Pengguna (`/api/me`)
- **Lihat Profil**: `GET /api/me`
  ```bash
  curl -X GET http://localhost:8000/api/me -H "Authorization: Bearer <TOKEN>"
  ```
- **Ubah Nama**: `PATCH /api/me`
  ```bash
  curl -X PATCH http://localhost:8000/api/me \
    -H "Authorization: Bearer <TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{ "name": "Budi Santoso S.Kom" }'
  ```
- **Ubah Password**: `POST /api/me/password`
  ```bash
  curl -X POST http://localhost:8000/api/me/password \
    -H "Authorization: Bearer <TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{ "old_password": "password123", "new_password": "passwordBaru123" }'
  ```

### 3. Merchant & Pembayaran
- **Daftar Merchant Aktif**: `GET /api/merchants`
  ```bash
  curl -X GET http://localhost:8000/api/merchants -H "Authorization: Bearer <TOKEN>"
  ```
- **Bayar Merchant**: `POST /api/wallet/pay`
  ```bash
  curl -X POST http://localhost:8000/api/wallet/pay \
    -H "Authorization: Bearer <TOKEN>" \
    -H "Idempotency-Key: bayar-makan-001" \
    -H "Content-Type: application/json" \
    -d '{
      "merchant_code": "KANTIN-001",
      "amount": 25000,
      "pin": "123456",
      "note": "Nasi ayam geprek"
    }'
  ```

### 4. Kontak Favorit & Lookup
- **Daftar Kontak**: `GET /api/contacts`
  ```bash
  curl -X GET http://localhost:8000/api/contacts -H "Authorization: Bearer <TOKEN>"
  ```
- **Simpan Kontak Baru**: `POST /api/contacts`
  ```bash
  curl -X POST http://localhost:8000/api/contacts \
    -H "Authorization: Bearer <TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{ "wallet_number": "1000000002", "alias": "Sari Dewi" }'
  ```
- **Hapus Kontak**: `DELETE /api/contacts/:id`
  ```bash
  curl -X DELETE http://localhost:8000/api/contacts/1 -H "Authorization: Bearer <TOKEN>"
  ```
- **Lookup Nama Pemilik Dompet**: `GET /api/wallet/lookup/:wallet_number`
  ```bash
  curl -X GET http://localhost:8000/api/wallet/lookup/1000000001 -H "Authorization: Bearer <TOKEN>"
  ```

### 5. Limit, Ringkasan, & Riwayat Lanjutan
- **Cek Sisa Limit Harian**: `GET /api/wallet/limit`
  ```bash
  curl -X GET http://localhost:8000/api/wallet/limit -H "Authorization: Bearer <TOKEN>"
  ```
- **Ringkasan Finansial**: `GET /api/wallet/summary?days=7` (atau `days=30`)
  ```bash
  curl -X GET "http://localhost:8000/api/wallet/summary?days=7" -H "Authorization: Bearer <TOKEN>"
  ```
- **Detail Transaksi**: `GET /api/wallet/transactions/:id`
  ```bash
  curl -X GET http://localhost:8000/api/wallet/transactions/1 -H "Authorization: Bearer <TOKEN>"
  ```
- **Riwayat dengan Filter**: `GET /api/wallet/transactions?type=PAYMENT&from=2026-11-01&to=2026-11-30&q=makan&page=1&limit=10`
  ```bash
  curl -X GET "http://localhost:8000/api/wallet/transactions?type=PAYMENT&page=1&limit=10" \
    -H "Authorization: Bearer <TOKEN>"
  ```
- **Ekspor Riwayat ke CSV**: `GET /api/wallet/transactions/export.csv`
  ```bash
  curl -X GET "http://localhost:8000/api/wallet/transactions/export.csv" \
    -H "Authorization: Bearer <TOKEN>" \
    -o mutasi.csv
  ```
