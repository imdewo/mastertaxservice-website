/* ==========================================================================
   Master Tax Service, LLC — site scripts (no dependencies)
   1. Navigation: desktop dropdowns + mobile drawer with accordion submenus
   2. Current-page highlighting
   3. Footer year
   4. Contact / appointment form validation + submission
   5. Tax Laws Update category filter
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- 1. Navigation ---------- */
  const nav = document.querySelector(".main-nav");
  const menuBtn = document.querySelector(".menu-button");
  const closeBtn = document.querySelector(".drawer-close");
  const backdrop = document.querySelector(".nav-backdrop");
  const mobileQuery = window.matchMedia("(max-width: 1200px)");
  // The menu can be rebuilt from the dashboard (live.js), so handlers are delegated.
  function allToggles() { return document.querySelectorAll(".main-nav .nav-toggle"); }

  function closeAllDropdowns(except) {
    allToggles().forEach(function (t) {
      if (t === except) return;
      t.setAttribute("aria-expanded", "false");
      const menu = document.getElementById(t.getAttribute("aria-controls"));
      if (menu) menu.classList.remove("is-open");
    });
  }

  nav && nav.addEventListener("click", function (e) {
    const toggle = e.target.closest(".nav-toggle");
    if (toggle) {
      e.stopPropagation();
      const menu = document.getElementById(toggle.getAttribute("aria-controls"));
      const open = toggle.getAttribute("aria-expanded") === "true";
      if (!mobileQuery.matches) closeAllDropdowns(toggle);
      toggle.setAttribute("aria-expanded", String(!open));
      if (menu) menu.classList.toggle("is-open", !open);
      return;
    }
    // Close the drawer when a link (e.g. an in-page anchor) is tapped
    if (e.target.closest("a") && mobileQuery.matches && nav.classList.contains("is-open")) closeDrawer();
  });
  nav && nav.addEventListener("keydown", function (e) {
    const toggle = e.target.closest(".nav-toggle");
    if (toggle && e.key === "ArrowDown") {
      const menu = document.getElementById(toggle.getAttribute("aria-controls"));
      if (!menu) return;
      e.preventDefault();
      toggle.setAttribute("aria-expanded", "true");
      menu.classList.add("is-open");
      const first = menu.querySelector("a");
      if (first) first.focus();
      return;
    }
    const menu = e.target.closest(".dropdown");
    if (menu && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const links = Array.from(menu.querySelectorAll("a"));
      const i = links.indexOf(document.activeElement);
      e.preventDefault();
      links[(i + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
    }
  });

  // Close dropdowns on outside click / focus leaving / Escape (desktop)
  document.addEventListener("click", function (e) {
    if (!mobileQuery.matches && !e.target.closest(".main-nav")) closeAllDropdowns();
  });
  document.addEventListener("focusin", function (e) {
    if (!mobileQuery.matches && !e.target.closest(".has-dropdown")) closeAllDropdowns();
  });

  function openDrawer() {
    if (!nav) return;
    nav.classList.add("is-open");
    backdrop && backdrop.classList.add("is-open");
    document.body.classList.add("nav-open");
    menuBtn && menuBtn.setAttribute("aria-expanded", "true");
    const first = nav.querySelector("a, button");
    if (first) first.focus();
  }
  function closeDrawer() {
    if (!nav) return;
    nav.classList.remove("is-open");
    backdrop && backdrop.classList.remove("is-open");
    document.body.classList.remove("nav-open");
    if (menuBtn) { menuBtn.setAttribute("aria-expanded", "false"); menuBtn.focus(); }
  }
  menuBtn && menuBtn.addEventListener("click", openDrawer);
  closeBtn && closeBtn.addEventListener("click", closeDrawer);
  backdrop && backdrop.addEventListener("click", closeDrawer);

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (nav && nav.classList.contains("is-open")) { closeDrawer(); return; }
    const openToggle = document.querySelector('.nav-toggle[aria-expanded="true"]');
    closeAllDropdowns();
    if (openToggle) openToggle.focus();
  });

  // Keep focus inside the open mobile drawer
  nav && nav.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || !nav.classList.contains("is-open")) return;
    const items = Array.from(nav.querySelectorAll("a, button")).filter(function (el) { return el.offsetParent !== null; });
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });


  // Reset state when crossing the breakpoint
  mobileQuery.addEventListener("change", function () {
    closeAllDropdowns();
    if (nav) nav.classList.remove("is-open");
    backdrop && backdrop.classList.remove("is-open");
    document.body.classList.remove("nav-open");
  });

  /* ---------- 2. Current-page highlighting ---------- */
  function norm(p) {
    return p.replace(/index\.html$/, "").replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  }
  function markCurrent() {
    const here = norm(window.location.pathname);
    document.querySelectorAll(".main-nav [aria-current]").forEach(function (a) { a.removeAttribute("aria-current"); });
    document.querySelectorAll(".main-nav .nav-toggle.is-current").forEach(function (t) { t.classList.remove("is-current"); });
    document.querySelectorAll(".main-nav a[href]").forEach(function (a) {
      const href = a.getAttribute("href");
      if (!href || href.includes("#")) return;
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (norm(url.pathname) === here) {
        a.setAttribute("aria-current", "page");
        const parent = a.closest(".has-dropdown");
        if (parent) {
          const t = parent.querySelector(".nav-toggle");
          if (t) t.classList.add("is-current");
        }
      }
    });
  }
  window.MTS_markCurrentNav = markCurrent;
  markCurrent();

  /* ---------- 2b. App download links: phones go straight to their store ---------- */
  var DEFAULT_IOS = "https://apps.apple.com/us/app/id6759472758";
  function appLinks() {
    var o = (window.MTS_CONTENT && window.MTS_CONTENT.office) || {};
    var ok = function (u, host) { return typeof u === "string" && new RegExp("^https://" + host + "/", "i").test(u.trim()) ? u.trim() : ""; };
    var ua = navigator.userAgent || "";
    var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    return {
      device: ios ? "ios" : /Android/i.test(ua) ? "android" : "desktop",
      ios: ok(o.app_store_url, "apps\\.apple\\.com") || DEFAULT_IOS,
      android: ok(o.play_store_url, "play\\.google\\.com")
    };
  }
  window.MTS_APP_LINKS = appLinks;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[data-app-link]");
    if (!a || document.body.classList.contains("mts-editing")) return;
    var d = appLinks();
    if (d.device === "ios") { e.preventDefault(); location.href = d.ios; }
    else if (d.device === "android" && d.android) { e.preventDefault(); location.href = d.android; }
    // computers (and Android before Google Play approval) open the Get the app page
  });

  /* ---------- 3. Footer year ---------- */
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* ---------- 4. Contact / appointment form ---------- */
  // Words/patterns that suggest someone is typing sensitive tax identifiers into the form.
  const SENSITIVE = /\b\d{3}[-\s]?\d{2}[-\s]?\d{4}\b|\b\d{2}[-\s]?\d{7}\b/;

  document.querySelectorAll("form[data-validate]").forEach(function (form) {
    const status = form.querySelector(".form-status");

    function setError(field, msg) {
      const wrap = field.closest(".field");
      if (!wrap) return;
      wrap.classList.toggle("has-error", !!msg);
      const out = wrap.querySelector(".error-msg");
      if (out) out.textContent = msg || "";
      field.setAttribute("aria-invalid", msg ? "true" : "false");
    }

    function validate(field) {
      const v = (field.value || "").trim();
      if (field.required && !v) return "This field is required.";
      if (field.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Please enter a valid email address.";
      if (field.type === "tel" && v && v.replace(/\D/g, "").length < 10) return "Please enter a 10-digit phone number.";
      if (field.tagName === "TEXTAREA" && SENSITIVE.test(v)) return "For your security, please remove any Social Security, ITIN, or EIN numbers. We will collect those securely later.";
      if (field.type === "checkbox" && field.required && !field.checked) return "Please confirm to continue.";
      return "";
    }

    form.querySelectorAll("input, select, textarea").forEach(function (f) {
      if (f.classList.contains("hp-input")) return;
      f.addEventListener("blur", function () { setError(f, validate(f)); });
      f.addEventListener("input", function () { if (f.closest(".has-error")) setError(f, validate(f)); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (status) { status.className = "form-status"; status.textContent = ""; }
      let firstBad = null;
      form.querySelectorAll("input, select, textarea").forEach(function (f) {
        if (f.classList.contains("hp-input")) return;
        const msg = validate(f);
        setError(f, msg);
        if (msg && !firstBad) firstBad = f;
      });
      if (firstBad) { firstBad.focus(); return; }

      // Spam honeypot
      const hp = form.querySelector(".hp-input");
      if (hp && hp.value) return;

      const submitBtn = form.querySelector('[type="submit"]');
      const cfg = window.MTS_CONFIG || {};
      const office = (window.MTS_CONTENT && window.MTS_CONTENT.office) || {};
      const phone = office.phone_office || "703-657-0344", mail = office.email || "info@imuleta.com";
      function fail(msg) {
        if (status) { status.className = "form-status is-error"; status.textContent = msg; }
      }
      if (!form.hasAttribute("data-request-form") || !cfg.supabaseUrl) {
        fail("Our online form isn't available right now. Please call " + phone + " or email " + mail + ".");
        if (status) status.focus();
        return;
      }
      const data = {};
      new FormData(form).forEach(function (v, k) { data[k] = typeof v === "string" ? v : ""; });
      if (submitBtn) { submitBtn.disabled = true; submitBtn.dataset.label = submitBtn.textContent; submitBtn.textContent = "Sending…"; }
      fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/functions/v1/submit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: cfg.supabaseKey || "" },
        body: JSON.stringify(data)
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok || !j.ok) throw new Error(j && j.error && j.error.length > 8 ? j.error : "");
          });
        })
        .then(function () {
          form.reset();
          if (status) { status.className = "form-status is-success"; status.textContent = "Thank you! Your request was sent. We will contact you within one business day."; }
        })
        .catch(function (err) {
          fail((err && err.message) ? err.message : "Sorry, something went wrong. Please call " + phone + " or email " + mail + ".");
        })
        .finally(function () {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = submitBtn.dataset.label || "Send"; }
          if (status) status.focus();
        });
    });
  });

  /* ---------- 5. Article category filter ---------- */
  const filterBar = document.querySelector("[data-filter-bar]");
  if (filterBar) {
    const buttons = filterBar.querySelectorAll("button[data-filter]");
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const f = btn.dataset.filter;
        const items = document.querySelectorAll("[data-category]");
        buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
        items.forEach(function (it) {
          const cats = (it.dataset.category || "").split(" ");
          it.hidden = !(f === "all" || cats.indexOf(f) !== -1);
        });
      });
    });
  }
})();

/* ---------- 6. Tax Laws Update: key figures (data in assets/data/tax-updates.js) ---------- */
window.renderTaxFigures = function (data, sel, updatedSel) {
  "use strict";
  if (!data) return;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmtDate(iso) {
    var p = String(iso).split("-");
    if (p.length !== 3) return String(iso);
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }
  document.querySelectorAll(updatedSel || "[data-tax-updated]").forEach(function (el) {
    el.textContent = fmtDate(data.lastUpdated);
    if (el.tagName === "TIME") el.setAttribute("datetime", data.lastUpdated);
  });
  var box = document.querySelector(sel || "[data-tax-panels]");
  if (!box || !Array.isArray(data.sections)) return;
  var years = Array.isArray(data.years) ? data.years : [];
  var head = '<thead><tr><th scope="col">' + esc(data.itemLabel || "Item") + '</th>' + years.map(function (y) {
    return '<th scope="col">' + esc(y.label) + '<small>' + esc(y.sub || "") + '</small></th>';
  }).join("") + '</tr></thead>';
  var html = "";
  data.sections.forEach(function (sec) {
    html += '<div class="figures-block"><h3>' + esc(sec.title) + '</h3><div class="table-wrap"><table class="figures-table">' + head + '<tbody>';
    (Array.isArray(sec.rows) ? sec.rows : []).forEach(function (r) {
      if (!Array.isArray(r)) return;
      html += '<tr><th scope="row">' + esc(r[0]) + '</th>' + r.slice(1).map(function (v, j) {
        var y = years[j] || {};
        return '<td data-label="' + esc((y.label || "") + (y.sub ? " (" + y.sub + ")" : "")) + '"' + (v === "Pending" ? ' class="is-pending"' : '') + '>' + esc(v) + '</td>';
      }).join("") + '</tr>';
    });
    html += '</tbody></table></div></div>';
  });
  if (Array.isArray(data.sources) && data.sources.length) {
    html += '<p class="figures-sources"><strong>Sources:</strong> ' + data.sources.map(function (s) {
      var u = String((s && s.url) || "").trim();
      if (!/^https?:\/\//i.test(u)) return esc((s && s.name) || ""); // never render javascript:/data: links
      return '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(s.name || u) + '<span class="visually-hidden"> (opens in a new tab)</span></a>';
    }).join(" · ") + '</p>';
  }
  box.innerHTML = html;
};
document.addEventListener("DOMContentLoaded", function () {
  window.renderTaxFigures(window.TAX_UPDATES);
  window.renderDeadlines(window.TAX_DEADLINES);
});
window.renderDeadlines = function (data) {
  if (!data || !document.querySelector("[data-deadlines-panels]")) return;
  window.renderTaxFigures(data, "[data-deadlines-panels]", "[data-deadlines-updated]");
  var sub = data.years && data.years[0] && data.years[0].sub;
  document.querySelectorAll("[data-deadlines-sub]").forEach(function (el) { if (sub) el.textContent = sub; });
};
