# Admin dashboard: data contract (Agent 1 → Agent 4b)

Backend: Supabase (Postgres + Auth + Storage). Schema: /home/claude/mts/supabase/schema.sql (READ IT; it is tested and final).
Config: `window.MTS_CONFIG = { supabaseUrl, supabaseKey }` from /assets/js/config.js. If either value contains "[" treat as NOT CONFIGURED and show a friendly setup notice on the admin page.
Client library: `<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>` → `window.supabase.createClient(url, key)`.

## Tables
- `admins(user_id, email, full_name, approved, is_owner, created_at)`: row auto-created (approved=false) by trigger on sign-up. A user can read own row; approved admins read all and may update `approved` / delete rows of non-owner others (RLS enforces).
- `site_content(key, data jsonb, updated_at, updated_by)`: keys exactly: `office`, `about`, `theme`, `tax_figures`. Save with `.update({data}).eq('key', k)` (rows pre-seeded). Public read.
  - office: `{business_name, street, city_state_zip, phone_office, phone_cell, email, hours, hours_note}`. `hours` is a short one-line text (e.g. "Mon–Fri 9am–6pm · Sat 10am–2pm").
  - about: `{year_founded, owner_name, owner_title, owner_bio, credentials}` (plain text).
  - theme: `{primary, accent, background_alt, font_heading, font_body, logo_url}`. Colors "#rrggbb". Fonts: one of the Google Fonts list below. logo_url: public URL from Storage or "" (= default logo).
  - tax_figures: `{lastUpdated:"YYYY-MM-DD", years:[{label, sub}], sections:[{title, rows:[[item, v1, v2, …]]}], sources:[{name,url}]}`. Each row has 1 + years.length strings. Adding a year column must append "" to every row; removing a column removes that index from every row.
- `tax_posts(id, title, category ∈ federal|virginia|business|nonprofit, tax_year, summary ≤600, body ≤20000, published bool, published_on date, created_at, updated_at)`. Approved admins full CRUD; public reads published only.
- `content_history(id, table_name, record_key, action, old_data jsonb, changed_at, changed_by)`: approved admins read. Restore = write `old_data.data` back into site_content for that key (or re-insert / update a tax_post from old_data).
- Storage bucket `site-assets` (public, ≤2 MB, png/jpeg/svg/webp). Upload logo to path `logo/<timestamp>-<safe-filename>`; get URL via `storage.from('site-assets').getPublicUrl(path)`.

Font list (Google Fonts family names): Inter, Source Serif 4, Merriweather, Lora, Playfair Display, Roboto, Open Sans, Lato, Montserrat, Poppins, Nunito Sans, Libre Baskerville.
