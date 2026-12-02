-- SpaceSync v2.0 — Migration 003: Auth Sync Trigger & Row Level Security (RLS)
-- Enforces PRD Section 5.3 (Authorization Rules), 18 (System Architecture), 27.1 (Security)

-- =============================================================================
-- 1. AUTOMATIC PROFILE CREATION ON SUPABASE AUTH SIGNUP
-- Public registration ALWAYS assigns role = 'user' (BR-01, Section 5.3)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_display_name TEXT;
BEGIN
    v_display_name := COALESCE(
        NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
        NULLIF(btrim(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
        'SpaceSync User'
    );

    INSERT INTO public.users (user_id, name, role)
    VALUES (NEW.id, left(v_display_name, 100), 'user')
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

-- =============================================================================
-- 2. PREVENT ROLE SELF-ESCALATION HELPER
-- =============================================================================
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.users
        WHERE user_id = p_user_id
          AND role = 'admin'
    );
$$;

-- =============================================================================
-- 3. ENABLE ROW LEVEL SECURITY ON ALL 7 APPLICATION TABLES
-- =============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Note: When running via Supabase PostgREST, auth.uid() returns the authenticated user's UUID.
-- Server-side PostgreSQL connections using the database owner/service role bypass RLS
-- and enforce authorization explicitly in route handlers and DB functions.

-- Helper wrapper so policies work cleanly on both Supabase and vanilla PostgreSQL tests
CREATE OR REPLACE FUNCTION public.current_auth_uid()
RETURNS UUID
LANGUAGE sql
STABLE
AS $$
    SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
$$;

-- USERS policies
DROP POLICY IF EXISTS users_select_own_or_admin ON public.users;
CREATE POLICY users_select_own_or_admin ON public.users
    FOR SELECT
    USING (user_id = public.current_auth_uid() OR public.is_admin(public.current_auth_uid()));

DROP POLICY IF EXISTS users_update_own_name_only ON public.users;
CREATE POLICY users_update_own_name_only ON public.users
    FOR UPDATE
    USING (user_id = public.current_auth_uid())
    WITH CHECK (
        user_id = public.current_auth_uid()
        AND role = (SELECT u.role FROM public.users u WHERE u.user_id = public.current_auth_uid())
    );

-- MASTER DATA policies (authenticated read, admin write)
DROP POLICY IF EXISTS buildings_select_auth ON public.buildings;
CREATE POLICY buildings_select_auth ON public.buildings
    FOR SELECT
    USING (public.current_auth_uid() IS NOT NULL);

DROP POLICY IF EXISTS buildings_admin_write ON public.buildings;
CREATE POLICY buildings_admin_write ON public.buildings
    FOR ALL
    USING (public.is_admin(public.current_auth_uid()))
    WITH CHECK (public.is_admin(public.current_auth_uid()));

DROP POLICY IF EXISTS room_types_select_auth ON public.room_types;
CREATE POLICY room_types_select_auth ON public.room_types
    FOR SELECT
    USING (public.current_auth_uid() IS NOT NULL);

DROP POLICY IF EXISTS room_types_admin_write ON public.room_types;
CREATE POLICY room_types_admin_write ON public.room_types
    FOR ALL
    USING (public.is_admin(public.current_auth_uid()))
    WITH CHECK (public.is_admin(public.current_auth_uid()));

DROP POLICY IF EXISTS rooms_select_auth ON public.rooms;
CREATE POLICY rooms_select_auth ON public.rooms
    FOR SELECT
    USING (public.current_auth_uid() IS NOT NULL);

DROP POLICY IF EXISTS rooms_admin_write ON public.rooms;
CREATE POLICY rooms_admin_write ON public.rooms
    FOR ALL
    USING (public.is_admin(public.current_auth_uid()))
    WITH CHECK (public.is_admin(public.current_auth_uid()));

DROP POLICY IF EXISTS facilities_select_auth ON public.facilities;
CREATE POLICY facilities_select_auth ON public.facilities
    FOR SELECT
    USING (public.current_auth_uid() IS NOT NULL);

DROP POLICY IF EXISTS facilities_admin_write ON public.facilities;
CREATE POLICY facilities_admin_write ON public.facilities
    FOR ALL
    USING (public.is_admin(public.current_auth_uid()))
    WITH CHECK (public.is_admin(public.current_auth_uid()));

DROP POLICY IF EXISTS room_facilities_select_auth ON public.room_facilities;
CREATE POLICY room_facilities_select_auth ON public.room_facilities
    FOR SELECT
    USING (public.current_auth_uid() IS NOT NULL);

DROP POLICY IF EXISTS room_facilities_admin_write ON public.room_facilities;
CREATE POLICY room_facilities_admin_write ON public.room_facilities
    FOR ALL
    USING (public.is_admin(public.current_auth_uid()))
    WITH CHECK (public.is_admin(public.current_auth_uid()));

-- BOOKINGS policies (Owner or Admin only; no private data leak)
DROP POLICY IF EXISTS bookings_select_owner_or_admin ON public.bookings;
CREATE POLICY bookings_select_owner_or_admin ON public.bookings
    FOR SELECT
    USING (user_id = public.current_auth_uid() OR public.is_admin(public.current_auth_uid()));

DROP POLICY IF EXISTS bookings_insert_own_pending ON public.bookings;
CREATE POLICY bookings_insert_own_pending ON public.bookings
    FOR INSERT
    WITH CHECK (
        user_id = public.current_auth_uid()
        AND status = 'pending'
        AND reviewed_by IS NULL
        AND reviewed_at IS NULL
    );

DROP POLICY IF EXISTS bookings_admin_update ON public.bookings;
CREATE POLICY bookings_admin_update ON public.bookings
    FOR UPDATE
    USING (public.is_admin(public.current_auth_uid()))
    WITH CHECK (public.is_admin(public.current_auth_uid()));
