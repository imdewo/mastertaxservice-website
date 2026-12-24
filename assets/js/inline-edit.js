/* ==========================================================================
   On-page editor ("?edit=1"). Lets a signed-in, approved admin click text on the
   page, change it, and save it to the website's Page text in one go.
   Visitors can't use it: it needs a dashboard sign-in, and the database only
   accepts changes from approved admins.
   ========================================================================== */
(function () {
  "use strict";
  var CFG = window.MTS_CONFIG || {}, BASE = window.MTS_BASE || "/";
  var meta = document.querySelector('meta[name="mts-page"]');
  var PAGE = meta ? meta.getAttribute("content") : "";
  var targets = [], dirty = 0, sb = null, bar, countEl, saveBtn, msgEl;

  function css() {
    var st = document.createElement("style");
    st.textContent =
      
      ".mts-ebar{position:fixed;top:0;left:0;right:0;z-index:10000;background:#033b7f;color:#fff;font:500 14px/1.3 Inter,system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:10px 16px;box-shadow:0 4px 18px rgba(0,0,0,.25)}" +
      ".mts-ebar strong{font-weight:700}.mts-ebar select{font:inherit;padding:5px 8px;border-radius:8px;border:0;max-width:240px}" +
      ".mts-ebar button,.mts-ebar a{font:inherit;font-weight:700;border-radius:999px;padding:7px 14px;border:2px solid #fff;background:transparent;color:#fff;cursor:pointer;text-decoration:none}" +
      ".mts-ebar .mts-save{background:#2a7d2e;border-color:#2a7d2e}.mts-ebar .mts-save:disabled{opacity:.5;cursor:default}" +
      ".mts-ebar .mts-sp{flex:1 1 auto}.mts-ebar .mts-msg{font-weight:600;color:#f2c30c}" +
      "body.mts-editing [data-mts-ed]{outline:1px dashed rgba(4,84,182,.55);outline-offset:2px;border-radius:3px;cursor:text;transition:background .15s}" +
      "body.mts-editing [data-mts-ed]:hover{background:rgba(242,195,12,.18)}" +
      "body.mts-editing [data-mts-ed]:focus{outline:2px solid #0454b6;background:rgba(255,255,255,.9);color:#0b1f33}" +
      "body.mts-editing [data-mts-ed].mts-changed{outline:2px solid #2a7d2e;background:rgba(42,125,46,.08)}" +
      "body.mts-editing [data-mts-managed]{outline:2px dotted #d97706;outline-offset:3px;cursor:pointer}" +
      "body.mts-editing select[data-mts-sel]{outline:1px dashed rgba(4,84,182,.55);cursor:pointer}" +
      ".mts-pop{position:fixed;z-index:10001;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100% - 24px));max-height:80vh;overflow:auto;background:#fff;color:#0b1f33;border-radius:14px;box-shadow:0 18px 50px rgba(0,0,0,.35);padding:18px;font:15px/1.4 Inter,system-ui,sans-serif}" +
      ".mts-pop h2{font-size:18px;margin:0 0 6px;color:#033b7f}.mts-pop p{margin:0 0 12px;color:#475569;font-size:14px}" +
      ".mts-pop input{display:block;width:100%;box-sizing:border-box;margin:0 0 8px;padding:9px 10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}" +
      ".mts-pop .mts-row{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}.mts-pop button,.mts-pop a{font:inherit;font-weight:700;border-radius:999px;padding:8px 16px;border:2px solid #0454b6;background:#0454b6;color:#fff;cursor:pointer;text-decoration:none}" +
      ".mts-pop .mts-ghost{background:#fff;color:#0454b6}.mts-shade{position:fixed;inset:0;background:rgba(3,30,70,.35);z-index:10000}";
    document.head.appendChild(st);
  }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function norm(t) { return String(t || "").replace(/\s+/g, " ").trim(); }
  function say(t, isErr) { msgEl.textContent = t || ""; msgEl.style.color = isErr ? "#ffb4b4" : "#f2c30c"; }
  function exitUrl() { return location.href.replace(/([?&])edit=1(&|$)/, function (m, a, b) { return b ? a : ""; }).replace(/[?&]$/, ""); }

  function buildBar() {
    css();
    bar = el("div", { class: "mts-ebar", role: "region", "aria-label": "Page editor" });
    bar.appendChild(el("strong", null, "\u270e Editing this page"));
    var sel = el("select", { "aria-label": "Edit another page" });
    (window.MTS_PAGES || []).forEach(function (p) {
      if (p.id === "p/404") return;
      var o = el("option", { value: p.file }, "Page: " + p.title); if (p.id === PAGE) o.selected = true; sel.appendChild(o);
    });
    sel.addEventListener("change", function () {
      if (dirty && !confirm("You have unsaved changes on this page. Leave without saving?")) { sel.value = (window.MTS_PAGES || []).filter(function (p) { return p.id === PAGE; })[0].file; return; }
      dirty = 0; location.href = BASE + sel.value.replace(/index\.html$/, "") + "?edit=1";
    });
    bar.appendChild(sel);
    msgEl = el("span", { class: "mts-msg", role: "status", "aria-live": "polite" });
    bar.appendChild(msgEl);
    bar.appendChild(el("span", { class: "mts-sp" }));
    countEl = el("span", null, "No changes yet");
    bar.appendChild(countEl);
    saveBtn = el("button", { type: "button", class: "mts-save" }, "Save changes"); saveBtn.disabled = true;
    saveBtn.addEventListener("click", save);
    bar.appendChild(saveBtn);
    var discard = el("button", { type: "button" }, "Discard");
    discard.addEventListener("click", function () { if (!dirty || confirm("Throw away the changes you haven't saved?")) { dirty = 0; location.reload(); } });
    bar.appendChild(discard);
    var doneBtn = el("button", { type: "button" }, "Done");
    doneBtn.addEventListener("click", function () {
      if (dirty && !confirm("You have unsaved changes. Leave without saving?")) return;
      dirty = 0; location.href = exitUrl();
    });
    bar.appendChild(doneBtn);
    document.body.appendChild(bar);
    document.body.classList.add("mts-editing");
    var fit = function () {
      var h = bar.offsetHeight + "px"; document.body.style.paddingTop = h;
      var hd = document.querySelector(".site-header"); if (hd) hd.style.top = h;
    };
    fit(); window.addEventListener("resize", fit);
  }

  // The text of an element, with the years-in-business number written as {years}
  function readText(n) {
    var c = n.cloneNode(true);
    c.querySelectorAll('[data-bind="about.years"]').forEach(function (y) { y.textContent = "{years}"; });
    return norm(c.textContent);
  }
  function collect() {
    var seen = [];
    function add(node, key, kind, orig) {
      if (seen.indexOf(node) !== -1 || bar.contains(node)) return;
      seen.push(node);
      targets.push({ node: node, key: key, kind: kind, start: readText(node), orig: orig });
    }
    // Paragraphs already rewritten as a whole
    document.querySelectorAll("[data-text-block]").forEach(function (b) { add(b, b.getAttribute("data-text-block") + "@p", "block", null); });
    document.querySelectorAll("[data-text]").forEach(function (n) {
      var k = n.getAttribute("data-text");
      if (!k || (k.indexOf("g#") !== 0 && k.indexOf(PAGE + "#") !== 0)) return;
      if (n.closest("[data-text-block]")) return;
      var par = n.parentElement, kids = par ? Array.prototype.slice.call(par.children) : [];
      var hasYears = kids.some(function (c) { return c.getAttribute("data-bind") === "about.years"; });
      var simple = kids.length > 1 && kids.every(function (c) { return c.tagName === "SPAN" && (c.hasAttribute("data-text") || c.getAttribute("data-bind") === "about.years") && !c.children.length; });
      if (hasYears && simple) {
        var first = par.querySelector("[data-text]");
        if (first === n) add(par, k + "@p", "block", null);
        return;
      }
      var o = n.hasAttribute("data-text-orig") ? norm(n.getAttribute("data-text-orig")) : null;
      add(n, k, n.tagName === "OPTION" ? "option" : "piece", o);
    });
  }
  function onInput(t) {
    var ch = readText(t.node) !== t.start;
    t.node.classList.toggle("mts-changed", ch);
    dirty = targets.filter(function (x) { return readText(x.node) !== x.start; }).length;
    countEl.textContent = dirty ? dirty + " change" + (dirty === 1 ? "" : "s") + " not saved yet" : "No changes yet";
    saveBtn.disabled = !dirty;
    say("");
  }
  function enable() {
    collect();
    targets.forEach(function (t) {
      if (t.kind === "option") { var sl = t.node.closest("select"); if (sl) sl.setAttribute("data-mts-sel", ""); return; }
      t.node.setAttribute("contenteditable", "true");
      t.node.setAttribute("data-mts-ed", "");
      t.node.setAttribute("spellcheck", "true");
      t.node.addEventListener("input", function () { t.node.classList.remove("ph"); onInput(t); });
      t.node.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); t.node.blur(); } });
      t.node.addEventListener("paste", function (e) {
        e.preventDefault();
        var txt = (e.clipboardData || window.clipboardData).getData("text/plain").replace(/\s+/g, " ");
        document.execCommand("insertText", false, txt);
      });
    });
    markManaged();
    // Dropdown choices (e.g. the appointment form) are edited in a small box
    document.addEventListener("mousedown", function (e) {
      var sl = e.target.closest && e.target.closest("select[data-mts-sel]");
      if (sl) { e.preventDefault(); editOptions(sl); }
    }, true);
    document.addEventListener("keydown", function (e) {
      var sl = e.target.closest && e.target.closest("select[data-mts-sel]");
      if (sl && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); editOptions(sl); }
    }, true);
    // Links don't navigate while editing (use the page picker in the bar instead)
    document.addEventListener("click", function (e) {
      if (bar.contains(e.target) || (e.target.closest && e.target.closest(".mts-pop"))) return;
      var mg = e.target.closest && e.target.closest("[data-mts-managed]");
      if (mg && !e.target.closest("[data-mts-ed]")) { e.preventDefault(); e.stopPropagation(); showManaged(mg); return; }
      var a = e.target.closest("a"); if (a) e.preventDefault();
      var sub = e.target.closest('button[type="submit"], input[type="submit"]'); if (sub) e.preventDefault();
    }, true);
    document.addEventListener("submit", function (e) { e.preventDefault(); }, true);
    window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
    countEl.textContent = targets.length ? "No changes yet" : "Nothing editable on this page";
    say("Click any outlined text to change it, then press Save.");
  }

  // Parts of the page that come from another dashboard tab
  var MANAGED = [
    ["[data-tax-panels], [data-tax-updated]", "These tax figures", "figures", "Tax figures & deadlines"],
    ["[data-deadlines-panels], [data-deadlines-updated], [data-deadlines-sub]", "These filing deadlines", "figures", "Tax figures & deadlines"],
    ["[data-tax-posts]", "These tax news posts", "posts", "Tax law posts"],
    ['[data-list="home.why"]', "This list", "home", "Home page"],
    ["[data-office-photo]", "This photo", "home", "Home page"],
    ["[data-page-block]", "This addition", "blocks", "Page sections"],
    ['[data-bind^="office."], [data-bind-tel], [data-bind-mail]', "Your address, phone numbers, email and hours", "office", "Office & contact"],
    ['[data-bind^="about."]', "This detail", "about", "About Us"]
  ];
  function markManaged() {
    MANAGED.forEach(function (m, idx) {
      document.querySelectorAll(m[0]).forEach(function (n) {
        if (bar.contains(n) || n.closest("[data-mts-managed]")) return;
        if (n.getAttribute("data-bind") === "about.years" && n.closest("[data-mts-ed]")) return; // part of an editable sentence
        n.setAttribute("data-mts-managed", String(idx));
        n.setAttribute("title", m[1] + ": change in the dashboard, " + m[3]);
      });
    });
    var nav = document.querySelector("#main-nav > ul");
    if (nav && !nav.querySelector("[data-text]")) { nav.setAttribute("data-mts-managed", "nav"); nav.setAttribute("title", "Menu: change in the dashboard, Menus"); }
  }
  function popup(build) {
    var shade = el("div", { class: "mts-shade" }), pop = el("div", { class: "mts-pop", role: "dialog", "aria-modal": "true" });
    function close() { shade.remove(); pop.remove(); }
    shade.addEventListener("click", close);
    build(pop, close);
    document.body.appendChild(shade); document.body.appendChild(pop);
    var f = pop.querySelector("input, a, button"); if (f) f.focus();
    pop.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }
  function showManaged(n) {
    var id = n.getAttribute("data-mts-managed");
    var m = id === "nav" ? [null, "The menu", "menus", "Menus"] : MANAGED[+id];
    popup(function (pop, close) {
      pop.appendChild(el("h2", null, m[1] + " can't be typed over here"));
      pop.appendChild(el("p", null, "It's filled in from the dashboard's \u201c" + m[3] + "\u201d tab, so it stays the same everywhere on the website. Change it there and it updates here."));
      var row = el("div", { class: "mts-row" });
      var go = el("a", { href: BASE + "admin/#" + m[2], target: "_blank", rel: "noopener" }, "Open " + m[3]);
      var cancel = el("button", { type: "button", class: "mts-ghost" }, "Close"); cancel.addEventListener("click", close);
      row.appendChild(cancel); row.appendChild(go); pop.appendChild(row);
    });
  }
  function editOptions(sl) {
    var opts = targets.filter(function (t) { return t.kind === "option" && t.node.closest("select") === sl; });
    if (!opts.length) return;
    var lab = sl.id && document.querySelector('label[for="' + sl.id + '"]');
    popup(function (pop, close) {
      pop.appendChild(el("h2", null, "Choices in \u201c" + (lab ? norm(lab.textContent).replace(/\*$/, "").trim() : "this list") + "\u201d"));
      pop.appendChild(el("p", null, "Type over any choice, then press Done. Save in the blue bar afterwards."));
      var inputs = opts.map(function (t) { var i = el("input", { type: "text", maxlength: "200" }); i.value = t.node.textContent; pop.appendChild(i); return i; });
      var row = el("div", { class: "mts-row" });
      var cancel = el("button", { type: "button", class: "mts-ghost" }, "Cancel"); cancel.addEventListener("click", close);
      var ok = el("button", { type: "button" }, "Done");
      ok.addEventListener("click", function () {
        opts.forEach(function (t, i) { var v = norm(inputs[i].value); if (v) t.node.textContent = v; onInput(t); });
        close();
      });
      row.appendChild(cancel); row.appendChild(ok); pop.appendChild(row);
    });
  }

  function save() {
    var changed = targets.filter(function (t) { return readText(t.node) !== t.start; });
    if (!changed.length) return;
    var empty = changed.filter(function (t) { return !readText(t.node); })[0];
    if (empty) { say("A text can't be left empty. Type something or press Discard.", true); empty.node.focus(); return; }
    saveBtn.disabled = true; say("Saving\u2026");
    sb.from("site_content").select("data").eq("key", "page_text").maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      var data = (r.data && r.data.data) || {};
      changed.forEach(function (t) {
        var v = readText(t.node);
        if (t.kind !== "block" && t.orig != null && v === t.orig) delete data[t.key];
        else data[t.key] = v;
      });
      return sb.from("site_content").update({ data: data }).eq("key", "page_text").select("key");
    }).then(function (r) {
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw new Error("Your account isn't allowed to save changes.");
      try { localStorage.removeItem("mts_live_v1"); } catch (x) { /* ignore */ }
      changed.forEach(function (t) { t.start = readText(t.node); t.node.classList.remove("mts-changed"); });
      dirty = 0; countEl.textContent = "All changes saved"; say("Saved \u2713 Visitors now see the new text.");
    }).catch(function (err) {
      saveBtn.disabled = false;
      say("Not saved: " + (err && err.message ? err.message : "please check your connection and try again."), true);
    });
  }

  function begin() {
    buildBar();
    if (!window.supabase || !CFG.supabaseUrl) { say("The editor isn't connected to the website database.", true); return; }
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) throw { signin: true };
      return sb.from("admins").select("approved").eq("user_id", s.user.id).maybeSingle();
    }).then(function (r) {
      if (!r || r.error || !r.data || !r.data.approved) throw { signin: true };
      var go = function () { enable(); };
      if (window.MTS_LIVE_DONE) go(); else { document.addEventListener("mts:live-done", go, { once: true }); setTimeout(function () { if (!targets.length) go(); }, 5000); }
    }).catch(function (e) {
      say(e && e.signin ? "Please sign in to the website admin first, then open this page again." : "Couldn't check your sign-in. Reload to try again.", true);
      var a = el("a", { href: BASE + "admin/" }, "Sign in"); bar.insertBefore(a, countEl);
      saveBtn.disabled = true; countEl.textContent = "";
    });
  }
  begin();
})();
