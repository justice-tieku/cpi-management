-- =============================================================================
-- CPI Church Management — Shepherd Reports, Care Notes & Persistence Migration
-- Safe to run repeatedly in Supabase SQL Editor on an existing database.
-- =============================================================================

-- 1. Shepherd Reports Table (fixes report submission errors)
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
    narrative TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Draft', 'Submitted', 'Reviewed', 'Approved')),
    submitted_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_shepherd_reports_shepherd ON public.shepherd_reports(shepherd_id, submitted_at DESC);

ALTER TABLE public.shepherd_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Shepherd reports viewable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports viewable by pastor or author"
ON public.shepherd_reports FOR SELECT TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

DROP POLICY IF EXISTS "Shepherd reports insertable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports insertable by pastor or author"
ON public.shepherd_reports FOR INSERT TO authenticated
WITH CHECK (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

DROP POLICY IF EXISTS "Shepherd reports updatable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports updatable by pastor or author"
ON public.shepherd_reports FOR UPDATE TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
)
WITH CHECK (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

DROP POLICY IF EXISTS "Shepherd reports deletable by pastor or author" ON public.shepherd_reports;
CREATE POLICY "Shepherd reports deletable by pastor or author"
ON public.shepherd_reports FOR DELETE TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.shepherd_reports TO authenticated;

-- 2. Care Notes & Touchpoints Table (fixes care notes lost on page refresh)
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
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid() OR
    cell_group = public.get_assigned_cell()
);

DROP POLICY IF EXISTS "Care notes insertable by pastor or shepherd" ON public.care_notes;
CREATE POLICY "Care notes insertable by pastor or shepherd"
ON public.care_notes FOR INSERT TO authenticated
WITH CHECK (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

DROP POLICY IF EXISTS "Care notes updatable by pastor or author" ON public.care_notes;
CREATE POLICY "Care notes updatable by pastor or author"
ON public.care_notes FOR UPDATE TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
)
WITH CHECK (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

DROP POLICY IF EXISTS "Care notes deletable by pastor or author" ON public.care_notes;
CREATE POLICY "Care notes deletable by pastor or author"
ON public.care_notes FOR DELETE TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.care_notes TO authenticated;

-- 3. Ensure follow_up_tasks allows full authenticated CRUD for assigned shepherd / pastor
GRANT SELECT, INSERT, UPDATE, DELETE ON public.follow_up_tasks TO authenticated;

DROP POLICY IF EXISTS "Tasks viewable by pastor or assigned shepherd" ON public.follow_up_tasks;
CREATE POLICY "Tasks viewable by pastor or assigned shepherd"
ON public.follow_up_tasks FOR SELECT TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

DROP POLICY IF EXISTS "Tasks manageable by assigned shepherd or pastor" ON public.follow_up_tasks;
CREATE POLICY "Tasks manageable by assigned shepherd or pastor"
ON public.follow_up_tasks FOR ALL TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
)
WITH CHECK (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);

-- 4. Allow 'cell' service_category in attendance_records check constraint
ALTER TABLE public.attendance_records
    DROP CONSTRAINT IF EXISTS attendance_category_check;
ALTER TABLE public.attendance_records
    ADD CONSTRAINT attendance_category_check
    CHECK (service_category IN ('sunday', 'midweek', 'vigil', 'ppit', 'cell')) NOT VALID;

-- 5. Enable Realtime for new tables
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.shepherd_reports; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.care_notes; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.follow_up_tasks; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.visitor_attendance_records; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
