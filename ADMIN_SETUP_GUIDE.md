# Admin Dashboard: one-time setup (about 15 minutes)

The website's Admin page (`/admin/`) saves your changes in a **new, separate Supabase project** used only by the website. Your apps and the Tax Office Platform are not touched.

## 1. Create the Supabase project
1. Sign in at **supabase.com** and click **New project**.
2. Fill in:
   - Name: `mastertaxservice-website`
   - Region: **East US**
   - Database password: create a strong one and save it in your password manager. You won't need it day to day.
3. Wait about 2 minutes while the project starts.

## 2. Create the tables and security rules
1. In the left menu, open **SQL Editor** and click **New query**.
2. Open `supabase/schema.sql` from this package. Copy **all** of it, paste it into the editor, and click **Run**.
3. You should see **"Success. No rows returned."**
   - It's safe to run again if needed.
   - It also loads the website's current office info and tax figures, so the dashboard starts filled in.

## 3. Allow the sign-in links
1. Go to **Authentication → URL Configuration**.
2. Set **Site URL** to `https://tax.imuleta.com/admin/`.
3. Under **Redirect URLs**, add:
   - `https://tax.imuleta.com/admin/`
   - `https://imdewo.github.io/mastertaxservice-website/admin/` (the test address)
4. Under **Authentication → Sign In / Providers → Email**, keep **Email** enabled and **Confirm email** turned ON, and set **Minimum password length** to **10** (the Admin page asks for 10; this makes Supabase enforce it too).
5. Leave **Allow new users to sign up** ON while staff create their accounts. Once everyone has an account you may turn it OFF; nobody can edit anything without your approval either way, but OFF also stops strangers from creating pending accounts.
6. Check **Project Settings → Data API** (or **API**): the Data API must be **enabled** with the `public` schema exposed (the default). The website reads its content through it.

## 4. Connect the website
1. Go to **Project Settings → API Keys**. Copy:
   - the **Project URL** (looks like `https://abcdxyz.supabase.co`);
   - the **Publishable key** (starts with `sb_publishable_`, or the legacy **anon** key).
2. **Never** copy the **secret / service_role** key anywhere.
3. Send me those two values, or paste them yourself into `website/assets/js/config.js` in place of `[SUPABASE_URL]` and `[SUPABASE_PUBLISHABLE_KEY]`.
   - Both are meant to be public. The security rules decide who can change anything.
4. Upload the website to GitHub again.

## 5. Make yourself the owner
1. Open `https://tax.imuleta.com/admin/` (or the test address) and click **Create account**.
2. Confirm the email Supabase sends you.
3. Back in Supabase, open **SQL Editor** and run this line with your email:
   ```sql
   update public.admins set approved = true, is_owner = true where email = 'YOUR-EMAIL@example.com';
   ```
4. Sign in on the Admin page. You now have the full dashboard.

## Day-to-day
- **Tax figures:** edit any cell, add or delete rows, sections and tax-year columns, then click **Save**. The "Last updated" date shows at the top of the Tax Laws Update page and on the home page.
- **Tax law posts:** click **New post**, write it, tick **Published**, and save. It appears on the Tax Laws Update page and the home page immediately. Untick **Published** to hide a post without deleting it.
- **Office & contact / About Us:** changes show everywhere on the site (top bar, footer, About Us, Support) within seconds.
- **Look & logo:** pick colors and fonts, and upload your logo (PNG, JPG, SVG or WebP, up to 2 MB).
- **Admins:** a new staff member creates an account on the Admin page, and you approve them under **Admins**. Nobody can edit anything until you approve them, and no one can remove the owner.
- **History:** every save is recorded. Use **Restore this version** to undo a mistake.
- **No re-uploading to GitHub** is needed for any of these. Re-upload only when the site's code or layout changes.

## Good to know
- **If Supabase is ever unreachable** (for example, a free project paused after a long quiet period), the website keeps showing its built-in content. To wake it, open the project in Supabase and click **Restore**.
- **Sign-up and password-reset emails** come from Supabase's built-in sender, which is fine for a few staff accounts. For a branded sender, set up custom SMTP later under **Authentication → Emails**.
- **What stays fixed:** the map location and the search-engine data hidden in each page's code keep the original address and phone until the site files are edited. Everything visitors read updates automatically.
