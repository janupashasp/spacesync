-- SpaceSync v2.0 — Migration 001: Core Schema, Constraints, Triggers, and Indexes
-- Database: PostgreSQL (Supabase compatible)
-- Timezone assumption for operational rules: Asia/Jakarta (WIB)

-- Required for the GiST exclusion constraint on (room_id, tstzrange)
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- =============================================================================
-- 1. USERS (Profile & Role; Authentication handled by Supabase Auth)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.users (
    user_id     UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name        VARCHAR(100) NOT NULL CHECK (btrim(name) <> ''),
    role        VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 2. BUILDINGS
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.buildings (
    building_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE CHECK (btrim(name) <> ''),
    address     TEXT NOT NULL CHECK (btrim(address) <> '')
);

-- =============================================================================
-- 3. ROOM_TYPES
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.room_types (
    type_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type_name   VARCHAR(100) NOT NULL UNIQUE CHECK (btrim(type_name) <> '')
);

-- =============================================================================
-- 4. ROOMS
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.rooms (
    room_id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    building_id BIGINT NOT NULL REFERENCES public.buildings(building_id) ON DELETE RESTRICT,
    type_id     BIGINT NOT NULL REFERENCES public.room_types(type_id) ON DELETE RESTRICT,
    room_code   VARCHAR(30) NOT NULL UNIQUE CHECK (btrim(room_code) <> ''),
    name        VARCHAR(100) NOT NULL CHECK (btrim(name) <> ''),
    capacity    INTEGER NOT NULL CHECK (capacity > 0),
    description TEXT,
    status      VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- 5. FACILITIES
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.facilities (
    facility_id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    facility_name VARCHAR(100) NOT NULL UNIQUE CHECK (btrim(facility_name) <> '')
);

-- =============================================================================
-- 6. ROOM_FACILITIES (Many-to-Many Junction)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.room_facilities (
    room_id     BIGINT NOT NULL REFERENCES public.rooms(room_id) ON DELETE CASCADE,
    facility_id BIGINT NOT NULL REFERENCES public.facilities(facility_id) ON DELETE RESTRICT,
    quantity    INTEGER NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (room_id, facility_id)
);

-- =============================================================================
-- 7. BOOKINGS
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
    booking_id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id          UUID NOT NULL REFERENCES public.users(user_id) ON DELETE RESTRICT,
    room_id          BIGINT NOT NULL REFERENCES public.rooms(room_id) ON DELETE RESTRICT,
    start_time       TIMESTAMPTZ NOT NULL,
    end_time         TIMESTAMPTZ NOT NULL,
    participants     INTEGER NOT NULL CHECK (participants > 0),
    purpose          TEXT NOT NULL CHECK (btrim(purpose) <> ''),
    status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
    reviewed_by      UUID REFERENCES public.users(user_id) ON DELETE RESTRICT,
    reviewed_at      TIMESTAMPTZ,
    rejection_reason TEXT,
    cancelled_at     TIMESTAMPTZ,
    completed_at     TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- BR-16, BR-21, BR-22: Duration between 30 minutes and 4 hours
    CONSTRAINT valid_booking_duration CHECK (
        end_time - start_time >= INTERVAL '30 minutes'
        AND end_time - start_time <= INTERVAL '4 hours'
    ),

    -- BR-18: Reservations must be on a single local date (Asia/Jakarta)
    CONSTRAINT valid_booking_single_local_date CHECK (
        (start_time AT TIME ZONE 'Asia/Jakarta')::date = (end_time AT TIME ZONE 'Asia/Jakarta')::date
    ),

    -- BR-19: Reservations must be within operating hours (08:00 - 18:00 WIB)
    CONSTRAINT valid_booking_operating_hours CHECK (
        (start_time AT TIME ZONE 'Asia/Jakarta')::time >= TIME '08:00:00'
        AND (end_time AT TIME ZONE 'Asia/Jakarta')::time <= TIME '18:00:00'
    ),

    -- BR-20: Start and end times use 30-minute increments
    CONSTRAINT valid_booking_time_increment CHECK (
        EXTRACT(SECOND FROM (start_time AT TIME ZONE 'Asia/Jakarta')) = 0
        AND EXTRACT(MINUTE FROM (start_time AT TIME ZONE 'Asia/Jakarta')) IN (0, 30)
        AND EXTRACT(SECOND FROM (end_time AT TIME ZONE 'Asia/Jakarta')) = 0
        AND EXTRACT(MINUTE FROM (end_time AT TIME ZONE 'Asia/Jakarta')) IN (0, 30)
    ),

    -- BR-33: Rejection requires a non-empty reason
    CONSTRAINT valid_rejection_reason CHECK (
        (status = 'rejected' AND rejection_reason IS NOT NULL AND btrim(rejection_reason) <> '')
        OR (status <> 'rejected' AND rejection_reason IS NULL)
    ),

    -- BR-34: Approval and rejection record reviewer metadata
    CONSTRAINT valid_review_metadata CHECK (
        (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
        OR (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
        OR (status IN ('cancelled', 'completed') AND (
            (reviewed_by IS NULL AND reviewed_at IS NULL)
            OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
        ))
    ),

    -- Status-specific timestamps
    CONSTRAINT valid_cancelled_metadata CHECK (
        (status = 'cancelled' AND cancelled_at IS NOT NULL)
        OR (status <> 'cancelled' AND cancelled_at IS NULL)
    ),
    CONSTRAINT valid_completed_metadata CHECK (
        (status = 'completed' AND completed_at IS NOT NULL)
        OR (status <> 'completed' AND completed_at IS NULL)
    )
);

-- BR-23, BR-24, BR-26: Database-level double-booking prevention using half-open intervals [start_time, end_time)
ALTER TABLE public.bookings
ADD CONSTRAINT prevent_overlapping_bookings
EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
)
WHERE (status IN ('approved', 'completed'));

-- =============================================================================
-- TRIGGERS: Automatic updated_at maintenance
-- =============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at
BEFORE UPDATE ON public.rooms
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON public.bookings;
CREATE TRIGGER trg_bookings_updated_at
BEFORE UPDATE ON public.bookings
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

-- =============================================================================
-- INDEXES (PRD Section 16.7)
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_bookings_user
    ON public.bookings(user_id, start_time);

CREATE INDEX IF NOT EXISTS idx_bookings_status
    ON public.bookings(status, start_time);

CREATE INDEX IF NOT EXISTS idx_bookings_room
    ON public.bookings(room_id, start_time);

CREATE INDEX IF NOT EXISTS idx_rooms_building
    ON public.rooms(building_id);

CREATE INDEX IF NOT EXISTS idx_rooms_type
    ON public.rooms(type_id);

CREATE INDEX IF NOT EXISTS idx_room_facilities_facility
    ON public.room_facilities(facility_id);
