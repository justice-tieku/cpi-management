-- Allow message authors to edit/delete their own messages and shepherds to
-- delete their own cell meeting records. These changes apply immediately to
-- existing Supabase databases when this file is run in the SQL editor.

DROP POLICY IF EXISTS "Messages editable by sender" ON public.chat_messages;
CREATE POLICY "Messages editable by sender"
ON public.chat_messages FOR UPDATE TO authenticated
USING (sender_id = auth.uid())
WITH CHECK (sender_id = auth.uid());

DROP POLICY IF EXISTS "Messages deletable by sender" ON public.chat_messages;
CREATE POLICY "Messages deletable by sender"
ON public.chat_messages FOR DELETE TO authenticated
USING (sender_id = auth.uid());
GRANT UPDATE, DELETE ON public.chat_messages TO authenticated;

DROP POLICY IF EXISTS "Cell meetings deletable by pastor or cell shepherd" ON public.cell_meetings;
CREATE POLICY "Cell meetings deletable by pastor or cell shepherd"
ON public.cell_meetings FOR DELETE TO authenticated
USING (
    public.is_pastor() OR
    shepherd_id = auth.uid()
);
GRANT DELETE ON public.cell_meetings TO authenticated;

-- Tie cell-offering ledger entries to their originating meeting so deleting a
-- mistaken meeting also removes its matching offering from the pastor's ledger.
ALTER TABLE public.finance_records
    ADD COLUMN IF NOT EXISTS source_meeting_id TEXT REFERENCES public.cell_meetings(id) ON DELETE CASCADE;

WITH matching_offerings AS (
    SELECT
        f.id AS finance_id,
        m.id AS meeting_id,
        count(*) OVER (PARTITION BY f.id) AS finance_matches,
        count(*) OVER (PARTITION BY m.id) AS meeting_matches
    FROM public.finance_records f
    JOIN public.cell_meetings m
      ON f.category = 'Cell Fellowship Offering'
     AND f.cell_group = m.cell_name
     AND f.transaction_date = m.meeting_date
     AND f.amount = m.offering_amount
     AND f.giver = m.cell_name || ' Fellowship Offering'
    WHERE f.source_meeting_id IS NULL
      AND m.offering_amount > 0
)
UPDATE public.finance_records f
SET source_meeting_id = matches.meeting_id
FROM matching_offerings matches
WHERE f.id = matches.finance_id
  AND matches.finance_matches = 1
  AND matches.meeting_matches = 1;
