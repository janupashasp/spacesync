# SpaceSync — Testing & Verification Report

## 1. Automated PostgreSQL Integration & Concurrency Suite

Executed via `tests/db-integration.test.ts` against a live local PostgreSQL instance loaded with `001_initial_schema.sql`, `002_views_and_functions.sql`, `003_auth_sync_and_rls.sql`, and `supabase/seed.sql`.

**Observed Result**: **28 passed, 0 failed**.

### Verified Database & Concurrency Scenarios

| Test ID | Scenario | Verification Method | Status |
|---|---|---|---|
| SCHEMA-01 | Exactly 7 application tables exist | `information_schema.tables` assertion | Passed |
| SEED-01 | Deterministic seed counts match PRD §29 | SQL `COUNT(*)` assertions | Passed |
| TC-03 | Regular user attempts admin approval | `approve_booking` raises `FORBIDDEN` (`42501`) | Passed |
| TC-05 | Smart Room Finder sorting (`unused_capacity ASC, room_id ASC`) | `find_available_rooms` assertion | Passed |
| TC-06 | Missing required facility excludes room | Relational division check (`Computer + Projector`) | Passed |
| TC-07 | Empty facility filter applies no restriction | Returns all 11 active rooms | Passed |
| TC-08 | Insufficient capacity excludes rooms | Filter `participants = 50` | Passed |
| TC-09 | Inactive room excluded from search & booking | `C-304` excluded; `create_booking` raises `ROOM_INACTIVE` | Passed |
| TC-10 | Valid booking request creates `pending` | `create_booking` assertion | Passed |
| TC-11 | End before start rejected | Raises `INVALID_TIME_RANGE` | Passed |
| TC-12 | Past start time rejected | Raises `PAST_START_TIME` | Passed |
| TC-13 | Outside 08:00–18:00 WIB rejected | Raises `OUTSIDE_OPERATING_HOURS` | Passed |
| TC-14 | Non-30-minute increment rejected | Raises `INVALID_TIME_INCREMENT` | Passed |
| TC-15 | Duration > 4 hours rejected | Raises `INVALID_DURATION` | Passed |
| TC-16 | Valid admin approval succeeds | `status = 'approved'`, reviewer recorded | Passed |
| TC-17 | Overlapping approval rejected | Raises `BOOKING_CONFLICT` (`23P01`), stays `pending` | Passed |
| TC-18 | Adjacent reservation `[11:00, 12:00)` allowed | Half-open `[)` GiST range allows adjacency | Passed |
| TC-19 | **Concurrent approvals (2 separate `pg.Client` sessions)** | `Promise.allSettled` simultaneous calls: **1 approved, 1 conflicted & pending** | Passed |
| TC-20 / TC-22 | Valid cancellation before start & rebooking interval | `cancel_booking` then re-approve same slot | Passed |
| TC-21 / TC-25 | Cancel after start rejected; complete after end succeeds | `CANCELLATION_WINDOW_PASSED` & `complete_booking` | Passed |
| TC-23 / TC-26 | Reject without reason fails; approve rejected fails | `REJECTION_REASON_REQUIRED` & `INVALID_STATUS_TRANSITION` | Passed |
| TC-24 | Complete before end time rejected | Raises `COMPLETION_TOO_EARLY` | Passed |
| TC-28 | Duplicate `room_code` rejected | Unique constraint violation | Passed |
| TC-29 | Duplicate `(room_id, facility_id)` rejected | Composite PK violation | Passed |
| TC-30 | Invalid foreign key rejected | FK violation | Passed |
| TC-31 / TC-32 | Reduce capacity below booking / deactivate with future booking | `update_room_safe` rejects both | Passed |
| TC-37 | Views & aggregates match base tables | `v_room_catalog`, `v_booking_details`, `v_room_booking_statistics` | Passed |
| TC-38 | Expired pending request approval rejected | `approve_booking` raises `BOOKING_EXPIRED` | Passed |

---

## 2. Application & Authorization Controls Verified in Code

- **TC-01 / TC-02**: Supabase Auth `signInWithPassword` in `/login`.
- **TC-04**: `/api/auth/me` `PATCH` only validates `name` via `updateProfileSchema`, ignoring any `role` field; RLS policy `users_update_own_name_only` also forbids role changes.
- **TC-27**: `/api/bookings/[id]` verifies `user.role === 'admin' || booking.user_id === user.user_id` server-side.
- **TC-33 / TC-34 / TC-35**: `AvailabilityTimeline` uses half-open percentage math (`left%`, `width%`), horizontal scroll with sticky room column (`min-w-[820px]`), and `/api/schedule` never returns `purpose` or other users' names.
