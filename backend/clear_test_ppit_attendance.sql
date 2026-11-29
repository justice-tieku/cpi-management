-- Discard test PPIT attendance records while keeping the PPIT member roster intact.
-- Run this once in the Supabase SQL Editor.

DELETE FROM public.ppit_attendance_records;
DELETE FROM public.ppit_summary;
