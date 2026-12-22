# Owner's Quick-Edit Checklist: Master Tax Service, LLC website

Every value you need to fill in is written in **[SQUARE_BRACKETS]**. On the live site, visible placeholders show up highlighted in yellow, so you can spot any you missed.

**Fastest way to edit:** open the `website` folder in **VS Code** (or any editor with "Find in Folder"). Press **Cmd+Shift+F** (Mac), search for the placeholder, and use **Replace All** for the ones marked *every page*.

## Already filled in (from your own app files) — please double-check
- Business name: Master Tax Service, LLC
- Address: 1020 Elden St, Suite 203, Herndon, VA 20170
- Phones: office 703-657-0344, cell 202-288-0771 · Email: info@imuleta.com
- Website address: **tax.imuleta.com** (in page tags, the sitemap and robots.txt). If you choose a different address, use Find & Replace on `tax.imuleta.com`.
- Master Tax Service app's App Store link (live), and platform pricing ($25/month, first month $15, or $260/year)

## NEW: Admin dashboard (recommended way to update the site)
Once it's set up (follow **ADMIN_SETUP_GUIDE.md**), you can sign in at `/admin/` and edit, with no file editing and no re-uploading:
- tax figures and the "Last updated" date;
- tax law posts;
- office address, phones, email and hours;
- About Us details (year founded, bio, credentials);
- colors, fonts and logo.

Many placeholders below (office hours, year founded, bio, credentials) can simply be filled in there.

| Placeholder | Where | What to enter |
|---|---|---|
| Supabase connection | assets/js/config.js | **Done:** connected to the `mastertaxservice-website` project. |

## Must fill in before launch

| Placeholder | Where | What to enter |
|---|---|---|
| `[FORM_ENDPOINT_URL]` | about-us/index.html (form `action`) | Your Formspree (or Netlify Forms) endpoint. **Until this is filled in, the contact form tells visitors to call or email instead.** |
| `[OFFICE_HOURS]` | **every page** (top bar), plus About Us, Support and the app pages | For example `Mon–Fri 9am–6pm, Sat 10am–2pm` |
| `[YEAR_FOUNDED]` | Home, About Us | The year the business started |
| `[CREDENTIALS]` | About Us, Tax Preparation, Tax Consultancy | Your PTIN-holder status and any EA / CPA / AFSP credential. Only list credentials you actually hold. |
| `[EFILE_PROVIDER_STATUS]` | services/efiling | For example "IRS Authorized e-file Provider" (only if you have an EFIN) |
| `[OWNER_BIO]` | About Us | 2–4 sentences about you |
| `[EFFECTIVE_DATE]` | Privacy Policy, Terms of Use | The launch date |

## Recommended

| Placeholder | Where | What to enter |
|---|---|---|
| `[STATES_SERVED]` | Tax Preparation, eFiling, General Information | The states whose returns you file. **I assumed Virginia plus other states for remote clients.** |
| `[PRICING_DETAILS]` | General Information FAQ, Tax Preparation FAQ | How fees work ("starting at…", or "quoted after review") |
| `[TEAM_MEMBER_NAME]` / `[TEAM_MEMBER_BIO]` | About Us (2 cards) | Staff names and bios. If you have no staff to list, delete those two `<div class="card">` blocks. |
| `[PARKING_AND_DIRECTIONS_NOTE]` | About Us → Directions | Parking and building entrance tips |
| `[BOOKING_URL]` | About Us → appointment area | An online booking link (Calendly, etc.), or delete that line |
| `[ANALYTICS_PROVIDER]` | Privacy Policy | The name of your analytics tool, or delete that clause if you use none |
| `[GOOGLE_MAPS_EMBED_URL]` | About Us (HTML comment) | Optional. A working map is already embedded. To use the official one, go to Google Maps → Share → Embed a map, and paste the `src` URL. |
| `[OTHER_SERVICES_CONFIRMATION]` | services/other-services (HTML comment) | Review the 9 listed services and remove any you don't offer |

## When the app stores approve your apps
The site shows grey **"Coming soon"** badges for listings that aren't live yet. When one is approved, open the files below and search for `OWNER: when`. Each comment there holds the ready-made live badge. Remove the comment markers around it and delete the grey badge next to it.

| When this is approved | Files to update | Also change |
|---|---|---|
| **Master Tax Service app on Google Play** | our-apps/index.html, our-apps/master-tax-service-app/index.html (2 places) | Search for "Android coming soon" and "Android (Google Play) coming soon" and reword. Add the Play link to the app page's JSON-LD `downloadUrl`. |
| **Tax Service Office Platform on the App Store** | our-apps/index.html, our-apps/tax-office-platform/index.html (2 places) | Paste the App Store link where `[PLATFORM_IOS_URL]` appears. Remove "Coming soon" from the menu subtitle (in every page's header) and from the home page tag. |
| **Tax Service Office Platform on Google Play** | the same platform files | Confirm the Play listing is live first; the link is already in the comment (`[PLATFORM_ANDROID_URL]`). |

## Updating tax figures without the dashboard (backup method)
All the figures on the **Tax Laws Update** page, and the **"Last updated" date** shown at the top of it (and on the home page), come from **one file**: `assets/data/tax-updates.js`.

To update on GitHub:
1. Open the repository → `assets` → `data` → `tax-updates.js`. Click the **pencil** (Edit) icon.
2. Change `lastUpdated: "2026-12-18"` to today's date.
3. Change the amounts inside the quotes. Keep the commas, quotes and brackets exactly as they are.
4. **New tax year:** copy a whole `{ year: … }` block, paste it at the top of the list, and edit it. Delete the oldest year when you no longer need it.
5. Click **Commit changes**. The site updates in about a minute.

Tip: if the figures disappear after an edit, a comma or quote was probably removed. Use the file's **History** to compare with the previous version, or restore it.

## Tax Laws Update page
- Four evergreen reminders are published now (scams, recordkeeping, nonprofit status, information reporting).
- Two dated draft posts (federal and Virginia filing-season updates) are hidden in an HTML comment in `tax-laws-update/index.html`, along with step-by-step instructions for adding posts. Replace `[TAX_YEAR]` and `[ARTICLE_DATE]` when you publish them.

## Please review (I wrote these, and you know your business best)
- **Privacy Policy and Terms of Use:** drafts. Have a qualified professional review them. Tax preparers must also keep a written information security plan under the FTC Safeguards Rule (IRS Publication 5708 has a template).
- **Other Services list:** bookkeeping, 1040-X, ITIN (W-7), EIN, prior-year returns, extensions, transcripts, multi-state.
- **Tax Preparation page:** the nonprofit audience list includes "Mutual-aid & diaspora groups"; keep it or remove it.
- **Support page:** the app troubleshooting steps (password reset, Face ID re-enable) should match how your apps actually behave.
- **General deadlines** on General Information are worded "typically…". Recheck them each season against IRS.gov and tax.virginia.gov.
