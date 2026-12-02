-- SpaceSync v2.0 — Migration 002: Views and Transactional Database Functions
-- Implements PRD Sections 15 (Transaction Management) and 16 (SQL Query Requirements)

-- =============================================================================
-- VIEWS (PRD Section 16.4)
-- =============================================================================

-- 1. v_room_catalog: Complete room catalog with building, room type, and facilities
CREATE OR REPLACE VIEW public.v_room_catalog AS
SELECT
    r.room_id,
    r.room_code,
    r.name,
    r.capacity,
    r.description,
    r.status,
    r.created_at,
    r.updated_at,
    b.building_id,
    b.name AS building_name,
    b.address AS building_address,
    rt.type_id,
    rt.type_name,
    COALESCE(
        (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'facility_id', f.facility_id,
                    'facility_name', f.facility_name,
                    'quantity', rf.quantity
                )
                ORDER BY f.facility_name ASC
            )
            FROM public.room_facilities rf
            INNER JOIN public.facilities f ON f.facility_id = rf.facility_id
            WHERE rf.room_id = r.room_id
        ),
        '[]'::jsonb
    ) AS facilities
FROM public.rooms r
INNER JOIN public.buildings b ON b.building_id = r.building_id
INNER JOIN public.room_types rt ON rt.type_id = r.type_id;

-- 2. v_booking_details: Enriched booking records with requester, reviewer, room, building, and derived is_expired flag
CREATE OR REPLACE VIEW public.v_booking_details AS
SELECT
    bk.booking_id,
    bk.user_id,
    u.name AS user_name,
    bk.room_id,
    r.room_code,
    r.name AS room_name,
    r.capacity AS room_capacity,
    r.status AS room_status,
    b.building_id,
    b.name AS building_name,
    rt.type_id,
    rt.type_name,
    bk.start_time,
    bk.end_time,
    EXTRACT(EPOCH FROM (bk.end_time - bk.start_time))::INTEGER / 60 AS duration_minutes,
    bk.participants,
    bk.purpose,
    bk.status,
    (bk.status = 'pending' AND bk.start_time <= NOW()) AS is_expired,
    bk.reviewed_by,
    rev.name AS reviewer_name,
    bk.reviewed_at,
    bk.rejection_reason,
    bk.cancelled_at,
    bk.completed_at,
    bk.created_at,
    bk.updated_at
FROM public.bookings bk
INNER JOIN public.users u ON u.user_id = bk.user_id
INNER JOIN public.rooms r ON r.room_id = bk.room_id
INNER JOIN public.buildings b ON b.building_id = r.building_id
INNER JOIN public.room_types rt ON rt.type_id = r.type_id
LEFT JOIN public.users rev ON rev.user_id = bk.reviewed_by;

-- 3. v_room_booking_statistics: Per-room reservation aggregates
CREATE OR REPLACE VIEW public.v_room_booking_statistics AS
SELECT
    r.room_id,
    r.room_code,
    r.name AS room_name,
    r.capacity,
    r.status AS room_status,
    b.building_id,
    b.name AS building_name,
    rt.type_name,
    COUNT(bk.booking_id)::INTEGER AS total_bookings,
    COUNT(bk.booking_id) FILTER (WHERE bk.status = 'pending')::INTEGER AS pending_bookings,
    COUNT(bk.booking_id) FILTER (WHERE bk.status = 'approved')::INTEGER AS approved_bookings,
    COUNT(bk.booking_id) FILTER (WHERE bk.status = 'completed')::INTEGER AS completed_bookings,
    COUNT(bk.booking_id) FILTER (WHERE bk.status = 'rejected')::INTEGER AS rejected_bookings,
    COUNT(bk.booking_id) FILTER (WHERE bk.status = 'cancelled')::INTEGER AS cancelled_bookings,
    COALESCE(
        ROUND(
            AVG(EXTRACT(EPOCH FROM (bk.end_time - bk.start_time)) / 60.0)
            FILTER (WHERE bk.status IN ('approved', 'completed')),
            1
        ),
        0
    )::NUMERIC AS avg_duration_minutes,
    COALESCE(
        ROUND(
            SUM(EXTRACT(EPOCH FROM (bk.end_time - bk.start_time)) / 3600.0)
            FILTER (WHERE bk.status IN ('approved', 'completed')),
            2
        ),
        0
    )::NUMERIC AS total_reserved_hours
FROM public.rooms r
INNER JOIN public.buildings b ON b.building_id = r.building_id
INNER JOIN public.room_types rt ON rt.type_id = r.type_id
LEFT JOIN public.bookings bk ON bk.room_id = r.room_id
GROUP BY r.room_id, r.room_code, r.name, r.capacity, r.status, b.building_id, b.name, rt.type_name;

-- =============================================================================
-- HELPER: Operational Time Validation (Asia/Jakarta)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.validate_booking_window(
    p_start_time TIMESTAMPTZ,
    p_end_time TIMESTAMPTZ
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_start_local TIMESTAMP;
    v_end_local   TIMESTAMP;
BEGIN
    IF p_end_time <= p_start_time THEN
        RAISE EXCEPTION 'INVALID_TIME_RANGE: End time must be later than start time.'
            USING ERRCODE = 'P0001';
    END IF;

    IF (p_end_time - p_start_time) < INTERVAL '30 minutes' THEN
        RAISE EXCEPTION 'INVALID_DURATION: Minimum booking duration is 30 minutes.'
            USING ERRCODE = 'P0001';
    END IF;

    IF (p_end_time - p_start_time) > INTERVAL '4 hours' THEN
        RAISE EXCEPTION 'INVALID_DURATION: Maximum booking duration is 4 hours.'
            USING ERRCODE = 'P0001';
    END IF;

    v_start_local := p_start_time AT TIME ZONE 'Asia/Jakarta';
    v_end_local   := p_end_time AT TIME ZONE 'Asia/Jakarta';

    IF v_start_local::date <> v_end_local::date THEN
        RAISE EXCEPTION 'INVALID_DATE_SPAN: Reservations must be on a single local date (Asia/Jakarta).'
            USING ERRCODE = 'P0001';
    END IF;

    IF v_start_local::time < TIME '08:00:00' OR v_end_local::time > TIME '18:00:00' THEN
        RAISE EXCEPTION 'OUTSIDE_OPERATING_HOURS: Reservations must be within 08:00-18:00 WIB.'
            USING ERRCODE = 'P0001';
    END IF;

    IF EXTRACT(SECOND FROM v_start_local) <> 0
       OR EXTRACT(MINUTE FROM v_start_local) NOT IN (0, 30)
       OR EXTRACT(SECOND FROM v_end_local) <> 0
       OR EXTRACT(MINUTE FROM v_end_local) NOT IN (0, 30) THEN
        RAISE EXCEPTION 'INVALID_TIME_INCREMENT: Start and end times must use 30-minute increments.'
            USING ERRCODE = 'P0001';
    END IF;
END;
$$;

-- =============================================================================
-- FUNCTION 1: create_booking (Lock Order: Room)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.create_booking(
    p_user_id      UUID,
    p_room_id      BIGINT,
    p_start_time   TIMESTAMPTZ,
    p_end_time     TIMESTAMPTZ,
    p_participants INTEGER,
    p_purpose      TEXT
)
RETURNS public.bookings
LANGUAGE plpgsql
AS $$
DECLARE
    v_user_exists BOOLEAN;
    v_room        public.rooms%ROWTYPE;
    v_booking     public.bookings%ROWTYPE;
BEGIN
    -- Verify user exists
    SELECT EXISTS(SELECT 1 FROM public.users WHERE user_id = p_user_id)
    INTO v_user_exists;
    IF NOT v_user_exists THEN
        RAISE EXCEPTION 'USER_NOT_FOUND: User profile not found.'
            USING ERRCODE = 'P0002';
    END IF;

    -- Validate purpose & participants
    IF p_purpose IS NULL OR btrim(p_purpose) = '' THEN
        RAISE EXCEPTION 'INVALID_PURPOSE: Activity purpose is required.'
            USING ERRCODE = 'P0001';
    END IF;

    IF p_participants IS NULL OR p_participants <= 0 THEN
        RAISE EXCEPTION 'INVALID_PARTICIPANTS: Participant count must be greater than zero.'
            USING ERRCODE = 'P0001';
    END IF;

    -- Validate time window and not in past (BR-17)
    PERFORM public.validate_booking_window(p_start_time, p_end_time);

    IF p_start_time <= NOW() THEN
        RAISE EXCEPTION 'PAST_START_TIME: New reservations cannot start in the past.'
            USING ERRCODE = 'P0001';
    END IF;

    -- Lock Room row first (PRD Section 15.2)
    SELECT * INTO v_room
    FROM public.rooms
    WHERE room_id = p_room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ROOM_NOT_FOUND: Room not found.'
            USING ERRCODE = 'P0002';
    END IF;

    -- BR-12: Inactive rooms cannot receive new bookings
    IF v_room.status <> 'active' THEN
        RAISE EXCEPTION 'ROOM_INACTIVE: Inactive rooms cannot receive new bookings.'
            USING ERRCODE = 'P0001';
    END IF;

    -- BR-15: Participant count cannot exceed room capacity
    IF p_participants > v_room.capacity THEN
        RAISE EXCEPTION 'CAPACITY_EXCEEDED: Participant count (%) exceeds room capacity (%).',
            p_participants, v_room.capacity
            USING ERRCODE = 'P0001';
    END IF;

    -- Check availability against approved/completed bookings
    IF EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE b.room_id = p_room_id
          AND b.status IN ('approved', 'completed')
          AND b.start_time < p_end_time
          AND b.end_time > p_start_time
    ) THEN
        RAISE EXCEPTION 'BOOKING_CONFLICT: This room has already been reserved for the selected time.'
            USING ERRCODE = '23P01';
    END IF;

    INSERT INTO public.bookings (
        user_id,
        room_id,
        start_time,
        end_time,
        participants,
        purpose,
        status
    )
    VALUES (
        p_user_id,
        p_room_id,
        p_start_time,
        p_end_time,
        p_participants,
        btrim(p_purpose),
        'pending'
    )
    RETURNING * INTO v_booking;

    RETURN v_booking;
END;
$$;

-- =============================================================================
-- FUNCTION 2: approve_booking (PRD Section 15.1 & 15.2 — Lock Order: Room -> Booking)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.approve_booking(
    p_booking_id BIGINT,
    p_admin_id   UUID
)
RETURNS public.bookings
LANGUAGE plpgsql
AS $$
DECLARE
    v_admin_role VARCHAR(20);
    v_room_id    BIGINT;
    v_room       public.rooms%ROWTYPE;
    v_booking    public.bookings%ROWTYPE;
BEGIN
    -- 1. Verify administrator role (BR-29)
    SELECT role INTO v_admin_role
    FROM public.users
    WHERE user_id = p_admin_id;

    IF v_admin_role IS NULL OR v_admin_role <> 'admin' THEN
        RAISE EXCEPTION 'FORBIDDEN: Only administrators may approve bookings.'
            USING ERRCODE = '42501';
    END IF;

    -- 2. Obtain the target booking's room_id first (without locking booking yet)
    SELECT room_id INTO v_room_id
    FROM public.bookings
    WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'BOOKING_NOT_FOUND: Booking request not found.'
            USING ERRCODE = 'P0002';
    END IF;

    -- 3. Lock Room row first (Lock order: Room -> Booking)
    SELECT * INTO v_room
    FROM public.rooms
    WHERE room_id = v_room_id
    FOR UPDATE;

    -- 4. Lock Booking row second
    SELECT * INTO v_booking
    FROM public.bookings
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    -- 5. Verify booking is still pending (BR-30)
    IF v_booking.status <> 'pending' THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Only pending bookings may be approved (current status: %).',
            v_booking.status
            USING ERRCODE = 'P0001';
    END IF;

    -- 6. Verify room is active
    IF v_room.status <> 'active' THEN
        RAISE EXCEPTION 'ROOM_INACTIVE: Cannot approve booking for an inactive room.'
            USING ERRCODE = 'P0001';
    END IF;

    -- 7. Past pending requests cannot be approved (BR-32)
    IF v_booking.start_time <= NOW() THEN
        RAISE EXCEPTION 'BOOKING_EXPIRED: Past pending requests cannot be approved.'
            USING ERRCODE = 'P0001';
    END IF;

    -- 8. Validate capacity and time requirements (BR-31)
    IF v_booking.participants > v_room.capacity THEN
        RAISE EXCEPTION 'CAPACITY_EXCEEDED: Participant count (%) exceeds current room capacity (%).',
            v_booking.participants, v_room.capacity
            USING ERRCODE = 'P0001';
    END IF;

    PERFORM public.validate_booking_window(v_booking.start_time, v_booking.end_time);

    -- 9. Check for overlapping approved/completed reservations
    IF EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE b.room_id = v_room.room_id
          AND b.booking_id <> v_booking.booking_id
          AND b.status IN ('approved', 'completed')
          AND b.start_time < v_booking.end_time
          AND b.end_time > v_booking.start_time
    ) THEN
        RAISE EXCEPTION 'BOOKING_CONFLICT: The room is no longer available for this time slot.'
            USING ERRCODE = '23P01';
    END IF;

    -- 10. Update booking status to approved (GiST exclusion constraint also enforces atomically)
    UPDATE public.bookings
    SET status = 'approved',
        reviewed_by = p_admin_id,
        reviewed_at = NOW()
    WHERE booking_id = p_booking_id
    RETURNING * INTO v_booking;

    RETURN v_booking;
END;
$$;

-- =============================================================================
-- FUNCTION 3: reject_booking (Lock Order: Room -> Booking)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.reject_booking(
    p_booking_id BIGINT,
    p_admin_id   UUID,
    p_reason     TEXT
)
RETURNS public.bookings
LANGUAGE plpgsql
AS $$
DECLARE
    v_admin_role VARCHAR(20);
    v_room_id    BIGINT;
    v_booking    public.bookings%ROWTYPE;
BEGIN
    SELECT role INTO v_admin_role
    FROM public.users
    WHERE user_id = p_admin_id;

    IF v_admin_role IS NULL OR v_admin_role <> 'admin' THEN
        RAISE EXCEPTION 'FORBIDDEN: Only administrators may reject bookings.'
            USING ERRCODE = '42501';
    END IF;

    IF p_reason IS NULL OR btrim(p_reason) = '' THEN
        RAISE EXCEPTION 'REJECTION_REASON_REQUIRED: Rejection requires a non-empty reason.'
            USING ERRCODE = 'P0001';
    END IF;

    SELECT room_id INTO v_room_id
    FROM public.bookings
    WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'BOOKING_NOT_FOUND: Booking request not found.'
            USING ERRCODE = 'P0002';
    END IF;

    -- Lock Room -> Booking
    PERFORM 1 FROM public.rooms WHERE room_id = v_room_id FOR UPDATE;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    IF v_booking.status <> 'pending' THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Only pending bookings may be rejected (current status: %).',
            v_booking.status
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.bookings
    SET status = 'rejected',
        reviewed_by = p_admin_id,
        reviewed_at = NOW(),
        rejection_reason = btrim(p_reason)
    WHERE booking_id = p_booking_id
    RETURNING * INTO v_booking;

    RETURN v_booking;
END;
$$;

-- =============================================================================
-- FUNCTION 4: cancel_booking (Lock Order: Room -> Booking)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.cancel_booking(
    p_booking_id BIGINT,
    p_user_id    UUID
)
RETURNS public.bookings
LANGUAGE plpgsql
AS $$
DECLARE
    v_room_id BIGINT;
    v_booking public.bookings%ROWTYPE;
BEGIN
    SELECT room_id INTO v_room_id
    FROM public.bookings
    WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'BOOKING_NOT_FOUND: Booking not found.'
            USING ERRCODE = 'P0002';
    END IF;

    -- Lock Room -> Booking
    PERFORM 1 FROM public.rooms WHERE room_id = v_room_id FOR UPDATE;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    -- BR-35: Users can cancel only their own pending or approved bookings before start time
    IF v_booking.user_id <> p_user_id THEN
        RAISE EXCEPTION 'FORBIDDEN: You can only cancel your own bookings.'
            USING ERRCODE = '42501';
    END IF;

    IF v_booking.status NOT IN ('pending', 'approved') THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Only pending or approved bookings can be cancelled (current status: %).',
            v_booking.status
            USING ERRCODE = 'P0001';
    END IF;

    IF v_booking.start_time <= NOW() THEN
        RAISE EXCEPTION 'CANCELLATION_WINDOW_PASSED: Bookings can only be cancelled before the scheduled start time.'
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.bookings
    SET status = 'cancelled',
        cancelled_at = NOW()
    WHERE booking_id = p_booking_id
    RETURNING * INTO v_booking;

    RETURN v_booking;
END;
$$;

-- =============================================================================
-- FUNCTION 5: complete_booking (Lock Order: Room -> Booking)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.complete_booking(
    p_booking_id BIGINT,
    p_admin_id   UUID
)
RETURNS public.bookings
LANGUAGE plpgsql
AS $$
DECLARE
    v_admin_role VARCHAR(20);
    v_room_id    BIGINT;
    v_booking    public.bookings%ROWTYPE;
BEGIN
    SELECT role INTO v_admin_role
    FROM public.users
    WHERE user_id = p_admin_id;

    IF v_admin_role IS NULL OR v_admin_role <> 'admin' THEN
        RAISE EXCEPTION 'FORBIDDEN: Only administrators may complete bookings.'
            USING ERRCODE = '42501';
    END IF;

    SELECT room_id INTO v_room_id
    FROM public.bookings
    WHERE booking_id = p_booking_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'BOOKING_NOT_FOUND: Booking not found.'
            USING ERRCODE = 'P0002';
    END IF;

    -- Lock Room -> Booking
    PERFORM 1 FROM public.rooms WHERE room_id = v_room_id FOR UPDATE;

    SELECT * INTO v_booking
    FROM public.bookings
    WHERE booking_id = p_booking_id
    FOR UPDATE;

    -- BR-36: Only approved bookings after scheduled end time
    IF v_booking.status <> 'approved' THEN
        RAISE EXCEPTION 'INVALID_STATUS_TRANSITION: Only approved bookings may be marked as completed (current status: %).',
            v_booking.status
            USING ERRCODE = 'P0001';
    END IF;

    IF v_booking.end_time > NOW() THEN
        RAISE EXCEPTION 'COMPLETION_TOO_EARLY: Bookings can only be completed after the scheduled end time.'
            USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.bookings
    SET status = 'completed',
        completed_at = NOW()
    WHERE booking_id = p_booking_id
    RETURNING * INTO v_booking;

    RETURN v_booking;
END;
$$;

-- =============================================================================
-- FUNCTION 6: update_room_safe (PRD Section 7.8 & 15.2 — Lock Order: Room)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.update_room_safe(
    p_room_id     BIGINT,
    p_admin_id    UUID,
    p_building_id BIGINT DEFAULT NULL,
    p_type_id     BIGINT DEFAULT NULL,
    p_room_code   VARCHAR DEFAULT NULL,
    p_name        VARCHAR DEFAULT NULL,
    p_capacity    INTEGER DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_status      VARCHAR DEFAULT NULL
)
RETURNS public.rooms
LANGUAGE plpgsql
AS $$
DECLARE
    v_admin_role     VARCHAR(20);
    v_room           public.rooms%ROWTYPE;
    v_new_capacity   INTEGER;
    v_new_status     VARCHAR(20);
    v_max_booked_pax INTEGER;
BEGIN
    SELECT role INTO v_admin_role
    FROM public.users
    WHERE user_id = p_admin_id;

    IF v_admin_role IS NULL OR v_admin_role <> 'admin' THEN
        RAISE EXCEPTION 'FORBIDDEN: Only administrators may update rooms.'
            USING ERRCODE = '42501';
    END IF;

    -- Lock Room row first
    SELECT * INTO v_room
    FROM public.rooms
    WHERE room_id = p_room_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ROOM_NOT_FOUND: Room not found.'
            USING ERRCODE = 'P0002';
    END IF;

    v_new_capacity := COALESCE(p_capacity, v_room.capacity);
    v_new_status   := COALESCE(p_status, v_room.status);

    IF v_new_capacity <= 0 THEN
        RAISE EXCEPTION 'INVALID_CAPACITY: Room capacity must be greater than zero.'
            USING ERRCODE = 'P0001';
    END IF;

    IF v_new_status NOT IN ('active', 'inactive') THEN
        RAISE EXCEPTION 'INVALID_STATUS: Room status must be active or inactive.'
            USING ERRCODE = 'P0001';
    END IF;

    -- PRD 7.8 & TC-32: Cannot deactivate a room with future or ongoing approved bookings
    IF v_new_status = 'inactive' AND v_room.status = 'active' THEN
        IF EXISTS (
            SELECT 1
            FROM public.bookings b
            WHERE b.room_id = p_room_id
              AND b.status = 'approved'
              AND b.end_time > NOW()
        ) THEN
            RAISE EXCEPTION 'ROOM_HAS_ACTIVE_BOOKINGS: Cannot deactivate a room with future or ongoing approved bookings.'
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    -- PRD 7.8 & TC-31: Cannot reduce capacity below participant count of future or ongoing approved bookings
    IF v_new_capacity < v_room.capacity THEN
        SELECT COALESCE(MAX(b.participants), 0)
        INTO v_max_booked_pax
        FROM public.bookings b
        WHERE b.room_id = p_room_id
          AND b.status = 'approved'
          AND b.end_time > NOW();

        IF v_new_capacity < v_max_booked_pax THEN
            RAISE EXCEPTION 'CAPACITY_BELOW_RESERVATION: Cannot reduce capacity to % because an upcoming/ongoing approved booking requires % participants.',
                v_new_capacity, v_max_booked_pax
                USING ERRCODE = 'P0001';
        END IF;
    END IF;

    UPDATE public.rooms
    SET building_id = COALESCE(p_building_id, building_id),
        type_id     = COALESCE(p_type_id, type_id),
        room_code   = COALESCE(btrim(p_room_code), room_code),
        name        = COALESCE(btrim(p_name), name),
        capacity    = v_new_capacity,
        description = COALESCE(p_description, description),
        status      = v_new_status
    WHERE room_id = p_room_id
    RETURNING * INTO v_room;

    RETURN v_room;
END;
$$;

-- =============================================================================
-- FUNCTION 7: find_available_rooms (PRD Section 7.2 & 16.1 — Smart Room Finder)
-- Uses SQL Relational Division for required facilities
-- =============================================================================
CREATE OR REPLACE FUNCTION public.find_available_rooms(
    p_participants INTEGER,
    p_start_time   TIMESTAMPTZ,
    p_end_time     TIMESTAMPTZ,
    p_facility_ids BIGINT[] DEFAULT ARRAY[]::BIGINT[],
    p_building_id  BIGINT DEFAULT NULL,
    p_type_id      BIGINT DEFAULT NULL
)
RETURNS TABLE (
    room_id         BIGINT,
    room_code       VARCHAR(30),
    name            VARCHAR(100),
    capacity        INTEGER,
    unused_capacity INTEGER,
    description     TEXT,
    building_id     BIGINT,
    building_name   VARCHAR(100),
    type_id         BIGINT,
    type_name       VARCHAR(100),
    facilities      JSONB
)
LANGUAGE plpgsql
STABLE
AS $$
BEGIN
    IF p_participants IS NULL OR p_participants <= 0 THEN
        RAISE EXCEPTION 'INVALID_PARTICIPANTS: Participant count must be greater than zero.'
            USING ERRCODE = 'P0001';
    END IF;

    PERFORM public.validate_booking_window(p_start_time, p_end_time);

    RETURN QUERY
    SELECT
        r.room_id,
        r.room_code,
        r.name,
        r.capacity,
        (r.capacity - p_participants) AS unused_capacity,
        r.description,
        b.building_id,
        b.name AS building_name,
        rt.type_id,
        rt.type_name,
        COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'facility_id', f.facility_id,
                        'facility_name', f.facility_name,
                        'quantity', rf.quantity
                    )
                    ORDER BY f.facility_name ASC
                )
                FROM public.room_facilities rf
                INNER JOIN public.facilities f ON f.facility_id = rf.facility_id
                WHERE rf.room_id = r.room_id
            ),
            '[]'::jsonb
        ) AS facilities
    FROM public.rooms r
    INNER JOIN public.buildings b ON b.building_id = r.building_id
    INNER JOIN public.room_types rt ON rt.type_id = r.type_id
    WHERE r.status = 'active'
      AND r.capacity >= p_participants
      AND (p_building_id IS NULL OR r.building_id = p_building_id)
      AND (p_type_id IS NULL OR r.type_id = p_type_id)
      -- Exclude rooms with conflicting approved or completed reservations
      AND NOT EXISTS (
          SELECT 1
          FROM public.bookings bk
          WHERE bk.room_id = r.room_id
            AND bk.status IN ('approved', 'completed')
            AND bk.start_time < p_end_time
            AND bk.end_time > p_start_time
      )
      -- Relational division: every requested facility must exist in the room
      AND NOT EXISTS (
          SELECT 1
          FROM unnest(COALESCE(p_facility_ids, ARRAY[]::BIGINT[])) AS required(facility_id)
          WHERE NOT EXISTS (
              SELECT 1
              FROM public.room_facilities rf
              WHERE rf.room_id = r.room_id
                AND rf.facility_id = required.facility_id
          )
      )
    ORDER BY (r.capacity - p_participants) ASC, r.room_id ASC;
END;
$$;
