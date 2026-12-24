/* ==========================================================================
   Live content: loads what the admin saved in Supabase and updates the page.
   - Office info, About Us fields, theme colors/fonts/logo, tax figures, tax law posts.
   - If Supabase is not configured or unreachable, the built-in page content stays.
   - Read-only: uses the public (publishable) key; security rules allow reading only.
   ========================================================================== */
(function () {
  "use strict";
  var CFG = window.MTS_CONFIG || {};
  var CONFIGURED = CFG.supabaseUrl && CFG.supabaseKey && CFG.supabaseUrl.indexOf("[") === -1 && CFG.supabaseKey.indexOf("[") === -1;
  var CACHE_KEY = "mts_live_v1";
  var SELF = document.currentScript && document.currentScript.src || "";
  var BASE = SELF ? SELF.replace(/assets\/js\/live\.js.*$/, "") : "/";
  window.MTS_BASE = BASE;
  var EDIT = /[?&]edit=1\b/.test(location.search);
  var CATEGORY = { federal: "Federal (IRS)", virginia: "Virginia", business: "Small Business", nonprofit: "Nonprofit" };

  function get(obj, path) {
    return path.split(".").reduce(function (o, k) { return o && o[k] != null ? o[k] : undefined; }, obj);
  }
  function digits(s) { return String(s || "").replace(/\D/g, ""); }
  function fmtDate(iso) {
    var p = String(iso || "").slice(0, 10).split("-");
    if (p.length !== 3) return String(iso || "");
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }
  function safeUrl(u) { return /^https:\/\//i.test(String(u || "")) ? String(u) : ""; }
  function hex(c) { return /^#[0-9a-f]{6}$/i.test(String(c || "")) ? String(c) : ""; }
  function shade(c, amt) { // amt < 0 darker, > 0 lighter
    var n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(x) { return Math.max(0, Math.min(255, Math.round(amt < 0 ? x * (1 + amt) : x + (255 - x) * amt))); }
    return "#" + [f(r), f(g), f(b)].map(function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }
  var FONTS = ["Inter", "Source Serif 4", "Merriweather", "Lora", "Playfair Display", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Nunito Sans", "Libre Baskerville"];
  var SERIF = ["Source Serif 4", "Merriweather", "Lora", "Playfair Display", "Libre Baskerville"];

  /* ---------- apply content ---------- */
  function applyContent(c) {
    window.MTS_CONTENT = c;
    applyNav(c.nav, c);
    applyAppLinks(c.office || {});
    // text fields
    document.querySelectorAll("[data-bind]").forEach(function (el) {
      var v = get(c, el.getAttribute("data-bind"));
      if (typeof v === "string" && v.trim() !== "") {
        el.textContent = el.hasAttribute("data-oneline")
          ? v.split(/\s*\n+\s*/).filter(Boolean).join(" \u00b7 ")
          : v.replace(/\r/g, "").trim();
        el.classList.remove("ph");
      }
    });
    document.querySelectorAll("[data-bind-tel]").forEach(function (el) {
      var d = digits(get(c, el.getAttribute("data-bind-tel")));
      if (d.length === 10) d = "1" + d;
      if (d.length >= 11) el.setAttribute("href", "tel:+" + d);
    });
    document.querySelectorAll("[data-bind-mail]").forEach(function (el) {
      var m = String(get(c, el.getAttribute("data-bind-mail")) || "");
      if (/^[^\s@<>"?&#%]+@[^\s@<>"?&#%]+\.[^\s@<>"?&#%]+$/.test(m)) {
        var q = (el.getAttribute("href") || "").split("?")[1];
        el.setAttribute("href", "mailto:" + m + (q ? "?" + q : ""));
      }
    });
    // Driving directions links follow the saved address
    var street = String(get(c, "office.street") || ""), csz = String(get(c, "office.city_state_zip") || "");
    if (street.trim() || csz.trim()) {
      var dest = encodeURIComponent((street + " " + csz).trim()).replace(/%20/g, "+");
      document.querySelectorAll("[data-bind-maps]").forEach(function (el) {
        el.setAttribute("href", "https://www.google.com/maps/dir/?api=1&destination=" + dest);
      });
    }
    // Editable lists (e.g. home "Why clients stay with us")
    document.querySelectorAll("[data-list]").forEach(function (ul) {
      var items = get(c, ul.getAttribute("data-list"));
      if (!Array.isArray(items)) return;
      items = items.filter(function (t) { return typeof t === "string" && t.trim(); });
      if (!items.length) return;
      ul.textContent = "";
      items.forEach(function (t) { var li = document.createElement("li"); li.textContent = t.trim().replace(/\{years\}/g, String(get(c, "about.years") || "18")); ul.appendChild(li); });
    });
    // Office photo
    // Office photo is managed on the dashboard's Home page tab (older saves used "office")
    var ph = c.home && Object.prototype.hasOwnProperty.call(c.home, "photo_url") ? "home" : "office";
    var photo = safeUrl(get(c, ph + ".photo_url"));
    document.querySelectorAll("[data-office-photo]").forEach(function (fig) {
      if (!photo) { fig.hidden = true; return; }
      var img = fig.querySelector("img"), cap = fig.querySelector("figcaption");
      img.setAttribute("src", photo);
      img.setAttribute("alt", String(get(c, ph + ".photo_alt") || "Our office building in Herndon, Virginia"));
      var capText = String(get(c, ph + ".photo_caption") || "");
      if (cap) { cap.textContent = capText; cap.hidden = !capText.trim(); }
      fig.hidden = false;
    });
    applySections(c.page_sections);
    applyBlocks(c.page_blocks);
    var logo = safeUrl(get(c, "theme.logo_url"));
    if (logo) document.querySelectorAll("[data-bind-src]").forEach(function (el) { el.setAttribute("src", logo); });
    applyTheme(c.theme || {});
    applyPageText(c.page_text, String(get(c, "about.years") || "18"));
    applyStyles(c.page_styles);
    if (c.deadlines && c.deadlines.sections && typeof window.renderDeadlines === "function") {
      window.TAX_DEADLINES = c.deadlines;
      window.renderDeadlines(c.deadlines);
    }
    if (c.tax_figures && c.tax_figures.sections && typeof window.renderTaxFigures === "function") {
      window.TAX_UPDATES = c.tax_figures;
      window.renderTaxFigures(c.tax_figures);
    }
  }

  /* Google Play badge: becomes a real link once the owner adds the Play Store link */
  function applyAppLinks(o) {
    var play = typeof o.play_store_url === "string" && /^https:\/\/play\.google\.com\//i.test(o.play_store_url.trim()) ? o.play_store_url.trim() : "";
    if (!play) return;
    document.querySelectorAll("[data-app-play-soon]").forEach(function (sp) {
      var a = document.createElement("a");
      a.className = "store-badge"; a.href = play; a.setAttribute("data-app-link", "android");
      var svg = sp.querySelector("svg"); if (svg) a.appendChild(svg.cloneNode(true));
      var t = document.createElement("span"); t.appendChild(document.createTextNode("Get it on")); var st = document.createElement("strong"); st.textContent = "Google Play"; t.appendChild(st);
      a.appendChild(t);
      sp.parentNode.replaceChild(a, sp);
    });
    document.querySelectorAll("[data-getapp-note]").forEach(function (n) { n.textContent = "Available for iPhone, iPad and Android phones."; });
  }

  /* Website top menu, as arranged in the dashboard's Menus tab */
  var CHEVRON = '<svg class="chev" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5.3 7.3 10 12l4.7-4.7 1.4 1.4L10 14.8 3.9 8.7z"/></svg>';
  function applyNav(menu, c) {
    var items = menu && Array.isArray(menu.items) ? menu.items : null;
    var ul = document.querySelector("#main-nav > ul");
    if (!items || !ul) return;
    var years = String(get(c, "about.years") || "18");
    function txt(t) { return String(t || "").replace(/\{years\}/g, years).trim(); }
    var built = document.createDocumentFragment(), n = 0, count = 0;
    items.forEach(function (it) {
      if (!it || it.hidden || !txt(it.label)) return;
      var kids = (Array.isArray(it.children) ? it.children : []).filter(function (k) { return k && !k.hidden && txt(k.label) && safeLink(k.href); });
      var li = document.createElement("li");
      if (kids.length) {
        var id = "menu-c" + (++n);
        li.className = "has-dropdown";
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "nav-toggle";
        btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", id);
        btn.textContent = txt(it.label) + " ";
        btn.insertAdjacentHTML("beforeend", CHEVRON);
        var dd = document.createElement("ul"); dd.className = "dropdown"; dd.id = id;
        kids.forEach(function (k) {
          var kl = document.createElement("li"), a = document.createElement("a");
          a.href = safeLink(k.href); a.textContent = txt(k.label);
          if (/^https:/i.test(a.href) && a.host !== location.host) { a.target = "_blank"; a.rel = "noopener"; }
          if (txt(k.desc)) { var sm = document.createElement("small"); sm.textContent = txt(k.desc); a.appendChild(sm); }
          kl.appendChild(a); dd.appendChild(kl);
        });
        li.appendChild(btn); li.appendChild(dd);
      } else {
        var href = safeLink(it.href); if (!href) return;
        var link = document.createElement("a"); link.className = "nav-link"; link.href = href; link.textContent = txt(it.label);
        if (/^https:/i.test(link.href) && link.host !== location.host) { link.target = "_blank"; link.rel = "noopener"; }
        li.appendChild(link);
      }
      built.appendChild(li); count++;
    });
    if (!count) return; // never leave visitors without a menu
    ul.textContent = "";
    ul.appendChild(built);
    if (window.MTS_markCurrentNav) window.MTS_markCurrentNav();
  }

  /* Page additions: images, posters, text and buttons the owner adds to a page */
  function safeLink(u) {
    u = String(u || "").trim();
    if (/^https:\/\//i.test(u) || /^(mailto|tel):/i.test(u)) return u;
    if (/^\/(?!\/)/.test(u) || /^#/.test(u)) {
      // site-relative link: resolve against the site root (works under a sub-folder too)
      var root = document.querySelector('link[rel="icon"]');
      var base = root ? root.href.replace(/assets\/img\/[^/]*$/, "") : "/";
      return u.charAt(0) === "#" ? u : base + u.replace(/^\//, "");
    }
    return "";
  }
  // Sections the owner hid on this page (Page sections tab)
  function pageSections() {
    var main = document.querySelector("main"); if (!main) return [];
    var secs = Array.prototype.filter.call(main.children, function (n) { return n.tagName === "SECTION" && !n.hasAttribute("data-page-block"); });
    secs.forEach(function (sec, i) { if (!sec.hasAttribute("data-sec")) sec.setAttribute("data-sec", sec.id || ("n" + i)); });
    return secs;
  }
  function applySections(all) {
    var page = document.querySelector('meta[name="mts-page"]');
    var secs = pageSections();
    if (!page) return;
    var cfg = all && all[page.getAttribute("content")];
    var hidden = cfg && Array.isArray(cfg.hidden) ? cfg.hidden : [];
    secs.forEach(function (sec) {
      var hide = hidden.indexOf(sec.getAttribute("data-sec")) !== -1;
      if (hide) { sec.hidden = true; sec.setAttribute("data-owner-hidden", ""); }
      else if (sec.hasAttribute("data-owner-hidden")) { sec.hidden = false; sec.removeAttribute("data-owner-hidden"); }
    });
  }
  function applyBlocks(all) {
    var page = document.querySelector('meta[name="mts-page"]');
    if (!all || !page) return;
    var blocks = all[page.getAttribute("content")];
    document.querySelectorAll("[data-page-block]").forEach(function (n) { n.remove(); });
    if (!Array.isArray(blocks) || !blocks.length) return;
    var main = document.querySelector("main"); if (!main) return;
    var hero = main.querySelector(".hero, .page-hero");
    var sections = Array.prototype.filter.call(main.children, function (n) { return n.tagName === "SECTION"; });
    var ctaSection = null;
    for (var i = sections.length - 1; i >= 0; i--) { if (sections[i].querySelector(".cta-band")) { ctaSection = sections[i]; break; } }
    var topAnchor = hero ? hero.nextSibling : main.firstChild;
    blocks.forEach(function (b) {
      if (!b || typeof b !== "object") return;
      var img = safeUrl(b.image_url), title = String(b.title || "").trim(), text = String(b.text || "").trim();
      var btnLabel = String(b.button_label || "").trim(), btnUrl = safeLink(b.button_url);
      if (!img && !title && !text) return;
      var sec = document.createElement("section");
      sec.className = "section-sm page-block" + (b.background === "tint" ? " section-alt" : "");
      sec.setAttribute("data-page-block", "");
      var wrap = document.createElement("div");
      wrap.className = "container" + (img && (title || text) ? " split page-block-split" + (b.image_side === "right" ? " is-right" : "") : "");
      if (img) {
        var fig = document.createElement("figure"); fig.className = "page-block-img";
        var im = document.createElement("img"); im.src = img; im.alt = String(b.image_alt || title || ""); im.loading = "lazy";
        fig.appendChild(im);
        if (b.caption) { var fc = document.createElement("figcaption"); fc.textContent = String(b.caption); fig.appendChild(fc); }
        wrap.appendChild(fig);
      }
      if (title || text || (btnLabel && btnUrl)) {
        var body = document.createElement("div"); body.className = "page-block-body";
        if (title) { var h = document.createElement("h2"); h.textContent = title; body.appendChild(h); }
        text.split(/\n\s*\n/).forEach(function (para) { if (!para.trim()) return; var pe = document.createElement("p"); pe.textContent = para.trim(); body.appendChild(pe); });
        if (btnLabel && btnUrl) {
          var a = document.createElement("a"); a.className = "btn btn-primary"; a.textContent = btnLabel; a.href = btnUrl;
          if (/^https:/i.test(btnUrl) && btnUrl.indexOf(location.host) === -1) { a.target = "_blank"; a.rel = "noopener"; }
          body.appendChild(a);
        }
        wrap.appendChild(body);
      }
      sec.appendChild(wrap);
      var after = typeof b.position === "string" && b.position.indexOf("after:") === 0 ? b.position.slice(6) : "";
      var anchor = after ? main.querySelector(':scope > section[data-sec="' + after.replace(/[^\w-]/g, "") + '"]') : null;
      if (anchor) { var nx = anchor.nextSibling; while (nx && nx.nodeType === 1 && nx.hasAttribute("data-page-block") && nx.getAttribute("data-after") === after) nx = nx.nextSibling; sec.setAttribute("data-after", after); main.insertBefore(sec, nx); }
      else if (b.position === "bottom") main.insertBefore(sec, ctaSection || null);
      else main.insertBefore(sec, topAnchor);
    });
  }

  /* Owner's edits to page text (headings, paragraphs, menus, buttons). Plain text only. */
  function applyPageText(map, years) {
    if (!map || typeof map !== "object") return;
    document.querySelectorAll("[data-text]").forEach(function (el) {
      var v = map[el.getAttribute("data-text")];
      if (typeof v !== "string" || !v.trim()) return;
      if (!el.hasAttribute("data-text-orig")) el.setAttribute("data-text-orig", el.textContent);
      var orig = el.getAttribute("data-text-orig");
      var lead = (orig.match(/^\s*/) || [""])[0], trail = (orig.match(/\s*$/) || [""])[0];
      el.textContent = lead + v.trim() + trail;
      el.classList.remove("ph");
    });
    // Whole-paragraph rewrites ("<key>@p"): used where a sentence holds the years-in-business number
    Object.keys(map).forEach(function (k) {
      if (k.slice(-2) !== "@p") return;
      var v = map[k]; if (typeof v !== "string" || !v.trim()) return;
      var base = k.slice(0, -2).replace(/["\\]/g, "");
      var blk = document.querySelector('[data-text-block="' + base + '"]');
      if (!blk) { var first = document.querySelector('[data-text="' + base + '"]'); blk = first && first.parentElement; }
      if (!blk) return;
      blk.setAttribute("data-text-block", base);
      blk.textContent = "";
      v.trim().split("{years}").forEach(function (part, i) {
        if (i) { var y = document.createElement("span"); y.setAttribute("data-bind", "about.years"); y.textContent = years || "18"; blk.appendChild(y); }
        blk.appendChild(document.createTextNode(part));
      });
    });
    var page = document.querySelector('meta[name="mts-page"]');
    var t = page && map[page.getAttribute("content") + ":title"];
    if (typeof t === "string" && t.trim()) document.title = t.trim() + " | Master Tax Service, LLC";
  }

  /* Per-text styles set in the on-page editor (font, size, colors, width, alignment) */
  var HEX = /^#[0-9a-f]{6}$/i;
  function styleTarget(n) {
    return n.closest("h1, h2, h3, h4, h5, h6, p, li, blockquote, figcaption, dd, dt, td, th, label, summary, .btn, .eyebrow, .lead, .tag") || n;
  }
  function styledNode(key) {
    if (key.slice(-2) === "@p") {
      var base = key.slice(0, -2).replace(/["\\]/g, "");
      var b = document.querySelector('[data-text-block="' + base + '"]');
      if (b) return b;
      var f = document.querySelector('[data-text="' + base + '"]'); return f && f.parentElement;
    }
    return document.querySelector('[data-text="' + key.replace(/["\\]/g, "") + '"]');
  }
  var fontsLoaded = {};
  function loadFont(f) {
    if (!f || fontsLoaded[f] || f === "Inter" || f === "Source Serif 4") return;
    fontsLoaded[f] = true;
    var l = document.createElement("link"); l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=" + f.replace(/ /g, "+") + ":wght@400;600;700&display=swap";
    document.head.appendChild(l);
  }
  function applyStyle(t, st) {
    st = st || {};
    var cs = t.style;
    var font = FONTS.indexOf(st.font) !== -1 ? st.font : "";
    if (font) { loadFont(font); cs.fontFamily = '"' + font + '", ' + (SERIF.indexOf(font) !== -1 ? "Georgia, serif" : "system-ui, sans-serif"); } else cs.fontFamily = "";
    var size = +st.size;
    cs.fontSize = "";
    if (size >= 50 && size <= 300 && size !== 100) {
      var base = parseFloat(getComputedStyle(t).fontSize) || 16;
      cs.fontSize = (base * size / 100).toFixed(1) + "px";
      t.setAttribute("data-mts-size", String(size));
    } else t.removeAttribute("data-mts-size");
    cs.color = HEX.test(st.color || "") ? st.color : "";
    if (HEX.test(st.bg || "")) { cs.backgroundColor = st.bg; cs.padding = ".15em .35em"; cs.borderRadius = "6px"; }
    else { cs.backgroundColor = ""; cs.padding = ""; cs.borderRadius = ""; }
    var w = +st.width;
    if (w >= 30 && w <= 100) { cs.maxWidth = "none"; cs.width = w + "%"; cs.boxSizing = "border-box"; } else { cs.maxWidth = ""; cs.width = ""; }
    cs.textAlign = ["left", "center", "right"].indexOf(st.align) !== -1 ? st.align : "";
  }
  var lastStyles = null;
  function applyStyles(map) {
    lastStyles = map && typeof map === "object" ? map : null;
    if (!lastStyles) return;
    Object.keys(lastStyles).forEach(function (k) {
      var n = styledNode(k); if (!n) return;
      applyStyle(styleTarget(n), lastStyles[k]);
    });
  }
  // keep sizes right when the screen size changes (headings shrink on phones)
  var rz; window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { if (lastStyles) applyStyles(lastStyles); }, 200); });
  window.MTS_STYLE = { apply: applyStyle, target: styleTarget, node: styledNode, fonts: FONTS };

  function applyTheme(t) {
    var root = document.documentElement.style;
    var p = hex(t.primary), a = hex(t.accent), bg = hex(t.background_alt);
    if (p) {
      root.setProperty("--navy-800", p);
      root.setProperty("--navy-900", shade(p, -0.3));
      root.setProperty("--navy-700", shade(p, 0.15));
      root.setProperty("--navy-100", shade(p, 0.9));
    }
    if (a) {
      root.setProperty("--emerald-700", a);
      root.setProperty("--emerald-800", shade(a, -0.2));
      root.setProperty("--emerald-50", shade(a, 0.93));
      root.setProperty("--emerald-100", shade(a, 0.82));
    }
    if (bg) root.setProperty("--cream", bg);
    var pageBg = hex(t.background);
    if (pageBg) root.setProperty("--page-bg", pageBg);
    var size = +t.text_size;
    if ([90, 110, 120].indexOf(size) !== -1) root.fontSize = size + "%"; else root.fontSize = "";
    var fh = FONTS.indexOf(t.font_heading) !== -1 ? t.font_heading : "";
    var fb = FONTS.indexOf(t.font_body) !== -1 ? t.font_body : "";
    var load = [fh, fb].filter(function (f) { return f && f !== "Inter" && f !== "Source Serif 4"; });
    if (load.length && !document.getElementById("live-fonts")) {
      var l = document.createElement("link");
      l.id = "live-fonts"; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?" + load.map(function (f) { return "family=" + f.replace(/ /g, "+") + ":wght@400;600;700"; }).join("&") + "&display=swap";
      document.head.appendChild(l);
    }
    if (fh) root.setProperty("--font-head", '"' + fh + '", ' + (SERIF.indexOf(fh) !== -1 ? "Georgia, serif" : "system-ui, sans-serif"));
    if (fb) root.setProperty("--font-body", '"' + fb + '", ' + (SERIF.indexOf(fb) !== -1 ? "Georgia, serif" : "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif"));
  }

  /* ---------- tax law posts ---------- */
  function postCard(p, withBody) {
    var art = document.createElement("article");
    art.className = "card article-card";
    art.setAttribute("data-category", p.category || "federal");
    art.id = "post-" + p.id;
    var meta = document.createElement("div"); meta.className = "meta";
    var tag = document.createElement("span"); tag.className = "tag"; tag.textContent = CATEGORY[p.category] || "Update";
    var time = document.createElement("time"); time.setAttribute("datetime", p.published_on || ""); time.textContent = fmtDate(p.published_on);
    meta.appendChild(tag); meta.appendChild(time);
    if (p.tax_year) { var ty = document.createElement("span"); ty.textContent = "Tax year " + p.tax_year; meta.appendChild(ty); }
    var h = document.createElement("h3"); h.textContent = p.title;
    art.appendChild(meta); art.appendChild(h);
    if (p.summary) { var s = document.createElement("p"); s.textContent = p.summary; art.appendChild(s); }
    if (withBody && p.body) {
      var det = document.createElement("details");
      var sum = document.createElement("summary"); sum.textContent = "Read the full update";
      det.appendChild(sum);
      String(p.body).split(/\n\s*\n/).forEach(function (para) {
        if (!para.trim()) return;
        var pe = document.createElement("p"); pe.textContent = para.trim(); det.appendChild(pe);
      });
      art.appendChild(det);
    } else if (!withBody) {
      var a = document.createElement("a"); a.className = "card-link";
      a.setAttribute("href", (document.querySelector("[data-latest-posts]").getAttribute("data-link") || "/tax-laws-update/") + "#post-" + p.id);
      a.textContent = "Read the update →";
      art.appendChild(a);
    }
    return art;
  }
  function applyPosts(posts) {
    if (!posts || !posts.length) return;
    var list = document.querySelector("[data-tax-posts]");
    if (list) {
      list.textContent = "";
      posts.forEach(function (p) { list.appendChild(postCard(p, true)); });
      var wrap = list.closest("[data-tax-posts-section]"); if (wrap) wrap.hidden = false;
      if (location.hash && location.hash.indexOf("#post-") === 0) {
        var t = document.getElementById(location.hash.slice(1));
        if (t) { var d = t.querySelector("details"); if (d) d.open = true; t.scrollIntoView(); }
      }
    }
    var latest = document.querySelector("[data-latest-posts]");
    if (latest) {
      latest.textContent = "";
      posts.slice(0, 3).forEach(function (p) { latest.appendChild(postCard(p, false)); });
    }
  }

  /* ---------- load ---------- */
  function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null"); } catch (e) { return null; } }
  function writeCache(v) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ } }

  function rest(path) {
    return fetch(CFG.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/" + path, {
      headers: { apikey: CFG.supabaseKey, Authorization: "Bearer " + CFG.supabaseKey, Accept: "application/json" }
    }).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }

  function done() {
    window.MTS_LIVE_DONE = true;
    try { document.dispatchEvent(new Event("mts:live-done")); } catch (e) { /* old browsers */ }
  }
  function loadScript(src) {
    return new Promise(function (ok, fail) { var sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = fail; document.head.appendChild(sc); });
  }
  // "?edit=1": load the on-page editor (works only for signed-in, approved admins)
  if (EDIT) {
    var startEditor = function () {
      loadScript(BASE + "assets/vendor/supabase-js-2.121.0.js")
        .then(function () { return loadScript(BASE + "assets/data/pages.js?v=" + Date.now()); })
        .then(function () { return loadScript(BASE + "assets/js/inline-edit.js?v=" + Date.now()); })
        .catch(function () { alert("The page editor could not load. Check your internet connection and reload."); });
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startEditor); else startEditor();
  }

  function start() {
    if (!CONFIGURED) { done(); return; }
    var cached = readCache();
    if (cached) { applyContent(cached.content || {}); applyPosts(cached.posts || []); }
    Promise.all([
      rest("site_content?select=key,data"),
      rest("tax_posts?select=id,title,category,tax_year,summary,body,published_on&published=eq.true&order=published_on.desc,created_at.desc&limit=50")
    ]).then(function (res) {
      var content = {};
      (res[0] || []).forEach(function (row) { content[row.key] = row.data || {}; });
      applyContent(content);
      applyPosts(res[1] || []);
      writeCache({ content: content, posts: res[1] || [] });
      done();
    }).catch(function () { done(); /* keep built-in content */ });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
