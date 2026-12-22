# Deployment Notes — Master Tax Service, LLC website

**Target address:** `https://tax.imuleta.com` (a subdomain of imuleta.com, which you already own).
The site is plain HTML/CSS/JavaScript, so there is nothing to install or compile. Upload the **`website`** folder as-is.

## Option A (recommended): Cloudflare Pages or Netlify, free

1. Create a free account at **pages.cloudflare.com** or **netlify.com**.
2. Create a new site and choose **"Upload / drag and drop"**. Drag the **`website`** folder in.
   - These hosts read the included `_headers` file (security headers) and serve `404.html` for missing pages automatically.
3. In the site's **Custom domains** settings, add `tax.imuleta.com`.
4. In the DNS settings for **imuleta.com** (Namecheap, or wherever its DNS is managed), add the record the host shows you. It is usually:
   - Type **CNAME**, Host/Name **tax**, Value `your-site-name.pages.dev` (Cloudflare) or `your-site-name.netlify.app` (Netlify).
   - This doesn't affect imuleta.com or your other subdomains, such as legal.imuleta.com.
5. **HTTPS/SSL** is issued automatically once DNS connects (minutes to a few hours). Turn on **"Always use HTTPS" / "Force HTTPS"**. Don't announce the site until the padlock shows.
6. **Updates:** edit the files, then drag the folder in again (or connect a GitHub repository for automatic deploys).

## Option B: GitHub Pages (you already use it for the app privacy page)

1. Create a repository (for example `mastertaxservice-website`) and upload the **contents** of the `website` folder.
2. Go to **Settings → Pages**, deploy from the `main` branch, root folder.
3. In **Settings → Pages → Custom domain**, enter `tax.imuleta.com`. Add a DNS **CNAME**: `tax` → `<your-github-username>.github.io`.
4. Tick **Enforce HTTPS**.
   - Note: GitHub Pages ignores the `_headers` file, so the extra security headers won't apply there. Option A supports them.

## Option C: Traditional web hosting (cPanel, GoDaddy and similar)

Upload the **contents** of `website` into the subdomain's document root using File Manager or FTP. Enable the free SSL (AutoSSL / Let's Encrypt) for `tax.imuleta.com`. To use the custom 404 page, set `404.html` as the error page in the hosting panel.

## Before you go live

1. **Connect the contact form.**
   - Create a free form at **formspree.io**, with notifications going to info@imuleta.com.
   - Copy the endpoint URL (looks like `https://formspree.io/f/abcdwxyz`).
   - In `about-us/index.html`, replace `[FORM_ENDPOINT_URL]`.
   - Submit a test request and confirm the email arrives.
   - If you host on Netlify, you can use Netlify Forms instead.
2. **Replace `[DOMAIN]` with `tax.imuleta.com`** in every file (search all files at once, see the checklist).
3. **Search engines:**
   - Add the site in **Google Search Console** and submit `https://tax.imuleta.com/sitemap.xml`.
   - Claim or update your **Google Business Profile** with the same name, address and phone, and website `https://tax.imuleta.com`. This matters most for local search in Herndon.
4. **Update the app store listings** to use the new pages:
   - Support URL → `https://tax.imuleta.com/support/`
   - Marketing / website URL → `https://tax.imuleta.com/our-apps/master-tax-service-app/` (client app) and `https://tax.imuleta.com/our-apps/tax-office-platform/` (platform)
5. **Final test on a phone:** menu, call button, map, form, and both app store badges.
6. **Have a professional review** the Privacy Policy and Terms of Use.
