# Project notes: Master Tax Service, LLC website (for future reference)
Last updated: December 21, 2026. No passwords or secret keys are stored here.

## Where everything lives
| What | Where |
|---|---|
| Website files (upload these) | `website/` in this folder |
| GitHub repository | github.com/imdewo/mastertaxservice-website (public; GitHub Pages from `main`, root) |
| Test address | https://imdewo.github.io/mastertaxservice-website/ |
| Planned address | https://tax.imuleta.com (Namecheap DNS: CNAME `tax` → `imdewo.github.io`, then set the custom domain in GitHub Pages) |
| Admin dashboard | `/admin/` on the site (also the "Staff sign-in" link in the footer) |
| Website database | Supabase project **mastertaxservice-website** (ID `xgmhhgwoummwexekecno`), organization "MTS Office Platform", Free plan |
| Supabase Project URL | https://xgmhhgwoummwexekecno.supabase.co |
| Publishable key (public, already in `website/assets/js/config.js`) | sb_publishable_sa-XAHMXaWkspJbkndWoiQ_o4IJUISS |
| Database script | `supabase/schema.sql` (same as `PASTE-INTO-SUPABASE.txt`). Already run on Dec 21, 2026. |

## Other Supabase projects (do not mix them up)
- **mts-office-platform** (`tlneurxumtqnfhakqvui`): the **Tax Office Platform's live database**. Never use it for the website, and never pause or delete it.
- **imdewo's Project** (`nxswlwibngcqhjinahys`): **paused** Dec 21, 2026 to free a free-plan slot (the free plan allows 2 active projects). Restorable for 90 days. Not used by any project folder on this USB drive; the SAT Math site uses Neon on Render.
- The Master Tax Service app does not use Supabase.

## Sign-in settings (Supabase → Authentication → URL Configuration)
- Site URL: https://tax.imuleta.com/admin/
- Redirect URLs: https://tax.imuleta.com/admin/ and https://imdewo.github.io/mastertaxservice-website/admin/

## Still to do
1. Upload the latest `website/` contents to GitHub.
2. Create the owner account on /admin/, confirm the email, then run in the Supabase SQL Editor:
   `update public.admins set approved = true, is_owner = true where email = 'YOUR-EMAIL';`
3. Add the logo, office hours, and the font and color choices through the dashboard.
4. Connect tax.imuleta.com (Namecheap CNAME + GitHub Pages custom domain + Enforce HTTPS).
5. Connect the contact form (Formspree), and fill in the remaining placeholders (see OWNER_QUICK_EDIT_CHECKLIST.md).
6. Have a professional review the Privacy Policy and Terms of Use.
7. When the apps are approved, switch the "Coming soon" badges to live links (see the checklist).
8. Consider a paid Supabase plan for the **Tax Office Platform** once subscribers rely on it (free projects pause after a week with no activity).

## Folder guide
- `website/`: the live site (plain HTML/CSS/JS; works offline by double-clicking index.html)
- `ADMIN_SETUP_GUIDE.md`: admin dashboard setup and day-to-day use
- `OWNER_QUICK_EDIT_CHECKLIST.md`: placeholders, app-launch steps, review items
- `DEPLOYMENT_NOTES.md`: hosting and domain
- `supabase/schema.sql`: database tables and security rules
- `developer-source/`: build source (`python3 build.py --relative` rebuilds `website/`)
