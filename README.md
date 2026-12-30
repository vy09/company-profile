<div align="center">

# ❄️ Dwi Teknik — Company Profile, Katalog AC & Sistem Operasional

**Platform web resmi Dwi Teknik (`https://dwiteknik.com`)** untuk layanan servis AC, penjualan unit baru & second bergaransi, sewa pendingin acara di Jabodetabek, serta dashboard manajemen internal (inquiry, katalog, galeri foto, dan pembukuan transaksi).

![Next.js](https://img.shields.io/badge/Next.js-16.4.6-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19.3.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7.10.1-2D3748?style=for-the-badge&logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0%2B-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

</div>

---

## 📑 Daftar Isi

- [✨ Fitur Utama](#-fitur-utama)
- [🛠️ Teknologi yang Digunakan](#️-teknologi-yang-digunakan)
- [📋 Prasyarat Instalasi](#-prasyarat-instalasi)
- [🚀 Instalasi & Penggunaan Lokal](#-instalasi--penggunaan-lokal)
- [🔐 Konfigurasi Environment Variables](#-konfigurasi-environment-variables)
- [📁 Susunan Project](#-susunan-project)
- [🧩 Penjelasan Modul, Tampilan & Alur Logika](#-penjelasan-modul-tampilan--alur-logika)
- [🔌 Referensi API](#-referensi-api)
- [🧪 Pengujian & Kualitas Kode](#-pengujian--kualitas-kode)
- [⚙️ Deployment & CI/CD (GitHub Actions + VPS)](#️-deployment--cicd-github-actions--vps)

---

## ✨ Fitur Utama

### 🌐 Website Publik (`https://dwiteknik.com`)
- **🏠 Company Profile & Layanan AC:** Informasi transparan untuk Cuci AC, Perbaikan AC, Bongkar & Pasang, Isi Freon, dan Perawatan Berkala lengkap dengan estimasi biaya awal.
- **🛒 Katalog Unit AC Baru & Second:** Daftar produk dinamis dari database dengan filter kondisi, kapasitas, spesifikasi, serta galeri foto produk (tampak depan, belakang, dan detail).
- **🎪 Sewa Pendingin Acara:** Kalkulator estimasi kebutuhan pendingin (dalam ruang / luar ruang) dan pemesanan sewa standing AC untuk event.
- **💬 Form Estimasi & Integrasi WhatsApp:** Pengunjung dapat mengirim permintaan layanan/produk/sewa yang tersimpan ke database (dilengkapi *rate limiting*) sekaligus langsung terhubung ke WhatsApp bisnis.
- **🔍 SEO & Structured Data:** Dilengkapi `sitemap.xml`, `robots.txt`, metadata OpenGraph/Twitter Card, dan JSON-LD `HVACBusiness` + `OfferCatalog`.

### 🛡️ Dashboard Admin Internal (`/admin`)
- **🔑 Autentikasi & RBAC:** Login aman dengan Better Auth untuk peran `admin` dan `super_admin` (halaman `/admin/*` dilindungi sesi server-side dan diblokir dari indeks mesin pencari).
- **📥 Manajemen Inquiry (`/admin/inquiries`):** Pencarian, filter, pembaruan status, dan catatan internal untuk setiap permintaan servis, pembelian unit, maupun sewa acara.
- **📦 Manajemen Katalog & Foto (`/admin/products`):** Tambah/ubah/hapus produk AC, ketersediaan stok, serta upload & kelola 3 foto wajib (depan, belakang, detail) ke Object Storage (S3/lokal).
- **💰 Pembukuan & Revenue (`/admin/transactions`):** Pencatatan pemasukan jasa/produk, pembelian unit/sparepart, serta biaya operasional dengan presisi `BigInt`. Ringkasan saldo bersih (*net balance*) khusus ditampilkan untuk `super_admin`.

---

## 🛠️ Teknologi yang Digunakan

| Lapisan | Teknologi |
| :--- | :--- |
| **Framework & UI** | Next.js `16.4.6` (App Router + Turbopack), React `19.3`, TypeScript `5`, Tailwind CSS `4.3`, Framer Motion, Lucide React |
| **Backend & Workspace** | `@dwi-teknik/backend` (npm workspace), Next.js Route Handlers (`/api/*`), Zod `4.6` |
| **Database & ORM** | MySQL `8.0.16+` / MariaDB `10.2.1+`, Prisma `7.10.1` (`@prisma/adapter-mariadb`) |
| **Autentikasi** | Better Auth `1.7.28` + `@better-auth/prisma-adapter` |
| **Object Storage** | AWS SDK S3 (`@aws-sdk/client-s3`) untuk bucket privat S3/MinIO (production) & penyimpanan lokal (development) |
| **Testing & Linting** | Vitest `4.1`, ESLint `9` (`eslint-config-next`) |
| **Infrastruktur & CI/CD** | GitHub Actions, VPS AlmaLinux 8, Nginx (HTTPS + Security Headers + Certbot), PM2 |

---

## 📋 Prasyarat Instalasi

Pastikan perangkat/server Anda sudah memiliki:
- **Node.js** `v20+` dan **npm** `v10+`
- **MySQL** `8.0.16+` atau **MariaDB** `10.2.1+`
- **Object Storage S3-compatible** (seperti AWS S3 / MinIO) jika menjalankan mode **production** (mode development dapat memakai `PRODUCT_IMAGE_STORAGE="local"`).

---

## 🚀 Instalasi & Penggunaan Lokal

### 1. Clone Repository
```bash
git clone https://github.com/vy09/company-profile.git
cd company-profile
```

### 2. Siapkan Database MySQL & Shadow Database
Buat database utama dan database shadow (`_web`) dengan collation `utf8mb4_unicode_ci` agar pencarian inquiry tetap *case-insensitive*:

```sql
CREATE DATABASE dwi_teknik CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE dwi_teknik_web CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Berikan hak akses standar ke database utama dan hak migrasi ke shadow database
GRANT ALL PRIVILEGES ON dwi_teknik.* TO 'APP_USER'@'localhost';
GRANT CREATE, ALTER, DROP, INDEX, REFERENCES ON dwi_teknik_web.* TO 'APP_USER'@'localhost';
FLUSH PRIVILEGES;
```

### 3. Salin & Sesuaikan `.env`
```bash
cp .env.example .env
```
Isi variabel di `.env` sesuai konfigurasi lokal Anda (lihat tabel [Environment Variables](#-konfigurasi-environment-variables)).

> **Catatan:** Pada mode production (`npm start`), Next.js memuat `.env.production` sebelum `.env`.

### 4. Install Dependencies & Inisialisasi Database
```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```
- `db:seed` mengimpor data awal layanan dan katalog AC berdasarkan slug/SKU tanpa menimpa produk yang sudah dikelola di dashboard.

### 5. Buat Akun Admin Awal (Bootstrap)
Isi variabel `BOOTSTRAP_SUPER_ADMIN_*` dan `BOOTSTRAP_ADMIN_*` di `.env` (password minimal 8 karakter dan berbeda untuk masing-masing akun), lalu jalankan:
```bash
npm run db:bootstrap-admin
```
*(Untuk mereset password akun yang sudah ada, jalankan `npm run db:bootstrap-admin --workspace=@dwi-teknik/backend -- --reset-password`. Hapus nilai bootstrap password dari `.env` setelah selesai).*

### 6. Jalankan Server Development
```bash
npm run dev
```
- Website publik: `http://localhost:3000`
- Login admin: `http://localhost:3000/admin/login`

---

## 🔐 Konfigurasi Environment Variables

| Variabel | Keterangan |
| :--- | :--- |
| `DATABASE_URL` | Connection string MySQL untuk Prisma, contoh: `mysql://USER:PASSWORD@localhost:3306/dwi_teknik` |
| `WEB_DATABASE_URL` | *(Opsional)* Override URL shadow database jika berbeda dari `<db>_web` |
| `BETTER_AUTH_URL` | URL kanonik aplikasi, contoh: `https://dwiteknik.com` |
| `BETTER_AUTH_SECRET` | Secret acak untuk Better Auth (minimal 32 karakter) |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Daftar origin browser yang diizinkan, dipisahkan koma |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Nomor WhatsApp bisnis yang tampil di website (contoh: `+62 896-6948-5772`) |
| `NEXT_PUBLIC_WHATSAPP_URL` | Tautan `https://wa.me/<nomor>` yang cocok dengan `NEXT_PUBLIC_WHATSAPP_NUMBER` |
| `PRODUCT_IMAGE_STORAGE` | `local` (khusus development, tersimpan di `.local-storage/product-images`) atau `s3` (wajib untuk production) |
| `S3_ENDPOINT` | URL endpoint S3 / MinIO |
| `S3_REGION` | Region object storage |
| `S3_BUCKET` | Nama bucket privat untuk foto produk |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Kredensial akses S3 |
| `BOOTSTRAP_SUPER_ADMIN_*` | `NAME`, `EMAIL`, `PASSWORD` untuk bootstrap akun `super_admin` |
| `BOOTSTRAP_ADMIN_*` | `NAME`, `EMAIL`, `PASSWORD` untuk bootstrap akun `admin` |

---

## 📁 Susunan Project

```text
company-profile/
├── .github/
│   └── workflows/
│       └── deploy.yml                # Pipeline CI/CD GitHub Actions ke VPS
├── packages/
│   └── backend/                      # Workspace @dwi-teknik/backend
│       ├── prisma/
│       │   ├── schema.prisma         # Skema MySQL (Auth, Produk, Gambar, Inquiry, Transaksi)
│       │   ├── migrations/           # Riwayat migrasi MySQL
│       │   ├── load-env.ts           # Loader .env untuk Prisma CLI
│       │   ├── seed.ts               # Seeder awal layanan & katalog AC
│       │   └── bootstrap-admin.ts    # Script pembuatan akun admin/super_admin
│       ├── prisma7.config.ts         # Konfigurasi Prisma 7
│       └── src/                      # Domain logic & validasi backend
│           ├── client.ts             # PrismaClient singleton + MariaDB adapter
│           ├── inquiries.ts          # Logika pembuatan, filter & update inquiry
│           ├── products.ts           # Logika katalog AC & validasi galeri
│           ├── transactions.ts       # Pencatatan transaksi & kalkulasi revenue
│           ├── storage.ts            # Adapter S3 & local storage + cleanup task
│           ├── schemas.ts            # Skema validasi Zod
│           ├── rate-limit.ts         # Rate limiter API publik
│           └── *.test.ts             # Unit test backend (Vitest)
├── public/                           # Aset statis (logo, favicon, foto hero & proyek)
├── src/
│   ├── lib/                          # Utilitas aplikasi Next.js
│   │   ├── auth.ts / auth-client.ts  # Konfigurasi Better Auth server & client
│   │   ├── admin-session.ts          # Penjaga sesi & otorisasi halaman admin
│   │   ├── admin-roles.ts            # Definisi hak akses admin vs super_admin
│   │   ├── admin-api.ts              # Helper fetch API dashboard
│   │   └── seo.ts                    # Konstanta metadata & URL kanonik SEO
│   └── app/
│       ├── layout.tsx                # Root layout, font & metadata global SEO
│       ├── page.tsx                  # Entry point publik + JSON-LD HVACBusiness
│       ├── robots.ts                 # Generator /robots.txt
│       ├── sitemap.ts                # Generator /sitemap.xml
│       ├── data/data.ts              # Data layanan, kota, dan helper WhatsApp
│       ├── component/
│       │   ├── layout/               # Header, Footer, HomePage, Logo, Floating WA
│       │   └── sections/             # Hero, Services, Catalog, Rental, Results, Reviews, Contact, QuickDialog
│       ├── admin/                    # Modul dashboard internal (noindex)
│       │   ├── layout.tsx            # Metadata noindex untuk seluruh /admin/*
│       │   ├── login/page.tsx        # Halaman login admin
│       │   ├── (dashboard)/          # Overview, Inquiries, Products, Transactions
│       │   └── components/           # Komponen manajer dashboard & dialog
│       └── api/                      # Route Handlers (Auth, Public & Admin API)
├── next.config.ts                    # Konfigurasi Next.js (Turbopack CSS & transpilePackages)
└── package.json                      # Root scripts & konfigurasi npm workspaces
```

---

## 🧩 Penjelasan Modul, Tampilan & Alur Logika

### 1. Tampilan Publik (`src/app/component/`)
- **Navigasi & Interaksi (`HomePage.tsx`):** Menggunakan `IntersectionObserver` untuk menyorot bagian aktif di navbar (`#beranda`, `#layanan`, `#jual-ac`, `#sewa-acara`, `#hasil-kerja`, `#ulasan`) serta mengelola modal detail layanan, produk, dan kalkulator sewa acara (`QuickDialog.tsx`).
- **Alur Inquiry Pelanggan:** Saat pengguna mengisi form *"Minta estimasi & jadwal"*, data dikirim ke `POST /api/inquiries`. Server membuang nilai estimasi harga dari sisi klien (agar tidak dimanipulasi), menyimpan inquiry ke MySQL dengan status awal, dan tetap menyediakan tombol *handoff* ke WhatsApp.

### 2. Manajemen Katalog & Gambar Produk (`products.ts` & `storage.ts`)
- Setiap pembuatan produk baru mewajibkan **3 foto** (`JPEG`, `PNG`, atau `WebP`, maksimal `5 MB` per file):
  - `sortOrder 0`: Tampak depan (foto utama).
  - `sortOrder 1`: Tampak belakang.
  - `sortOrder 2`: Detail produk.
- Pada mode production, gambar disimpan di **bucket S3 privat** dan di-stream melalui `GET /api/products/:id/images/:imageId` yang memvalidasi status aktif produk sebelum mengirimkan byte gambar.
- Penghapusan produk tetap mempertahankan histori inquiry/transaksi terkait (relasi produk dilepas) dan menjadwalkan penghapusan file gambar di storage secara aman (`storage-cleanup`).

### 3. Transaksi & Pembukuan (`transactions.ts`)
- Menyimpan nominal rupiah sebagai **`BigInt`** di MySQL dan menserialisasikannya sebagai `string` di API agar presisi tetap terjaga.
- Kategori dibedakan antara pemasukan (servis & penjualan unit) dan pengeluaran (pembelian AC, sparepart, operasional toko).
- Transaksi yang dibatalkan (`cancelled`) otomatis dikecualikan dari perhitungan total pendapatan.
- Pemilih inquiry pada form transaksi otomatis menyaring inquiry yang sudah selesai, dibatalkan, atau sudah memiliki transaksi lunas.

### 4. SEO & Visibilitas Mesin Pencari
- **`src/app/layout.tsx` & `src/lib/seo.ts`:** Mengatur `metadataBase` ke `https://dwiteknik.com`, canonical URL, OpenGraph (`id_ID`), dan Twitter Card.
- **`src/app/page.tsx`:** Menyisipkan JSON-LD **`HVACBusiness`** (nama bisnis, kontak WA, email, jam operasional `07.00–21.00`, area layanan Jakarta–Bekasi, serta `OfferCatalog`).
- **`robots.ts` & `admin/layout.tsx`:** Memblokir crawling `/admin/` dan `/api/` serta menyematkan `noindex, nofollow` di seluruh rute admin.

---

## 🔌 Referensi API

Semua endpoint JSON menggunakan format respons seragam:
- **Sukses:** `{ "data": ..., "error": null }`
- **Gagal:** `{ "data": null, "error": { "code": "...", "message": "..." } }`

| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/inquiries` | Publik (*rate-limited*) | Menyimpan inquiry servis, pembelian unit, atau sewa acara |
| `GET` | `/api/products` | Publik | Mengambil daftar produk aktif beserta metadata fotonya |
| `GET` | `/api/products/:id/images/:imageId` | Publik (produk aktif) | Streaming byte gambar produk dari private storage |
| `GET`, `POST` | `/api/auth/*` | Better Auth | Endpoint login dan manajemen sesi admin |
| `GET`, `POST` | `/api/admin/products` | Admin | Melihat seluruh katalog atau membuat produk baru |
| `PATCH`, `DELETE` | `/api/admin/products/:id` | Admin | Mengedit atau menghapus produk dan menjadwalkan cleanup gambar |
| `GET`, `POST` | `/api/admin/products/:id/images` | Admin | Melihat atau mengunggah foto produk |
| `PATCH`, `DELETE` | `/api/admin/products/:id/images/:imageId` | Admin | Mengganti metadata/foto atau menghapus foto produk |
| `GET` | `/api/admin/inquiries` | Admin | Cari/filter inquiry (`transactionOptions=true` untuk opsi transaksi) |
| `PATCH`, `DELETE` | `/api/admin/inquiries/:id` | Admin | Ubah status/catatan internal atau hapus inquiry |
| `GET`, `POST` | `/api/admin/transactions` | Admin | Catat atau filter pemasukan, pembelian, dan pengeluaran |
| `PATCH` | `/api/admin/transactions/:id` | Admin | Edit atau batalkan transaksi |
| `GET` | `/api/admin/revenue` | Admin | Ringkasan pemasukan & pengeluaran (`super_admin` menerima *net balance*) |
| `POST` | `/api/admin/storage-cleanup` | Admin | Menjalankan ulang task penghapusan objek storage yang tertunda |

---

## 🧪 Pengujian & Kualitas Kode

```bash
# Menjalankan ESLint
npm run lint

# Menjalankan seluruh unit test (Vitest)
npm run test
```

---

## ⚙️ Deployment & CI/CD (GitHub Actions + VPS)

Project ini sudah dilengkapi pipeline otomatis di [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) yang berjalan pada setiap `push` ke branch `master` (atau *manual dispatch*):

1. **Job `verify` (`ubuntu-latest`):** Menjalankan `npm ci`, `npm run db:generate`, `npm run lint`, dan `npm run test`.
2. **Job `deploy` (`ubuntu-latest` → VPS AlmaLinux 8):**
   - Mem-build aplikasi Next.js (Turbopack) di runner Ubuntu agar kompatibel dan hemat RAM VPS.
   - SSH ke VPS untuk `git fetch & reset`, `npm ci --include=dev`, memuat `.env.production`, lalu menjalankan `npm run db:generate` dan `npm run db:deploy`.
   - Mengunggah hasil build `.next` ke VPS dan me-restart proses PM2 (`dwi-nextjs`).

### GitHub Secrets yang Dibutuhkan
Atur di **Settings → Secrets and variables → Actions**:
- `VPS_HOST` — Alamat IP VPS
- `VPS_USER` — User SSH pemilik aplikasi (contoh: `deploy`)
- `VPS_SSH_KEY` — Private key SSH untuk autentikasi GitHub Actions
- `VPS_APP_DIR` — Path direktori aplikasi di VPS (contoh: `/home/deploy/app`)
- `VPS_PORT` — *(Opsional)* Port SSH VPS (default `22`)
