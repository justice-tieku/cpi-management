-- =============================================================================
-- CPI Church Management — Backend Security & Integrity Hardening Migration
-- Safe to run repeatedly in Supabase SQL Editor on an existing database.
-- =============================================================================

-- 1. Performance & session lookup indexes
CREATE INDEX IF NOT EXISTS idx_assignments_member ON public.shepherd_assignments(member_id);
CREATE INDEX IF NOT EXISTS idx_assignments_shepherd ON public.shepherd_assignments(shepherd_id);
CREATE INDEX IF NOT EXISTS idx_attendance_session ON public.attendance_records(member_id, service_date, service_category);
CREATE INDEX IF NOT EXISTS idx_finance_date ON public.finance_records(transaction_date);
CREATE INDEX IF NOT EXISTS idx_finance_source_meeting ON public.finance_records(source_meeting_id);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(recipient_id, is_read);

-- 2. Restrict policies from `anon` to `authenticated` & prevent self-role escalation
DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles viewable by authenticated users"
ON public.profiles FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (
    id = auth.uid()
    AND (
        public.is_pastor()
        OR (
            role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
            AND is_ppit_shepherd = (SELECT p.is_ppit_shepherd FROM public.profiles p WHERE p.id = auth.uid())
        )
    )
);

DROP POLICY IF EXISTS "Pastor can manage all profiles" ON public.profiles;
CREATE POLICY "Pastor can manage all profiles"
ON public.profiles FOR ALL TO authenticated USING (public.is_pastor()) WITH CHECK (public.is_pastor());

-- 3. Harden Members, Attendance, Cell Meetings, Tasks, Visitors, Finance & Notifications policies
DROP POLICY IF EXISTS "Members viewable by pastor or cell shepherd" ON public.members;
CREATE POLICY "Members viewable by pastor or cell shepherd"
ON public.members FOR SELECT TO authenticated
USING (public.is_pastor() OR current_shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell());

DROP POLICY IF EXISTS "Members insertable by pastor or cell shepherd" ON public.members;
CREATE POLICY "Members insertable by pastor or cell shepherd"
ON public.members FOR INSERT TO authenticated
WITH CHECK (public.is_pastor() OR current_shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell());

DROP POLICY IF EXISTS "Members updatable by pastor or cell shepherd" ON public.members;
CREATE POLICY "Members updatable by pastor or cell shepherd"
ON public.members FOR UPDATE TO authenticated
USING (public.is_pastor() OR current_shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell())
WITH CHECK (public.is_pastor() OR current_shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell());

DROP POLICY IF EXISTS "Members deletable by pastor or cell shepherd" ON public.members;
CREATE POLICY "Members deletable by pastor or cell shepherd"
ON public.members FOR DELETE TO authenticated
USING (public.is_pastor() OR current_shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell());

DROP POLICY IF EXISTS "Attendance viewable by pastor or cell shepherd" ON public.attendance_records;
CREATE POLICY "Attendance viewable by pastor or cell shepherd"
ON public.attendance_records FOR SELECT TO authenticated
USING (
    (service_category <> 'ppit' AND (public.is_pastor() OR shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell()))
    OR (service_category = 'ppit' AND public.is_ppit_shepherd() AND shepherd_id = auth.uid())
);

DROP POLICY IF EXISTS "Attendance manageable by pastor or cell shepherd" ON public.attendance_records;
CREATE POLICY "Attendance manageable by pastor or cell shepherd"
ON public.attendance_records FOR ALL TO authenticated
USING (
    (service_category <> 'ppit' AND (public.is_pastor() OR shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell()))
    OR (service_category = 'ppit' AND public.is_ppit_shepherd() AND shepherd_id = auth.uid())
)
WITH CHECK (
    (service_category <> 'ppit' AND (public.is_pastor() OR shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell()))
    OR (service_category = 'ppit' AND public.is_ppit_shepherd() AND shepherd_id = auth.uid())
);

-- 4. Ensure PPIT delete permissions are granted and enforced
DROP POLICY IF EXISTS "PPIT attendance deletable by designated shepherd" ON public.ppit_attendance_records;
CREATE POLICY "PPIT attendance deletable by designated shepherd"
ON public.ppit_attendance_records FOR DELETE TO authenticated
USING (public.is_ppit_shepherd());

GRANT DELETE ON public.ppit_attendance_records TO authenticated;
GRANT DELETE ON public.ppit_summary TO authenticated;

-- 5. Allow shepherds to notify pastors (while blocking shepherd-to-shepherd spam)
DROP POLICY IF EXISTS "Notifications insertable by pastor" ON public.notifications;
CREATE POLICY "Notifications insertable by pastor"
ON public.notifications FOR INSERT TO authenticated
WITH CHECK (
    public.is_pastor() OR
    EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = recipient_id AND p.role = 'pastor'
    )
);

-- 6. Restrict audit log insertion to authenticated users
DROP POLICY IF EXISTS "Audit logs insertable by all authenticated systems" ON public.audit_logs;
CREATE POLICY "Audit logs insertable by all authenticated systems"
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- 7. Ensure shepherd_reports & care_notes tables exist with full RLS
CREATE TABLE IF NOT EXISTS public.shepherd_reports (
    id TEXT PRIMARY KEY,
    shepherd_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    shepherd_name TEXT NOT NULL,
    cell_name TEXT NOT NULL,
    period TEXT NOT NULL,
    assigned_souls_count INTEGER NOT NULL DEFAULT 0,
    attendance_avg_rate INTEGER NOT NULL DEFAULT 0,
    follow_ups_completed INTEGER NOT NULL DEFAULT 0,
    overdue_tasks INTEGER NOT NULL DEFAULT 0,
    cell_attendance_count INTEGER NOT NULL DEFAULT 0,
    cell_offerings_total NUMERIC(12, 2) NOT NULL DEFAULT 0,
    narrative TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Draft', 'Submitted', 'Reviewed', 'Approved')),
    deleted_by_shepherd BOOLEAN NOT NULL DEFAULT false,
    deleted_by_pastor BOOLEAN NOT NULL DEFAULT false,
    submitted_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.shepherd_reports
    ADD COLUMN IF NOT EXISTS cell_attendance_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.shepherd_reports
    ADD COLUMN IF NOT EXISTS cell_offerings_total NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.shepherd_reports
    ADD COLUMN IF NOT EXISTS deleted_by_shepherd BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.shepherd_reports
    ADD COLUMN IF NOT EXISTS deleted_by_pastor BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_shepherd_reports_shepherd ON public.shepherd_reports(shepherd_id, submitted_at DESC);
ALTER TABLE public.shepherd_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Shepherd reports viewable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports viewable by pastor or author"
ON public.shepherd_reports FOR SELECT TO authenticated
USING (public.is_pastor() OR shepherd_id = auth.uid());

DROP POLICY IF EXISTS "Shepherd reports insertable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports insertable by pastor or author"
ON public.shepherd_reports FOR INSERT TO authenticated
WITH CHECK (public.is_pastor() OR shepherd_id = auth.uid());

DROP POLICY IF EXISTS "Shepherd reports updatable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports updatable by pastor or author"
ON public.shepherd_reports FOR UPDATE TO authenticated
USING (public.is_pastor() OR shepherd_id = auth.uid())
WITH CHECK (public.is_pastor() OR shepherd_id = auth.uid());

DROP POLICY IF EXISTS "Shepherd reports deletable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports deletable by pastor or author"
ON public.shepherd_reports FOR DELETE TO authenticated
USING (public.is_pastor() OR shepherd_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shepherd_reports TO authenticated;

CREATE TABLE IF NOT EXISTS public.care_notes (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
    member_name TEXT NOT NULL,
    cell_group TEXT NOT NULL DEFAULT '',
    shepherd_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    shepherd_name TEXT NOT NULL,
    touchpoint_type TEXT NOT NULL DEFAULT 'General Care Note'
        CHECK (touchpoint_type IN ('Phone Call', 'Home Visit', 'Prayer Request', 'Welfare Check', 'Counseling', 'General Care Note')),
    note_date DATE NOT NULL DEFAULT CURRENT_DATE,
    content TEXT NOT NULL,
    follow_up_needed BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_care_notes_member ON public.care_notes(member_id);
CREATE INDEX IF NOT EXISTS idx_care_notes_shepherd ON public.care_notes(shepherd_id, note_date DESC);
ALTER TABLE public.care_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Care notes viewable by pastor or cell shepherd" ON public.care_notes;
CREATE POLICY "Care notes viewable by pastor or cell shepherd"
ON public.care_notes FOR SELECT TO authenticated
USING (public.is_pastor() OR shepherd_id = auth.uid() OR cell_group = public.get_assigned_cell());

DROP POLICY IF EXISTS "Care notes insertable by pastor or shepherd" ON public.care_notes;
CREATE POLICY "Care notes insertable by pastor or shepherd"
ON public.care_notes FOR INSERT TO authenticated
WITH CHECK (public.is_pastor() OR shepherd_id = auth.uid());

DROP POLICY IF EXISTS "Care notes updatable by pastor or author" ON public.care_notes;
CREATE POLICY "Care notes updatable by pastor or author"
ON public.care_notes FOR UPDATE TO authenticated
USING (public.is_pastor() OR shepherd_id = auth.uid())
WITH CHECK (public.is_pastor() OR shepherd_id = auth.uid());

DROP POLICY IF EXISTS "Care notes deletable by pastor or author" ON public.care_notes;
CREATE POLICY "Care notes deletable by pastor or author"
ON public.care_notes FOR DELETE TO authenticated
USING (public.is_pastor() OR shepherd_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_notes TO authenticated;

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.shepherd_reports; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.care_notes; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

GRANT DELETE ON public.finance_records TO authenticated;
GRANT DELETE ON public.announcements TO authenticated;
GRANT DELETE ON public.church_events TO authenticated;

-- Allow announcements.target to store individual shepherd UUIDs as well as 'all_shepherds' / 'church_wide'
DO $$ BEGIN
    ALTER TABLE public.announcements ALTER COLUMN target TYPE TEXT USING target::TEXT;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- Reload Supabase PostgREST schema cache so new columns/tables are immediately available
NOTIFY pgrst, 'reload schema';
