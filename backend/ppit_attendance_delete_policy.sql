-- Allow the designated PPIT Shepherd to delete/clear past PPIT attendance sessions
DROP POLICY IF EXISTS "PPIT attendance deletable by designated shepherd" ON public.ppit_attendance_records;
CREATE POLICY "PPIT attendance deletable by designated shepherd"
ON public.ppit_attendance_records FOR DELETE TO authenticated
USING (public.is_ppit_shepherd());

GRANT DELETE ON public.ppit_attendance_records TO authenticated;
GRANT DELETE ON public.ppit_summary TO authenticated;
