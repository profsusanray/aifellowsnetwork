(function () {
  "use strict";
  var S = window.SITE || {};

  /* ---- links that depend on site-config.js ---- */
  function resolve(el) {
    var keys = (el.getAttribute("data-link") || "").split("|");
    for (var i = 0; i < keys.length; i++) {
      var v = S[keys[i]];
      if (!v) continue;
      if (keys[i] === "contactEmail") {
        var sub = el.getAttribute("data-subject");
        return { href: "mailto:" + v + (sub ? "?subject=" + encodeURIComponent(sub) : ""), external: false };
      }
      return { href: v, external: true };
    }
    return null;
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-link]"), function (el) {
    var r = resolve(el);
    if (r) {
      el.setAttribute("href", r.href);
      if (r.external) { el.setAttribute("target", "_blank"); el.setAttribute("rel", "noopener"); }
    } else {
      el.removeAttribute("href");
      el.setAttribute("aria-disabled", "true");
      el.classList.add("is-pending");
      var t = el.getAttribute("data-pending-text");
      if (t) el.textContent = t;
    }
  });

  /* ---- newsletter forms ---- */
  Array.prototype.forEach.call(document.querySelectorAll("form[data-newsletter]"), function (form) {
    var note = form.querySelector("[data-signup-note]");
    if (S.newsletterAction) {
      form.setAttribute("action", S.newsletterAction);
      form.addEventListener("submit", function (e) {
        var input = form.querySelector('input[type="email"]');
        if (!input.value || !input.checkValidity()) {
          e.preventDefault();
          input.focus();
          if (note) note.textContent = "Please enter a valid email address.";
        } else if (note) {
          note.textContent = "Thank you. Check your inbox to confirm your subscription.";
        }
      });
    } else {
      form.classList.add("is-pending-form");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (note) note.textContent = "Signup opens soon. Please check back.";
      });
    }
  });

  /* ---- footer credit line ---- */
  if (S.credit) {
    var col = document.querySelector(".site-footer .footer-grid > div");
    if (col) {
      var cr = document.createElement("p");
      cr.className = "fine";
      cr.textContent = S.credit;
      col.appendChild(cr);
    }
  }

  /* ---- suggest a resource ---- */
  var sForm = document.getElementById("suggest-form");
  if (sForm) {
    sForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var ok = document.getElementById("suggest-done");
      var bad = document.getElementById("suggest-fail");
      ok.hidden = true; bad.hidden = true;
      if (sForm._honey.value) return;
      var link = (sForm.link.value || "").trim();
      if (!link) { sForm.link.focus(); return; }
      var to = S.contactEmail ? "https://formsubmit.co/ajax/" + encodeURIComponent(S.contactEmail) : "";
      if (!to) { bad.hidden = false; return; }
      var btn = sForm.querySelector("button[type=submit]");
      btn.disabled = true;
      fetch(to, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          _subject: "Resource suggestion: AI Faculty Fellows Network",
          _template: "table",
          link: link,
          why: (sForm.why.value || "").trim(),
          from: (sForm.from.value || "").trim()
        })
      }).then(function (r) {
        if (!r.ok) throw new Error("rejected");
        sForm.reset(); ok.hidden = false;
      }).catch(function () {
        bad.hidden = false;
      }).then(function () { btn.disabled = false; });
    });
  }

  /* ---- next coffee chat ---- */
  var chatBody = document.getElementById("next-chat-body");
  if (chatBody) {
    var c = S.nextChat || {};
    function add(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      n.textContent = text;
      chatBody.appendChild(n);
      return n;
    }
    if (c.date) {
      add("p", "chat-when", c.date + (c.time ? ", " + c.time : ""));
      if (c.topic) add("p", "chat-topic", c.topic);
      if (c.description) add("p", "", c.description);
      var a = document.createElement("a");
      a.className = "btn btn-primary";
      if (S.zoomRegisterUrl) {
        a.textContent = "Join the call";
        a.href = S.zoomRegisterUrl; a.target = "_blank"; a.rel = "noopener";
      } else {
        a.textContent = "Get the link by email";
        a.href = "newsletter.html";
      }
      chatBody.appendChild(a);
    } else {
      add("p", "", "The first date will be posted here. The newsletter is the quickest way to hear about it.");
      var l = document.createElement("a");
      l.className = "btn btn-primary";
      l.href = "newsletter.html";
      l.textContent = "Subscribe to the newsletter";
      chatBody.appendChild(l);
    }
  }

  /* ---- newsletter archive ---- */
  var archive = document.getElementById("archive");
  if (archive) {
    var issues = S.issues || [];
    if (!issues.length) {
      var li = document.createElement("li");
      li.textContent = "The first issue is on its way.";
      archive.appendChild(li);
    }
    issues.forEach(function (it) {
      var li2 = document.createElement("li");
      var link = document.createElement("a");
      link.href = it.url; link.textContent = it.title; link.target = "_blank"; link.rel = "noopener";
      li2.appendChild(link);
      if (it.date) {
        var d = document.createElement("span");
        d.className = "date"; d.textContent = it.date;
        li2.appendChild(d);
      }
      archive.appendChild(li2);
    });
  }

  /* ---- resource library ---- */
  var list = document.getElementById("resource-list");
  if (list) {
    var data = window.RESOURCES || [];
    var topics = window.TOPICS || [];
    var search = document.getElementById("resource-search");
    var count = document.getElementById("resource-count");
    var filters = document.getElementById("topic-filters");
    var active = "All";

    function chip(label) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = label;
      b.setAttribute("aria-pressed", label === active ? "true" : "false");
      b.addEventListener("click", function () {
        active = label;
        Array.prototype.forEach.call(filters.children, function (x) {
          x.setAttribute("aria-pressed", x.textContent === active ? "true" : "false");
        });
        render();
      });
      filters.appendChild(b);
    }
    chip("All");
    topics.forEach(function (t) {
      if (data.some(function (r) { return r.topic === t; })) chip(t);
    });

    function render() {
      var q = (search.value || "").toLowerCase().trim();
      var shown = data.filter(function (r) {
        if (active !== "All" && r.topic !== active) return false;
        if (!q) return true;
        return (r.title + " " + r.description + " " + r.source + " " + r.topic).toLowerCase().indexOf(q) !== -1;
      });
      list.textContent = "";
      shown.forEach(function (r) {
        var li = document.createElement("li");
        li.className = "resource";
        var h = document.createElement("h3");
        var a = document.createElement("a");
        a.href = r.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = r.title;
        h.appendChild(a);
        var meta = document.createElement("p");
        meta.className = "meta";
        meta.textContent = r.topic + (r.source ? " · " + r.source : "");
        var p = document.createElement("p");
        p.textContent = r.description;
        li.appendChild(h); li.appendChild(meta); li.appendChild(p);
        list.appendChild(li);
      });
      count.textContent = shown.length === 0
        ? "Nothing matches. Try a different word or topic."
        : shown.length + (shown.length === 1 ? " resource" : " resources");
    }
    search.addEventListener("input", render);
    render();
  }
})();
