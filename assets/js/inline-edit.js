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
  var styles = {}, stylesStart = "{}", sel = null, sbar = null;
  var ST = window.MTS_STYLE;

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
      ".mts-pop .mts-ghost{background:#fff;color:#0454b6}.mts-shade{position:fixed;inset:0;background:rgba(3,30,70,.35);z-index:10000}" +
      ".mts-sbar{position:fixed;left:0;right:0;bottom:0;z-index:10000;background:#fff;color:#0b1f33;border-top:3px solid #0454b6;box-shadow:0 -6px 24px rgba(3,30,70,.2);padding:10px 16px;font:500 13px/1.3 Inter,system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}" +
      ".mts-sbar[hidden]{display:none}.mts-sbar .mts-sname{font-weight:700;color:#033b7f;max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".mts-sbar label{display:inline-flex;gap:6px;align-items:center;font-weight:600}.mts-sbar select{font:inherit;padding:4px 6px;border:1px solid #cbd5e1;border-radius:6px;max-width:150px}" +
      ".mts-sbar input[type=color]{width:34px;height:28px;padding:0;border:1px solid #cbd5e1;border-radius:6px;background:#fff;cursor:pointer}" +
      ".mts-sbar button{font:inherit;font-weight:700;border:1px solid #0454b6;background:#fff;color:#0454b6;border-radius:6px;padding:4px 9px;cursor:pointer}" +
      ".mts-sbar button[aria-pressed=true]{background:#0454b6;color:#fff}.mts-sbar .mts-sval{min-width:3.2em;text-align:center;font-weight:700}" +
      ".mts-sbar input[type=range]{width:120px}";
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
    if (sbar && sel && sel.t === t) { var nm = sbar.querySelector(".mts-sname"); if (nm) nm.textContent = "Style: \u201c" + readText(sel.target).slice(0, 40) + "\u201d"; }
    var ch = readText(t.node) !== t.start;
    t.node.classList.toggle("mts-changed", ch);
    dirty = targets.filter(function (x) { return readText(x.node) !== x.start; }).length + styleChanges();
    countEl.textContent = dirty ? dirty + " change" + (dirty === 1 ? "" : "s") + " not saved yet" : "No changes yet";
    saveBtn.disabled = !dirty;
    say("");
  }
  function styleChanges() {
    var a = JSON.parse(stylesStart), n = 0;
    Object.keys(styles).concat(Object.keys(a)).forEach(function (k, i, all) {
      if (all.indexOf(k) !== i) return;
      if (JSON.stringify(clean(styles[k]) || null) !== JSON.stringify(clean(a[k]) || null)) n++;
    });
    return n;
  }
  function clean(st) {
    if (!st) return null;
    var o = {};
    ["font", "size", "color", "bg", "width", "align"].forEach(function (k) { if (st[k] !== undefined && st[k] !== "" && st[k] !== null) o[k] = st[k]; });
    if (o.size === 100) delete o.size;
    return Object.keys(o).length ? o : null;
  }
  // ---- style bar: shown for the text you clicked
  function buildStyleBar() {
    if (!ST) return;
    sbar = el("div", { class: "mts-sbar", role: "region", "aria-label": "Text style" }); sbar.hidden = true;
    var name = el("span", { class: "mts-sname" });
    var font = el("select", { "aria-label": "Font" });
    font.appendChild(el("option", { value: "" }, "Font: as designed"));
    ST.fonts.forEach(function (f) { font.appendChild(el("option", { value: f }, f)); });
    var minus = el("button", { type: "button", "aria-label": "Smaller text" }, "A\u2212");
    var sval = el("span", { class: "mts-sval" }, "100%");
    var plus = el("button", { type: "button", "aria-label": "Larger text" }, "A+");
    var color = el("input", { type: "color", "aria-label": "Text color" });
    var colorX = el("button", { type: "button", title: "Use the designed text color" }, "Default");
    var bg = el("input", { type: "color", "aria-label": "Background color" });
    var bgX = el("button", { type: "button", title: "No background" }, "None");
    var width = el("input", { type: "range", min: "30", max: "100", step: "5", "aria-label": "Width" });
    var wval = el("span", { class: "mts-sval" }, "Auto");
    var wX = el("button", { type: "button" }, "Auto");
    var aligns = ["left", "center", "right"].map(function (a) { return el("button", { type: "button", "aria-pressed": "false", "aria-label": "Align " + a, "data-al": a }, a === "left" ? "\u2261 Left" : a === "center" ? "Center" : "Right"); });
    var reset = el("button", { type: "button" }, "Reset style");
    var close = el("button", { type: "button", "aria-label": "Close style bar" }, "\u2715");
    function grp(label) { var l = el("label"); l.appendChild(document.createTextNode(label)); for (var i = 1; i < arguments.length; i++) l.appendChild(arguments[i]); return l; }
    sbar.appendChild(name);
    sbar.appendChild(font);
    sbar.appendChild(grp("Size", minus, sval, plus));
    sbar.appendChild(grp("Text color", color, colorX));
    sbar.appendChild(grp("Background", bg, bgX));
    sbar.appendChild(grp("Width", width, wval, wX));
    var al = el("span"); aligns.forEach(function (b) { al.appendChild(b); al.appendChild(document.createTextNode(" ")); }); sbar.appendChild(al);
    sbar.appendChild(reset); sbar.appendChild(close);
    document.body.appendChild(sbar);
    function cur() { return styles[sel.key] || (styles[sel.key] = {}); }
    function apply() { ST.apply(sel.target, cur()); refresh(); onInput(sel.t); }
    function refresh() {
      var st = styles[sel.key] || {};
      name.textContent = "Style: \u201c" + readText(sel.target).slice(0, 40) + "\u201d";
      font.value = st.font || "";
      sval.textContent = (st.size || 100) + "%";
      var csx = getComputedStyle(sel.target);
      color.value = st.color || toHex(csx.color);
      bg.value = st.bg || "#ffffff";
      bgX.setAttribute("aria-pressed", st.bg ? "false" : "true");
      width.value = st.width || 100; wval.textContent = st.width ? st.width + "%" : "Auto";
      aligns.forEach(function (b) { b.setAttribute("aria-pressed", String((st.align || "") === b.getAttribute("data-al"))); });
    }
    font.addEventListener("change", function () { cur().font = font.value; apply(); });
    minus.addEventListener("click", function () { var v = (cur().size || 100) - 10; cur().size = Math.max(50, v); apply(); });
    plus.addEventListener("click", function () { var v = (cur().size || 100) + 10; cur().size = Math.min(300, v); apply(); });
    color.addEventListener("input", function () { cur().color = color.value; apply(); });
    colorX.addEventListener("click", function () { delete cur().color; apply(); });
    bg.addEventListener("input", function () { cur().bg = bg.value; apply(); });
    bgX.addEventListener("click", function () { delete cur().bg; apply(); });
    width.addEventListener("input", function () { cur().width = +width.value; apply(); });
    wX.addEventListener("click", function () { delete cur().width; apply(); });
    aligns.forEach(function (b) { b.addEventListener("click", function () { var a = b.getAttribute("data-al"); if (cur().align === a) delete cur().align; else cur().align = a; apply(); }); });
    reset.addEventListener("click", function () { styles[sel.key] = {}; apply(); });
    close.addEventListener("click", function () { sbar.hidden = true; document.body.style.paddingBottom = ""; });
    sbar.addEventListener("mousedown", function (e) { if (e.target.tagName !== "SELECT" && e.target.tagName !== "INPUT") e.preventDefault(); });
    sbar.show = function (t) {
      sel = { t: t, key: t.key, target: ST.target(t.node) };
      refresh(); sbar.hidden = false;
      document.body.style.paddingBottom = sbar.offsetHeight + 20 + "px";
    };
  }
  function toHex(rgb) {
    var m = String(rgb).match(/\d+/g); if (!m) return "#000000";
    return "#" + m.slice(0, 3).map(function (x) { return ("0" + (+x).toString(16)).slice(-2); }).join("");
  }
  function enable() {
    collect();
    buildStyleBar();
    targets.forEach(function (t) {
      if (t.kind === "option") { var sl = t.node.closest("select"); if (sl) sl.setAttribute("data-mts-sel", ""); return; }
      t.node.setAttribute("contenteditable", "true");
      t.node.setAttribute("data-mts-ed", "");
      t.node.setAttribute("spellcheck", "true");
      t.node.addEventListener("input", function () { t.node.classList.remove("ph"); onInput(t); });
      t.node.addEventListener("focus", function () { if (sbar) sbar.show(t); });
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
    var stylesDirty = styleChanges() > 0;
    if (!changed.length && !stylesDirty) return;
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
      if (!changed.length) return { data: [1] };
      return sb.from("site_content").update({ data: data }).eq("key", "page_text").select("key");
    }).then(function (r) {
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw new Error("Your account isn't allowed to save changes.");
      if (!stylesDirty) return r;
      return sb.from("site_content").select("data").eq("key", "page_styles").maybeSingle().then(function (q) {
        if (q.error) throw q.error;
        var all = (q.data && q.data.data) || {};
        Object.keys(styles).forEach(function (k) { var c = clean(styles[k]); if (c) all[k] = c; else delete all[k]; });
        return sb.from("site_content").update({ data: all }).eq("key", "page_styles").select("key");
      });
    }).then(function (r) {
      if (r.error) throw r.error;
      if (!r.data || !r.data.length) throw new Error("Your account isn't allowed to save changes.");
      stylesStart = JSON.stringify(styles);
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
      var started = false;
      var go = function () {
        if (started) return; started = true;
        sb.from("site_content").select("data").eq("key", "page_styles").maybeSingle().then(function (q) {
          var all = (q && q.data && q.data.data) || {};
          styles = {}; Object.keys(all).forEach(function (k) { styles[k] = JSON.parse(JSON.stringify(all[k])); });
          stylesStart = JSON.stringify(styles);
          enable();
        }, function () { enable(); });
      };
      if (window.MTS_LIVE_DONE) go(); else { document.addEventListener("mts:live-done", go, { once: true }); setTimeout(go, 5000); }
    }).catch(function (e) {
      say(e && e.signin ? "Please sign in to the website admin first, then open this page again." : "Couldn't check your sign-in. Reload to try again.", true);
      var a = el("a", { href: BASE + "admin/" }, "Sign in"); bar.insertBefore(a, countEl);
      saveBtn.disabled = true; countEl.textContent = "";
    });
  }
  begin();
})();
