# K03 DompetKu: Challenge dan Perbandingan IaaS vs PaaS

## Challenge K03: Pengamanan Flexible Server

Server `db-k03-dompetku-7291` mewajibkan TLS (`require_secure_transport=ON`) dan firewall hanya mengizinkan layanan Azure.

| Pengujian | Hasil |
|---|---|
| Koneksi dari laptop | Ditolak (ERROR 2002, timeout 10060) |
| Koneksi tanpa TLS dari Cloud Shell | Ditolak (ERROR 3159) |
| Koneksi dengan TLS dari Cloud Shell | Berhasil |
| Koneksi dari Web App | Berhasil (`/health`: connected) |

## Perbandingan IaaS vs PaaS

| Aspek | IaaS (VM + Docker Compose) | PaaS (App Service + Flexible Server) |
|---|---|---|
| Dikelola tim | OS, patch, Docker, container app dan database, volume, backup, NSG | Kode, konfigurasi, data, aturan akses |
| Jumlah langkah deploy | ±7: buat VM, atur NSG, buat swap, pasang Docker, salin compose dan .env, pull dan up, migrasi/seed | ±6: buat App Service, buat database dan firewall, isi env vars, hubungkan Deployment Center, migrasi/seed, verifikasi |
| Waktu push sampai live | Belum diukur (pipeline Jenkins + VM) | 1 menit 7 detik (run #3, update footer); tiga run: 1m 2s sampai 1m 26s, durasi GitHub Actions |
| Melihat log | `docker compose logs` | Log stream dan tab GitHub Actions |
| Scaling | Ganti ukuran VM atau tambah VM secara manual | Naik tier atau tambah instance (tidak tersedia di F1) |
| Keterbatasan | RAM 1 GB sehingga perlu swap | Kuota CPU F1 60 menit per hari, tanpa deployment slot |

## Estimasi Biaya Bulanan (East Asia, 730 jam, USD, pay as you go)

### Skala praktikum

| Komponen | IaaS | PaaS |
|---|---|---|
| VM B2ats v2 Linux + disk Standard SSD E4 | 11.96 | - |
| IP publik Standard statis | 3.65 | - |
| App Service Linux F1 | - | 0.00 |
| MySQL Flexible Server B1ms, 20 GiB | - | 23.88 |
| **Total per bulan** | **15.61** | **23.88** |

Total kedua jalur: $39.49 per bulan. Sumber: Azure Pricing Calculator, 27 Desember 2026. Jatah gratis Azure for Students dapat mengurangi tagihan.

### Skala produksi kecil

| Komponen | IaaS | PaaS |
|---|---|---|
| VM B2s Linux + disk Standard SSD E4 | 45.03 | - |
| IP publik Standard statis | 3.65 | - |
| App Service Linux B1 | - | 14.60 |
| MySQL Flexible Server B1ms, 20 GiB | - | 23.88 |
| **Total per bulan** | **48.68** | **38.48** |

## Rekomendasi

Untuk DompetKu, kami merekomendasikan jalur PaaS, meskipun pada skala praktikum biayanya $8.27 per bulan lebih mahal daripada IaaS ($23.88 dibanding $15.61). Aplikasi ini menyimpan data saldo, sehingga database terkelola dengan TLS wajib, firewall, dan backup otomatis mengurangi pekerjaan pengamanan yang harus dilakukan tim. Deployment juga otomatis lewat GitHub Actions, dan tim tidak perlu mengurus patch sistem operasi.

Tier F1 hanya cocok untuk praktikum karena kuota CPU-nya terbatas (60 menit per hari). Untuk produksi kecil, gunakan minimal App Service B1. Jalur VM tetap layak jika tim membutuhkan kendali penuh atas server dan sanggup merawatnya sendiri. Pada skala produksi kecil, PaaS ($38.48) lebih murah $10.20 per bulan daripada IaaS ($48.68).
