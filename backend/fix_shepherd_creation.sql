
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, name, role, assigned_cell)
    VALUES (
        new.id,
        new.email,
        COALESCE(NULLIF(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
        'shepherd'::public.user_role,
        NULL
    )
    ON CONFLICT (email) DO UPDATE SET
        name = COALESCE(EXCLUDED.name, public.profiles.name),
        updated_at = timezone('utc', now())
    WHERE public.profiles.id = EXCLUDED.id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Shepherd assignments are controlled by pastors only.
DROP POLICY IF EXISTS "Shepherd assignments manageable by pastor or shepherd" ON public.shepherd_assignments;
CREATE POLICY "Shepherd assignments manageable by pastor or shepherd"
ON public.shepherd_assignments FOR ALL TO anon, authenticated
USING (public.is_pastor())
WITH CHECK (public.is_pastor());
