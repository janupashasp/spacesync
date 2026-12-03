# Materi Presentasi Basis Data — SpaceSync

Dokumen ini berisi **7 tabel skema database secara terpisah** (siap di-screenshot per tabel untuk slide), **kumpulan query SQL utama** untuk presentasi & live demo di Supabase SQL Editor, serta **diagram flow relasi & transaksi**.

---

## Bagian 1: 7 Tabel Aplikasi (Terpisah Per Tabel)

### Tabel 1: `users`
Menyimpan profil dan role pengguna (`user` atau `admin`). Password tidak disimpan di sini melainkan di `auth.users` milik Supabase Auth.

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `user_id` | `UUID` | PK, FK | `REFERENCES auth.users(id) ON DELETE CASCADE` | ID unik dari Supabase Auth |
| `name` | `VARCHAR(100)` | — | `NOT NULL`, `CHECK (btrim(name) <> '')` | Nama tampilan pengguna |
| `role` | `VARCHAR(20)` | — | `NOT NULL`, `DEFAULT 'user'`, `CHECK (role IN ('user', 'admin'))` | Role otorisasi |
| `created_at` | `TIMESTAMPTZ` | — | `NOT NULL`, `DEFAULT NOW()` | Waktu akun dibuat |

---

### Tabel 2: `buildings`
Master data gedung kampus tempat ruangan berada.

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `building_id` | `BIGINT` | PK | `GENERATED ALWAYS AS IDENTITY` | ID unik gedung |
| `name` | `VARCHAR(100)` | UQ | `NOT NULL`, `CHECK (btrim(name) <> '')` | Nama gedung (unik) |
| `address` | `TEXT` | — | `NOT NULL`, `CHECK (btrim(address) <> '')` | Alamat lengkap gedung |

---

### Tabel 3: `room_types`
Master data kategori/tipe ruangan (Study Room, Meeting Room, Laboratory, dll.).

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `type_id` | `BIGINT` | PK | `GENERATED ALWAYS AS IDENTITY` | ID unik tipe ruangan |
| `type_name` | `VARCHAR(100)` | UQ | `NOT NULL`, `CHECK (btrim(type_name) <> '')` | Nama kategori ruangan (unik) |

---

### Tabel 4: `rooms`
Master data ruangan yang dapat dipinjam. Menggunakan *soft deactivation* (`active` / `inactive`) agar riwayat booking tetap terjaga.

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `room_id` | `BIGINT` | PK | `GENERATED ALWAYS AS IDENTITY` | ID unik ruangan |
| `building_id` | `BIGINT` | FK | `NOT NULL`, `REFERENCES buildings(building_id) ON DELETE RESTRICT` | Gedung lokasi ruangan |
| `type_id` | `BIGINT` | FK | `NOT NULL`, `REFERENCES room_types(type_id) ON DELETE RESTRICT` | Kategori ruangan |
| `room_code` | `VARCHAR(30)` | UQ | `NOT NULL`, `CHECK (btrim(room_code) <> '')` | Kode ruangan, misal `A-101` |
| `name` | `VARCHAR(100)` | — | `NOT NULL`, `CHECK (btrim(name) <> '')` | Nama ruangan |
| `capacity` | `INTEGER` | — | `NOT NULL`, `CHECK (capacity > 0)` | Kapasitas maksimal peserta |
| `description` | `TEXT` | — | Nullable | Deskripsi tambahan ruangan |
| `status` | `VARCHAR(20)` | — | `NOT NULL`, `DEFAULT 'active'`, `CHECK (status IN ('active', 'inactive'))` | Status operasional |
| `created_at` | `TIMESTAMPTZ` | — | `NOT NULL`, `DEFAULT NOW()` | Waktu data dibuat |
| `updated_at` | `TIMESTAMPTZ` | — | `NOT NULL`, `DEFAULT NOW()` (Trigger) | Diperbarui otomatis via trigger |

---

### Tabel 5: `facilities`
Master data jenis fasilitas/peralatan (Wi-Fi, Projector, Whiteboard, Computer, dll.).

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `facility_id` | `BIGINT` | PK | `GENERATED ALWAYS AS IDENTITY` | ID unik fasilitas |
| `facility_name` | `VARCHAR(100)` | UQ | `NOT NULL`, `CHECK (btrim(facility_name) <> '')` | Nama fasilitas (unik) |

---

### Tabel 6: `room_facilities`
Tabel junction (Many-to-Many) antara `rooms` dan `facilities` untuk memenuhi 1NF dan 2NF.

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `room_id` | `BIGINT` | PK, FK | `REFERENCES rooms(room_id) ON DELETE CASCADE` | Bagian dari Composite PK |
| `facility_id` | `BIGINT` | PK, FK | `REFERENCES facilities(facility_id) ON DELETE RESTRICT` | Bagian dari Composite PK |
| `quantity` | `INTEGER` | — | `NOT NULL`, `CHECK (quantity > 0)` | Jumlah unit fasilitas di ruangan |

---

### Tabel 7: `bookings`
Tabel transaksi peminjaman ruangan dengan proteksi overlap tingkat database (*GiST Exclusion Constraint*).

| Kolom | Tipe Data | Key | Constraint | Keterangan |
|---|---|---|---|---|
| `booking_id` | `BIGINT` | PK | `GENERATED ALWAYS AS IDENTITY` | ID unik reservasi |
| `user_id` | `UUID` | FK | `NOT NULL`, `REFERENCES users(user_id) ON DELETE RESTRICT` | Pemohon reservasi |
| `room_id` | `BIGINT` | FK | `NOT NULL`, `REFERENCES rooms(room_id) ON DELETE RESTRICT` | Ruangan yang dipesan |
| `start_time` | `TIMESTAMPTZ` | — | `NOT NULL`, WIB `08:00–18:00`, kelipatan 30 menit | Waktu mulai reservasi |
| `end_time` | `TIMESTAMPTZ` | — | `NOT NULL`, durasi `30 menit – 4 jam`, hari lokal sama | Waktu selesai reservasi |
| `participants` | `INTEGER` | — | `NOT NULL`, `CHECK (participants > 0)` | Jumlah peserta |
| `purpose` | `TEXT` | — | `NOT NULL`, `CHECK (btrim(purpose) <> '')` | Tujuan kegiatan |
| `status` | `VARCHAR(20)` | — | `DEFAULT 'pending'`, `IN ('pending','approved','rejected','cancelled','completed')` | Status siklus hidup |
| `reviewed_by` | `UUID` | FK | Nullable, `REFERENCES users(user_id) ON DELETE RESTRICT` | Admin yang menyetujui/menolak |
| `reviewed_at` | `TIMESTAMPTZ` | — | Nullable (wajib terisi saat `approved`/`rejected`) | Waktu review admin |
| `rejection_reason` | `TEXT` | — | Nullable (wajib non-kosong saat `rejected`) | Alasan penolakan |
| `cancelled_at` | `TIMESTAMPTZ` | — | Nullable (terisi saat `cancelled`) | Waktu pembatalan |
| `completed_at` | `TIMESTAMPTZ` | — | Nullable (terisi saat `completed`) | Waktu penyelesaian |
| `created_at` | `TIMESTAMPTZ` | — | `NOT NULL`, `DEFAULT NOW()` | Waktu pengajuan dibuat |
| `updated_at` | `TIMESTAMPTZ` | — | `NOT NULL`, `DEFAULT NOW()` (Trigger) | Diperbarui otomatis via trigger |

---

## Bagian 2: Query SQL Utama untuk Presentasi & Live Demo

### Query 1: Smart Room Finder (Relational Division + Anti-Join Overlap)
```sql
SELECT
    r.room_id,
    r.room_code,
    r.name,
    b.name AS building_name,
    r.capacity,
    (r.capacity - 10) AS unused_capacity
FROM public.rooms r
INNER JOIN public.buildings b ON b.building_id = r.building_id
WHERE r.status = 'active'
  AND r.capacity >= 10
  AND NOT EXISTS (
      SELECT 1
      FROM public.bookings bk
      WHERE bk.room_id = r.room_id
        AND bk.status IN ('approved', 'completed')
        AND bk.start_time < '2026-12-20 11:00:00+07'::timestamptz
        AND bk.end_time   > '2026-12-20 09:00:00+07'::timestamptz
  )
  AND NOT EXISTS (
      SELECT 1
      FROM unnest(ARRAY[1, 3]::bigint[]) AS required(facility_id)
      WHERE NOT EXISTS (
          SELECT 1
          FROM public.room_facilities rf
          WHERE rf.room_id = r.room_id
            AND rf.facility_id = required.facility_id
      )
  )
ORDER BY unused_capacity ASC, r.room_id ASC;
```

### Query 2: Database-Level Double Booking Prevention (GiST Exclusion Constraint)
```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE public.bookings
ADD CONSTRAINT prevent_overlapping_bookings
EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
)
WHERE (status IN ('approved', 'completed'));
```

### Query 3: Atomic Approval Transaction (`Room -> Booking` Lock Ordering)
```sql
SELECT booking_id, room_id, status, reviewed_by, reviewed_at
FROM public.approve_booking(
    p_booking_id := 1,
    p_admin_id   := '00000000-0000-4000-8000-000000000001'::uuid
);
```

### Query 4: Daily Availability Timeline (Privacy-Safe)
```sql
SELECT
    booking_id,
    room_id,
    (start_time AT TIME ZONE 'Asia/Jakarta')::time AS start_wib,
    (end_time   AT TIME ZONE 'Asia/Jakarta')::time AS end_wib,
    status
FROM public.bookings
WHERE status IN ('approved', 'completed')
  AND start_time < ((CURRENT_DATE + 1) + TIME '00:00:00') AT TIME ZONE 'Asia/Jakarta'
  AND end_time   > (CURRENT_DATE + TIME '00:00:00') AT TIME ZONE 'Asia/Jakarta'
ORDER BY room_id ASC, start_time ASC;
```

### Query 5: Most Popular Rooms (`LEFT JOIN` + `GROUP BY` + `COUNT`)
```sql
SELECT
    r.room_code,
    r.name AS room_name,
    b.name AS building_name,
    COUNT(bk.booking_id) AS total_completed_bookings
FROM public.rooms r
INNER JOIN public.buildings b ON b.building_id = r.building_id
LEFT JOIN public.bookings bk
    ON bk.room_id = r.room_id
   AND bk.status = 'completed'
GROUP BY r.room_id, r.room_code, r.name, b.name
ORDER BY total_completed_bookings DESC, r.room_code ASC;
```

### Query 6: Scheduled Room Utilization (Interval Clipping + Agregasi)
```sql
WITH period AS (
    SELECT
        ((CURRENT_DATE - 29) + TIME '00:00:00') AT TIME ZONE 'Asia/Jakarta' AS p_start,
        ((CURRENT_DATE + 1)  + TIME '00:00:00') AT TIME ZONE 'Asia/Jakarta' AS p_end,
        300.0 AS operational_hours
)
SELECT
    r.room_code,
    r.name AS room_name,
    COUNT(bk.booking_id) AS booking_count,
    COALESCE(ROUND(SUM(
        GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(bk.end_time, p.p_end) - GREATEST(bk.start_time, p.p_start)
        )) / 3600.0)
    ), 2), 0) AS reserved_hours,
    COALESCE(ROUND((SUM(
        GREATEST(0, EXTRACT(EPOCH FROM (
            LEAST(bk.end_time, p.p_end) - GREATEST(bk.start_time, p.p_start)
        )) / 3600.0)
    ) / p.operational_hours) * 100.0, 1), 0) AS utilization_percent
FROM public.rooms r
CROSS JOIN period p
LEFT JOIN public.bookings bk
    ON bk.room_id = r.room_id
   AND bk.status IN ('approved', 'completed')
   AND bk.start_time < p.p_end
   AND bk.end_time   > p.p_start
WHERE r.status = 'active'
GROUP BY r.room_id, r.room_code, r.name, p.operational_hours
ORDER BY utilization_percent DESC, r.room_code ASC;
```

### Query 7: Query Views & `EXPLAIN ANALYZE`
```sql
SELECT room_code, name, building_name, type_name, capacity, status
FROM public.v_room_catalog
ORDER BY room_code;

SELECT room_code, room_name, total_bookings, completed_bookings, avg_duration_minutes
FROM public.v_room_booking_statistics
ORDER BY total_bookings DESC;

EXPLAIN ANALYZE
SELECT * FROM public.find_available_rooms(
    10,
    '2026-12-20 09:00:00+07'::timestamptz,
    '2026-12-20 11:00:00+07'::timestamptz,
    ARRAY[1, 3]::bigint[]
);
```

---

## Bagian 3: Flow Relasi & Alur Sistem

### 1. Flow Relasi Antar-Tabel (Foreign Key & Kardinalitas)
```mermaid
flowchart LR
    AUTH["auth.users (Supabase Auth)"] -->|"1 : 1 (user_id FK)"| USERS["users (user / admin)"]
    BUILDINGS["buildings"] -->|"1 : N (building_id FK)"| ROOMS["rooms"]
    RTYPES["room_types"] -->|"1 : N (type_id FK)"| ROOMS
    ROOMS -->|"1 : N (room_id FK)"| RF["room_facilities (Composite PK)"]
    FAC["facilities"] -->|"1 : N (facility_id FK)"| RF
    ROOMS -->|"1 : N (room_id FK)"| BOOKINGS["bookings (GiST No-Overlap)"]
    USERS -->|"1 : N submits (user_id FK)"| BOOKINGS
    USERS -.->|"0..1 : N reviews (reviewed_by FK)"| BOOKINGS
```

### 2. Flow Siklus Hidup Reservasi (Booking Lifecycle)
```mermaid
stateDiagram-v2
    [*] --> pending : User submits request
    pending --> approved : Admin approves (Atomic Transaction)
    pending --> rejected : Admin rejects (Reason required)
    pending --> cancelled : User cancels before start_time
    approved --> cancelled : User cancels before start_time
    approved --> completed : Admin completes after end_time
    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
```

### 3. Flow Concurrency Control (Concurrent Approval Test — TC-19)
```mermaid
sequenceDiagram
    participant AdminA as Admin A (Session 1)
    participant AdminB as Admin B (Session 2)
    participant PG as PostgreSQL (approve_booking)

    AdminA->>PG: BEGIN + Lock Room (FOR UPDATE)
    AdminB->>PG: BEGIN + Wait Lock Room (FOR UPDATE)
    AdminA->>PG: Lock Booking A + Check Overlap (Clear)
    AdminA->>PG: UPDATE status = 'approved' + COMMIT
    PG-->>AdminA: 200 OK (Booking A Approved)
    Note over PG,AdminB: Room lock released to Session 2
    AdminB->>PG: Lock Booking B + Check Overlap (CONFLICT!)
    PG-->>AdminB: ROLLBACK (SQLSTATE 23P01 -> HTTP 409 Conflict)
    Note over AdminB: Booking B tetap 'pending'
```
