# SpaceSync — SQL Query Reference & Execution Plans

All SQL artifacts are version-controlled under `supabase/migrations/` and invoked via parameterized queries in `app/api/`.

## 1. Smart Room Finder (Relational Division)

Defined in `public.find_available_rooms` (`supabase/migrations/002_views_and_functions.sql`):

```sql
SELECT
    r.room_id,
    r.room_code,
    r.name,
    r.capacity,
    (r.capacity - $1) AS unused_capacity
FROM public.rooms r
WHERE r.status = 'active'
  AND r.capacity >= $1
  AND NOT EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.room_id = r.room_id
        AND b.status IN ('approved', 'completed')
        AND b.start_time < $3
        AND b.end_time > $2
  )
  AND NOT EXISTS (
      SELECT 1
      FROM unnest($4::bigint[]) AS required(facility_id)
      WHERE NOT EXISTS (
          SELECT 1
          FROM public.room_facilities rf
          WHERE rf.room_id = r.room_id
            AND rf.facility_id = required.facility_id
      )
  )
ORDER BY unused_capacity ASC, r.room_id ASC;
```

### Measured `EXPLAIN ANALYZE` (Seed Dataset: 12 rooms, 50 room_facilities, 100 bookings)

```text
Sort  (cost=32.02..32.03 rows=1 width=312) (actual time=0.106..0.106 rows=7 loops=1)
  Sort Key: ((r.capacity - 10)), r.room_id
  Sort Method: quicksort  Memory: 25kB
  ->  Nested Loop Anti Join  (cost=4.13..32.01 rows=1 width=312) (actual time=0.051..0.096 rows=7 loops=1)
        ->  Nested Loop Anti Join  (cost=4.13..23.82 rows=1 width=308) (actual time=0.015..0.076 rows=10 loops=1)
              ->  Seq Scan on rooms r
              ->  Bitmap Heap Scan on bookings b
                    ->  Bitmap Index Scan on prevent_overlapping_bookings
        ->  Function Scan on unnest req
        SubPlan 1
          ->  Index Only Scan using room_facilities_pkey on room_facilities rf
Planning Time: 0.220 ms
Execution Time: 0.668 ms
```

- Leverages the GiST index from `prevent_overlapping_bookings` and index-only scan on `room_facilities_pkey`.

---

## 2. Database-Level Double Booking Prevention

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

---

## 3. Atomic Approval Transaction & Lock Ordering

Implemented in `public.approve_booking(p_booking_id, p_admin_id)`:
1. Verify `role = 'admin'`.
2. Lookup `room_id` for `p_booking_id`.
3. Acquire lock in canonical order: `Room -> Booking` (`SELECT ... FOR UPDATE`).
4. Revalidate `status = 'pending'`, `room.status = 'active'`, `start_time > NOW()`, `participants <= room.capacity`, operational window, and absence of overlapping `approved`/`completed` intervals.
5. Update `status = 'approved'`, `reviewed_by`, `reviewed_at`.
6. Any constraint or concurrency failure rolls back cleanly and maps SQLSTATE `23P01` to HTTP `409 Conflict`.

---

## 4. Required Views & Triggers

- **Views**: `v_room_catalog`, `v_booking_details`, `v_room_booking_statistics` (`002_views_and_functions.sql`).
- **Triggers**: `trg_rooms_updated_at`, `trg_bookings_updated_at` (`001_initial_schema.sql`), and `on_auth_user_created` (`003_auth_sync_and_rls.sql`).
- **Indexes**: `idx_bookings_user`, `idx_bookings_status`, `idx_bookings_room`, `idx_rooms_building`, `idx_rooms_type`, `idx_room_facilities_facility`, plus the GiST index on `prevent_overlapping_bookings`.
