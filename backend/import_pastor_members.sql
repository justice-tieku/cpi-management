-- =============================================================================
-- Import 56 Unassigned Members for Pastor's Membership Page
-- Only visible to the Pastor until assigned to a Shepherd.
-- Run this once in the Supabase SQL Editor.
-- =============================================================================

-- 1. Allow NULL phone for members whose contact was not provided in the sheet
ALTER TABLE public.members ALTER COLUMN phone DROP NOT NULL;

DO $$ BEGIN
  ALTER TABLE public.members DROP CONSTRAINT IF EXISTS members_phone_format_check;
  ALTER TABLE public.members ADD CONSTRAINT members_phone_format_check
    CHECK (phone IS NULL OR phone ~ '^\+233[0-9]{9}$') NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Insert all 56 members (idempotent, safe against existing phone numbers)
WITH raw_members(id, first_name, last_name, raw_phone, city, notes) AS (
  VALUES
    ('MEM-IMP-001', 'Linda',     'Agyeiwaa Sarfo',     '+233279889449', 'Dodowa',           NULL),
    ('MEM-IMP-002', 'Solomon',   'Tagoe',              '+233273474883', 'Legon',            NULL),
    ('MEM-IMP-003', 'Daniel',    'Degbe',              '+233550687655', 'Lapaz',            NULL),
    ('MEM-IMP-004', 'Rhoda',     'Dodoo',              '+233591114235', 'Legon',            NULL),
    ('MEM-IMP-005', 'Gabriel',   'Tetteh',             '+233570224883', 'ATU',              NULL),
    ('MEM-IMP-006', 'Desmond',   'Alagbo Kojo',        '+233505086679', 'Legon',            NULL),
    ('MEM-IMP-007', 'Theophilus','Ofori',              '+233547023137', 'ATU',              NULL),
    ('MEM-IMP-008', 'Joycelyn',  'Asante',             '+233505306716', 'Legon',            NULL),
    ('MEM-IMP-009', 'Michael',   'Jackson',            '+233559629443', 'ATU',              NULL),
    ('MEM-IMP-010', 'Abigail',   'Asiedu Efi',         '+233257197740', 'Legon',            NULL),
    ('MEM-IMP-011', 'Karin',     'Sowah',              '+233552315455', 'Teshie',           NULL),
    ('MEM-IMP-012', 'Frederick', 'Quansah',            '+233207896529', 'Legon',            NULL),
    ('MEM-IMP-013', 'Divine',    'Bannerman',          '+233549164599', 'Legon',            NULL),
    ('MEM-IMP-014', 'Justice',   'Tieku',              '+233532799083', 'Legon',            NULL),
    ('MEM-IMP-015', 'Godwin',    'Edusei',             '+233278370463', 'UESD',             NULL),
    ('MEM-IMP-016', 'Daniel',    'Nkansah',            '+233543872404', 'Bortianor',        NULL),
    ('MEM-IMP-017', 'Francisca', 'Eshun',              '+233241999661', 'Legon',            NULL),
    ('MEM-IMP-018', 'Sadiq',     'Aminu',              '+233531534903', 'ATU',              NULL),
    ('MEM-IMP-019', 'James',     'Agruba',             '+233593798622', 'Legon',            NULL),
    ('MEM-IMP-020', 'Sylvia',    'Tawiah Tetteh',      '+233245773745', 'Legon',            NULL),
    ('MEM-IMP-021', 'Richard',   'Ubah',               NULL,            'Lapaz',            NULL),
    ('MEM-IMP-022', 'John',      'Atter',              '+233592902497', 'Labadi',           NULL),
    ('MEM-IMP-023', 'Emmanuel',  'Asare',              '+233539902828', 'Lapaz',            NULL),
    ('MEM-IMP-024', 'Roland',    'Adana',              '+233536438288', 'Labadi',           NULL),
    ('MEM-IMP-025', 'Caleb',     'Elome',              NULL,            'Teshie',           NULL),
    ('MEM-IMP-026', 'Richmond',  'Boahen',             '+233539303201', 'Legon',            NULL),
    ('MEM-IMP-027', 'Maame',     'Ama Hannah',         '+233247037580', 'Legon',            NULL),
    ('MEM-IMP-028', 'Esther',    'Boadu',              '+233591885667', 'Legon',            NULL),
    ('MEM-IMP-029', 'Samuel',    'Mawuli Ametor',      NULL,            'Legon',            'Shared contact in sheet: +233591885667'),
    ('MEM-IMP-030', 'Ephraim',   'Kanu',               '+233597968122', 'Legon',            NULL),
    ('MEM-IMP-031', 'Selasie',   'Junior Dordzi',      '+233533526656', 'Legon',            NULL),
    ('MEM-IMP-032', 'Djenon',    'Charles',            '+233533567763', 'Lapaz',            NULL),
    ('MEM-IMP-033', 'Vanessa',   'Boamah',             '+233552241146', 'Legon',            NULL),
    ('MEM-IMP-034', 'Princess',  'Amissah',            '+233257491158', 'Dansoman',         NULL),
    ('MEM-IMP-035', 'Reginald',  'Nettey A.',          '+233508392612', 'Bortianor',        NULL),
    ('MEM-IMP-036', 'Mensah',    'Sandra',             '+233269078545', 'Bortianor',        NULL),
    ('MEM-IMP-037', 'Mavis',     'Mensah',             NULL,            'Bortianor',        NULL),
    ('MEM-IMP-038', 'Philip',    'Amartey',            '+233540317902', 'Teshie',           NULL),
    ('MEM-IMP-039', 'Emmanuel',  'Kwarteng',           '+233536585235', 'Lapaz',            NULL),
    ('MEM-IMP-040', 'Lawrencia', 'Draffor',            '+233530522897', 'Legon',            NULL),
    ('MEM-IMP-041', 'Eric',      'Acquaye',            '+233207415669', 'Kokrobite',        NULL),
    ('MEM-IMP-042', 'Solomon',   'Oduro',              '+233537114366', 'Haatso',           NULL),
    ('MEM-IMP-043', 'Diamond',   'Papa Yaw',           '+233508918499', 'Legon',            NULL),
    ('MEM-IMP-044', 'Emmanuel',  'Mensah',             NULL,            'Central District', NULL),
    ('MEM-IMP-045', 'Haliq',     '-',                  '+233543803466', 'Legon',            NULL),
    ('MEM-IMP-046', 'Hafiz',     'Jerry',              '+233543803415', 'Legon',            NULL),
    ('MEM-IMP-047', 'Adaa',      'Helina',             '+233544532907', 'Ashiaman',         NULL),
    ('MEM-IMP-048', 'Irene',     'Owusu Nyarkoa',      '+233207999551', 'Legon',            NULL),
    ('MEM-IMP-049', 'Kareen',    'Amoah-Oppong',       NULL,            'Central District', NULL),
    ('MEM-IMP-050', 'Evelyn',    'Acquaye',            '+233543800990', 'Kokrobite',        NULL),
    ('MEM-IMP-051', 'Christine', 'Adjei',              '+233508367717', 'UPSA',             NULL),
    ('MEM-IMP-052', 'Precious',  'Aidoo',              '+233553649741', 'UPSA',             NULL),
    ('MEM-IMP-053', 'Aseye',     'Amenyah',            '+233558020381', 'Legon',            NULL),
    ('MEM-IMP-054', 'Emmanuel',  'Acquah',             '+233599484726', 'Legon',            NULL),
    ('MEM-IMP-055', 'Janet',     'Abugri',             NULL,            'Legon',            NULL),
    ('MEM-IMP-056', 'Emmanuel',  'Asante',             NULL,            'Central District', NULL)
)
INSERT INTO public.members (
  id,
  first_name,
  last_name,
  phone,
  city,
  status,
  spiritual_stage,
  cell_group,
  current_shepherd_id,
  current_shepherd_name,
  registered_at,
  registered_by,
  general_notes
)
SELECT
  r.id,
  r.first_name,
  r.last_name,
  CASE
    WHEN r.raw_phone IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.members m WHERE m.phone = r.raw_phone
    ) THEN r.raw_phone
    ELSE NULL
  END,
  r.city,
  'Active'::member_status,
  'New Convert'::spiritual_stage,
  'Unassigned',
  NULL,
  NULL,
  CURRENT_DATE,
  'Pastor Import',
  CASE
    WHEN r.notes IS NOT NULL THEN r.notes
    WHEN r.raw_phone IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.members m WHERE m.phone = r.raw_phone
    ) THEN 'Contact already on file: ' || r.raw_phone
    ELSE NULL
  END
FROM raw_members r
ON CONFLICT (id) DO NOTHING;
