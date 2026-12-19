-- "Women helping women": Muslim women tell Firdam whether they are looking for
-- work, hiring, or both, so we can connect them when it opens. One answer per
-- account; each woman sees and edits only her own. Only the admin sees the list.
CREATE TABLE IF NOT EXISTS public.women_network (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('work', 'hire', 'both')),
  skills text[] NOT NULL DEFAULT '{}',
  other_skill text,
  country text,
  online_ok boolean NOT NULL DEFAULT true,
  note text,
  contact_ok boolean NOT NULL DEFAULT false,
  account_email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT women_network_sizes CHECK (
    cardinality(skills) <= 12 AND char_length(coalesce(other_skill, '')) <= 80
    AND char_length(coalesce(note, '')) <= 500 AND (country IS NULL OR country ~ '^[A-Z]{2}$'))
);

ALTER TABLE public.women_network ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS women_network_own_select ON public.women_network;
CREATE POLICY women_network_own_select ON public.women_network FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS women_network_own_insert ON public.women_network;
CREATE POLICY women_network_own_insert ON public.women_network FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS women_network_own_update ON public.women_network;
CREATE POLICY women_network_own_update ON public.women_network FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS women_network_own_delete ON public.women_network;
CREATE POLICY women_network_own_delete ON public.women_network FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- The account and its email come from the database, not the browser.
CREATE OR REPLACE FUNCTION public.women_network_stamp()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' THEN NEW.created_at := now(); ELSE NEW.created_at := OLD.created_at; END IF;
  SELECT u.email INTO NEW.account_email FROM auth.users u WHERE u.id = auth.uid();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS women_network_stamp ON public.women_network;
CREATE TRIGGER women_network_stamp BEFORE INSERT OR UPDATE ON public.women_network
  FOR EACH ROW EXECUTE FUNCTION public.women_network_stamp();
