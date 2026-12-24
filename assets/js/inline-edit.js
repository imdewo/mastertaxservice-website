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
      "body.mts-editing [data-mts-ed].mts-changed{outline:2px solid #2a7d2e;background:rgba(42,125,46,.08)}" ;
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
      add(n, k, "piece", o);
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
      t.node.setAttribute("contenteditable", "true");
      t.node.setAttribute("data-mts-ed", "");
      t.node.setAttribute("spellcheck", "true");
      t.node.addEventListener("input", function () { onInput(t); });
      t.node.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); t.node.blur(); } });
      t.node.addEventListener("paste", function (e) {
        e.preventDefault();
        var txt = (e.clipboardData || window.clipboardData).getData("text/plain").replace(/\s+/g, " ");
        document.execCommand("insertText", false, txt);
      });
    });
    // Links don't navigate while editing (use the page picker in the bar instead)
    document.addEventListener("click", function (e) {
      if (bar.contains(e.target)) return;
      var a = e.target.closest("a"); if (a) e.preventDefault();
      var sub = e.target.closest('button[type="submit"], input[type="submit"]'); if (sub) e.preventDefault();
    }, true);
    document.addEventListener("submit", function (e) { e.preventDefault(); }, true);
    window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
    countEl.textContent = targets.length ? "No changes yet" : "Nothing editable on this page";
    say("Click any outlined text to change it, then press Save.");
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
        if (t.kind === "piece" && t.orig != null && v === t.orig) delete data[t.key];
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
