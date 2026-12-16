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
