# SpaceSync — Entity-Relationship Diagram & Relational Schema

## 1. Entity-Relationship Diagram

The MVP implements exactly **seven application tables** in the `public` schema. Authentication credentials are managed exclusively by Supabase Auth (`auth.users`).

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : submits
    USERS o|--o{ BOOKINGS : reviews
    BUILDINGS ||--o{ ROOMS : contains
    ROOM_TYPES ||--o{ ROOMS : categorizes
    ROOMS ||--o{ ROOM_FACILITIES : has
    FACILITIES ||--o{ ROOM_FACILITIES : provides
    ROOMS ||--o{ BOOKINGS : receives

    USERS {
        uuid user_id PK
        varchar name
        varchar role
        timestamptz created_at
    }

    BUILDINGS {
        bigint building_id PK
        varchar name UK
        text address
    }

    ROOM_TYPES {
        bigint type_id PK
        varchar type_name UK
    }

    ROOMS {
        bigint room_id PK
        bigint building_id FK
        bigint type_id FK
        varchar room_code UK
        varchar name
        int capacity
        text description
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }

    FACILITIES {
        bigint facility_id PK
        varchar facility_name UK
    }

    ROOM_FACILITIES {
        bigint room_id PK,FK
        bigint facility_id PK,FK
        int quantity
    }

    BOOKINGS {
        bigint booking_id PK
        uuid user_id FK
        bigint room_id FK
        timestamptz start_time
        timestamptz end_time
        int participants
        text purpose
        varchar status
        uuid reviewed_by FK
        timestamptz reviewed_at
        text rejection_reason
        timestamptz cancelled_at
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 2. Integrity Constraints Summary

Implemented in `supabase/migrations/001_initial_schema.sql`:

| Table | Key & Integrity Constraints |
|---|---|
| `users` | `PK(user_id)`, `FK(user_id -> auth.users.id ON DELETE CASCADE)`, `role IN ('user', 'admin')`, non-empty `name` |
| `buildings` | `PK(building_id IDENTITY)`, `UQ(name)`, non-empty `name`, `address` |
| `room_types` | `PK(type_id IDENTITY)`, `UQ(type_name)`, non-empty `type_name` |
| `rooms` | `PK(room_id IDENTITY)`, `UQ(room_code)`, `FK(building_id RESTRICT)`, `FK(type_id RESTRICT)`, `capacity > 0`, `status IN ('active', 'inactive')` |
| `facilities` | `PK(facility_id IDENTITY)`, `UQ(facility_name)`, non-empty `facility_name` |
| `room_facilities` | Composite `PK(room_id, facility_id)`, `FK(room_id CASCADE)`, `FK(facility_id RESTRICT)`, `quantity > 0` |
| `bookings` | `PK(booking_id IDENTITY)`, `FK(user_id RESTRICT)`, `FK(room_id RESTRICT)`, `FK(reviewed_by RESTRICT)`, `participants > 0`, `valid_booking_duration` (30m–4h), `valid_booking_single_local_date` (WIB), `valid_booking_operating_hours` (08:00–18:00 WIB), `valid_booking_time_increment` (30m), `valid_rejection_reason`, `valid_review_metadata`, `valid_cancelled_metadata`, `valid_completed_metadata`, and GiST exclusion constraint `prevent_overlapping_bookings` |
