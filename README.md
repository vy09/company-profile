This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Backend MVP

Backend logic lives in the `@dwi-teknik/backend` npm workspace. The frontend stays in the root Next.js app and calls same-origin Route Handlers under `/api`; no separate CORS-enabled API server is needed.

### Setup

1. Provide MySQL 8.0.16+ (or MariaDB 10.2.1+). Product images use local private storage during development by default; production requires a private S3-compatible bucket (for example, S3 or MinIO). The local development server used for verification is MariaDB 10.4.32. Create the application database with a case-insensitive UTF-8 collation so inquiry search remains case-insensitive:

   ```sql
   CREATE DATABASE dwi_teknik CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE dwi_teknik_web CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

   Grant the application user its normal privileges on `dwi_teknik` and only migration privileges on the dedicated shadow database. Replace `APP_USER` and `APP_HOST` with the exact MySQL account used by `DATABASE_URL`:

   ```sql
   GRANT CREATE, ALTER, DROP, INDEX, REFERENCES
     ON dwi_teknik_web.* TO 'APP_USER'@'APP_HOST';
   ```

   Prisma derives the shadow database name by appending `_web` to the database name in `DATABASE_URL`. Set `WEB_DATABASE_URL` in `.env` only if you need to override that URL. The shadow database is reset by `prisma migrate dev`; do not use a database that contains application data.

2. Copy `.env.example` to `.env` and set the values for your environment. Do not commit `.env`.
   Next.js production runs load `.env.production` before `.env`; if using `npm start`, update `DATABASE_URL` in the production environment file and restart the server after changes. Development runs can use `.env` or the higher-priority development/local variants.
3. Install dependencies and initialize the schema:

   ```powershell
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

4. Set separate email, password (at least 8 characters), and name values for `BOOTSTRAP_SUPER_ADMIN_*` and `BOOTSTRAP_ADMIN_*` in `.env`, then run:

   ```powershell
   npm run db:bootstrap-admin
   ```

### Database model

The Prisma schema is the source of truth for the Better Auth tables (`User`,
`Session`, `Account`, `Verification`), seeded service and product catalog,
product images, the three inquiry types, operational transactions, rate-limit
buckets, and deferred object-storage cleanup tasks. Inquiries preserve a
product-name snapshot and use nullable type-specific columns; transaction
amounts are stored as `BIGINT` and summarized on the server. Transaction
categories distinguish service and product income from AC purchases, spare-part
purchases, and store operating expenses. Product images reference object
storage by key rather than storing binary data in MySQL.

The follow-up MySQL migration tightens request-aligned column widths, adds
dashboard query indexes and database checks for inquiry shape, image metadata,
catalog prices/capacity, and positive transaction amounts. API validation
remains authoritative for user-friendly errors. The initial migration is kept
immutable after deployment; later changes are additive migrations.

   This creates both accounts, or updates the roles of existing accounts with matching email addresses without changing their passwords. To explicitly replace the passwords of existing accounts with the values in `.env`, run `npm run db:bootstrap-admin --workspace=@dwi-teknik/backend -- --reset-password`. Use different email addresses and passwords. Remove the bootstrap passwords from the environment after it succeeds. Better Auth handles password hashing; public sign-up is disabled in the application.
5. Start the website with `npm run dev`; its `predev` hook regenerates Prisma Client from the current schema. In production, apply committed migrations with `npm run db:deploy`, then seed only if the initial service/product records are needed.

The seed imports the existing static service and product catalog by slug/SKU, creating missing records without overwriting products already managed in the dashboard. It does not import estimated prices as transactions. Product image files are stored in the private object bucket and streamed through an endpoint that checks the product is active.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL connection string used by Prisma, e.g. `mysql://USER:PASSWORD@localhost:3306/dwi_teknik` |
| `BETTER_AUTH_URL` | Canonical application URL |
| `BETTER_AUTH_SECRET` | Random Better Auth secret (at least 32 characters) |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Comma-separated allowed browser origins |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Formatted business WhatsApp number shown in the public contact details |
| `NEXT_PUBLIC_WHATSAPP_URL` | Matching `https://wa.me/<digits>` business contact link |
| `S3_ENDPOINT` | S3-compatible endpoint URL |
| `S3_REGION` | Storage region |
| `S3_BUCKET` | Private bucket used for product images |
| `PRODUCT_IMAGE_STORAGE` | `local` for development-only filesystem storage, or `s3`; production requires S3 |
| `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Object storage credentials |
| `BOOTSTRAP_SUPER_ADMIN_EMAIL` / `BOOTSTRAP_SUPER_ADMIN_PASSWORD` / `BOOTSTRAP_SUPER_ADMIN_NAME` | Super admin bootstrap values |
| `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` / `BOOTSTRAP_ADMIN_NAME` | Restricted admin bootstrap values |

### API

All JSON responses use `{ "data": ..., "error": null }` on success and `{ "data": null, "error": { "code": "...", "message": "..." } }` on failure. Admin routes require a Better Auth session with either the `admin` or `super_admin` role. Both roles can manage all inquiries and transaction categories and view the full revenue and expense breakdown; only `super_admin` receives the net balance. The transaction inquiry selector excludes completed/cancelled inquiries and inquiries with a paid transaction. Deleting an inquiry preserves related transactions but clears their inquiry link. Image streaming responses return the image bytes directly.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/inquiries` | Public, rate-limited | Store service, product, or rental inquiry; client price fields are discarded |
| `GET` | `/api/products` | Public | List active products and their active image metadata |
| `GET`, `POST` | `/api/admin/products` | Admin | List every catalog product or create a product |
| `PATCH`, `DELETE` | `/api/admin/products/:id` | Admin | Edit or permanently remove a product and queue its image cleanup |
| `GET` | `/api/admin/inquiries` | Admin | Search/filter all inquiries; `transactionOptions=true` returns only inquiries eligible for new transactions |
| `PATCH`, `DELETE` | `/api/admin/inquiries/:id` | Admin | Update status/internal note or delete an inquiry |
| `GET`, `POST` | `/api/admin/products/:id/images` | Admin | List or upload product images |
| `PATCH`, `DELETE` | `/api/admin/products/:id/images/:imageId` | Admin | Replace/update metadata or delete an image |
| `GET` | `/api/products/:id/images/:imageId` | Public, active products only | Stream a validated image from private object storage |
| `POST`, `GET` | `/api/admin/transactions` | Admin | Record or filter income, purchases, and store operating expenses |
| `PATCH` | `/api/admin/transactions/:id` | Admin | Update or cancel a transaction |
| `GET` | `/api/admin/revenue` | Admin | Calculate income, expenses, and net totals from non-cancelled transactions |
| `POST` | `/api/admin/storage-cleanup` | Admin | Retry pending object deletion tasks |
| `GET`, `POST` | `/api/auth/*` | Better Auth | Admin sign-in and session endpoints |

The existing service form saves an inquiry record without including its client-calculated estimate, then keeps the existing WhatsApp handoff available. That estimate is not a transaction or revenue item. Transactions store integer rupiah values as `BigInt`; API amounts are serialized as strings to preserve precision.

Product creation requires three JPEG, PNG, or WebP images (up to 5 MB each): front, back, and product detail. They are stored at image sort orders 0, 1, and 2, respectively; the front view is the primary image. Existing products can replace any view from the edit form, and cannot delete the required three views. Local development images are stored under `.local-storage/product-images`; this directory is ignored by git and is not appropriate for production. Production image access remains gated by the active-product image endpoint and private bucket.

The committed Prisma migrations define a fresh MySQL schema; changing providers does not copy existing PostgreSQL rows. If the previous PostgreSQL database contains records that must be retained, export and transform those records for MySQL before switching the application. Do not point the initial MySQL migration at a PostgreSQL URL or reuse the old PostgreSQL migration history.

### Admin dashboard

Sign in at `/admin/login` with the bootstrapped account for your role. The protected dashboard is available at `/admin`, with dedicated inquiry, catalog product/image, and transaction modules at `/admin/inquiries`, `/admin/products`, and `/admin/transactions`. Admins can add/edit a product's brand, series, title, condition, specifications, customer-facing details, price, and availability, as well as manage its gallery. Product deletion retains inquiry and transaction records while removing their product relation and cleaning up stored images. Dashboard routes check the server-side session and role; API routes enforce authorization and data limits independently. Revenue summaries are scoped to the signed-in role, and cancelled transactions are excluded from totals.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
