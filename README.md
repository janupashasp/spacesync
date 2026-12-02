# SpaceSync

> **Smart Room Reservation & Management System** — Find the right space at the right time.

SpaceSync is a university room reservation and facility management web application built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **PostgreSQL**, and **Supabase Auth**. It emphasizes relational database design (3NF), SQL relational division, database-level conflict prevention via GiST exclusion constraints, atomic transaction management with strict lock ordering, and SQL-backed analytics.

---

## Core Features (MVP)

- **Authentication & Role Authorization**: Single authentication system via Supabase Auth (`@supabase/ssr`), with authoritative server-side role checks (`user` | `admin`) stored in `public.users`. Public registration always creates a regular `user`.
- **Smart Room Finder**: Deterministic SQL query (`find_available_rooms`) using relational division (`NOT EXISTS ... unnest(...) ... NOT EXISTS`) to match active rooms by capacity, time window, building, room type, and required facilities — sorted by `unused_capacity ASC, room_id ASC`.
- **Interactive Availability Timeline**: Daily `08:00–18:00 WIB` (`Asia/Jakarta`) schedule grid with 30-minute intervals, clickable available slots, conflict overlays, historical read-only handling, and privacy-safe public blocks (other users' private purposes and identities are never exposed).
- **Conflict-Free Approval Transactions**: Atomic `approve_booking` PostgreSQL function using `Room -> Booking` row-level locking (`SELECT ... FOR UPDATE`) backed by a `btree_gist` exclusion constraint (`prevent_overlapping_bookings`) on half-open intervals `[start_time, end_time)`.
- **Full Booking Lifecycle**: `pending` (with derived `Expired` UI label when past start time), `approved`, `rejected` (mandatory reason), `cancelled` (owner before start time), and `completed` (admin after end time).
- **Master Data & Soft Deactivation**: Manage buildings, room types, rooms, facilities, and room-facility quantities with DB-enforced guards against reducing capacity below upcoming bookings or deactivating rooms with active future reservations.
- **SQL Reservation Analytics**: Overview KPIs (displaying `Closed` outside 08:00–18:00 WIB), monthly booking trends, room popularity (ranked by completed bookings), and interval-clipped scheduled room utilization.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict) |
| Styling & UI | Tailwind CSS, Radix UI, Lucide Icons |
| Charts | Recharts |
| Validation | Zod |
| Database | PostgreSQL (`pg`, `btree_gist`) |
| Auth & Hosting | Supabase Auth + Supabase PostgreSQL |

---

## Project Structure

```text
├── app/
│   ├── (auth)/          # /login, /register
│   ├── (user)/          # /dashboard, /rooms, /rooms/[id], /schedule, /bookings, /bookings/[id], /profile
│   ├── admin/           # /admin, /admin/bookings, /admin/rooms, /admin/master-data, /admin/analytics
│   └── api/             # REST Route Handlers (Rooms, Bookings, Schedule, Master Data, Analytics)
├── components/
│   ├── ui/              # Shared accessible primitives
│   ├── layout/          # AppHeader & responsive navigation
│   ├── timeline/        # Custom CSS Grid AvailabilityTimeline
│   ├── bookings/        # BookingDialog & StatusBadge
│   └── dashboard/       # Main DashboardClient
├── lib/
│   ├── auth/            # Supabase Auth clients & server-side session/role guards
│   ├── database/        # PostgreSQL connection pool & transaction helper
│   ├── constants/       # Asia/Jakarta schedule & timeline math
│   ├── validations/     # Zod input schemas
│   └── utils/           # API response envelope & PG error mapper
├── supabase/
│   ├── migrations/      # 001_initial_schema.sql, 002_views_and_functions.sql, 003_auth_sync_and_rls.sql
│   └── seed.sql         # Deterministic dataset (22 users, 3 buildings, 5 types, 12 rooms, 8 facilities, 100 bookings)
├── tests/               # Database integrity & concurrent approval test suite
└── docs/                # ERD.md, NORMALIZATION.md, SQL_QUERIES.md, TESTING.md
```

---

## Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
DATABASE_URL=postgresql://postgres:your-password@db.your-project-ref.supabase.co:5432/postgres
DATABASE_SSL=true
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Security Note**: Never commit `.env.local` or expose `DATABASE_URL` to browser code.

### 3. Run SQL Migrations & Seed Data

Apply the migrations in order against your Supabase PostgreSQL database (via Supabase SQL Editor or `psql`):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/001_initial_schema.sql \
  -f supabase/migrations/002_views_and_functions.sql \
  -f supabase/migrations/003_auth_sync_and_rls.sql \
  -f supabase/seed.sql
```

### 4. Provisioning an Administrator Account

Public registration (`/register`) always assigns `role = 'user'`. To promote a registered user to administrator, run:

```sql
UPDATE public.users
SET role = 'admin'
WHERE user_id = '<target-user-uuid>';
```

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Running Database Integrity & Concurrency Tests

Run the automated PostgreSQL integration suite (including two-session concurrent approval testing and `EXPLAIN ANALYZE`):

```bash
DATABASE_URL="postgresql://postgres@localhost:5432/spacesync" npm run test:db
```

---

## Academic Documentation

- [Entity-Relationship Diagram & Schema](docs/ERD.md)
- [Normalization Proof (1NF → 3NF)](docs/NORMALIZATION.md)
- [SQL Query Reference & Execution Plans](docs/SQL_QUERIES.md)
- [Testing & Verification Report](docs/TESTING.md)
