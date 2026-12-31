(function () {
  "use strict";
  var S = window.SITE || {}, D = document;
  function all(q, el) { return Array.prototype.slice.call((el || D).querySelectorAll(q)); }

  /* menu on small screens */
  var menu = D.querySelector(".menu"), nav = D.getElementById("nav");
  if (menu && nav) {
    var toggle = function (open) { nav.classList.toggle("open", open); menu.setAttribute("aria-expanded", String(open)); };
    menu.addEventListener("click", function () { toggle(!nav.classList.contains("open")); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) toggle(false); });
    D.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { toggle(false); menu.focus(); } });
  }

  /* the next chat: local time now, and nothing out of date once it is over */
  var now = window.SITE_NOW || Date.now();
  all("[data-until]").forEach(function (el) { if (now > Date.parse(el.getAttribute("data-until"))) el.hidden = true; });
  all("[data-from]").forEach(function (el) { if (now > Date.parse(el.getAttribute("data-from"))) el.hidden = false; });
  all("[data-local]").forEach(function (el) {
    try {
      var d = new Date(el.getAttribute("data-local")), o = { weekday: "long", hour: "numeric", minute: "2-digit" };
      var here = d.toLocaleString("en-US", o), east = d.toLocaleString("en-US", Object.assign({ timeZone: "America/New_York" }, o));
      if (here !== east) {
        el.textContent = "That is " + here.replace(/\s*AM$/, " a.m.").replace(/\s*PM$/, " p.m.").replace(" at ", ", ") + " where you are.";
        el.hidden = false;
      }
    } catch (e) {}
  });

  /* every form on the site: contact, coffee chats, resources */
  function post(data) {
    if (window.SITE_PREVIEW) return Promise.resolve();
    if (!S.web3formsKey) return Promise.reject(new Error("no form key yet"));
    var body = {}, url = "https://api.web3forms.com/submit";
    Object.keys(data).forEach(function (k) { body[k] = data[k]; });
    body.access_key = S.web3formsKey; body.from_name = "AI Faculty Fellows Network";
    var stop = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (stop) stop.abort(); }, 15000);
    return fetch(url, { method: "POST", signal: stop ? stop.signal : undefined,
      headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
      clearTimeout(timer);
      /* the service could answer 200 and still refuse, so read the answer itself */
      if (!r.ok || String(j.success) !== "true") throw new Error(j.message || "refused");
    }); }, function (e) { clearTimeout(timer); throw e; });
  }
  /* the poll: tap once for "works", again for "if need be", again to clear */
  all("form[data-poll]").forEach(function (form) {
    var slots = all(".slot", form), tally = form.querySelector(".tally"), none = D.getElementById("p-none"), zone = D.getElementById("zone"), line = D.getElementById("zone-line"), start = tally.textContent;
    var len = +form.querySelector(".days").getAttribute("data-minutes") * 6e4;
    if (now > Date.parse(form.getAttribute("data-closes"))) { form.classList.add("closed"); form.picks = function (d) { d.note = "Sent after the poll closed. Send this person the date."; }; form.querySelector("button[type=submit]").textContent = "Send me the date"; return; }
    function set(s, v) { s.state = v; var i = s.querySelector("input"); i.checked = v === "works"; i.indeterminate = v === "maybe"; s.classList.toggle("works", v === "works"); s.classList.toggle("maybe", v === "maybe"); s.querySelector(".mark-state").textContent = v === "works" ? "\u2713" : v === "maybe" ? "?" : ""; }
    function count() { var w = slots.filter(function (s) { return s.state === "works"; }).length, m = slots.filter(function (s) { return s.state === "maybe"; }).length;
      tally.textContent = w + m ? (w ? w + (w === 1 ? " time works" : " times work") : "") + (w && m ? ", and " : "") + (m ? m + " if need be" : "") : start; }
    slots.forEach(function (s) {
      set(s, "");
      s.querySelector("input").addEventListener("click", function () { var next = s.state === "" ? "works" : s.state === "works" ? "maybe" : ""; if (next) none.checked = false; setTimeout(function () { set(s, next); count(); }); });
    });
    none.addEventListener("change", function () { if (none.checked) { slots.forEach(function (s) { set(s, ""); }); count(); } });
    form.clearPicks = function () { zone.value = mine0(); slots.forEach(function (s) { set(s, ""); }); count(); };
    form.picks = function (data) {
      var by = function (v) { return slots.filter(function (s) { return s.state === v; }).map(function (s) { return s.querySelector("input").name; }).join("; "); }, w = by("works"), m = by("maybe");
      if (!w && !m && !none.checked) return "Please tap at least one time, or tick the box that says none of them work.";
      data.works = w || "none"; data.if_need_be = m || "none"; data.time_zone = mine;
    };
    /* the visitor's own clock */
    var mine = "America/New_York"; try { mine = Intl.DateTimeFormat().resolvedOptions().timeZone || mine; } catch (e) {}
    var zones = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"], ["America/Halifax", "Atlantic"], ["Europe/London", "UK"], ["Europe/Paris", "Central Europe"], ["Asia/Kolkata", "India"], ["Asia/Tokyo", "Japan"], ["Australia/Sydney", "Sydney"]];
    var at = function (t, z, o) { return new Date(t).toLocaleString("en-US", Object.assign({ timeZone: z }, o)); }, hm = { hour: "numeric", minute: "2-digit" }, full = { weekday: "short", hour: "numeric", minute: "2-digit" };
    var probe = Date.parse(slots[0].querySelector("input").getAttribute("data-start"));
    var same = zones.filter(function (z) { try { return at(probe, z[0], full) === at(probe, mine, full) && z[0] === mine; } catch (e) { return false; } })[0] || zones.filter(function (z) { return at(probe, z[0], full) === at(probe, mine, full); })[0];
    if (!same) { same = [mine, mine.split("/").pop().replace(/_/g, " ")]; zones.push(same); }
    zones.forEach(function (z) { var o = D.createElement("option"); o.value = z[0]; o.textContent = z[1]; zone.appendChild(o); });
    zone.value = same[0]; zone.parentNode.hidden = false;
    function mine0() { return zones.some(function (z) { return z[0] === mine; }) ? mine : same[0]; }
    function nice(s) { return s.replace(/^12:00 PM$/, "noon").replace(/^12:00 AM$/, "midnight").replace(/:00/, "").replace(/\s*AM$/, " a.m.").replace(/\s*PM$/, " p.m."); }
    function times() {
      var z = zone.value, name = zone.options[zone.selectedIndex].textContent;
      slots.forEach(function (s) {
        var t = Date.parse(s.querySelector("input").getAttribute("data-start")), out = s.querySelector(".there"), east = at(t, "America/New_York", full) === at(t, z, full);
        out.hidden = east; if (east) { out.textContent = ""; return; }
        var otherDay = at(t, z, { weekday: "short" }) !== at(t, "America/New_York", { weekday: "short" });
        out.textContent = nice(at(t, z, hm)) + (otherDay ? " " + at(t, z, { weekday: "short" }) : "");
      });
      line.textContent = z === "America/New_York" ? "Times are Eastern." : "Big times are Eastern. The small ones are " + name + ".";
    }
    zone.addEventListener("change", function () { mine = zone.value; times(); }); times();
    /* a day tapped on the home page is marked here; tapping a date takes the whole day */
    all(".day", form).forEach(function (day) {
      var head = day.querySelector(".day-head"), b = D.createElement("button"), mineSlots = all(".slot", day); b.type = "button"; b.className = "day-head"; b.innerHTML = head.innerHTML; b.setAttribute("aria-label", "All of " + day.getAttribute("aria-label")); head.replaceWith(b);
      b.addEventListener("click", function () { var full = mineSlots.every(function (s) { return s.state === "works"; }); mineSlots.forEach(function (s) { set(s, full ? "" : "works"); }); if (!full) none.checked = false; count(); });
    });
    function fromLink() { var el = /^#day-/.test(location.hash) && D.getElementById(location.hash.slice(1)); if (!el) return; all(".day", form).forEach(function (d) { d.classList.toggle("here", d === el); }); el.scrollIntoView({ block: "center" }); }
    fromLink(); addEventListener("hashchange", function () { setTimeout(fromLink, 60); });
  });

  all("form[data-send]").forEach(function (form) {
    var note = form.querySelector(".note"), btn = form.querySelector("button[type=submit]"), label = btn.textContent;
    function say(text, bad) { note.className = "note" + (bad ? " bad" : ""); note.textContent = text; note.hidden = false; }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (form.elements.website && form.elements.website.value) return;
      var first = null;
      all("input,select,textarea", form).forEach(function (f) {
        if (f.closest(".slot")) return;
        var ok = f.checkValidity(); if (ok) f.removeAttribute("aria-invalid"); else { f.setAttribute("aria-invalid", "true"); first = first || f; }
      });
      if (first) { say(first.type === "email" ? "Please enter a valid email address." : "Please fill in “" + D.querySelector('label[for="' + first.id + '"]').textContent.trim() + "”.", true); first.focus(); return; }
      var data = {};
      if (form.picks) { var why = form.picks(data); if (why) { say(why, true); return; } }
      all("input,select,textarea", form).forEach(function (f) {
        var v = (f.value || "").trim(); if (!f.name || f.name === "website" || !v || (f.type === "checkbox" && !f.checked) || f.closest(".slot")) return;
        data[f.name] = v;
      });
      data.subject = form.getAttribute("data-send") + (data.name ? ", from " + data.name : "");
      btn.disabled = true; btn.textContent = "Sending…"; note.hidden = true;
      post(data).then(function () {
        form.reset(); if (form.clearPicks) form.clearPicks();
        say((window.SITE_PREVIEW ? "Preview, so nothing was sent. On the live site a visitor sees: " : "") + form.getAttribute("data-done"));
      }, function () {
        /* keep what they typed */
        say("That did not send. What you wrote is still here, so please try again in a few minutes.", true);
      }).then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });

  /* resource library: filter what is already on the page */
  var list = D.getElementById("resource-list");
  if (list) {
    var search = D.getElementById("resource-search"), count = D.getElementById("resource-count"), box = D.getElementById("topic-filters");
    var items = all(".resource", list), active = "All", topics = ["All"];
    items.forEach(function (i) { var t = i.getAttribute("data-topic"); if (topics.indexOf(t) < 0) topics.push(t); });
    var render = function () {
      var q = search.value.toLowerCase().trim(), n = 0;
      items.forEach(function (i) {
        var on = (active === "All" || i.getAttribute("data-topic") === active) && (!q || i.textContent.toLowerCase().indexOf(q) >= 0);
        i.hidden = !on; if (on) n++;
      });
      count.textContent = n ? n + (n === 1 ? " resource" : " resources") : "Nothing matches. Try a different word or topic.";
    };
    topics.forEach(function (t) {
      var b = D.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = t; b.setAttribute("aria-pressed", String(t === active));
      b.addEventListener("click", function () { active = t; all(".chip", box).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); render(); });
      box.appendChild(b);
    });
    D.querySelector(".tools").hidden = false;
    search.addEventListener("input", render); render();
  }

  /* charts: drawn whole in the page, swept in when they come into view */
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
  all("[data-chart]").forEach(function (box) {
    if (still || !window.IntersectionObserver) return;
    box.classList.add("arm");
    var see = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { requestAnimationFrame(function () { box.classList.add("seen"); }); see.disconnect(); } }, { threshold: .2 });
    see.observe(box);
  });
  all("[data-pie]").forEach(function (pie) {
    var holder = pie.parentNode, parts = all(".slice", pie), rows = all(".key tbody tr", holder);
    function on(i) { pie.classList.toggle("has-on", i != null); parts.concat(rows).forEach(function (x) { x.classList.toggle("on", x.getAttribute("data-i") === i); }); }
    parts.concat(rows).forEach(function (x) { var i = x.getAttribute("data-i"); x.addEventListener("pointerenter", function () { on(i); }); x.addEventListener("click", function () { on(i); }); x.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") on(null); }); });
  });
  all("[data-tabs]").forEach(function (box) {
    var tabs = all("[data-show]"), panels = all("[data-panel]", box);
    tabs.forEach(function (t) { t.addEventListener("click", function () {
      tabs.forEach(function (x) { x.setAttribute("aria-pressed", String(x === t)); });
      panels.forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== t.getAttribute("data-show"); });
      if (still) return; box.classList.remove("seen"); void box.offsetWidth; requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add("seen"); }); });
    }); });
  });
  all("[data-fleet]").forEach(function (f) {
    if (still || !window.IntersectionObserver) return; f.classList.add("wait");
    var see = new IntersectionObserver(function (es) { if (es.some(function (x) { return x.isIntersecting; })) { f.classList.add("go"); see.disconnect(); } }, { threshold: .3 }); see.observe(f);
  });

  /* results: one pie that re-cuts itself as each question arrives (wide screens, motion on) */
  all(".story").forEach(function (sec) {
    if (still || !window.IntersectionObserver) return;
    var data = JSON.parse(sec.querySelector(".story-data").textContent), svg = sec.querySelector(".stage svg"), steps = all("[data-step]", sec), tabs = all(".stage-tabs a", sec), cols = ["teal", "sun", "mag", "gray"], NS = "http://www.w3.org/2000/svg", R = 196;
    function el(n, c, p) { var x = D.createElementNS(NS, n); if (c) x.setAttribute("class", c); p.appendChild(x); return x; }
    var g = cols.map(function (c) { var o = el("g", "slice " + c, svg); return { p: el("path", "", o), t: el("path", "tick", o), n: el("text", "", o), g: o }; });
    var from = [0, 0, 0, 0], to = from, vals = from, base = 45, cur = "", t0 = 0, raf = 0, spin = 0;
    function pt(r, a) { return (r * Math.sin(a)).toFixed(2) + " " + (-r * Math.cos(a)).toFixed(2); }
    function paint(f, k) {
      var a = 0, tau = Math.PI * 2, tick = 0;
      g.forEach(function (o, i) {
        var a0 = a * tau, a1 = Math.min((a + f[i]) * tau, a0 + tau - 1e-4), m = (a0 + a1) / 2; a += f[i];
        o.g.style.display = f[i] < .002 ? "none" : "";
        o.p.setAttribute("d", "M0 0L" + pt(R, a0) + "A" + R + " " + R + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + pt(R, a1) + "Z");
        var d = ""; while (tick < base && (tick + .5) / base * tau < a1) { var b = (tick + .5) / base * tau; d += "M" + pt(R + 13, b) + "L" + pt(R + 31, b); tick++; } o.t.setAttribute("d", d);
        var q = pt(R * (f[i] > .12 ? .62 : .74), m).split(" "); o.n.setAttribute("x", q[0]); o.n.setAttribute("y", q[1]); o.n.setAttribute("dy", ".35em"); o.n.textContent = Math.round(k * vals[i]) || "";
      });
    }
    function run(now) { var k = Math.min((now - t0) / 900, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; paint(from.map(function (v, i) { return v + (to[i] - v) * e; }), e); from.now = k; raf = k < 1 ? requestAnimationFrame(run) : 0; if (!raf) from = to; }
    function go(id) {
      if (id === cur) return; cur = id; var d = data[id];
      if (raf) { cancelAnimationFrame(raf); raf = 0; from = to; }
      base = d[0]; vals = cols.map(function (c) { return d[1][c] || 0; }); to = vals.map(function (v) { return v / base; }); t0 = performance.now(); raf = requestAnimationFrame(run);
      steps.forEach(function (s) { s.classList.toggle("now", s.getAttribute("data-step") === id); }); tabs.forEach(function (t) { t.classList.toggle("on", t.getAttribute("href") === "#" + id); });
    }
    sec.classList.add("live");
    function look() { var best = null, mid = innerHeight * .5; steps.forEach(function (s) { var r = s.getBoundingClientRect(); if (r.top < mid && r.bottom > 0) best = s; }); if (best) go(best.getAttribute("data-step")); }
    addEventListener("scroll", look, { passive: true }); addEventListener("resize", look); go(steps[0].getAttribute("data-step")); look();
    steps.forEach(function (s) { all(".key tbody tr", s).forEach(function (row) {
      var c = row.className.split(" ")[0]; row.addEventListener("pointerenter", function () { if (s.getAttribute("data-step") !== cur) return; svg.parentNode.classList.add("has-on"); g[cols.indexOf(c)].g.classList.add("on"); });
      row.addEventListener("pointerleave", function () { svg.parentNode.classList.remove("has-on"); g.forEach(function (o) { o.g.classList.remove("on"); }); });
    }); });
  });
})();
