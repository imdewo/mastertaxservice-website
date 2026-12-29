/* Master Tax Service, LLC: website admin dashboard.
   Talks to Supabase (see supabase/schema.sql and ADMIN_CONTRACT.md).
   All user data is written with textContent / value (never innerHTML) to avoid XSS. */
(function () {
  "use strict";

  /* ---------------------------------------------------------------- helpers */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // el("button", {class:"btn", text:"Hi", onclick: fn, "aria-label": "x"}, child1, "text child")
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === undefined || v === null || v === false) return;
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else if (k === "value") node.value = v;
        else if (k === "checked") node.checked = !!v;
        else if (k === "disabled") node.disabled = !!v;
        else if (k.slice(0, 2) === "on" && typeof v === "function") node.addEventListener(k.slice(2), v);
        else if (k === "dataset") Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; });
        else node.setAttribute(k, v === true ? "" : String(v));
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return node;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function clone(o) { return JSON.parse(JSON.stringify(o === undefined ? null : o)); }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function fmtDate(iso) {
    if (!iso) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    var d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(iso);
    if (isNaN(d)) return String(iso);
    return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  }
  function fmtDateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return String(iso || "");
    return d.toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }
  function fmtTime(d) { return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); }
  function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); }
  function isHex(s) { return /^#[0-9a-fA-F]{6}$/.test(s); }

  var FONTS = ["Inter", "Source Serif 4", "Merriweather", "Lora", "Playfair Display", "Roboto", "Open Sans",
    "Lato", "Montserrat", "Poppins", "Nunito Sans", "Libre Baskerville"];
  var SERIF = ["Source Serif 4", "Merriweather", "Lora", "Playfair Display", "Libre Baskerville"];
  var DEFAULT_THEME = { primary: "#0454b6", accent: "#2a7d2e", background_alt: "#f2f6fb", background: "#ffffff",
    font_heading: "Source Serif 4", font_body: "Inter", text_size: "100", logo_url: "" };
  var TEXT_SIZES = ["90", "100", "110", "120"];
  // taken from the page so it also works in the --relative (preview / sub-folder) build
  var DEFAULT_LOGO = (document.getElementById("adm-logo") && document.getElementById("adm-logo").getAttribute("src")) || "/assets/img/logo.svg";
  var CATEGORIES = { federal: "Federal (IRS)", virginia: "Virginia", business: "Small Business", nonprofit: "Nonprofit" };
  var CONTENT_LABELS = { office: "Office & contact", about: "About Us", theme: "Look & logo", tax_figures: "Tax figures", deadlines: "Filing deadlines", page_text: "Page text", home: "Home page", page_blocks: "Page additions", page_sections: "Page sections", nav: "Website menu", admin_menu: "Dashboard menu" };

  /* Supabase errors in plain words */
  function friendly(err) {
    if (!err) return "Something went wrong. Please try again.";
    var msg = String(err.message || err.error_description || err.msg || err);
    var code = String(err.code || "");
    if (code === "42501" || /row-level security|permission denied|not authorized|unauthorized/i.test(msg))
      return "You don't have permission to make this change. Your admin account may not be approved yet, or this item is protected.";
    if (/invalid login credentials/i.test(msg)) return "That email and password don't match an account. Check them and try again.";
    if (/email not confirmed/i.test(msg)) return "Please confirm your email address first: open the link we sent to your inbox, then sign in.";
    if (/already registered|already exists/i.test(msg)) return "An account with this email already exists. Try signing in, or use \u201cForgot password?\u201d.";
    if (/rate limit|too many|over_email_send_rate/i.test(msg)) return "Too many attempts. Please wait a minute and try again.";
    if (/failed to fetch|networkerror|network request failed|load failed/i.test(msg)) return "Can't reach the server. Check your internet connection and try again.";
    if (/jwt expired|invalid jwt|refresh token|session.*(missing|expired)/i.test(msg)) return "Your session has expired. Please sign out and sign in again.";
    if (/violates check constraint|value too long/i.test(msg)) return "One of the values isn't allowed (for example, a text that is too long). Please check the form.";
    if (/payload too large|maximum allowed size|exceeded the maximum/i.test(msg)) return "That file is too large. The limit is 2 MB.";
    if (/mime type|invalid_mime/i.test(msg)) return "That file type isn't allowed. Use PNG, JPG, SVG or WebP.";
    if (/same.*password|different from the old/i.test(msg)) return "Please choose a password different from your current one.";
    return msg;
  }
  // update/delete blocked by row-level security return no error but zero rows
  var NO_ROWS = { message: "permission denied", code: "42501" };

  function setStatus(box, kind, text) {
    if (!box) return;
    box.classList.remove("is-success", "is-error", "is-info");
    box.textContent = text || "";
    if (text) box.classList.add(kind === "ok" ? "is-success" : kind === "info" ? "is-info" : "is-error");
  }
  var toastTimer;
  function toast(text, isError) {
    var t = $("#toast");
    t.textContent = text;
    t.classList.toggle("is-error", !!isError);
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, isError ? 7000 : 3500);
  }
  function busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "Saving…"; btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
    else { if (btn.dataset.label) btn.textContent = btn.dataset.label; btn.disabled = false; btn.removeAttribute("aria-busy"); }
  }

  /* ---------------------------------------------------------------- state */
  var sb = null;
  var state = {
    user: null,
    admin: null,
    screen: null,
    dashUser: null,     // user id the dashboard was built for
    recovering: /type=recovery/.test(location.hash),
    content: {},        // key -> data (as saved)
    contentTime: {},    // key -> updated_at
    dirty: {},          // panel -> true
    adminsById: {}
  };
  function anyDirty() { return Object.keys(state.dirty).some(function (k) { return state.dirty[k]; }); }
  window.addEventListener("beforeunload", function (e) {
    if (state.screen === "dash" && anyDirty()) { e.preventDefault(); e.returnValue = ""; return ""; }
  });

  function show(screen) {
    state.screen = screen;
    ["loading", "config", "auth", "pending", "dash"].forEach(function (s) {
      $("#screen-" + s).hidden = s !== screen;
    });
    var signedIn = !!state.user && (screen === "dash" || screen === "pending");
    $("#adm-user").hidden = !signedIn;
    $("#adm-user-email").textContent = signedIn ? state.user.email || "" : "";
  }

  /* ---------------------------------------------------------------- start */
  function start() {
    $("#adm-today").textContent = new Date().toLocaleDateString("en-US", { weekday: "short", year: "numeric", month: "short", day: "numeric" });
    var cfg = window.MTS_CONFIG || {};
    var url = String(cfg.supabaseUrl || ""), key = String(cfg.supabaseKey || "");
    if (!url || !key || url.indexOf("[") !== -1 || key.indexOf("[") !== -1) { show("config"); return; }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      var box = $("#config-msg");
      clear(box);
      box.appendChild(el("strong", { text: "The admin tools could not load." }));
      box.appendChild(el("p", { text: "The Supabase library didn't download. Check your internet connection or any ad/script blocker, then reload this page." }));
      $("#screen-config h1").textContent = "Admin tools could not load";
      show("config");
      return;
    }
    try {
      sb = window.supabase.createClient(url, key);
    } catch (e) {
      show("config");
      return;
    }
    bindAuthForms();
    bindDashboard();

    sb.auth.onAuthStateChange(function (event, session) {
      // Never await Supabase calls inside this callback; defer instead.
      setTimeout(function () { onAuth(event, session); }, 0);
    });
    sb.auth.getSession().then(function (res) {
      if (state.recovering) return; // PASSWORD_RECOVERY event will show the form
      var session = res && res.data ? res.data.session : null;
      route(session);
    }).catch(function () { route(null); });
  }

  function onAuth(event, session) {
    if (event === "PASSWORD_RECOVERY") {
      state.recovering = true;
      state.user = session ? session.user : state.user;
      showAuth("newpass");
      return;
    }
    if (state.recovering) return;
    if (event === "SIGNED_OUT") { route(null); return; }
    if (event === "SIGNED_IN" || event === "USER_UPDATED") route(session);
  }

  var routing = false;
  function route(session) {
    var user = session ? session.user : null;
    if (!user) {
      state.user = null; state.admin = null; state.dashUser = null; state.dirty = {};
      if (state.screen !== "auth") showAuth("signin");
      return;
    }
    // Already showing the dashboard for this user (e.g. token refresh): keep unsaved edits.
    if (state.screen === "dash" && state.dashUser === user.id) return;
    if (routing) return;
    routing = true;
    state.user = user;
    loadOwnAdmin().then(function (row) {
      routing = false;
      state.admin = row;
      if (!row || !row.approved) {
        $("#pending-email").textContent = user.email || "";
        setStatus($("#pending-status"), null, "");
        show("pending");
      } else {
        openDashboard();
      }
    }).catch(function (err) {
      routing = false;
      showAuth("signin");
      setStatus($("#form-signin .form-status"), "err", friendly(err));
    });
  }

  function loadOwnAdmin() {
    return sb.from("admins").select("*").eq("user_id", state.user.id).maybeSingle().then(function (res) {
      if (res.error) throw res.error;
      return res.data || null;
    });
  }

  /* ---------------------------------------------------------------- auth screens */
  function showAuth(which) {
    show("auth");
    ["signin", "signup", "forgot", "newpass"].forEach(function (f) {
      var form = $("#form-" + f);
      form.hidden = f !== which;
    });
    var first = $("#form-" + which + " input");
    if (first) setTimeout(function () { first.focus(); }, 0);
  }

  function bindAuthForms() {
    // "Show / Hide" button inside every password box; it appears once something is typed
    $$('#screen-auth input[type="password"]').forEach(function (input) {
      var wrap = el("div", { class: "adm-pw-wrap" });
      input.parentNode.insertBefore(wrap, input);
      wrap.appendChild(input);
      var btn = el("button", { type: "button", class: "adm-pw-toggle", "aria-controls": input.id, "aria-pressed": "false",
        "aria-label": "Show password", hidden: true }, "Show");
      wrap.appendChild(btn);
      function sync() { btn.hidden = !input.value; if (!input.value) hide(); }
      function hide() { input.type = "password"; btn.textContent = "Show"; btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", "Show password"); }
      btn.addEventListener("click", function () {
        if (input.type === "password") { input.type = "text"; btn.textContent = "Hide"; btn.setAttribute("aria-pressed", "true"); btn.setAttribute("aria-label", "Hide password"); }
        else hide();
        input.focus();
      });
      input.addEventListener("input", sync);
      if (input.form) input.form.addEventListener("submit", hide);
    });
    $$("[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () {
        $$("#screen-auth .form-status").forEach(function (s) { setStatus(s, null, ""); });
        showAuth(b.dataset.goto);
      });
    });

    $("#form-signin").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.currentTarget, st = $(".form-status", f), btn = $("button[type=submit]", f);
      var email = f.email.value.trim(), password = f.password.value;
      if (!isEmail(email)) { setStatus(st, "err", "Please enter a valid email address."); f.email.focus(); return; }
      if (!password) { setStatus(st, "err", "Please enter your password."); f.password.focus(); return; }
      setStatus(st, null, "");
      busy(btn, true, "Signing in…");
      sb.auth.signInWithPassword({ email: email, password: password }).then(function (res) {
        busy(btn, false);
        if (res.error) { setStatus(st, "err", friendly(res.error)); return; }
        f.password.value = "";
        route(res.data.session);
      }).catch(function (err) { busy(btn, false); setStatus(st, "err", friendly(err)); });
    });

    $("#form-signup").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.currentTarget, st = $(".form-status", f), btn = $("button[type=submit]", f);
      var name = f.full_name.value.trim(), email = f.email.value.trim(), p1 = f.password.value, p2 = f.password2.value;
      if (!name) { setStatus(st, "err", "Please enter your full name."); f.full_name.focus(); return; }
      if (!isEmail(email)) { setStatus(st, "err", "Please enter a valid email address."); f.email.focus(); return; }
      if (p1.length < 10) { setStatus(st, "err", "Password must be at least 10 characters."); f.password.focus(); return; }
      if (p1 !== p2) { setStatus(st, "err", "The two passwords don't match."); f.password2.focus(); return; }
      setStatus(st, null, "");
      busy(btn, true, "Creating account…");
      sb.auth.signUp({
        email: email, password: p1,
        options: { data: { full_name: name }, emailRedirectTo: location.origin + location.pathname }
      }).then(function (res) {
        busy(btn, false);
        if (res.error) { setStatus(st, "err", friendly(res.error)); return; }
        f.password.value = ""; f.password2.value = "";
        if (res.data && res.data.session) { route(res.data.session); return; }
        setStatus(st, "ok", "Check your email to confirm your account. After you confirm, sign in here. The site owner must also approve your account before you can make changes.");
      }).catch(function (err) { busy(btn, false); setStatus(st, "err", friendly(err)); });
    });

    $("#form-forgot").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.currentTarget, st = $(".form-status", f), btn = $("button[type=submit]", f);
      var email = f.email.value.trim();
      if (!isEmail(email)) { setStatus(st, "err", "Please enter a valid email address."); f.email.focus(); return; }
      busy(btn, true, "Sending…");
      sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(function (res) {
        busy(btn, false);
        if (res.error) { setStatus(st, "err", friendly(res.error)); return; }
        setStatus(st, "ok", "If an account exists for that email, a reset link is on its way. Open it on this device to set a new password.");
      }).catch(function (err) { busy(btn, false); setStatus(st, "err", friendly(err)); });
    });

    $("#form-newpass").addEventListener("submit", function (e) {
      e.preventDefault();
      var f = e.currentTarget, st = $(".form-status", f), btn = $("button[type=submit]", f);
      var p1 = f.password.value, p2 = f.password2.value;
      if (p1.length < 10) { setStatus(st, "err", "Password must be at least 10 characters."); f.password.focus(); return; }
      if (p1 !== p2) { setStatus(st, "err", "The two passwords don't match."); f.password2.focus(); return; }
      busy(btn, true);
      sb.auth.updateUser({ password: p1 }).then(function (res) {
        busy(btn, false);
        if (res.error) { setStatus(st, "err", friendly(res.error)); return; }
        f.password.value = ""; f.password2.value = "";
        state.recovering = false;
        try { history.replaceState(null, "", location.pathname); } catch (x) { /* ignore */ }
        toast("Your new password is saved.");
        sb.auth.getSession().then(function (r) { route(r.data ? r.data.session : null); });
      }).catch(function (err) { busy(btn, false); setStatus(st, "err", friendly(err)); });
    });

    function signOut() {
      if (state.screen === "dash" && anyDirty() &&
        !window.confirm("You have unsaved changes. Sign out without saving them?")) return;
      state.dirty = {};
      sb.auth.signOut().then(function () { route(null); }).catch(function () { route(null); });
    }
    $("#btn-signout").addEventListener("click", signOut);
    $("#btn-signout-pending").addEventListener("click", signOut);
    $("#btn-recheck").addEventListener("click", function () {
      var st = $("#pending-status");
      loadOwnAdmin().then(function (row) {
        state.admin = row;
        if (row && row.approved) openDashboard();
        else setStatus(st, "info", "Still waiting for approval. Ask the site owner to approve your account.");
      }).catch(function (err) { setStatus(st, "err", friendly(err)); });
    });
  }

  /* ---------------------------------------------------------------- dashboard shell */
  var TABS = ["requests", "figures", "posts", "home", "pagetext", "blocks", "menus", "office", "about", "theme", "admins", "history"];
  var loaders = {};
  function bindDashboard() {
    var be = $("#bar-edit"); if (be) be.setAttribute("href", siteRoot() + "?edit=1");
    tagHeadings();
    bindRename();
    $$(".adm-nav [data-tab]").forEach(function (b) {
      b.addEventListener("click", function () { selectTab(b.dataset.tab, true); });
    });
    bindFigures();
    bindPosts();
    bindPageText();
    bindHome();
    bindBlocks();
    bindOfficePhoto();
    bindMenus();
    bindSimpleForm("office", "#form-office", "of-");
    bindSimpleForm("about", "#form-about", "ab-");
    bindTheme();
    $("#btn-admins-refresh").addEventListener("click", function () { loadAdmins(); });
    $("#btn-history-refresh").addEventListener("click", function () { loadHistory(); });
  }

  function selectTab(tab, focus) {
    if (TABS.indexOf(tab) === -1) tab = "figures";
    $$(".adm-nav [data-tab]").forEach(function (b) {
      if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    TABS.forEach(function (t) { $("#panel-" + t).hidden = t !== tab; });
    try { history.replaceState(null, "", "#" + tab); } catch (x) { /* ignore */ }
    if (tab === "requests") loadRequests();
    if (tab === "admins") loadAdmins();
    if (tab === "history") loadHistory();
    if (tab === "posts" && $("#post-form").hidden) loadPosts();
    if (tab === "pagetext") ensurePageText();
    if (tab === "home") ensureHome();
    if (tab === "blocks") ensureBlocks();
    if (tab === "menus") ensureMenus();
    if (focus) { var h = $("#panel-" + tab + " h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus(); } }
  }

  function openDashboard() {
    state.dashUser = state.user.id;
    state.dirty = {};
    show("dash");
    var initial = (location.hash || "").replace("#", "");
    selectTab(TABS.indexOf(initial) !== -1 ? initial : "figures", false);
    loadContent();
    refreshRequestBadge();
  }

  function loadContent(onlyKey) {
    var q = sb.from("site_content").select("*");
    if (onlyKey) q = q.eq("key", onlyKey);
    return q.then(function (res) {
      if (res.error) { toast("Couldn't load website content: " + friendly(res.error), true); return; }
      (res.data || []).forEach(function (row) {
        state.content[row.key] = row.data || {};
        state.contentTime[row.key] = row.updated_at;
      });
      if (!onlyKey || onlyKey === figKey) initFigures();
      if (!onlyKey || onlyKey === "office") fillSimpleForm("office");
      if (!onlyKey || onlyKey === "about") fillSimpleForm("about");
      if (!onlyKey || onlyKey === "theme") initTheme();
      if ((!onlyKey || onlyKey === "page_text") && pt.loaded && !state.dirty.pagetext) loadPtValues();
      if ((!onlyKey || onlyKey === "home") && homeState.loaded && !state.dirty.home) initHome();
      if ((!onlyKey || onlyKey === "page_blocks" || onlyKey === "page_sections") && bl.loaded && !state.dirty.blocks) initBlocks();
      if (!onlyKey || onlyKey === "admin_menu") applyAdminMenu();
      if ((!onlyKey || onlyKey === "nav") && mn.loaded && !state.dirty.nav) initNav();
      if ((!onlyKey || onlyKey === "admin_menu") && mn.loaded && !state.dirty.adminmenu) initAdminMenuEditor();
    }).catch(function (err) { toast("Couldn't load website content: " + friendly(err), true); });
  }

  // Save one site_content key. Returns a promise resolving to true/false.
  function saveContent(key, data) {
    return sb.from("site_content").update({ data: data }).eq("key", key).select().then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw NO_ROWS;
      var row = res.data[0];
      state.content[key] = row.data;
      state.contentTime[key] = row.updated_at;
      return row;
    });
  }
  function savedMeta(node, key) {
    if (!node) return;
    var t = state.contentTime[key];
    node.textContent = t ? "Last saved " + fmtDateTime(t) : "";
  }

  /* ---------------------------------------------------------------- 1. tax figures */
  var fig = null;
  var figKey = "tax_figures"; // which table document the editor is showing: "tax_figures" or "deadlines"
  var FIG_LABEL = { tax_figures: "Tax figures", deadlines: "Filing deadlines" };
  function normalizeFigures(d) {
    d = clone(d) || {};
    var out = {
      lastUpdated: typeof d.lastUpdated === "string" ? d.lastUpdated : "",
      years: Array.isArray(d.years) ? d.years.map(function (y) { return { label: String((y && y.label) || ""), sub: String((y && y.sub) || "") }; }) : [],
      sections: Array.isArray(d.sections) ? d.sections : [],
      sources: Array.isArray(d.sources) ? d.sources.map(function (s) { return { name: String((s && s.name) || ""), url: String((s && s.url) || "") }; }) : []
    };
    var n = out.years.length + 1;
    out.sections = out.sections.map(function (s) {
      var rows = Array.isArray(s && s.rows) ? s.rows : [];
      return {
        title: String((s && s.title) || ""),
        rows: rows.map(function (r) {
          r = Array.isArray(r) ? r.map(function (c) { return c === null || c === undefined ? "" : String(c); }) : [];
          while (r.length < n) r.push("");
          return r.slice(0, n);
        })
      };
    });
    Object.keys(d).forEach(function (k) { if (!(k in out)) out[k] = d[k]; }); // keep unknown keys
    return out;
  }
  function initFigures() {
    if (state.dirty.figures) return;
    fig = normalizeFigures(state.content[figKey]);
    renderFigures();
    setDirty("figures", false);
    savedMeta($("#meta-figures"), figKey);
    var sb2 = $("#save-figures"); if (sb2) sb2.textContent = "Save " + FIG_LABEL[figKey].toLowerCase();
  }
  function setDirty(panel, on) {
    state.dirty[panel] = !!on;
    var btn = panel === "figures" ? $("#save-figures") : panel === "post" ? null : $("#form-" + panel + " button[type=submit]");
    if (btn && btn.getAttribute("aria-busy") !== "true") btn.disabled = !on;
    var navBtn = $('.adm-nav [data-tab="' + (panel === "post" ? "posts" : (panel === "nav" || panel === "adminmenu") ? "menus" : panel) + '"]');
    if (navBtn) {
      navBtn.classList.toggle("is-dirty", !!on);
      var sr = $(".adm-sr-dirty", navBtn);
      if (on && !sr) navBtn.appendChild(el("span", { class: "visually-hidden adm-sr-dirty", text: " (unsaved changes)" }));
      if (!on && sr) sr.remove();
    }
  }
  function figChanged() { setDirty("figures", true); }

  function iconBtn(label, symbol, onclick, opts) {
    opts = opts || {};
    return el("button", { type: "button", class: "adm-icon-btn" + (opts.danger ? " is-danger" : ""), "aria-label": label, title: label,
      disabled: opts.disabled, onclick: onclick, dataset: opts.focusKey ? { focus: opts.focusKey } : undefined }, symbol);
  }
  function textInput(value, label, oninput, extra) {
    extra = extra || {};
    return el("input", { type: extra.type || "text", class: "adm-input" + (extra.cls ? " " + extra.cls : ""), value: value,
      "aria-label": label, maxlength: extra.maxlength || 300, placeholder: extra.placeholder, spellcheck: extra.spellcheck,
      oninput: function (e) { oninput(e.target.value); figChanged(); } });
  }
  function rerender(focusKey) {
    renderFigures();
    figChanged();
    if (focusKey) {
      var t = document.querySelector('[data-focus="' + focusKey + '"]');
      if (t && !t.disabled) t.focus();
      else { var h = $("#h-figures"); h.setAttribute("tabindex", "-1"); h.focus(); }
    }
  }
  function move(arr, i, d) { var j = i + d; if (j < 0 || j >= arr.length) return; var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }

  function renderFigures() {
    var root = $("#figures-editor");
    clear(root);
    if (!fig) { root.appendChild(el("p", { class: "muted", text: "Loading…" })); return; }

    // Last updated
    var dateIn = el("input", { type: "date", id: "fg-date", value: fig.lastUpdated,
      oninput: function (e) { fig.lastUpdated = e.target.value; figChanged(); } });
    root.appendChild(el("div", { class: "adm-card-form adm-row-card" },
      el("div", { class: "field adm-inline-field" },
        el("label", { for: "fg-date", text: "\u201cLast updated\u201d date shown on the page" }),
        el("div", { class: "adm-inline" }, dateIn,
          el("button", { type: "button", class: "btn btn-sm btn-outline", onclick: function () {
            fig.lastUpdated = todayISO(); dateIn.value = fig.lastUpdated; figChanged();
          } }, "Set to today")))));

    // Year columns
    var yearsBox = el("div", { class: "adm-card-form" },
      el("h2", { class: "adm-h2", text: figKey === "deadlines" ? "Columns" : "Year columns" }),
      el("p", { class: "muted adm-small", text: figKey === "deadlines" ? "Example: \u201cDue date\u201d with second line \u201cTax year 2026 \u00b7 Tax season 2027\u201d. Write each date in full, e.g. \u201cThursday, April 15, 2027\u201d." : "Label example: \u201cFor tax year 2026\u201d. Second line example: \u201cTax season 2027\u201d." }));
    var yl = el("ol", { class: "adm-years" });
    fig.years.forEach(function (y, i) {
      yl.appendChild(el("li", { class: "adm-year" },
        el("span", { class: "adm-year-num", text: "Column " + (i + 1) }),
        textInput(y.label, "Column " + (i + 1) + " label", function (v) {
          y.label = v; $$('[data-colhead="' + i + '"]').forEach(function (th) { th.textContent = v || "Column " + (i + 1); });
        }, { placeholder: "For tax year 2026" }),
        textInput(y.sub, "Column " + (i + 1) + " second line", function (v) { y.sub = v; }, { placeholder: "Tax season 2027" }),
        el("button", { type: "button", class: "btn btn-sm adm-btn-danger", dataset: { focus: "rmcol-" + i },
          onclick: function () {
            if (fig.years.length <= 1) { toast("Keep at least one year column.", true); return; }
            if (!window.confirm("Remove the column \u201c" + (y.label || "Column " + (i + 1)) + "\u201d and all its values from every table?")) return;
            fig.years.splice(i, 1);
            fig.sections.forEach(function (s) { s.rows.forEach(function (r) { r.splice(i + 1, 1); }); });
            rerender("addcol");
          } }, "Remove column")));
    });
    yearsBox.appendChild(yl);
    yearsBox.appendChild(el("button", { type: "button", class: "btn btn-sm btn-outline", dataset: { focus: "addcol" }, onclick: function () {
      fig.years.push({ label: "", sub: "" });
      fig.sections.forEach(function (s) { s.rows.forEach(function (r) { r.push(""); }); });
      rerender();
      var ins = $$(".adm-year input"); if (ins.length >= 2) ins[ins.length - 2].focus();
    } }, "+ Add year column"));
    root.appendChild(yearsBox);

    // Sections
    root.appendChild(el("h2", { class: "adm-h2 adm-sections-h", text: "Tables" }));
    fig.sections.forEach(function (sec, si) {
      var card = el("section", { class: "adm-card-form adm-section", "aria-label": "Table " + (si + 1) + ": " + (sec.title || "untitled") });
      var head = el("div", { class: "adm-section-head" },
        el("div", { class: "field adm-grow" },
          el("label", { for: "sec-title-" + si, text: "Table " + (si + 1) + " title" }),
          el("input", { id: "sec-title-" + si, type: "text", value: sec.title, maxlength: 200, class: "adm-input",
            oninput: function (e) { sec.title = e.target.value; figChanged(); } })),
        el("div", { class: "adm-section-actions" },
          iconBtn("Move table " + (si + 1) + " up", "\u2191", function () { move(fig.sections, si, -1); rerender("secup-" + (si - 1)); }, { disabled: si === 0, focusKey: "secup-" + si }),
          iconBtn("Move table " + (si + 1) + " down", "\u2193", function () { move(fig.sections, si, 1); rerender("secdown-" + (si + 1)); }, { disabled: si === fig.sections.length - 1, focusKey: "secdown-" + si }),
          el("button", { type: "button", class: "btn btn-sm adm-btn-danger", onclick: function () {
            if (!window.confirm("Delete the table \u201c" + (sec.title || "Table " + (si + 1)) + "\u201d and all its rows?")) return;
            fig.sections.splice(si, 1); rerender("addsec");
          } }, "Delete table")));
      card.appendChild(head);

      var table = el("table", { class: "adm-grid" });
      var htr = el("tr", null, el("th", { scope: "col", text: "Item" }));
      fig.years.forEach(function (y, yi) { htr.appendChild(el("th", { scope: "col", "data-colhead": yi, text: y.label || "Column " + (yi + 1) })); });
      htr.appendChild(el("th", { scope: "col", class: "adm-grid-actions-h" }, el("span", { class: "visually-hidden", text: "Row actions" })));
      table.appendChild(el("thead", null, htr));
      var tb = el("tbody");
      sec.rows.forEach(function (row, ri) {
        var tr = el("tr");
        row.forEach(function (cell, ci) {
          var colName = ci === 0 ? "Item" : (fig.years[ci - 1] && fig.years[ci - 1].label) || "Column " + ci;
          tr.appendChild(el("td", null, el("input", { type: "text", class: "adm-input" + (ci === 0 ? " adm-cell-item" : ""), value: cell, maxlength: 300,
            "aria-label": "Table " + (si + 1) + ", row " + (ri + 1) + ", " + colName, dataset: { focus: "cell-" + si + "-" + ri + "-" + ci },
            oninput: function (e) { row[ci] = e.target.value; figChanged(); } })));
        });
        tr.appendChild(el("td", { class: "adm-grid-actions" },
          iconBtn("Move row " + (ri + 1) + " up", "\u2191", function () { move(sec.rows, ri, -1); rerender("rowup-" + si + "-" + (ri - 1)); }, { disabled: ri === 0, focusKey: "rowup-" + si + "-" + ri }),
          iconBtn("Move row " + (ri + 1) + " down", "\u2193", function () { move(sec.rows, ri, 1); rerender("rowdown-" + si + "-" + (ri + 1)); }, { disabled: ri === sec.rows.length - 1, focusKey: "rowdown-" + si + "-" + ri }),
          iconBtn("Delete row " + (ri + 1) + (row[0] ? " (" + row[0] + ")" : ""), "\u2715", function () {
            sec.rows.splice(ri, 1); rerender("addrow-" + si);
          }, { danger: true })));
        tb.appendChild(tr);
      });
      table.appendChild(tb);
      card.appendChild(el("div", { class: "adm-grid-wrap" }, table));
      if (!sec.rows.length) card.appendChild(el("p", { class: "muted adm-small", text: "This table has no rows yet." }));
      card.appendChild(el("button", { type: "button", class: "btn btn-sm btn-outline", dataset: { focus: "addrow-" + si }, onclick: function () {
        var r = [""]; fig.years.forEach(function () { r.push(""); });
        sec.rows.push(r); rerender("cell-" + si + "-" + (sec.rows.length - 1) + "-0");
      } }, "+ Add row"));
      root.appendChild(card);
    });
    root.appendChild(el("button", { type: "button", class: "btn btn-sm btn-navy adm-add-section", dataset: { focus: "addsec" }, onclick: function () {
      fig.sections.push({ title: "", rows: [] });
      rerender("none");
      var t = $("#sec-title-" + (fig.sections.length - 1)); if (t) t.focus();
    } }, "+ Add table"));

    // Sources
    var srcBox = el("div", { class: "adm-card-form" },
      el("h2", { class: "adm-h2", text: "Sources" }),
      el("p", { class: "muted adm-small", text: "Official links shown under the tables (for example IRS news releases)." }));
    var sl = el("ul", { class: "adm-sources" });
    fig.sources.forEach(function (s, i) {
      sl.appendChild(el("li", { class: "adm-source" },
        textInput(s.name, "Source " + (i + 1) + " name", function (v) { s.name = v; }, { placeholder: "IRS: tax year 2026 adjustments" }),
        textInput(s.url, "Source " + (i + 1) + " link", function (v) { s.url = v; }, { type: "url", placeholder: "https://www.irs.gov/…", maxlength: 600, spellcheck: "false" }),
        iconBtn("Remove source " + (i + 1), "\u2715", function () { fig.sources.splice(i, 1); rerender("addsrc"); }, { danger: true })));
    });
    srcBox.appendChild(sl);
    srcBox.appendChild(el("button", { type: "button", class: "btn btn-sm btn-outline", dataset: { focus: "addsrc" }, onclick: function () {
      fig.sources.push({ name: "", url: "" }); rerender();
      var ins = $$(".adm-source input"); if (ins.length >= 2) ins[ins.length - 2].focus();
    } }, "+ Add source"));
    root.appendChild(srcBox);
  }

  function bindFigures() {
    $$("[data-figkey]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.dataset.figkey;
        if (k === figKey) return;
        if (state.dirty.figures && !window.confirm("You have unsaved changes in " + FIG_LABEL[figKey] + ". Discard them and switch?")) return;
        figKey = k;
        $$("[data-figkey]").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.figkey === figKey)); });
        $("#figures-help").textContent = figKey === "deadlines"
          ? "The deadline tables on the General Information page. Update the dates every year for the new tax season."
          : "The tables on the Tax Laws Update page. Each column is one tax year (for example \u201cFor tax year 2026\u201d / \u201cTax season 2027\u201d).";
        state.dirty.figures = false;
        initFigures();
      });
    });
    $("#save-figures").addEventListener("click", function () {
      var btn = this;
      if (!fig) return;
      if (fig.lastUpdated && !/^\d{4}-\d{2}-\d{2}$/.test(fig.lastUpdated)) { toast("Please pick a valid \u201cLast updated\u201d date.", true); $("#fg-date").focus(); return; }
      if (!fig.years.length) { toast("Add at least one year column.", true); return; }
      var badUrl = fig.sources.filter(function (s) { return s.url && !/^https?:\/\//i.test(s.url.trim()); })[0];
      if (badUrl) { toast("Source links must start with https:// (check \u201c" + (badUrl.name || badUrl.url) + "\u201d).", true); return; }
      var data = clone(fig);
      data.sources = data.sources.filter(function (s) { return s.name.trim() || s.url.trim(); })
        .map(function (s) { return { name: s.name.trim(), url: s.url.trim() }; });
      busy(btn, true);
      var key = figKey;
      saveContent(key, data).then(function () {
        busy(btn, false);
        if (key !== figKey) return;
        fig = normalizeFigures(state.content[key]);
        setDirty("figures", false);
        savedMeta($("#meta-figures"), key);
        toast("Saved \u2713 " + FIG_LABEL[key] + " updated at " + fmtTime(new Date()));
      }).catch(function (err) {
        busy(btn, false); setDirty("figures", true);
        toast("Not saved: " + friendly(err), true);
      });
    });
  }

  /* ---------------------------------------------------------------- page text */
  var pt = { loaded: false, pageId: null, items: [], values: {}, reqId: 0 };
  function siteRoot() { return new URL("../", location.href).href; }
  function normText(t) { return String(t || "").replace(/\s+/g, " ").trim(); }
  function kindOf(node) {
    var host = node.tagName.toLowerCase() === "span" ? node.parentElement : node;
    var t = host ? host.tagName.toLowerCase() : "";
    var where = node.closest(".topbar") ? "Top bar \u00b7 " : node.closest(".main-nav, .drawer-cta") ? "Menu \u00b7 " : node.closest("footer") ? "Footer \u00b7 " : "";
    var k = node.closest(".btn, button") ? "Button" :
      ({ h1: "Main title", h2: "Heading", h3: "Subheading", h4: "Subheading", th: "Column heading", td: "Table cell", li: "List item",
         summary: "Question", label: "Form label", option: "Choice", a: "Link", p: "Paragraph", small: "Small text", strong: "Bold text",
         time: "Date", figcaption: "Caption", caption: "Table caption", dt: "Term", dd: "Description" })[t] || "Text";
    if (node.tagName.toLowerCase() === "span" && k !== "Button") k = "Part of " + k.toLowerCase();
    return where + k;
  }
  function ptPageOptions() {
    var sel = $("#pt-page"); clear(sel);
    sel.appendChild(el("option", { value: "__global", text: "Menu, header & footer (every page)" }));
    (window.MTS_PAGES || []).forEach(function (p) { sel.appendChild(el("option", { value: p.id, text: p.title })); });
  }
  function ensurePageText() {
    if (pt.loaded) return;
    pt.loaded = true;
    ptPageOptions();
    loadPtPage($("#pt-page").value);
  }
  function ptPage(id) {
    var pages = window.MTS_PAGES || [];
    if (id === "__global") return pages[0] || { id: "p/home", file: "index.html" };
    return pages.filter(function (p) { return p.id === id; })[0];
  }
  function loadPtPage(id) {
    var page = ptPage(id), list = $("#pt-list");
    if (!page) { clear(list); list.appendChild(el("p", { class: "form-status is-error", text: "Page list is missing. Please reload." })); return; }
    pt.pageId = id; pt.items = [];
    var my = ++pt.reqId;
    $("#pt-view").setAttribute("href", siteRoot() + page.file.replace(/index\.html$/, ""));
    $("#pt-edit").setAttribute("href", siteRoot() + (id === "__global" ? "" : page.file.replace(/index\.html$/, "")) + "?edit=1");
    clear(list); list.appendChild(el("p", { class: "muted", text: "Loading\u2026" }));
    fetch(siteRoot() + page.file, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.text();
    }).then(function (text) {
      if (my !== pt.reqId) return;
      var doc = new DOMParser().parseFromString(text, "text/html");
      var prefix = id === "__global" ? "g#" : id + "#";
      var items = [], seen = {}, heading = "";
      if (id !== "__global") items.push({ key: id + ":title", kind: "Browser tab title", context: "Shown on the browser tab and in Google results", orig: normText(doc.title).replace(/\s*\|.*$/, "") });
      Array.prototype.forEach.call(doc.body.querySelectorAll("h1, h2, h3, [data-text]"), function (n) {
        if (/^H[1-3]$/.test(n.tagName)) heading = normText(n.textContent);
        var k = n.getAttribute("data-text");
        if (!k || k.indexOf(prefix) !== 0 || seen[k]) return;
        seen[k] = true;
        var blk = n.closest("p, li, h1, h2, h3, h4, h5, h6, dd, dt, td, th, figcaption, blockquote, small, .eyebrow");
        items.push({ key: k, kind: kindOf(n), context: n.closest("header, .topbar, footer, .main-nav") ? "" : heading, orig: normText(n.textContent),
          block: blk ? normText(blk.textContent) : "", node: n });
      });
      // A sentence that holds the years-in-business number is split into pieces around it.
      // Offer it as one paragraph (with {years}) so it can be found and rewritten whole.
      var merged = [], done = {};
      items.forEach(function (it) {
        if (!it.node) { merged.push(it); return; }
        var par = it.node.parentElement;
        if (done[it.key]) return;
        var kids = par ? Array.prototype.slice.call(par.children) : [];
        var hasYears = kids.some(function (c) { return c.getAttribute("data-bind") === "about.years"; });
        var simple = kids.length > 1 && kids.every(function (c) {
          return c.tagName === "SPAN" && ((c.getAttribute("data-text") || "").indexOf(prefix) === 0 || c.getAttribute("data-bind") === "about.years") && !c.children.length;
        });
        if (!hasYears || !simple) { merged.push(it); return; }
        var parts = [], tpl = "";
        Array.prototype.forEach.call(par.childNodes, function (c) {
          if (c.nodeType === 3) { tpl += c.textContent; return; }
          if (c.getAttribute && c.getAttribute("data-bind") === "about.years") { tpl += "{years}"; parts.push({ years: true }); return; }
          var pk = c.getAttribute("data-text"); done[pk] = true; parts.push({ key: pk, orig: c.textContent }); tpl += "\u0000" + pk + "\u0000";
        });
        merged.push({ key: it.key + "@p", kind: "Paragraph", context: it.context, block: it.block, parts: parts, tpl: tpl,
          orig: normText(tpl.replace(/\u0000([^\u0000]+)\u0000/g, function (m, pk) { return parts.filter(function (x) { return x.key === pk; })[0].orig; })) });
      });
      merged.forEach(function (it) { delete it.node; });
      pt.items = merged;
      loadPtValues();
    }).catch(function (err) {
      if (my !== pt.reqId) return;
      clear(list); list.appendChild(el("p", { class: "form-status is-error", text: "Couldn't open that page (" + err.message + "). Check your connection and try again." }));
    });
  }
  function loadPtValues() {
    var saved = state.content.page_text || {};
    pt.values = {};
    pt.items.forEach(function (it) {
      if (typeof saved[it.key] === "string" && saved[it.key].trim()) { pt.values[it.key] = saved[it.key]; return; }
      if (it.tpl) { // show earlier piece-by-piece edits inside the sentence
        pt.values[it.key] = normText(it.tpl.replace(/\u0000([^\u0000]+)\u0000/g, function (m, pk) {
          var o = it.parts.filter(function (x) { return x.key === pk; })[0];
          return typeof saved[pk] === "string" && saved[pk].trim() ? " " + saved[pk].trim() + " " : o.orig;
        }));
        return;
      }
      pt.values[it.key] = it.orig;
    });
    setDirty("pagetext", false);
    savedMeta($("#meta-pagetext"), "page_text");
    renderPt();
  }
  function renderPt() {
    var list = $("#pt-list"); clear(list);
    var q = normText($("#pt-search").value).toLowerCase();
    var shown = 0, changed = 0, lastCtx = null;
    pt.items.forEach(function (it, i) {
      var cur = pt.values[it.key];
      var isChanged = normText(cur) !== it.orig;
      if (isChanged) changed++;
      if (q && !ptMatches(it, cur, q)) return;
      shown++;
      if (it.context && it.context !== lastCtx) { list.appendChild(el("h2", { class: "adm-h2 adm-pt-ctx", text: it.context })); lastCtx = it.context; }
      var id = "pt-" + i;
      var ta = el("textarea", { id: id, class: "adm-input adm-pt-text", maxlength: 2000, rows: Math.min(8, Math.ceil(String(cur).length / 75) + 1) });
      ta.value = cur;
      var reset = el("button", { type: "button", class: "btn btn-sm btn-outline", hidden: !isChanged, onclick: function () {
        pt.values[it.key] = it.orig; ta.value = it.orig; mark(); setDirty("pagetext", true); ta.focus();
      } }, "Reset");
      var row = el("div", { class: "adm-pt-item" + (isChanged ? " is-changed" : "") },
        el("div", { class: "adm-pt-head" }, el("label", { for: id, class: "adm-pt-kind", text: it.kind }), reset),
        ta,
        it.tpl ? el("p", { class: "hint", text: "{years} shows the Years in business number (About Us tab) and updates by itself. You can keep it, move it, or type a number instead." }) : null,
        el("p", { class: "muted adm-small adm-pt-orig", hidden: !isChanged, text: "Original: " + it.orig }));
      function mark() {
        var ch = normText(pt.values[it.key]) !== it.orig;
        row.classList.toggle("is-changed", ch); reset.hidden = !ch; row.querySelector(".adm-pt-orig").hidden = !ch;
        ptCount();
      }
      ta.addEventListener("input", function () { pt.values[it.key] = ta.value; mark(); setDirty("pagetext", true); });
      list.appendChild(row);
    });
    if (!shown) {
      if (!q) list.appendChild(el("p", { class: "muted", text: "This page has no editable text." }));
      else list.appendChild(el("div", { class: "notice adm-pt-nomatch" },
        el("strong", { text: "No text on this page matches \u201c" + $("#pt-search").value.trim() + "\u201d." }),
        el("p", { text: "This box finds text that is on the page now. To replace a sentence, type a few words of the sentence as it reads today (for example \u201cCurrent federal\u201d), then type your new wording in the box that appears and click Save page text." }),
        el("p", null, "Easier: ", el("a", { class: "btn btn-primary btn-sm", href: $("#pt-edit").getAttribute("href"), target: "_blank", rel: "noopener", text: "\u270e Edit on the page" }), " and click the sentence itself.")));
    }
    ptCount();
  }
  // Search matches typed or pasted text, including whole sentences pasted from the website
  function ptMatches(it, cur, q) {
    var yrs = String((state.content.about || {}).years || "18");
    function n(t) { return normText(String(t || "").replace(/\{years\}/g, yrs)).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-"); }
    var qq = n(q), own = n(it.orig) + " " + n(cur);
    var hay = own + " " + n(it.kind) + " " + n(it.context) + " " + n(it.block);
    if (hay.indexOf(qq) !== -1) return true;
    // pasted a whole paragraph that contains this piece
    return n(it.orig).length >= 25 && qq.indexOf(n(it.orig)) !== -1;
  }
  function ptCount() {
    var changed = pt.items.filter(function (it) { return normText(pt.values[it.key]) !== it.orig; }).length;
    $("#pt-count").textContent = pt.items.length + " text items on this page \u00b7 " + changed + " changed from the original";
  }
  function bindPageText() {
    $("#pt-page").addEventListener("change", function () {
      if (state.dirty.pagetext && !window.confirm("You have unsaved text changes on this page. Discard them and open another page?")) {
        this.value = pt.pageId; return;
      }
      $("#pt-search").value = "";
      loadPtPage(this.value);
    });
    $("#pt-search").addEventListener("input", function () { renderPt(); });
    $("#form-pagetext").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("#form-pagetext button[type=submit]");
      var data = clone(state.content.page_text || {}) || {};
      pt.items.forEach(function (it) {
        var v = normText(pt.values[it.key]);
        if (it.tpl) {
          // unchanged from what the website shows now: keep any older piece edits as they are
          var now = normText(it.tpl.replace(/\u0000([^\u0000]+)\u0000/g, function (m, pk) {
            var o = it.parts.filter(function (x) { return x.key === pk; })[0];
            return typeof data[pk] === "string" && data[pk].trim() ? " " + data[pk].trim() + " " : o.orig; }));
          if (!v || v === it.orig) { delete data[it.key]; it.parts.forEach(function (x) { if (x.key) delete data[x.key]; }); }
          else if (v !== now || data[it.key]) data[it.key] = v;
          return;
        }
        if (!v || v === it.orig) delete data[it.key]; else data[it.key] = v;
      });
      busy(btn, true);
      saveContent("page_text", data).then(function () {
        busy(btn, false);
        loadPtValues();
        toast("Saved \u2713 Page text updated at " + fmtTime(new Date()) + ". Refresh the website page to see it.");
      }).catch(function (err) {
        busy(btn, false); setDirty("pagetext", true);
        toast("Not saved: " + friendly(err), true);
      });
    });
  }

  /* ---------------------------------------------------------------- requests */
  var rq = { filter: "new", bound: false };
  var RQ_LABEL = { "new": "New", contacted: "Contacted", done: "Done" };
  function refreshRequestBadge() {
    sb.from("appointment_requests").select("id", { count: "exact", head: true }).eq("status", "new").then(function (res) {
      var b = $("#rq-badge"); if (!b) return;
      var n = res && !res.error ? res.count || 0 : 0;
      b.textContent = n ? n + " new" : ""; b.hidden = !n;
    });
  }
  function fmtWhen(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) + ", " + fmtTime(d);
  }
  function bindRequests() {
    if (rq.bound) return; rq.bound = true;
    $$("[data-rq-filter]").forEach(function (b) {
      b.addEventListener("click", function () {
        rq.filter = b.getAttribute("data-rq-filter");
        $$("[data-rq-filter]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        loadRequests();
      });
    });
    $("#rq-refresh").addEventListener("click", loadRequests);
  }
  function loadRequests() {
    bindRequests();
    var list = $("#rq-list"); clear(list); list.appendChild(el("p", { class: "muted", text: "Loading requests\u2026" }));
    var q = sb.from("appointment_requests").select("*").order("created_at", { ascending: false }).limit(300);
    if (rq.filter !== "all") q = q.eq("status", rq.filter);
    q.then(function (res) {
      clear(list);
      if (res.error) { list.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load requests: " + friendly(res.error) })); return; }
      var rows = res.data || [];
      if (!rows.length) { list.appendChild(el("p", { class: "muted", text: rq.filter === "new" ? "No new requests. New requests from the website form appear here." : "Nothing here yet." })); return; }
      rows.forEach(function (r) { list.appendChild(requestCard(r)); });
    });
    refreshRequestBadge();
  }
  function setRequestStatus(r, status, btn) {
    var now = new Date().toISOString();
    busy(btn, true);
    sb.from("appointment_requests").update({ status: status, handled_at: status === "new" ? null : now, updated_at: now }).eq("id", r.id).select("id").then(function (res) {
      busy(btn, false);
      if (res.error || !res.data || !res.data.length) { toast("Not saved: " + friendly(res.error || { message: "permission" }), true); return; }
      toast("Saved \u2713 Marked as " + RQ_LABEL[status].toLowerCase() + ".");
      loadRequests();
    });
  }
  function requestCard(r) {
    var notes = el("textarea", { rows: 2, maxlength: 3000, "aria-label": "Notes for request from " + r.name, placeholder: "Your notes (only admins see these)" });
    notes.value = r.notes || "";
    var saveNotes = el("button", { type: "button", class: "btn btn-sm btn-outline", onclick: function () {
      busy(saveNotes, true);
      sb.from("appointment_requests").update({ notes: notes.value.trim().slice(0, 3000), updated_at: new Date().toISOString() }).eq("id", r.id).select("id").then(function (res) {
        busy(saveNotes, false);
        if (res.error || !res.data || !res.data.length) toast("Notes not saved: " + friendly(res.error || { message: "permission" }), true);
        else toast("Saved \u2713 Notes updated.");
      });
    } }, "Save notes");
    function act(label, status, cls) { var b = el("button", { type: "button", class: "btn btn-sm " + (cls || "btn-primary") }, label); b.addEventListener("click", function () { setRequestStatus(r, status, b); }); return b; }
    var del = el("button", { type: "button", class: "btn btn-sm adm-btn-danger", onclick: function () {
      if (!window.confirm("Delete the request from " + r.name + "? This can't be undone.")) return;
      sb.from("appointment_requests").delete().eq("id", r.id).select("id").then(function (res) {
        if (res.error || !res.data || !res.data.length) { toast("Not deleted: " + friendly(res.error || { message: "permission" }), true); return; }
        toast("Deleted."); loadRequests();
      });
    } }, "Delete");
    function row(k, v) { return el("div", { class: "adm-rq-row" }, el("dt", { text: k }), el("dd", null, v)); }
    var tel = r.phone ? el("a", { href: "tel:" + String(r.phone).replace(/[^\d+]/g, ""), text: r.phone }) : "\u2014";
    var mail = r.email ? el("a", { href: "mailto:" + encodeURIComponent(r.email).replace(/%40/g, "@") + "?subject=" + encodeURIComponent("Your appointment request with Master Tax Service"), text: r.email }) : "\u2014";
    var actions = el("div", { class: "btn-row adm-rq-actions" });
    if (r.status !== "contacted") actions.appendChild(act("Mark contacted", "contacted"));
    if (r.status !== "done") actions.appendChild(act("Mark done", "done", r.status === "contacted" ? "btn-primary" : "btn-navy"));
    if (r.status !== "new") actions.appendChild(act("Move back to New", "new", "btn-outline"));
    actions.appendChild(del);
    return el("article", { class: "adm-card-form adm-rq-card is-" + r.status, "aria-label": "Request from " + r.name },
      el("div", { class: "adm-section-head" },
        el("h2", { class: "adm-h3", text: r.name }),
        el("span", { class: "adm-rq-status is-" + r.status, text: RQ_LABEL[r.status] || r.status })),
      el("p", { class: "muted adm-small", text: "Received " + fmtWhen(r.created_at) + (r.handled_at ? " \u00b7 updated " + fmtWhen(r.handled_at) : "") + " \u00b7 " + (r.email_sent ? "Emailed to office \u2713" : "Not emailed (email sending not set up yet)") }),
      el("dl", { class: "adm-rq-details" },
        row("Phone", tel), row("Email", mail), row("Service", r.service || "\u2014"),
        row("Contact by", r.contact_method || "\u2014"), row("Preferred time", r.preferred_time || "No preference")),
      el("p", { class: "adm-rq-msg", text: r.message }),
      el("div", { class: "field" }, notes), saveNotes,
      actions);
  }

  /* ---------------------------------------------------------------- shared image upload */
  // Resizes large photos in the browser (max 2000 px, JPEG) so uploads stay under the 5 MB limit.
  function prepareImage(file) {
    return new Promise(function (resolve, reject) {
      var ok = ["image/png", "image/jpeg", "image/webp"];
      if (ok.indexOf(file.type) === -1) { reject(new Error("Please choose a JPG, PNG or WebP image.")); return; }
      if (file.size <= 1.5 * 1024 * 1024) { resolve(file); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (blob) {
          if (!blob) { reject(new Error("Couldn't prepare that image.")); return; }
          if (blob.size > 5 * 1024 * 1024) { reject(new Error("That image is still larger than 5 MB after resizing. Please choose a smaller one.")); return; }
          resolve(new File([blob], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("That file couldn't be read as an image.")); };
      img.src = url;
    });
  }
  function uploadImage(file, folder) {
    return prepareImage(file).then(function (f) {
      var safe = f.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "image.jpg";
      var path = folder + "/" + Date.now() + "-" + safe;
      return sb.storage.from("site-assets").upload(path, f, { contentType: f.type, cacheControl: "3600", upsert: false }).then(function (res) {
        if (res.error) throw res.error;
        var pub = sb.storage.from("site-assets").getPublicUrl(res.data && res.data.path ? res.data.path : path);
        var u = pub && pub.data ? pub.data.publicUrl : "";
        if (!u) throw new Error("The upload worked but no public link came back.");
        return u;
      });
    });
  }
  function isHttps(u) { return /^https:\/\//i.test(String(u || "")); }

  /* ---------------------------------------------------------------- office photo */
  function officePhotoPreview() {
    var u = $("#hm-photo_url").value, img = $("#hm-photo-img");
    if (isHttps(u)) { img.src = u; img.hidden = false; $("#hm-photo-none").hidden = true; }
    else { img.removeAttribute("src"); img.hidden = true; $("#hm-photo-none").hidden = false; }
  }
  function bindOfficePhoto() {
    $("#hm-photo-file").addEventListener("change", function () {
      var inp = this, file = inp.files && inp.files[0], st = $("#hm-photo-status");
      if (!file) return;
      setStatus(st, "info", "Uploading\u2026"); inp.disabled = true;
      uploadImage(file, "office").then(function (u) {
        inp.disabled = false; inp.value = "";
        $("#hm-photo_url").value = u; officePhotoPreview(); setDirty("home", true);
        setStatus(st, "ok", "Uploaded. Click \u201cSave home page\u201d to show it on the website.");
      }).catch(function (err) { inp.disabled = false; inp.value = ""; setStatus(st, "err", "Upload failed: " + friendly(err)); });
    });
    $("#hm-photo-remove").addEventListener("click", function () {
      $("#hm-photo_url").value = ""; officePhotoPreview(); setDirty("home", true);
      setStatus($("#hm-photo-status"), "info", "The photo will be removed from the website after you click Save.");
    });
  }

  /* ---------------------------------------------------------------- home page list */
  var homeState = { loaded: false, why: [] };
  function ensureHome() {
    if (homeState.loaded) return;
    homeState.loaded = true;
    initHome();
  }
  function fillHomePhoto() {
    var d = state.content.home || {}, o = state.content.office || {};
    var has = Object.prototype.hasOwnProperty.call(d, "photo_url");
    $("#hm-photo_url").value = (has ? d.photo_url : o.photo_url) || "";
    $("#hm-photo_alt").value = (has ? d.photo_alt : o.photo_alt) || "";
    $("#hm-photo_caption").value = (has ? d.photo_caption : o.photo_caption) || "";
    officePhotoPreview();
  }
  function initHome() {
    fillHomePhoto();
    var d = state.content.home || {};
    if (Array.isArray(d.why) && d.why.length) { homeState.why = d.why.map(String); renderHome(); setDirty("home", false); savedMeta($("#meta-home"), "home"); return; }
    // Nothing saved yet: start from the list currently on the home page
    fetch(siteRoot() + "index.html", { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, "text/html");
      homeState.why = Array.prototype.map.call(doc.querySelectorAll('[data-list="home.why"] li'), function (li) {
        li.querySelectorAll('[data-bind="about.years"]').forEach(function (n) { n.textContent = "{years}"; });
        return normText(li.textContent);
      });
      renderHome(); setDirty("home", false); savedMeta($("#meta-home"), "home");
    }).catch(function () { homeState.why = []; renderHome(); });
  }
  function renderHome(focusIndex) {
    var ol = $("#home-why"); clear(ol);
    homeState.why.forEach(function (t, i) {
      var inp = el("input", { type: "text", class: "adm-input", value: t, maxlength: 200, "aria-label": "Point " + (i + 1),
        oninput: function (e) { homeState.why[i] = e.target.value; setDirty("home", true); } });
      ol.appendChild(el("li", { class: "adm-list-row" }, inp,
        iconBtn("Move point " + (i + 1) + " up", "\u2191", function () { move(homeState.why, i, -1); renderHome(i - 1); setDirty("home", true); }, { disabled: i === 0 }),
        iconBtn("Move point " + (i + 1) + " down", "\u2193", function () { move(homeState.why, i, 1); renderHome(i + 1); setDirty("home", true); }, { disabled: i === homeState.why.length - 1 }),
        iconBtn("Delete point " + (i + 1), "\u2715", function () { homeState.why.splice(i, 1); renderHome(); setDirty("home", true); }, { danger: true })));
      if (focusIndex === i) setTimeout(function () { inp.focus(); }, 0);
    });
    if (!homeState.why.length) ol.appendChild(el("li", { class: "muted adm-small", text: "No points yet. Add at least one." }));
  }
  function bindHome() {
    $("#home-why-add").addEventListener("click", function () { homeState.why.push(""); renderHome(homeState.why.length - 1); setDirty("home", true); });
    ["#hm-photo_alt", "#hm-photo_caption"].forEach(function (id) { $(id).addEventListener("input", function () { setDirty("home", true); }); });
    $("#form-home").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("#form-home button[type=submit]");
      var why = homeState.why.map(function (t) { return normText(t); }).filter(Boolean);
      if (!why.length) { toast("Add at least one point before saving.", true); return; }
      var data = clone(state.content.home || {}) || {}; data.why = why;
      var pu = $("#hm-photo_url").value.trim();
      data.photo_url = isHttps(pu) ? pu : "";
      data.photo_alt = normText($("#hm-photo_alt").value);
      data.photo_caption = normText($("#hm-photo_caption").value);
      busy(btn, true);
      saveContent("home", data).then(function () {
        busy(btn, false); homeState.why = why.slice(); renderHome(); setDirty("home", false); savedMeta($("#meta-home"), "home");
        toast("Saved \u2713 Home page updated at " + fmtTime(new Date()));
      }).catch(function (err) { busy(btn, false); setDirty("home", true); toast("Not saved: " + friendly(err), true); });
    });
  }

  /* ---------------------------------------------------------------- page additions */
  var bl = { loaded: false, pageId: "p/home", all: {}, hidden: {}, secs: {} };
  // Read the sections of a page (in order) so the owner can hide them or place additions after them
  function loadSections(pid) {
    if (bl.secs[pid]) return Promise.resolve(bl.secs[pid]);
    var pg = (window.MTS_PAGES || []).filter(function (p) { return p.id === pid; })[0];
    if (!pg) return Promise.resolve([]);
    return fetch(siteRoot() + pg.file, { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, "text/html"), over = state.content.page_text || {};
      var main = doc.querySelector("main"); if (!main) return [];
      var secs = Array.prototype.filter.call(main.children, function (n) { return n.tagName === "SECTION"; });
      var list = secs.map(function (sec, i) {
        var key = sec.id || ("n" + i);
        function txtOf(n) {
          if (!n) return "";
          var c = n.cloneNode(true);
          [c].concat(Array.prototype.slice.call(c.querySelectorAll("[data-text]"))).forEach(function (x) {
            var k = x.getAttribute("data-text"); if (k && typeof over[k] === "string") x.textContent = over[k];
          });
          return normText(c.textContent);
        }
        var h = sec.querySelector("h1, h2"), eb = sec.querySelector(".eyebrow");
        var title = txtOf(h) || txtOf(eb) || normText((sec.querySelector("p, li, strong") || {}).textContent || "").slice(0, 70) || "Section " + (i + 1);
        var kind = sec.classList.contains("hero") || sec.classList.contains("page-hero") ? "Page title / banner" : sec.querySelector(".cta-band") ? "Call-to-action" : "";
        return { key: key, title: title, kind: kind };
      });
      bl.secs[pid] = list; return list;
    }).catch(function () { return []; });
  }
  function curHidden() { if (!Array.isArray(bl.hidden[bl.pageId])) bl.hidden[bl.pageId] = []; return bl.hidden[bl.pageId]; }
  function renderSections() {
    var box = $("#bl-sections"); clear(box);
    var list = bl.secs[bl.pageId] || [], hid = curHidden(), p = (window.MTS_PAGES || []).filter(function (x) { return x.id === bl.pageId; })[0];
    var openP = $("#bl-open"); clear(openP);
    if (!list.length) { box.appendChild(el("li", { class: "muted", text: "Loading sections\u2026" })); return; }
    list.forEach(function (sec, i) {
      var shown = hid.indexOf(sec.key) === -1;
      var cb = el("input", { type: "checkbox", onchange: function (e) {
        var h = curHidden(), at = h.indexOf(sec.key);
        if (e.target.checked && at !== -1) h.splice(at, 1);
        if (!e.target.checked && at === -1) h.push(sec.key);
        row.classList.toggle("is-hidden-item", !e.target.checked);
        stateLbl.textContent = e.target.checked ? "Shown" : "Hidden";
        setDirty("blocks", true);
      } });
      cb.checked = shown;
      var stateLbl = el("span", { class: "adm-small adm-sec-state", text: shown ? "Shown" : "Hidden" });
      var row = el("li", { class: "adm-sec-row" + (shown ? "" : " is-hidden-item") },
        el("span", { class: "adm-sec-num", text: String(i + 1) }),
        el("div", { class: "adm-sec-main" }, el("strong", { text: sec.title }), sec.kind ? el("span", { class: "muted adm-small", text: " \u00b7 " + sec.kind }) : null),
        el("button", { type: "button", class: "btn btn-sm btn-outline", onclick: function () { openPageTextAt(bl.pageId, sec.title); } }, "Edit wording"),
        el("label", { class: "adm-check adm-sec-toggle" }, cb, stateLbl));
      box.appendChild(row);
    });
    if (p) openP.appendChild(el("a", { class: "btn btn-primary btn-sm", href: siteRoot() + p.file.replace(/index\.html$/, "") + "?edit=1", target: "_blank", rel: "noopener", text: "\u270e Edit wording on the page" }));
    if (p) openP.appendChild(document.createTextNode(" "));
    if (p) openP.appendChild(el("span", null, "Want to see it? ", el("a", { href: siteRoot() + p.file.replace(/index\.html$/, ""), target: "_blank", rel: "noopener", text: "Open this page on the website" }), "."));
  }
  function openPageTextAt(pid, title) {
    selectTab("pagetext", false);
    var go = function () { var sel = $("#pt-page"); if (sel && sel.value !== pid) { sel.value = pid; sel.dispatchEvent(new Event("change")); }
      setTimeout(function () { var q = $("#pt-search"); if (q) { q.value = title.slice(0, 40); q.dispatchEvent(new Event("input")); q.focus(); } }, 700); };
    setTimeout(go, 300);
  }
  function showPage(pid) {
    bl.pageId = pid; renderSections(); renderBlocks();
    loadSections(pid).then(function () { if (bl.pageId === pid) { renderSections(); renderBlocks(); } });
  }
  function ensureBlocks() {
    if (bl.loaded) return;
    bl.loaded = true;
    var sel = $("#bl-page"); clear(sel);
    (window.MTS_PAGES || []).forEach(function (p) { if (p.id !== "p/404") sel.appendChild(el("option", { value: p.id, text: p.title })); });
    bl.pageId = sel.value || "p/home";
    initBlocks();
  }
  function initBlocks() {
    bl.all = clone(state.content.page_blocks || {}) || {};
    var hs = state.content.page_sections || {}; bl.hidden = {};
    Object.keys(hs).forEach(function (pid) { if (hs[pid] && Array.isArray(hs[pid].hidden)) bl.hidden[pid] = hs[pid].hidden.slice(); });
    showPage(bl.pageId); setDirty("blocks", false); savedMeta($("#meta-blocks"), "page_blocks");
  }
  function curBlocks() { if (!Array.isArray(bl.all[bl.pageId])) bl.all[bl.pageId] = []; return bl.all[bl.pageId]; }
  function renderBlocks() {
    var list = $("#bl-list"); clear(list);
    var blocks = curBlocks();
    if (!blocks.length) list.appendChild(el("p", { class: "muted", text: "Nothing added to this page yet. Click \u201c+ Add to this page\u201d to add an image, poster or announcement." }));
    blocks.forEach(function (b, i) {
      function ch() { setDirty("blocks", true); }
      function field(label, input, hint) {
        var id = "bl-" + i + "-" + label.replace(/\W+/g, "").toLowerCase(); input.id = id;
        return el("div", { class: "field" }, el("label", { for: id, text: label }), input, hint ? el("p", { class: "hint", text: hint }) : null);
      }
      function txt(key, max, ph) { return el("input", { type: "text", value: b[key] || "", maxlength: max, placeholder: ph || "", oninput: function (e) { b[key] = e.target.value; ch(); } }); }
      function selBox(key, opts) {
        var s = el("select", { onchange: function (e) { b[key] = e.target.value; ch(); } });
        opts.forEach(function (o) { var op = el("option", { value: o[0], text: o[1] }); if ((b[key] || opts[0][0]) === o[0]) op.selected = true; s.appendChild(op); });
        return s;
      }
      var preview = el("div", { class: "adm-logo-preview adm-photo-preview" });
      function drawPreview() {
        clear(preview);
        if (isHttps(b.image_url)) preview.appendChild(el("img", { src: b.image_url, alt: "Preview" }));
        else preview.appendChild(el("span", { class: "muted adm-small", text: "No image" }));
      }
      drawPreview();
      var st = el("p", { class: "adm-logo-status", role: "status", "aria-live": "polite" });
      var file = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
      file.addEventListener("change", function () {
        var f = file.files && file.files[0]; if (!f) return;
        setStatus(st, "info", "Uploading\u2026"); file.disabled = true;
        uploadImage(f, "pages").then(function (u) { file.disabled = false; file.value = ""; b.image_url = u; drawPreview(); ch(); setStatus(st, "ok", "Uploaded. Click \u201cSave page\u201d to publish."); })
          .catch(function (err) { file.disabled = false; file.value = ""; setStatus(st, "err", "Upload failed: " + friendly(err)); });
      });
      var ta = el("textarea", { rows: 4, maxlength: 3000, oninput: function (e) { b.text = e.target.value; ch(); } }); ta.value = b.text || "";
      var card = el("section", { class: "adm-card-form adm-block-card", "aria-label": "Addition " + (i + 1) },
        el("div", { class: "adm-section-head" }, el("h2", { class: "adm-h2", text: "Addition " + (i + 1) + (b.title ? ": " + b.title : "") }),
          el("div", { class: "adm-section-actions" },
            iconBtn("Move addition " + (i + 1) + " up", "\u2191", function () { move(blocks, i, -1); renderBlocks(); ch(); }, { disabled: i === 0 }),
            iconBtn("Move addition " + (i + 1) + " down", "\u2193", function () { move(blocks, i, 1); renderBlocks(); ch(); }, { disabled: i === blocks.length - 1 }),
            el("button", { type: "button", class: "btn btn-sm adm-btn-danger", onclick: function () {
              if (!window.confirm("Remove this addition from the page?")) return; blocks.splice(i, 1); renderBlocks(); ch(); } }, "Remove"))),
        el("div", { class: "form-row" },
          field("Where on the page", selBox("position", [["top", "Top (under the page title)"], ["bottom", "Bottom (above the final call-to-action)"]].concat(
            (bl.secs[bl.pageId] || []).map(function (sc, k) { return ["after:" + sc.key, "After section " + (k + 1) + ": " + sc.title.slice(0, 50)]; })))),
          field("Background", selBox("background", [["white", "White"], ["tint", "Light tint"]]))),
        field("Title (optional)", txt("title", 200, "e.g. Visit our Herndon office")),
        field("Text (optional)", ta, "Leave a blank line between paragraphs."),
        el("div", { class: "adm-logo-row" }, preview, el("div", null,
          field("Image or poster (optional)", file, "JPG, PNG or WebP. Large photos are resized automatically."), st,
          el("button", { type: "button", class: "btn btn-sm btn-outline", onclick: function () { b.image_url = ""; drawPreview(); ch(); } }, "Remove image"))),
        el("div", { class: "form-row" },
          field("Image description (for screen readers)", txt("image_alt", 200)),
          field("Caption under the image (optional)", txt("caption", 200))),
        el("div", { class: "form-row" },
          field("Image side", selBox("image_side", [["left", "Image on the left"], ["right", "Image on the right"]])),
          el("div")),
        el("div", { class: "form-row" },
          field("Button label (optional)", txt("button_label", 80, "e.g. Book a Consultation")),
          field("Button link", txt("button_url", 500, "/about-us/#appointment or https://\u2026"), "A page on this site (starting with /) or a full https:// address.")));
      list.appendChild(card);
    });
  }
  function bindBlocks() {
    $("#bl-page").addEventListener("change", function () { showPage(this.value); });
    $("#bl-add").addEventListener("click", function () {
      curBlocks().push({ position: "top", background: "white", title: "", text: "", image_url: "", image_alt: "", caption: "", image_side: "left", button_label: "", button_url: "" });
      renderBlocks(); setDirty("blocks", true);
      var cards = $$(".adm-block-card"); if (cards.length) { var t = cards[cards.length - 1].querySelector("input[type=text]"); if (t) t.focus(); }
    });
    $("#form-blocks").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("#form-blocks button[type=submit]");
      var bad = null;
      Object.keys(bl.all).forEach(function (pid) {
        (bl.all[pid] || []).forEach(function (b) {
          var u = String(b.button_url || "").trim();
          if (b.button_label && !(/^https:\/\//i.test(u) || /^\/(?!\/)/.test(u) || /^#/.test(u) || /^(mailto|tel):/i.test(u))) bad = b;
        });
      });
      if (bad) { toast("Button links must start with / (a page on this site) or https:// (check \u201c" + bad.button_label + "\u201d).", true); return; }
      var data = {};
      Object.keys(bl.all).forEach(function (pid) {
        var keep = (bl.all[pid] || []).filter(function (b) { return isHttps(b.image_url) || normText(b.title) || normText(b.text); });
        if (keep.length) data[pid] = keep;
      });
      var secData = {};
      Object.keys(bl.hidden).forEach(function (pid) { if (bl.hidden[pid] && bl.hidden[pid].length) secData[pid] = { hidden: bl.hidden[pid].slice() }; });
      busy(btn, true);
      saveContent("page_sections", secData).then(function () { return saveContent("page_blocks", data); }).then(function () {
        busy(btn, false); initBlocks();
        toast("Saved \u2713 Page changes published at " + fmtTime(new Date()) + ". Refresh the website page to see them.");
      }).catch(function (err) { busy(btn, false); setDirty("blocks", true); toast("Not saved: " + friendly(err), true); });
    });
  }

  /* ---------------------------------------------------------------- menus */
  var mn = { loaded: false, items: [], am: [] };
  var AM_DEFAULT = null; // [{tab, label}] as shipped
  function amDefault() {
    if (!AM_DEFAULT) AM_DEFAULT = $$(".adm-nav [data-tab]").map(function (b) {
      if (!b.dataset.origLabel) b.dataset.origLabel = b.textContent;
      return { tab: b.dataset.tab, label: b.dataset.origLabel };
    });
    return AM_DEFAULT;
  }
  // Apply the saved dashboard menu (names + order) for every admin
  function applyAdminMenu() {
    var def = amDefault(), cfg = state.content.admin_menu || {}, labels = cfg.labels || {};
    var order = Array.isArray(cfg.order) ? cfg.order.filter(function (t) { return TABS.indexOf(t) !== -1; }) : [];
    def.forEach(function (d) { if (order.indexOf(d.tab) === -1) order.push(d.tab); });
    var ul = $(".adm-nav ul") || $(".adm-nav ol");
    order.forEach(function (t) {
      var b = $('.adm-nav [data-tab="' + t + '"]'); if (!b) return;
      var d = def.filter(function (x) { return x.tab === t; })[0];
      var lab = normText(labels[t]); b.textContent = lab || (d ? d.label : b.textContent);
      if (ul && b.parentNode && b.parentNode.parentNode === ul) ul.appendChild(b.parentNode);
    });
    var heads = cfg.headings || {};
    $$("[data-hkey]").forEach(function (h) {
      var k = h.getAttribute("data-hkey"), v = normText(heads[k]);
      var tab = k.indexOf("h-") === 0 ? k.slice(2) : "";
      h.textContent = v || (tab && normText(labels[tab])) || h.getAttribute("data-horig");
    });
  }
  // Give every fixed dashboard heading a stable name so it can be renamed
  function tagHeadings() {
    amDefault();
    $$(".adm-panel").forEach(function (panel) {
      var h1 = panel.querySelector("h1.adm-h1[id^='h-']");
      if (h1) { h1.setAttribute("data-hkey", h1.id); h1.setAttribute("data-horig", normText(h1.textContent)); }
      $$("h2.adm-h2, .adm-fieldset > legend", panel).forEach(function (h, i) {
        if (h.children.length) return;
        h.setAttribute("data-hkey", panel.id + ":" + i); h.setAttribute("data-horig", normText(h.textContent));
      });
    });
  }
  var rn = { on: false };
  function startRename() {
    if (rn.on) return;
    rn.on = true;
    document.body.classList.add("adm-renaming");
    $("#rename-bar").hidden = false; $("#btn-rename").hidden = true;
    $$(".adm-nav [data-tab]").forEach(function (b) {
      var inp = el("input", { type: "text", class: "adm-rename-input", value: normText(b.textContent.replace(" (unsaved changes)", "")), maxlength: 40,
        "aria-label": "New name for " + (b.dataset.origLabel || b.textContent),
        onfocus: function () { selectTab(b.dataset.tab, false); } });
      inp.setAttribute("data-for", b.dataset.tab);
      b.hidden = true; b.parentNode.appendChild(inp);
    });
    $$("[data-hkey]").forEach(function (h) {
      h.setAttribute("contenteditable", "true"); h.setAttribute("spellcheck", "true");
      h.addEventListener("keydown", noEnter);
    });
    var first = $(".adm-rename-input"); if (first) first.focus();
  }
  function noEnter(e) { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } }
  function stopRename() {
    rn.on = false;
    document.body.classList.remove("adm-renaming");
    $("#rename-bar").hidden = true; $("#btn-rename").hidden = false;
    $$(".adm-rename-input").forEach(function (x) { x.remove(); });
    $$(".adm-nav [data-tab]").forEach(function (b) { b.hidden = false; });
    $$("[data-hkey]").forEach(function (h) { h.removeAttribute("contenteditable"); h.removeEventListener("keydown", noEnter); });
  }
  function bindRename() {
    $("#btn-rename").addEventListener("click", startRename);
    $("#rename-cancel").addEventListener("click", function () { stopRename(); applyAdminMenu(); });
    $("#rename-restore").addEventListener("click", function () {
      amDefault().forEach(function (d) { var i = $('.adm-rename-input[data-for="' + d.tab + '"]'); if (i) i.value = d.label; });
      $$("[data-hkey]").forEach(function (h) { h.textContent = h.getAttribute("data-horig"); });
      toast("Original names are back. Click \u201cSave names\u201d to keep them.");
    });
    $("#rename-save").addEventListener("click", function () {
      var btn = this, cfg = clone(state.content.admin_menu || {}) || {}, labels = {}, headings = {}, problem = "";
      amDefault().forEach(function (d) {
        var i = $('.adm-rename-input[data-for="' + d.tab + '"]'), v = i ? normText(i.value) : d.label;
        if (!v) problem = "Every menu item needs a name (\u201c" + d.label + "\u201d is empty).";
        if (v && v !== d.label) labels[d.tab] = v;
      });
      $$("[data-hkey]").forEach(function (h) {
        var k = h.getAttribute("data-hkey"), v = normText(h.textContent), tab = k.indexOf("h-") === 0 ? k.slice(2) : "";
        if (!v) { problem = problem || "A heading can\u2019t be empty (\u201c" + h.getAttribute("data-horig") + "\u201d)."; return; }
        var orig = h.getAttribute("data-horig"), follows = tab && labels[tab] ? labels[tab] : orig;
        // A section heading left untouched follows its menu name
        if (v !== follows && v !== orig) headings[k] = v;
      });
      if (problem) { toast(problem, true); return; }
      cfg.labels = labels; cfg.headings = headings;
      busy(btn, true);
      saveContent("admin_menu", cfg).then(function () {
        busy(btn, false); stopRename(); applyAdminMenu(); if (mn.loaded) initAdminMenuEditor();
        toast("Saved \u2713 Names updated for every admin.");
      }).catch(function (err) { busy(btn, false); toast("Not saved: " + friendly(err), true); });
    });
  }
  function siteHref(raw) {
    var root = siteRoot(), u;
    try { u = new URL(raw, root + "index.html"); } catch (x) { return raw; }
    if (u.href.indexOf(root) === 0) {
      var rest = u.href.slice(root.length).replace(/^index\.html/, "").replace(/\/index\.html/, "/");
      return "/" + rest;
    }
    return u.href;
  }
  function defaultNav() {
    return fetch(siteRoot() + "index.html", { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (t) {
      var doc = new DOMParser().parseFromString(t, "text/html"), over = state.content.page_text || {};
      function label(node) {
        if (!node) return "";
        var c = node.cloneNode(true);
        if (c.tagName !== "SMALL") c.querySelectorAll("small").forEach(function (x) { x.remove(); });
        c.querySelectorAll("svg").forEach(function (x) { x.remove(); });
        // show the owner's Page text edits, if any
        [c].concat(Array.prototype.slice.call(c.querySelectorAll("[data-text]"))).forEach(function (x) {
          var k = x.getAttribute && x.getAttribute("data-text");
          if (k && typeof over[k] === "string") x.textContent = over[k];
        });
        c.querySelectorAll('[data-bind="about.years"]').forEach(function (x) { x.textContent = "{years}"; });
        return normText(c.textContent);
      }
      return Array.prototype.map.call(doc.querySelectorAll("#main-nav > ul > li"), function (li) {
        var tog = li.querySelector(":scope > .nav-toggle"), a = li.querySelector(":scope > a");
        var item = { label: label(tog || a), href: a ? siteHref(a.getAttribute("href")) : "", hidden: false, children: [] };
        li.querySelectorAll(":scope > .dropdown > li > a").forEach(function (k) {
          var sm = k.querySelector("small");
          item.children.push({ label: label(k), href: siteHref(k.getAttribute("href")), desc: sm ? label(sm) : "", hidden: false });
        });
        return item;
      });
    });
  }
  function ensureMenus() {
    if (mn.loaded) return;
    mn.loaded = true;
    var dl = $("#nav-pages"); clear(dl);
    (window.MTS_PAGES || []).forEach(function (p) {
      if (p.id === "p/404") return;
      dl.appendChild(el("option", { value: "/" + p.file.replace(/index\.html$/, ""), text: p.title }));
    });
    initNav();
    initAdminMenuEditor();
  }
  function initNav() {
    var saved = state.content.nav;
    if (saved && Array.isArray(saved.items) && saved.items.length) {
      mn.items = clone(saved.items); renderNav(); setDirty("nav", false); savedMeta($("#meta-nav"), "nav"); return;
    }
    defaultNav().then(function (items) { mn.items = items; renderNav(); setDirty("nav", false); savedMeta($("#meta-nav"), "nav"); })
      .catch(function () { mn.items = []; renderNav(); });
  }
  function navField(label, input, cls) {
    var id = "nv-" + Math.random().toString(36).slice(2, 9); input.id = id;
    return el("div", { class: "field" + (cls ? " " + cls : "") }, el("label", { for: id, text: label }), input);
  }
  function renderNav() {
    var list = $("#nav-list"); clear(list);
    function ch() { setDirty("nav", true); }
    if (!mn.items.length) list.appendChild(el("p", { class: "muted", text: "No menu items. Add one below, or start over from the original menu." }));
    mn.items.forEach(function (it, i) {
      if (!Array.isArray(it.children)) it.children = [];
      function inp(obj, key, ph, list) {
        var x = el("input", { type: "text", value: obj[key] || "", maxlength: 300, placeholder: ph || "", oninput: function (e) { obj[key] = e.target.value; ch(); } });
        if (list) x.setAttribute("list", "nav-pages");
        return x;
      }
      function hideBox(obj, what) {
        var cb = el("input", { type: "checkbox", onchange: function (e) { obj.hidden = e.target.checked; ch(); card.classList.toggle("is-hidden-item", !!it.hidden); } });
        cb.checked = !!obj.hidden;
        return el("label", { class: "adm-check" }, cb, " Hide " + what);
      }
      var name = normText(it.label) || "New item";
      var kidsWrap = el("ol", { class: "adm-nav-kids" });
      it.children.forEach(function (k, j) {
        kidsWrap.appendChild(el("li", { class: "adm-nav-kid" + (k.hidden ? " is-hidden-item" : "") },
          el("div", { class: "form-row adm-nav-row" },
            navField("Dropdown item name", inp(k, "label")),
            navField("Link", inp(k, "href", "/about-us/", true)),
            navField("Small description (optional)", inp(k, "desc"))),
          el("div", { class: "adm-row-actions" }, hideBox(k, "this item"),
            iconBtn("Move \u201c" + (k.label || "item") + "\u201d up", "\u2191", function () { move(it.children, j, -1); renderNav(); ch(); }, { disabled: j === 0 }),
            iconBtn("Move \u201c" + (k.label || "item") + "\u201d down", "\u2193", function () { move(it.children, j, 1); renderNav(); ch(); }, { disabled: j === it.children.length - 1 }),
            iconBtn("Delete \u201c" + (k.label || "item") + "\u201d", "\u2715", function () { it.children.splice(j, 1); renderNav(); ch(); }, { danger: true }))));
      });
      var card = el("section", { class: "adm-card-form adm-nav-card" + (it.hidden ? " is-hidden-item" : ""), "aria-label": "Menu item " + (i + 1) },
        el("div", { class: "adm-section-head" },
          el("h3", { class: "adm-h3", text: (i + 1) + ". " + name + (it.children.length ? "  (dropdown)" : "") }),
          el("div", { class: "adm-section-actions" },
            iconBtn("Move " + name + " up", "\u2191", function () { move(mn.items, i, -1); renderNav(); ch(); }, { disabled: i === 0 }),
            iconBtn("Move " + name + " down", "\u2193", function () { move(mn.items, i, 1); renderNav(); ch(); }, { disabled: i === mn.items.length - 1 }),
            el("button", { type: "button", class: "btn btn-sm adm-btn-danger", onclick: function () {
              if (!window.confirm("Remove \u201c" + name + "\u201d" + (it.children.length ? " and its dropdown items" : "") + " from the menu?")) return;
              mn.items.splice(i, 1); renderNav(); ch(); } }, "Remove"))),
        el("div", { class: "form-row" },
          navField("Menu name", inp(it, "label")),
          it.children.length ? el("div", { class: "field" }, el("p", { class: "hint", text: "Opens a dropdown (link not used)." })) : navField("Link", inp(it, "href", "/general-information/", true))),
        hideBox(it, "from the website"),
        it.children.length ? el("p", { class: "adm-small adm-kids-title", text: "Dropdown items" }) : null,
        kidsWrap,
        el("button", { type: "button", class: "btn btn-sm btn-outline", onclick: function () {
          it.children.push({ label: "", href: "", desc: "", hidden: false }); renderNav(); ch();
          var rows = $$(".adm-nav-card")[i].querySelectorAll(".adm-nav-kid input[type=text]"); if (rows.length) rows[rows.length - 3].focus();
        } }, it.children.length ? "+ Add dropdown item" : "+ Turn into a dropdown (add an item)"));
      list.appendChild(card);
    });
  }
  function okLink(u) { u = String(u || "").trim(); return /^https:\/\//i.test(u) || /^\/(?!\/)/.test(u) || /^(mailto|tel):/i.test(u); }
  function initAdminMenuEditor() {
    var cfg = state.content.admin_menu || {}, labels = cfg.labels || {}, def = amDefault();
    var order = Array.isArray(cfg.order) ? cfg.order.filter(function (t) { return TABS.indexOf(t) !== -1; }) : [];
    def.forEach(function (d) { if (order.indexOf(d.tab) === -1) order.push(d.tab); });
    mn.am = order.map(function (t) { var d = def.filter(function (x) { return x.tab === t; })[0]; return { tab: t, orig: d ? d.label : t, label: labels[t] || (d ? d.label : t) }; });
    renderAdminMenuEditor(); setDirty("adminmenu", false); savedMeta($("#meta-admin-menu"), "admin_menu");
  }
  function renderAdminMenuEditor() {
    var ol = $("#am-list"); clear(ol);
    mn.am.forEach(function (r, i) {
      ol.appendChild(el("li", { class: "adm-list-row" },
        el("input", { type: "text", class: "adm-input", value: r.label, maxlength: 40, "aria-label": "Name for " + r.orig, oninput: function (e) { r.label = e.target.value; setDirty("adminmenu", true); } }),
        el("span", { class: "muted adm-small", text: r.label !== r.orig ? "(was " + r.orig + ")" : "" }),
        iconBtn("Move " + r.orig + " up", "\u2191", function () { move(mn.am, i, -1); renderAdminMenuEditor(); setDirty("adminmenu", true); }, { disabled: i === 0 }),
        iconBtn("Move " + r.orig + " down", "\u2193", function () { move(mn.am, i, 1); renderAdminMenuEditor(); setDirty("adminmenu", true); }, { disabled: i === mn.am.length - 1 })));
    });
  }
  function bindMenus() {
    $("#nav-add").addEventListener("click", function () {
      mn.items.push({ label: "", href: "", hidden: false, children: [] }); renderNav(); setDirty("nav", true);
      var cards = $$(".adm-nav-card"); var t = cards[cards.length - 1].querySelector("input[type=text]"); if (t) t.focus();
    });
    $("#nav-reset").addEventListener("click", function () {
      if (!window.confirm("Replace your menu changes with the original menu? Nothing changes on the website until you click Save.")) return;
      var keep = state.content.nav; state.content.nav = null;
      defaultNav().then(function (items) { state.content.nav = keep; mn.items = items; renderNav(); setDirty("nav", true); })
        .catch(function (err) { state.content.nav = keep; toast("Couldn't load the original menu: " + friendly(err), true); });
    });
    $("#form-nav").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("#form-nav button[type=submit]"), problem = "";
      var items = mn.items.map(function (it) {
        var kids = (it.children || []).map(function (k) { return { label: normText(k.label), href: String(k.href || "").trim(), desc: normText(k.desc), hidden: !!k.hidden }; })
          .filter(function (k) { return k.label || k.href; });
        kids.forEach(function (k) {
          if (!problem && !k.label) problem = "A dropdown item under \u201c" + normText(it.label) + "\u201d needs a name.";
          if (!problem && !okLink(k.href)) problem = "The link for \u201c" + k.label + "\u201d must start with / or https://.";
        });
        var out = { label: normText(it.label), href: kids.length ? "" : String(it.href || "").trim(), hidden: !!it.hidden, children: kids };
        if (!problem && !out.label) problem = "Every menu item needs a name.";
        if (!problem && !kids.length && !okLink(out.href)) problem = "The link for \u201c" + out.label + "\u201d must start with / (a page on this site) or https://.";
        return out;
      });
      if (!problem && !items.some(function (it) { return !it.hidden; })) problem = "Keep at least one menu item visible.";
      if (problem) { toast(problem, true); return; }
      busy(btn, true);
      saveContent("nav", { items: items }).then(function () {
        busy(btn, false); mn.items = clone(items); renderNav(); setDirty("nav", false); savedMeta($("#meta-nav"), "nav");
        toast("Saved \u2713 Website menu updated at " + fmtTime(new Date()) + ". Refresh the website to see it.");
      }).catch(function (err) { busy(btn, false); setDirty("nav", true); toast("Not saved: " + friendly(err), true); });
    });
    $("#am-reset").addEventListener("click", function () {
      mn.am = amDefault().map(function (d) { return { tab: d.tab, orig: d.label, label: d.label }; });
      renderAdminMenuEditor(); setDirty("adminmenu", true);
    });
    $("#form-adminmenu").addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = $("#form-adminmenu button[type=submit]");
      if (mn.am.some(function (r) { return !normText(r.label); })) { toast("Every dashboard menu item needs a name.", true); return; }
      var labels = {};
      mn.am.forEach(function (r) { var l = normText(r.label); if (l !== r.orig) labels[r.tab] = l; });
      busy(btn, true);
      var amCfg = clone(state.content.admin_menu || {}) || {};
      amCfg.order = mn.am.map(function (r) { return r.tab; }); amCfg.labels = labels;
      saveContent("admin_menu", amCfg).then(function () {
        busy(btn, false); applyAdminMenu(); initAdminMenuEditor();
        toast("Saved \u2713 Dashboard menu updated.");
      }).catch(function (err) { busy(btn, false); setDirty("adminmenu", true); toast("Not saved: " + friendly(err), true); });
    });
  }

  /* ---------------------------------------------------------------- 2. posts */
  var posts = [], editingPost = null;
  function loadPosts() {
    var box = $("#posts-list");
    return sb.from("tax_posts").select("*").order("published_on", { ascending: false }).order("created_at", { ascending: false }).then(function (res) {
      clear(box);
      if (res.error) { box.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load posts: " + friendly(res.error) })); return; }
      posts = res.data || [];
      if (!posts.length) { box.appendChild(el("p", { class: "muted", text: "No posts yet. Use \u201cNew post\u201d to add the first one." })); return; }
      var tb = el("tbody");
      posts.forEach(function (p) {
        tb.appendChild(el("tr", null,
          el("td", { "data-label": "Title" }, el("strong", { text: p.title })),
          el("td", { "data-label": "Category", text: CATEGORIES[p.category] || p.category }),
          el("td", { "data-label": "Date", text: fmtDate(p.published_on) }),
          el("td", { "data-label": "Status" }, el("span", { class: "adm-badge " + (p.published ? "is-pub" : "is-draft"), text: p.published ? "Published" : "Draft" })),
          el("td", { "data-label": "Actions", class: "adm-actions" },
            el("button", { type: "button", class: "btn btn-sm btn-outline", "aria-label": "Edit \u201c" + p.title + "\u201d", onclick: function () { openPostForm(p); } }, "Edit"),
            el("button", { type: "button", class: "btn btn-sm adm-btn-danger", "aria-label": "Delete \u201c" + p.title + "\u201d", onclick: function () { deletePost(p); } }, "Delete"))));
      });
      box.appendChild(el("div", { class: "table-wrap adm-table" }, el("table", null,
        el("thead", null, el("tr", null, el("th", { text: "Title" }), el("th", { text: "Category" }), el("th", { text: "Date" }), el("th", { text: "Status" }), el("th", null, el("span", { class: "visually-hidden", text: "Actions" })))),
        tb)));
    }).catch(function (err) { clear(box); box.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load posts: " + friendly(err) })); });
  }
  function updateCounts() {
    $("#pf-summary-count").textContent = $("#pf-summary").value.length + " / 600 characters";
    $("#pf-body-count").textContent = $("#pf-body").value.length + " / 20000";
  }
  function openPostForm(p) {
    editingPost = p || null;
    var f = $("#post-form");
    $("#post-form-title").textContent = p ? "Edit post" : "New post";
    f.title.value = p ? p.title : "";
    f.category.value = p ? p.category : "federal";
    if (!f.category.value) f.category.value = "federal"; // older posts may use a category no longer offered (e.g. Virginia)
    f.tax_year.value = p ? p.tax_year || "" : String(new Date().getFullYear());
    f.published_on.value = p ? p.published_on || todayISO() : todayISO();
    f.summary.value = p ? p.summary || "" : "";
    f.body.value = p ? p.body || "" : "";
    f.published.checked = p ? !!p.published : false;
    updateCounts();
    setStatus($(".form-status", f), null, "");
    setDirty("post", false);
    $("#posts-list-view").hidden = true;
    f.hidden = false;
    f.title.focus();
  }
  function closePostForm(reload) {
    $("#post-form").hidden = true;
    $("#posts-list-view").hidden = false;
    setDirty("post", false);
    editingPost = null;
    if (reload) loadPosts();
    $("#btn-new-post").focus();
  }
  function deletePost(p) {
    if (!window.confirm("Delete the post \u201c" + p.title + "\u201d? (It is kept in History, so it can be restored.)")) return;
    sb.from("tax_posts").delete().eq("id", p.id).select().then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw NO_ROWS;
      toast("Post deleted.");
      loadPosts();
    }).catch(function (err) { toast("Not deleted: " + friendly(err), true); });
  }
  function bindPosts() {
    var f = $("#post-form");
    $("#btn-new-post").addEventListener("click", function () { openPostForm(null); });
    f.addEventListener("input", function () { setDirty("post", true); updateCounts(); });
    f.addEventListener("change", function () { setDirty("post", true); });
    $("#post-cancel").addEventListener("click", function () {
      if (state.dirty.post && !window.confirm("Discard your changes to this post?")) return;
      closePostForm(false);
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var st = $(".form-status", f), btn = $("button[type=submit]", f);
      var rec = {
        title: f.title.value.trim(), category: f.category.value, tax_year: f.tax_year.value.trim(),
        published_on: f.published_on.value, summary: f.summary.value.trim(), body: f.body.value.replace(/\s+$/, ""),
        published: f.published.checked
      };
      if (!rec.title) { setStatus(st, "err", "Please enter a title."); f.title.focus(); return; }
      if (!CATEGORIES[rec.category]) { setStatus(st, "err", "Please choose a category."); f.category.focus(); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.published_on)) { setStatus(st, "err", "Please choose a date."); f.published_on.focus(); return; }
      if (rec.summary.length > 600) { setStatus(st, "err", "The summary is too long (600 characters maximum)."); f.summary.focus(); return; }
      if (rec.body.length > 20000) { setStatus(st, "err", "The full text is too long (20,000 characters maximum)."); f.body.focus(); return; }
      busy(btn, true);
      var q = editingPost
        ? sb.from("tax_posts").update(rec).eq("id", editingPost.id).select()
        : sb.from("tax_posts").insert(rec).select();
      q.then(function (res) {
        busy(btn, false);
        if (res.error) throw res.error;
        if (!res.data || !res.data.length) throw NO_ROWS;
        toast("Saved \u2713 " + (rec.published ? "Post is live on the website." : "Post saved as a draft."));
        closePostForm(true);
      }).catch(function (err) { busy(btn, false); setStatus(st, "err", "Not saved: " + friendly(err)); });
    });
  }

  /* ---------------------------------------------------------------- 3 & 4. office / about */
  var SIMPLE = {
    office: { fields: ["business_name", "street", "city_state_zip", "phone_office", "phone_cell", "email", "hours", "hours_note", "app_store_url", "play_store_url", "request_email"], prefix: "of-", label: "Office & contact" },
    about: { fields: ["years", "year_founded", "owner_name", "owner_title", "owner_bio", "credentials"], prefix: "ab-", label: "About Us" }
  };
  function fillSimpleForm(key) {
    if (state.dirty[key]) return;
    var cfg = SIMPLE[key], data = state.content[key] || {}, form = $("#form-" + key);
    cfg.fields.forEach(function (f) { var inp = $("#" + cfg.prefix + f); if (inp) inp.value = data[f] == null ? "" : String(data[f]); });
    $$(".field", form).forEach(function (fl) { fl.classList.remove("has-error"); });
    setDirty(key, false);
    savedMeta($(".adm-savemeta", form), key);
  }
  function fieldError(inp, msg) {
    var fl = inp.closest(".field"), em = $(".error-msg", fl);
    fl.classList.toggle("has-error", !!msg);
    if (em) { em.textContent = msg || ""; if (msg) em.id = em.id || inp.id + "-err"; }
    if (msg) inp.setAttribute("aria-invalid", "true"); else inp.removeAttribute("aria-invalid");
    if (msg && em) inp.setAttribute("aria-describedby", em.id); 
    return !msg;
  }
  function validateSimple(key) {
    var ok = true, first = null;
    function check(id, msg) { var inp = $("#" + id); if (!fieldError(inp, msg) && !first) { first = inp; ok = false; } }
    if (key === "office") {
      var asu = $("#of-app_store_url").value.trim(), psu = $("#of-play_store_url").value.trim();
      check("of-app_store_url", asu && !/^https:\/\/apps\.apple\.com\//i.test(asu) ? "This must be an Apple App Store link starting with https://apps.apple.com/" : "");
      check("of-play_store_url", psu && !/^https:\/\/play\.google\.com\//i.test(psu) ? "This must be a Google Play link starting with https://play.google.com/" : "");
      var rqe = $("#of-request_email").value.trim();
      check("of-request_email", rqe && !isEmail(rqe) ? "Please enter a valid email address, like name@example.com." : "");
      var em = $("#of-email").value.trim();
      check("of-email", em && !isEmail(em) ? "Please enter a valid email address, like name@example.com." : "");
      ["of-phone_office", "of-phone_cell"].forEach(function (id) {
        var v = $("#" + id).value.trim();
        check(id, v && v.replace(/\D/g, "").length < 10 ? "Please enter a full phone number with area code (at least 10 digits)." : "");
      });
    }
    if (key === "about") {
      var y = $("#ab-year_founded").value.trim();
      var yb = $("#ab-years").value.trim();
      check("ab-years", yb && !/^\d{1,3}$/.test(yb) ? "Please enter a number of years, like 19." : "");
      check("ab-year_founded", y && (!/^\d{4}$/.test(y) || +y < 1900 || +y > new Date().getFullYear()) ? "Please enter a 4-digit year, like 2007." : "");
    }
    if (first) first.focus();
    return ok;
  }
  function bindSimpleForm(key, sel, prefix) {
    var form = $(sel), cfg = SIMPLE[key];
    form.addEventListener("input", function () { setDirty(key, true); setStatus($(".form-status", form), null, ""); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var st = $(".form-status", form), btn = $("button[type=submit]", form);
      if (!validateSimple(key)) { setStatus(st, "err", "Please fix the highlighted fields."); return; }
      var data = clone(state.content[key] || {});
      cfg.fields.forEach(function (f) { var v = $("#" + prefix + f).value; data[f] = f === "owner_bio" || f === "credentials" ? v.replace(/\s+$/, "") : v.trim(); });
      busy(btn, true);
      saveContent(key, data).then(function () {
        busy(btn, false);
        setDirty(key, false);
        savedMeta($(".adm-savemeta", form), key);
        setStatus(st, "ok", "Saved \u2713 " + cfg.label + " updated at " + fmtTime(new Date()) + ".");
        toast("Saved \u2713 " + cfg.label);
      }).catch(function (err) {
        busy(btn, false); setDirty(key, true);
        setStatus(st, "err", "Not saved: " + friendly(err));
      });
    });
  }

  /* ---------------------------------------------------------------- 5. theme */
  var theme = null;
  function fontStack(name) { return '"' + name + '", ' + (SERIF.indexOf(name) !== -1 ? "Georgia, serif" : "system-ui, sans-serif"); }
  function initTheme() {
    if (state.dirty.theme) return;
    var d = state.content.theme || {};
    theme = {};
    Object.keys(DEFAULT_THEME).forEach(function (k) { theme[k] = d[k] !== undefined ? d[k] : DEFAULT_THEME[k]; });
    Object.keys(d).forEach(function (k) { if (!(k in theme)) theme[k] = d[k]; });
    ["primary", "accent", "background_alt", "background"].forEach(function (k) { if (!isHex(theme[k])) theme[k] = DEFAULT_THEME[k]; });
    if (FONTS.indexOf(theme.font_heading) === -1) theme.font_heading = DEFAULT_THEME.font_heading;
    if (FONTS.indexOf(theme.font_body) === -1) theme.font_body = DEFAULT_THEME.font_body;
    theme.text_size = String(theme.text_size || "100"); if (TEXT_SIZES.indexOf(theme.text_size) === -1) theme.text_size = "100";
    fillTheme();
    setDirty("theme", false);
    savedMeta($("#form-theme .adm-savemeta"), "theme");
    $("#adm-logo").src = safeLogo(state.content.theme && state.content.theme.logo_url) || DEFAULT_LOGO;
  }
  function safeLogo(u) { return typeof u === "string" && /^(https?:)?\/\//i.test(u) ? u : ""; }
  function fillTheme() {
    ["primary", "accent", "background_alt", "background"].forEach(function (k) {
      $("#th-" + k).value = theme[k].toLowerCase();
      var hx = $("#th-" + k + "-hex"); hx.value = theme[k].toLowerCase(); hx.classList.remove("is-invalid");
    });
    $("#th-font_heading").value = theme.font_heading;
    $("#th-font_body").value = theme.font_body;
    $("#th-text_size").value = theme.text_size;
    updatePreview();
  }
  function luminance(hex) {
    var c = [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { var x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function updatePreview() {
    var pv = $("#th-preview");
    pv.style.setProperty("--pv-primary", theme.primary);
    pv.style.setProperty("--pv-accent", theme.accent);
    pv.style.setProperty("--pv-alt", theme.background_alt);
    pv.style.setProperty("--pv-head", fontStack(theme.font_heading));
    pv.style.setProperty("--pv-body", fontStack(theme.font_body));
    pv.style.setProperty("--pv-bg", theme.background);
    pv.style.setProperty("--pv-scale", (+theme.text_size || 100) / 100);
    var logo = safeLogo(theme.logo_url) || DEFAULT_LOGO;
    $("#th-preview-logo").src = logo;
    $("#th-logo-img").src = logo;
    $("#th-logo-default").disabled = !theme.logo_url;
    // load chosen fonts (names come only from the fixed FONTS list)
    var fams = [theme.font_heading, theme.font_body].filter(function (f, i, a) { return FONTS.indexOf(f) !== -1 && a.indexOf(f) === i; });
    var href = "https://fonts.googleapis.com/css2?" + fams.map(function (f) { return "family=" + f.replace(/ /g, "+") + ":wght@400;700"; }).join("&") + "&display=swap";
    var link = $("#pv-fonts");
    if (!link) { link = el("link", { rel: "stylesheet", id: "pv-fonts" }); document.head.appendChild(link); }
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    // contrast check against white text / white background
    var warn = [];
    if (contrast(theme.primary, "#ffffff") < 4.5) warn.push("white text on the main color");
    if (contrast(theme.accent, "#ffffff") < 4.5) warn.push("white text on the accent color (and accent links on white)");
    if (contrast(theme.background_alt, "#1e293b") < 7) warn.push("dark text on the soft background");
    if (contrast(theme.background, "#1e293b") < 7) warn.push("dark text on the page background");
    var c = $("#th-contrast");
    c.textContent = warn.length ? "Hard to read: " + warn.join("; ") + ". Choose a darker main/accent color or a lighter background." : "";
    c.classList.toggle("is-warn", warn.length > 0);
  }
  function themeChanged() { setDirty("theme", true); setStatus($("#form-theme .form-status"), null, ""); updatePreview(); }
  function bindTheme() {
    ["#th-font_heading", "#th-font_body"].forEach(function (s) {
      var sel = $(s);
      FONTS.forEach(function (f) { sel.appendChild(el("option", { value: f, text: f })); });
      sel.addEventListener("change", function () { if (!theme) return; theme[sel.name] = sel.value; themeChanged(); });
    });
    $("#th-text_size").addEventListener("change", function () { if (!theme) return; theme.text_size = this.value; themeChanged(); });
    $$("[data-color]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        if (!theme) return;
        var k = inp.dataset.color; theme[k] = inp.value.toLowerCase();
        var hx = $("#th-" + k + "-hex"); hx.value = theme[k]; hx.classList.remove("is-invalid"); hx.removeAttribute("aria-invalid");
        themeChanged();
      });
    });
    $$("[data-hex]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        if (!theme) return;
        var k = inp.dataset.hex, v = inp.value.trim();
        if (v && v[0] !== "#") v = "#" + v;
        var ok = isHex(v);
        inp.classList.toggle("is-invalid", !ok);
        if (ok) { inp.removeAttribute("aria-invalid"); theme[k] = v.toLowerCase(); $("#th-" + k).value = theme[k]; themeChanged(); }
        else inp.setAttribute("aria-invalid", "true");
      });
    });
    $("#th-reset").addEventListener("click", function () {
      if (!theme) return;
      if (!window.confirm("Reset colors, fonts and text size to the original website design? (Your logo stays as it is. Nothing changes on the website until you click Save.)")) return;
      ["primary", "accent", "background_alt", "background", "font_heading", "font_body", "text_size"].forEach(function (k) { theme[k] = DEFAULT_THEME[k]; });
      fillTheme(); themeChanged();
    });
    $("#th-logo-default").addEventListener("click", function () {
      if (!theme) return;
      theme.logo_url = ""; $("#th-logo-file").value = "";
      setStatus($("#th-logo-status"), "info", "The default logo will be used after you click Save.");
      themeChanged();
    });
    $("#th-logo-file").addEventListener("change", function () {
      var inp = this, file = inp.files && inp.files[0], st = $("#th-logo-status");
      if (!file || !theme) return;
      var okTypes = ["image/png", "image/jpeg", "image/svg+xml", "image/webp"];
      if (okTypes.indexOf(file.type) === -1) { setStatus(st, "err", "That file type isn't allowed. Please choose a PNG, JPG, SVG or WebP image."); inp.value = ""; return; }
      if (file.size > 2 * 1024 * 1024) { setStatus(st, "err", "That file is " + (file.size / 1048576).toFixed(1) + " MB. The limit is 2 MB; please choose a smaller image."); inp.value = ""; return; }
      var safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "logo";
      var path = "logo/" + Date.now() + "-" + safe;
      setStatus(st, "info", "Uploading…");
      inp.disabled = true;
      sb.storage.from("site-assets").upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false }).then(function (res) {
        inp.disabled = false;
        if (res.error) throw res.error;
        var pub = sb.storage.from("site-assets").getPublicUrl(res.data && res.data.path ? res.data.path : path);
        var url = pub && pub.data ? pub.data.publicUrl : "";
        if (!url) throw new Error("The upload worked but no public link came back.");
        theme.logo_url = url;
        setStatus(st, "ok", "Uploaded. Click \u201cSave look & logo\u201d to use it on the website.");
        themeChanged();
      }).catch(function (err) { inp.disabled = false; inp.value = ""; setStatus(st, "err", "Upload failed: " + friendly(err)); });
    });
    $("#form-theme").addEventListener("submit", function (e) {
      e.preventDefault();
      var st = $(".form-status", this), btn = $("button[type=submit]", this);
      if (!theme) return;
      if ($$("#form-theme [data-hex].is-invalid").length) { setStatus(st, "err", "Please fix the color codes (format #rrggbb)."); return; }
      var data = clone(theme);
      busy(btn, true);
      saveContent("theme", data).then(function () {
        busy(btn, false);
        setDirty("theme", false);
        savedMeta($("#form-theme .adm-savemeta"), "theme");
        $("#adm-logo").src = safeLogo(state.content.theme.logo_url) || DEFAULT_LOGO;
        setStatus(st, "ok", "Saved \u2713 The website now uses these colors, fonts and logo.");
        toast("Saved \u2713 Look & logo");
      }).catch(function (err) { busy(btn, false); setDirty("theme", true); setStatus(st, "err", "Not saved: " + friendly(err)); });
    });
  }

  /* ---------------------------------------------------------------- 6. admins */
  function loadAdmins() {
    var box = $("#admins-list");
    return sb.from("admins").select("*").order("created_at", { ascending: true }).then(function (res) {
      clear(box);
      if (res.error) { box.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load admins: " + friendly(res.error) })); return; }
      var rows = res.data || [];
      state.adminsById = {};
      rows.forEach(function (a) { state.adminsById[a.user_id] = a; });
      var pending = rows.filter(function (a) { return !a.approved; }).length;
      if (pending) box.appendChild(el("p", { class: "notice notice-info", text: pending === 1 ? "1 account is waiting for approval." : pending + " accounts are waiting for approval." }));
      var tb = el("tbody");
      rows.forEach(function (a) {
        var me = state.user && a.user_id === state.user.id;
        var who = el("td", { "data-label": "Name" }, el("strong", { text: a.full_name || "(no name)" }));
        if (a.is_owner) who.appendChild(el("span", { class: "adm-badge is-owner", text: "Owner" }));
        if (me) who.appendChild(el("span", { class: "adm-badge is-you", text: "You" }));
        var actions = el("td", { "data-label": "Actions", class: "adm-actions" });
        if (!a.is_owner && !me) {
          actions.appendChild(a.approved
            ? el("button", { type: "button", class: "btn btn-sm btn-outline", "aria-label": "Revoke access for " + (a.email || a.full_name), onclick: function () { setApproved(a, false); } }, "Revoke")
            : el("button", { type: "button", class: "btn btn-sm btn-primary", "aria-label": "Approve " + (a.email || a.full_name), onclick: function () { setApproved(a, true); } }, "Approve"));
          actions.appendChild(el("button", { type: "button", class: "btn btn-sm adm-btn-danger", "aria-label": "Remove " + (a.email || a.full_name), onclick: function () { removeAdmin(a); } }, "Remove"));
        } else {
          actions.appendChild(el("span", { class: "muted adm-small", text: a.is_owner ? "Owner (protected)" : "Your account" }));
        }
        tb.appendChild(el("tr", null, who,
          el("td", { "data-label": "Email", text: a.email || "" }),
          el("td", { "data-label": "Joined", text: fmtDate(a.created_at) }),
          el("td", { "data-label": "Status" }, el("span", { class: "adm-badge " + (a.approved ? "is-pub" : "is-draft"), text: a.approved ? "Approved" : "Waiting for approval" })),
          actions));
      });
      box.appendChild(el("div", { class: "table-wrap adm-table" }, el("table", null,
        el("thead", null, el("tr", null, el("th", { text: "Name" }), el("th", { text: "Email" }), el("th", { text: "Joined" }), el("th", { text: "Status" }), el("th", null, el("span", { class: "visually-hidden", text: "Actions" })))),
        tb)));
    }).catch(function (err) { clear(box); box.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load admins: " + friendly(err) })); });
  }
  function setApproved(a, on) {
    if (!on && !window.confirm("Revoke admin access for " + (a.email || a.full_name) + "? They will no longer be able to make changes.")) return;
    sb.from("admins").update({ approved: on }).eq("user_id", a.user_id).select().then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw NO_ROWS;
      toast(on ? "Approved " + (a.email || a.full_name) + "." : "Access revoked for " + (a.email || a.full_name) + ".");
      loadAdmins();
    }).catch(function (err) { toast("Not changed: " + friendly(err), true); });
  }
  function removeAdmin(a) {
    if (!window.confirm("Remove " + (a.email || a.full_name) + " from the admin list? (Their sign-in account remains; they would need approval again.)")) return;
    sb.from("admins").delete().eq("user_id", a.user_id).select().then(function (res) {
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw NO_ROWS;
      toast("Removed " + (a.email || a.full_name) + ".");
      loadAdmins();
    }).catch(function (err) { toast("Not removed: " + friendly(err), true); });
  }

  /* ---------------------------------------------------------------- 7. history */
  function historyWhat(h) {
    var od = h.old_data || {};
    if (h.table_name === "site_content") return CONTENT_LABELS[h.record_key] || h.record_key;
    if (h.table_name === "tax_posts") return "Post: \u201c" + (od.title || h.record_key) + "\u201d";
    return h.table_name + " / " + h.record_key;
  }
  function loadHistory() {
    var box = $("#history-list");
    var adminsReady = Object.keys(state.adminsById).length ? Promise.resolve() :
      sb.from("admins").select("*").then(function (r) { (r.data || []).forEach(function (a) { state.adminsById[a.user_id] = a; }); }).catch(function () {});
    return adminsReady.then(function () {
      return sb.from("content_history").select("*").order("changed_at", { ascending: false }).limit(50);
    }).then(function (res) {
      clear(box);
      if (res.error) { box.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load history: " + friendly(res.error) })); return; }
      var rows = res.data || [];
      if (!rows.length) { box.appendChild(el("p", { class: "muted", text: "No changes recorded yet." })); return; }
      var tb = el("tbody");
      rows.forEach(function (h) {
        var by = state.adminsById[h.changed_by];
        tb.appendChild(el("tr", null,
          el("td", { "data-label": "Date", text: fmtDateTime(h.changed_at) }),
          el("td", { "data-label": "What" }, el("strong", { text: historyWhat(h) })),
          el("td", { "data-label": "Change" }, el("span", { class: "adm-badge " + (h.action === "delete" ? "is-del" : "is-edit"), text: h.action === "delete" ? "Deleted" : "Edited" })),
          el("td", { "data-label": "By", text: by ? by.full_name || by.email : "" }),
          el("td", { "data-label": "Actions", class: "adm-actions" },
            el("button", { type: "button", class: "btn btn-sm btn-outline", "aria-label": "Restore the version of " + historyWhat(h) + " from before " + fmtDateTime(h.changed_at),
              disabled: !h.old_data, onclick: function () { restore(h); } }, "Restore this version"))));
      });
      box.appendChild(el("div", { class: "table-wrap adm-table" }, el("table", null,
        el("thead", null, el("tr", null, el("th", { text: "Date" }), el("th", { text: "What" }), el("th", { text: "Change" }), el("th", { text: "By" }), el("th", null, el("span", { class: "visually-hidden", text: "Actions" })))),
        tb)));
    }).catch(function (err) { clear(box); box.appendChild(el("p", { class: "form-status is-error", text: "Couldn't load history: " + friendly(err) })); });
  }
  var PANEL_OF = { tax_figures: "figures", deadlines: "figures", page_text: "pagetext", home: "home", page_blocks: "blocks", page_sections: "blocks", nav: "menus", admin_menu: "menus", office: "office", about: "about", theme: "theme" };
  function restore(h) {
    var what = historyWhat(h), od = h.old_data || {};
    var panel = h.table_name === "site_content" ? PANEL_OF[h.record_key] : "post";
    var msg = "Restore " + what + " to the version from before " + fmtDateTime(h.changed_at) + "?\n\nThe current version is kept in History too.";
    if (panel && state.dirty[panel]) msg += "\n\nYou also have unsaved edits on that tab; they will be replaced.";
    if (!window.confirm(msg)) return;
    var p;
    if (h.table_name === "site_content") {
      if (!od.data) { toast("This history entry has no saved content to restore.", true); return; }
      p = saveContent(h.record_key, od.data).then(function () {
        if (panel) state.dirty[panel] = false;
        loadContent(h.record_key);
      });
    } else if (h.table_name === "tax_posts") {
      var rec = {};
      ["title", "category", "tax_year", "summary", "body", "published", "published_on"].forEach(function (k) { if (od[k] !== undefined) rec[k] = od[k]; });
      var id = od.id || h.record_key;
      p = sb.from("tax_posts").select("id").eq("id", id).maybeSingle().then(function (res) {
        if (res.error) throw res.error;
        var q = res.data ? sb.from("tax_posts").update(rec).eq("id", id).select()
          : sb.from("tax_posts").insert(Object.assign({ id: id }, rec)).select();
        return q;
      }).then(function (res) {
        if (res.error) throw res.error;
        if (!res.data || !res.data.length) throw NO_ROWS;
        if (!$("#post-form").hidden && editingPost && editingPost.id === id) closePostForm(false);
        loadPosts();
      });
    } else { toast("This kind of entry can't be restored here.", true); return; }
    p.then(function () { toast("Restored \u2713 " + what); loadHistory(); })
      .catch(function (err) { toast("Not restored: " + friendly(err), true); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
