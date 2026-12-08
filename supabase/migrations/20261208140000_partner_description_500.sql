-- Partner descriptions: allow 500 characters on the published shop, same as the application form.
ALTER TABLE public.partner_shops DROP CONSTRAINT IF EXISTS partner_shops_description_check;
ALTER TABLE public.partner_shops ADD CONSTRAINT partner_shops_description_check CHECK (char_length(description) <= 500);
