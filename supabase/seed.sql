-- SpaceSync v2.0 — Deterministic Seed Data (PRD Section 29)
-- Records:
--   20 regular users + 2 administrators (22 users)
--   3 buildings
--   5 room types
--   12 rooms (11 active, 1 inactive)
--   8 facilities
--   50 room_facilities
--   100 bookings (all lifecycle states, adjacent intervals, competing pending requests, expired pending)
-- Zero overlapping approved/completed bookings.

BEGIN;

-- =============================================================================
-- 1. SEED AUTH USERS & PUBLIC USERS (2 Admins + 20 Regular Users)
-- =============================================================================
DO $$
DECLARE
    v_users CONSTANT JSONB := '[
        {"id": "00000000-0000-4000-8000-000000000001", "email": "admin1@spacesync.ac.id", "name": "Dr. Hendra Wijaya", "role": "admin"},
        {"id": "00000000-0000-4000-8000-000000000002", "email": "admin2@spacesync.ac.id", "name": "Siti Rahmawati", "role": "admin"},
        {"id": "00000000-0000-4000-8000-000000000101", "email": "andi.pratama@spacesync.ac.id", "name": "Andi Pratama", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000102", "email": "budi.santoso@spacesync.ac.id", "name": "Budi Santoso", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000103", "email": "citra.dewi@spacesync.ac.id", "name": "Citra Dewi", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000104", "email": "dimas.saputra@spacesync.ac.id", "name": "Dimas Saputra", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000105", "email": "eka.putri@spacesync.ac.id", "name": "Eka Putri Lestari", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000106", "email": "fajar.nugroho@spacesync.ac.id", "name": "Fajar Nugroho", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000107", "email": "gita.permata@spacesync.ac.id", "name": "Gita Permata", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000108", "email": "hadi.kurniawan@spacesync.ac.id", "name": "Hadi Kurniawan", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000109", "email": "indah.sari@spacesync.ac.id", "name": "Indah Sari", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000110", "email": "joko.susilo@spacesync.ac.id", "name": "Joko Susilo", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000111", "email": "kartika.wulandari@spacesync.ac.id", "name": "Kartika Wulandari", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000112", "email": "lukman.hakim@spacesync.ac.id", "name": "Lukman Hakim", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000113", "email": "maya.anggraini@spacesync.ac.id", "name": "Maya Anggraini", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000114", "email": "naufal.rahman@spacesync.ac.id", "name": "Naufal Rahman", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000115", "email": "olivia.tan@spacesync.ac.id", "name": "Olivia Tan", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000116", "email": "putra.mahendra@spacesync.ac.id", "name": "Putra Mahendra", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000117", "email": "qory.amalia@spacesync.ac.id", "name": "Qory Amalia", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000118", "email": "rizky.fadillah@spacesync.ac.id", "name": "Rizky Fadillah", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000119", "email": "salma.aziza@spacesync.ac.id", "name": "Salma Aziza", "role": "user"},
        {"id": "00000000-0000-4000-8000-000000000120", "email": "taufik.hidayat@spacesync.ac.id", "name": "Taufik Hidayat", "role": "user"}
    ]'::jsonb;
    v_item JSONB;
BEGIN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_users)
    LOOP
        INSERT INTO auth.users (id, email, raw_user_meta_data)
        VALUES (
            (v_item ->> 'id')::UUID,
            v_item ->> 'email',
            jsonb_build_object('name', v_item ->> 'name')
        )
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO public.users (user_id, name, role)
        VALUES (
            (v_item ->> 'id')::UUID,
            v_item ->> 'name',
            v_item ->> 'role'
        )
        ON CONFLICT (user_id) DO UPDATE
        SET name = EXCLUDED.name,
            role = EXCLUDED.role;
    END LOOP;
END;
$$;

-- =============================================================================
-- 2. BUILDINGS (3)
-- =============================================================================
INSERT INTO public.buildings (name, address) VALUES
    ('Gedung A — Fakultas MIPA', 'Sekip Utara Bulaksumur, Sleman, Yogyakarta'),
    ('Gedung B — Kuliah Umum', 'Jl. Persatuan No. 1, Bulaksumur, Yogyakarta'),
    ('Gedung C — Pusat Inovasi & Riset', 'Jl. Grafika No. 2, Sinduadi, Sleman, Yogyakarta')
ON CONFLICT (name) DO NOTHING;

-- =============================================================================
-- 3. ROOM TYPES (5)
-- =============================================================================
INSERT INTO public.room_types (type_name) VALUES
    ('Study Room'),
    ('Meeting Room'),
    ('Seminar Room'),
    ('Laboratory'),
    ('Creative Studio')
ON CONFLICT (type_name) DO NOTHING;

-- =============================================================================
-- 4. FACILITIES (8)
-- =============================================================================
INSERT INTO public.facilities (facility_name) VALUES
    ('Wi-Fi'),
    ('Air Conditioning'),
    ('Projector'),
    ('Whiteboard'),
    ('Sound System'),
    ('Power Outlet'),
    ('Computer'),
    ('Video Conference Equipment')
ON CONFLICT (facility_name) DO NOTHING;

-- =============================================================================
-- 5. ROOMS (12: 11 active, 1 inactive)
-- =============================================================================
INSERT INTO public.rooms (building_id, type_id, room_code, name, capacity, description, status)
SELECT b.building_id, rt.type_id, v.room_code, v.name, v.capacity, v.description, v.status
FROM (VALUES
    ('Gedung A — Fakultas MIPA', 'Study Room',      'A-101', 'Ruang Diskusi Alpha',     8,  'Compact group study room with acoustic panels.', 'active'),
    ('Gedung A — Fakultas MIPA', 'Meeting Room',    'A-102', 'Ruang Rapat Departemen', 16,  'Executive meeting room for faculty and student boards.', 'active'),
    ('Gedung A — Fakultas MIPA', 'Laboratory',      'A-201', 'Lab Basis Data',         30,  'Computer laboratory equipped for SQL and systems coursework.', 'active'),
    ('Gedung A — Fakultas MIPA', 'Seminar Room',    'A-301', 'Auditorium Kecil MIPA',  60,  'Tiered seminar room for thesis defenses and guest lectures.', 'active'),
    ('Gedung B — Kuliah Umum',   'Study Room',      'B-101', 'Ruang Belajar Mandiri',  10,  'Quiet collaborative study room near the central library.', 'active'),
    ('Gedung B — Kuliah Umum',   'Meeting Room',    'B-102', 'Ruang Rapat Senat',      20,  'Mid-sized conference room with video conferencing.', 'active'),
    ('Gedung B — Kuliah Umum',   'Seminar Room',    'B-201', 'Ruang Seminar Utama',    80,  'Large seminar hall for workshops and symposiums.', 'active'),
    ('Gedung B — Kuliah Umum',   'Study Room',      'B-202', 'Ruang Diskusi Beta',     12,  'Flexible team discussion room with dual whiteboards.', 'active'),
    ('Gedung C — Pusat Inovasi & Riset', 'Laboratory',      'C-101', 'Lab Sistem Operasi',     25,  'Systems research lab with workstation clusters.', 'active'),
    ('Gedung C — Pusat Inovasi & Riset', 'Creative Studio', 'C-201', 'Studio Desain & Media',  15,  'Creative collaboration studio for UI/UX and prototyping.', 'active'),
    ('Gedung C — Pusat Inovasi & Riset', 'Meeting Room',    'C-202', 'Ruang Rapat Riset',      12,  'Research group sync room with conference camera.', 'active'),
    ('Gedung C — Pusat Inovasi & Riset', 'Creative Studio', 'C-304', 'Studio Renovasi (Arsip)', 18, 'Temporarily deactivated studio room.', 'inactive')
) AS v(building_name, type_name, room_code, name, capacity, description, status)
INNER JOIN public.buildings b ON b.name = v.building_name
INNER JOIN public.room_types rt ON rt.type_name = v.type_name
ON CONFLICT (room_code) DO NOTHING;

-- =============================================================================
-- 6. ROOM_FACILITIES (50 deterministic pairings)
-- =============================================================================
INSERT INTO public.room_facilities (room_id, facility_id, quantity)
SELECT r.room_id, f.facility_id, v.qty
FROM (VALUES
    -- A-101 (4)
    ('A-101', 'Wi-Fi', 1), ('A-101', 'Air Conditioning', 1), ('A-101', 'Whiteboard', 1), ('A-101', 'Power Outlet', 4),
    -- A-102 (5)
    ('A-102', 'Wi-Fi', 1), ('A-102', 'Air Conditioning', 2), ('A-102', 'Projector', 1), ('A-102', 'Whiteboard', 1), ('A-102', 'Video Conference Equipment', 1),
    -- A-201 (5)
    ('A-201', 'Wi-Fi', 2), ('A-201', 'Air Conditioning', 2), ('A-201', 'Projector', 1), ('A-201', 'Power Outlet', 30), ('A-201', 'Computer', 30),
    -- A-301 (6)
    ('A-301', 'Wi-Fi', 2), ('A-301', 'Air Conditioning', 4), ('A-301', 'Projector', 2), ('A-301', 'Whiteboard', 1), ('A-301', 'Sound System', 1), ('A-301', 'Power Outlet', 12),
    -- B-101 (3)
    ('B-101', 'Wi-Fi', 1), ('B-101', 'Air Conditioning', 1), ('B-101', 'Power Outlet', 6),
    -- B-102 (5)
    ('B-102', 'Wi-Fi', 1), ('B-102', 'Air Conditioning', 2), ('B-102', 'Projector', 1), ('B-102', 'Power Outlet', 8), ('B-102', 'Video Conference Equipment', 1),
    -- B-201 (6)
    ('B-201', 'Wi-Fi', 2), ('B-201', 'Air Conditioning', 4), ('B-201', 'Projector', 2), ('B-201', 'Sound System', 2), ('B-201', 'Power Outlet', 16), ('B-201', 'Video Conference Equipment', 1),
    -- B-202 (4)
    ('B-202', 'Wi-Fi', 1), ('B-202', 'Air Conditioning', 1), ('B-202', 'Whiteboard', 2), ('B-202', 'Power Outlet', 6),
    -- C-101 (5)
    ('C-101', 'Wi-Fi', 2), ('C-101', 'Air Conditioning', 2), ('C-101', 'Projector', 1), ('C-101', 'Power Outlet', 25), ('C-101', 'Computer', 25),
    -- C-201 (4)
    ('C-201', 'Wi-Fi', 1), ('C-201', 'Air Conditioning', 2), ('C-201', 'Whiteboard', 2), ('C-201', 'Projector', 1),
    -- C-202 (3)
    ('C-202', 'Wi-Fi', 1), ('C-202', 'Air Conditioning', 1), ('C-202', 'Video Conference Equipment', 1)
) AS v(room_code, facility_name, qty)
INNER JOIN public.rooms r ON r.room_code = v.room_code
INNER JOIN public.facilities f ON f.facility_name = v.facility_name
ON CONFLICT (room_id, facility_id) DO NOTHING;

-- =============================================================================
-- 7. BOOKINGS (100 deterministic records relative to current Asia/Jakarta date)
-- Only runs if bookings table is currently empty to keep seed idempotent.
-- =============================================================================
DO $$
DECLARE
    v_today      DATE := (NOW() AT TIME ZONE 'Asia/Jakarta')::date;
    v_admin1     UUID := '00000000-0000-4000-8000-000000000001';
    v_admin2     UUID := '00000000-0000-4000-8000-000000000002';
    v_room_ids   BIGINT[];
    v_room_caps  INTEGER[];
    v_user_ids   UUID[];
    v_purposes   TEXT[] := ARRAY[
        'Database Systems Group Study',
        'Sprint Planning & Code Review',
        'Algorithm Tutorial Session',
        'Thesis Proposal Seminar',
        'Student Organization Weekly Sync',
        'Operating Systems Lab Practicum',
        'UI/UX Design Critique Workshop',
        'Research Group Literature Review',
        'Final Project Demo Rehearsal',
        'Faculty Curriculum Meeting'
    ];
    v_reasons    TEXT[] := ARRAY[
        'Schedule conflicts with department seminar.',
        'Requested room is reserved for exam preparation.',
        'Participant count better suited for a smaller room.',
        'Incomplete activity description provided.'
    ];
    i            INTEGER;
    v_day_offset INTEGER;
    v_slot_idx   INTEGER;
    v_room_idx   INTEGER;
    v_user_idx   INTEGER;
    v_start_ts   TIMESTAMPTZ;
    v_end_ts     TIMESTAMPTZ;
    v_pax        INTEGER;
    v_reviewer   UUID;
    v_room_a101  BIGINT;
    v_room_a102  BIGINT;
    v_room_b201  BIGINT;
    v_room_b202  BIGINT;
    v_room_c101  BIGINT;
BEGIN
    IF EXISTS (SELECT 1 FROM public.bookings LIMIT 1) THEN
        RETURN;
    END IF;

    SELECT array_agg(room_id ORDER BY room_code), array_agg(capacity ORDER BY room_code)
    INTO v_room_ids, v_room_caps
    FROM public.rooms
    WHERE status = 'active';

    SELECT array_agg(user_id ORDER BY user_id)
    INTO v_user_ids
    FROM public.users
    WHERE role = 'user';

    SELECT room_id INTO v_room_a101 FROM public.rooms WHERE room_code = 'A-101';
    SELECT room_id INTO v_room_a102 FROM public.rooms WHERE room_code = 'A-102';
    SELECT room_id INTO v_room_b201 FROM public.rooms WHERE room_code = 'B-201';
    SELECT room_id INTO v_room_b202 FROM public.rooms WHERE room_code = 'B-202';
    SELECT room_id INTO v_room_c101 FROM public.rooms WHERE room_code = 'C-101';

    -- -------------------------------------------------------------------------
    -- A. 55 COMPLETED HISTORICAL BOOKINGS (past 75 days, strictly non-overlapping)
    -- -------------------------------------------------------------------------
    FOR i IN 1..55 LOOP
        v_day_offset := 2 + ((i - 1) * 73 / 55); -- spread across 2..75 days ago
        v_room_idx   := 1 + ((i - 1) % array_length(v_room_ids, 1));
        v_user_idx   := 1 + ((i - 1) % array_length(v_user_ids, 1));
        v_slot_idx   := (i - 1) % 4; -- 0: 08:00-10:00, 1: 10:30-12:30, 2: 13:00-15:00, 3: 15:30-17:30
        v_start_ts   := ((v_today - v_day_offset) + (TIME '08:00:00' + (v_slot_idx * INTERVAL '150 minutes'))) AT TIME ZONE 'Asia/Jakarta';
        v_end_ts     := v_start_ts + INTERVAL '2 hours';
        v_pax        := GREATEST(2, LEAST(v_room_caps[v_room_idx], (v_room_caps[v_room_idx] * (50 + (i * 7 % 45))) / 100));
        v_reviewer   := CASE WHEN i % 2 = 0 THEN v_admin1 ELSE v_admin2 END;

        INSERT INTO public.bookings (
            user_id, room_id, start_time, end_time, participants, purpose,
            status, reviewed_by, reviewed_at, completed_at
        ) VALUES (
            v_user_ids[v_user_idx],
            v_room_ids[v_room_idx],
            v_start_ts,
            v_end_ts,
            v_pax,
            v_purposes[1 + ((i - 1) % array_length(v_purposes, 1))],
            'completed',
            v_reviewer,
            v_start_ts - INTERVAL '1 day',
            v_end_ts + INTERVAL '15 minutes'
        );
    END LOOP;

    -- -------------------------------------------------------------------------
    -- B. 15 APPROVED BOOKINGS (today & upcoming 7 days, including ADJACENT slots)
    -- -------------------------------------------------------------------------
    -- Adjacent intervals on A-101 tomorrow: 09:00-11:00 and 11:00-12:00 (BR-24)
    INSERT INTO public.bookings (user_id, room_id, start_time, end_time, participants, purpose, status, reviewed_by, reviewed_at) VALUES
        (v_user_ids[1], v_room_a101, ((v_today + 1) + TIME '09:00:00') AT TIME ZONE 'Asia/Jakarta', ((v_today + 1) + TIME '11:00:00') AT TIME ZONE 'Asia/Jakarta', 6,  'Database Normalization Study Group', 'approved', v_admin1, NOW() - INTERVAL '3 hours'),
        (v_user_ids[2], v_room_a101, ((v_today + 1) + TIME '11:00:00') AT TIME ZONE 'Asia/Jakarta', ((v_today + 1) + TIME '12:00:00') AT TIME ZONE 'Asia/Jakarta', 5,  'Adjacent Slot Review Session',       'approved', v_admin1, NOW() - INTERVAL '2 hours'),
        -- Today's timeline showcase bookings across multiple rooms
        (v_user_ids[3], v_room_a101, (v_today + TIME '08:30:00') AT TIME ZONE 'Asia/Jakarta', (v_today + TIME '10:30:00') AT TIME ZONE 'Asia/Jakarta', 6,  'Morning SQL Clinic',                 'approved', v_admin1, NOW() - INTERVAL '1 day'),
        (v_user_ids[4], v_room_a101, (v_today + TIME '13:00:00') AT TIME ZONE 'Asia/Jakarta', (v_today + TIME '15:00:00') AT TIME ZONE 'Asia/Jakarta', 7,  'Afternoon ERD Review',               'approved', v_admin2, NOW() - INTERVAL '1 day'),
        (v_user_ids[5], v_room_a102, (v_today + TIME '10:00:00') AT TIME ZONE 'Asia/Jakarta', (v_today + TIME '12:00:00') AT TIME ZONE 'Asia/Jakarta', 12, 'Department Weekly Coordination',     'approved', v_admin1, NOW() - INTERVAL '1 day'),
        (v_user_ids[6], v_room_b201, (v_today + TIME '09:00:00') AT TIME ZONE 'Asia/Jakarta', (v_today + TIME '11:30:00') AT TIME ZONE 'Asia/Jakarta', 55, 'Guest Lecture: Distributed Systems', 'approved', v_admin2, NOW() - INTERVAL '2 days'),
        (v_user_ids[7], v_room_b202, (v_today + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta', (v_today + TIME '16:00:00') AT TIME ZONE 'Asia/Jakarta', 10, 'Capstone Project Brainstorming',     'approved', v_admin1, NOW() - INTERVAL '1 day'),
        (v_user_ids[8], v_room_c101, (v_today + TIME '13:00:00') AT TIME ZONE 'Asia/Jakarta', (v_today + TIME '16:00:00') AT TIME ZONE 'Asia/Jakarta', 20, 'PostgreSQL Concurrency Lab',         'approved', v_admin2, NOW() - INTERVAL '1 day');

    -- 7 more upcoming approved bookings (+2 to +6 days)
    FOR i IN 1..7 LOOP
        v_room_idx := 1 + ((i + 2) % array_length(v_room_ids, 1));
        v_start_ts := ((v_today + 1 + i) + TIME '09:30:00') AT TIME ZONE 'Asia/Jakarta';
        v_end_ts   := v_start_ts + INTERVAL '90 minutes';
        INSERT INTO public.bookings (user_id, room_id, start_time, end_time, participants, purpose, status, reviewed_by, reviewed_at)
        VALUES (
            v_user_ids[8 + i],
            v_room_ids[v_room_idx],
            v_start_ts,
            v_end_ts,
            GREATEST(2, v_room_caps[v_room_idx] / 2),
            v_purposes[1 + (i % array_length(v_purposes, 1))],
            'approved',
            v_admin1,
            NOW() - INTERVAL '4 hours'
        );
    END LOOP;

    -- -------------------------------------------------------------------------
    -- C. 12 PENDING BOOKINGS
    --    Includes: 2 competing pending requests on A-102 (+2 days 13:00-15:00),
    --              2 expired pending requests (yesterday),
    --              8 regular upcoming pending requests.
    -- -------------------------------------------------------------------------
    INSERT INTO public.bookings (user_id, room_id, start_time, end_time, participants, purpose, status) VALUES
        -- Competing pending requests (for demonstrating concurrent/conflict approval)
        (v_user_ids[1], v_room_a102, ((v_today + 2) + TIME '13:00:00') AT TIME ZONE 'Asia/Jakarta', ((v_today + 2) + TIME '15:00:00') AT TIME ZONE 'Asia/Jakarta', 10, 'Competing Request A — Student Council Meeting', 'pending'),
        (v_user_ids[2], v_room_a102, ((v_today + 2) + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta', ((v_today + 2) + TIME '16:00:00') AT TIME ZONE 'Asia/Jakarta', 12, 'Competing Request B — Hackathon Briefing',      'pending'),
        -- Expired pending requests (in the past, UI displays "Expired" badge, cannot be approved)
        (v_user_ids[3], v_room_b202, ((v_today - 1) + TIME '09:00:00') AT TIME ZONE 'Asia/Jakarta', ((v_today - 1) + TIME '10:30:00') AT TIME ZONE 'Asia/Jakarta', 8,  'Unreviewed Study Session (Expired)',            'pending'),
        (v_user_ids[4], v_room_a101, ((v_today - 2) + TIME '15:00:00') AT TIME ZONE 'Asia/Jakarta', ((v_today - 2) + TIME '16:30:00') AT TIME ZONE 'Asia/Jakarta', 5,  'Missed Approval Window Discussion (Expired)',   'pending');

    FOR i IN 1..8 LOOP
        v_room_idx := 1 + ((i + 4) % array_length(v_room_ids, 1));
        v_start_ts := ((v_today + 2 + (i % 5)) + (TIME '10:00:00' + ((i % 3) * INTERVAL '2 hours'))) AT TIME ZONE 'Asia/Jakarta';
        v_end_ts   := v_start_ts + INTERVAL '1 hour';
        INSERT INTO public.bookings (user_id, room_id, start_time, end_time, participants, purpose, status)
        VALUES (
            v_user_ids[10 + i],
            v_room_ids[v_room_idx],
            v_start_ts,
            v_end_ts,
            GREATEST(2, v_room_caps[v_room_idx] / 2),
            v_purposes[1 + ((i + 3) % array_length(v_purposes, 1))],
            'pending'
        );
    END LOOP;

    -- -------------------------------------------------------------------------
    -- D. 10 REJECTED BOOKINGS (with mandatory non-empty reasons)
    -- -------------------------------------------------------------------------
    FOR i IN 1..10 LOOP
        v_room_idx := 1 + ((i + 1) % array_length(v_room_ids, 1));
        v_start_ts := ((v_today - 5 - (i * 2)) + TIME '11:00:00') AT TIME ZONE 'Asia/Jakarta';
        v_end_ts   := v_start_ts + INTERVAL '2 hours';
        INSERT INTO public.bookings (
            user_id, room_id, start_time, end_time, participants, purpose,
            status, reviewed_by, reviewed_at, rejection_reason
        ) VALUES (
            v_user_ids[1 + (i % array_length(v_user_ids, 1))],
            v_room_ids[v_room_idx],
            v_start_ts,
            v_end_ts,
            GREATEST(2, v_room_caps[v_room_idx] / 2),
            v_purposes[1 + ((i + 1) % array_length(v_purposes, 1))],
            'rejected',
            CASE WHEN i % 2 = 0 THEN v_admin1 ELSE v_admin2 END,
            v_start_ts - INTERVAL '1 day',
            v_reasons[1 + ((i - 1) % array_length(v_reasons, 1))]
        );
    END LOOP;

    -- -------------------------------------------------------------------------
    -- E. 8 CANCELLED BOOKINGS (do not occupy room slots)
    -- -------------------------------------------------------------------------
    FOR i IN 1..8 LOOP
        v_room_idx := 1 + ((i + 3) % array_length(v_room_ids, 1));
        v_start_ts := ((v_today - 3 - i) + TIME '14:00:00') AT TIME ZONE 'Asia/Jakarta';
        v_end_ts   := v_start_ts + INTERVAL '90 minutes';
        INSERT INTO public.bookings (
            user_id, room_id, start_time, end_time, participants, purpose,
            status, cancelled_at
        ) VALUES (
            v_user_ids[1 + ((i + 5) % array_length(v_user_ids, 1))],
            v_room_ids[v_room_idx],
            v_start_ts,
            v_end_ts,
            GREATEST(2, v_room_caps[v_room_idx] / 2),
            v_purposes[1 + ((i + 2) % array_length(v_purposes, 1))],
            'cancelled',
            v_start_ts - INTERVAL '6 hours'
        );
    END LOOP;
END;
$$;

COMMIT;
