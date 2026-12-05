/*
  The discussion board. Runs on community.html.
  Reads are public. Posting needs an account that the admin has approved.
  Storage is Firebase (Firestore + Authentication). With ?demo in the address
  and no Firebase settings, it runs on a throwaway copy kept in this browser.
*/
(function () {
  "use strict";
  var S = window.SITE || {};
  var root = document.getElementById("board-app");
  if (!root) return;

  var CATEGORIES = [
    "Introductions",
    "Fellow roles",
    "Policy and syllabi",
    "Teaching and assessment",
    "Faculty development",
    "Readings and resources",
    "Other"
  ];
  var FB_VERSION = "10.12.2";
  var params = new URLSearchParams(location.search);
  var cfg = S.firebase || {};
  var hasFirebase = !!(cfg.apiKey && cfg.projectId);
  var demo = !hasFirebase && params.has("demo");
  var api = null;
  var state = { user: null, member: null, filter: "All", flash: "" };
  var signingUp = false;

  /* ---------------------------------------------------------- helpers */
  function append(n, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(n, x); }); return; }
    if (typeof c === "string") { n.appendChild(document.createTextNode(c)); return; }
    n.appendChild(c);
  }
  function h(tag, props) {
    var n = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        var v = props[k];
        if (v == null || v === false) return;
        if (k === "class") n.className = v;
        else if (k.slice(0, 2) === "on") n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? "" : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) append(n, arguments[i]);
    return n;
  }
  function when(ms) {
    if (!ms) return "";
    return new Date(ms).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }
  function isAdmin() {
    return !!(state.user && S.adminEmail && state.user.emailVerified &&
      String(state.user.email).toLowerCase() === String(S.adminEmail).toLowerCase());
  }
  function canPost() {
    return !!(state.user && (isAdmin() || (state.member && state.member.approved)));
  }
  function friendly(err) {
    var c = (err && err.code) || "";
    if (c === "auth/email-already-in-use") return "That email already has an account. Try signing in.";
    if (c === "auth/invalid-credential" || c === "auth/wrong-password" || c === "auth/user-not-found" || c === "auth/invalid-login-credentials")
      return "That email and password do not match.";
    if (c === "auth/weak-password") return "Please choose a password with at least 8 characters.";
    if (c === "auth/invalid-email") return "That email address does not look right.";
    if (c === "auth/too-many-requests") return "Too many tries. Please wait a few minutes and try again.";
    if (c === "auth/network-request-failed") return "No connection. Check your internet and try again.";
    if (c === "permission-denied" || /permission/i.test((err && err.message) || ""))
      return "The board would not accept that. If you were just approved, sign out and sign in again.";
    return (err && err.message) || "Something went wrong. Please try again.";
  }

  /* Turn plain text into paragraphs, with http(s) links made clickable. */
  function linkify(text, parent) {
    var re = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]"'])/g;
    var parts = text.split(re);
    parts.forEach(function (part, i) {
      if (i % 2 === 1) {
        parent.appendChild(h("a", { href: part, target: "_blank", rel: "noopener nofollow ugc" }, part));
      } else if (part) {
        parent.appendChild(document.createTextNode(part));
      }
    });
  }
  function bodyNode(text) {
    var box = h("div", { class: "post-body" });
    String(text || "").split(/\n{2,}/).forEach(function (para) {
      var p = h("p");
      var lines = para.split("\n");
      lines.forEach(function (ln, i) {
        linkify(ln, p);
        if (i < lines.length - 1) p.appendChild(document.createElement("br"));
      });
      box.appendChild(p);
    });
    return box;
  }
  function field(id, label, opts) {
    opts = opts || {};
    var input;
    if (opts.type === "textarea") {
      input = h("textarea", { id: id, name: id, rows: opts.rows || 6, required: opts.required !== false, maxlength: opts.max });
    } else if (opts.type === "select") {
      input = h("select", { id: id, name: id }, opts.options.map(function (o) { return h("option", { value: o }, o); }));
    } else {
      input = h("input", {
        id: id, name: id, type: opts.type || "text", required: opts.required !== false,
        autocomplete: opts.autocomplete, maxlength: opts.max, minlength: opts.min, value: opts.value
      });
    }
    var wrap = h("div", { class: "field" }, h("label", { for: id }, label), input);
    if (opts.hint) wrap.appendChild(h("p", { class: "fine" }, opts.hint));
    return wrap;
  }
  function msg(kind, text) {
    return h("p", { class: "notice notice-" + kind, role: kind === "error" ? "alert" : "status" }, text);
  }
  function setNote(form, kind, text) {
    var slot = form.querySelector(".form-note");
    if (!slot) { slot = h("div", { class: "form-note" }); form.appendChild(slot); }
    slot.textContent = "";
    if (text) slot.appendChild(msg(kind, text));
  }
  function lock(form, on) {
    Array.prototype.forEach.call(form.querySelectorAll("button, input, textarea, select"), function (el) { el.disabled = on; });
  }
  function go(hash) {
    if (location.hash === hash) route(); else location.hash = hash;
  }

  /* Email the admin when someone asks to join (free FormSubmit service).
     Sends name, college and email only. Never the password. */
  function notifyAdmin(name, inst, email) {
    if (demo) return;
    var url = S.joinNotifyUrl || (S.contactEmail ? "https://formsubmit.co/ajax/" + encodeURIComponent(S.contactEmail) : "");
    if (!url) return;
    try {
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          _subject: "New join request: AI Faculty Fellows Network board",
          _template: "table",
          _captcha: "false",
          name: name, college: inst, email: email,
          next_step: "Open the board, choose Admin, and approve this person."
        })
      }).catch(function () {});
    } catch (e) {}
  }

  /* ---------------------------------------------------------- demo backend */
  function makeDemo() {
    var KEY = "aifn-board-demo";
    var listeners = [];
    function load() {
      try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) return d; } catch (e) {}
      var now = Date.now(), day = 86400000;
      var d2 = {
        v: 1, users: {}, session: null,
        members: {
          u_a: { name: "Sample Fellow", institution: "Sample Community College", approved: true },
          u_b: { name: "Another Fellow", institution: "Example State University", approved: true }
        },
        topics: [
          { id: "t1", category: "Introductions", title: "Introduce yourself (sample post)", body: "Say who you are, where you work, and what your title is at your college. A sentence or two is plenty.\n\nThis is sample text for the demo.", authorUid: "u_a", authorName: "Sample Fellow", institution: "Sample Community College", pinned: true, replyCount: 1, createdAt: now - 6 * day, lastActivity: now - 5 * day },
          { id: "t2", category: "Policy and syllabi", title: "How does your college handle AI language in syllabi? (sample post)", body: "Does your college give a template, leave it to each instructor, or say nothing? Curious what others are seeing.", authorUid: "u_b", authorName: "Another Fellow", institution: "Example State University", pinned: false, replyCount: 0, createdAt: now - 2 * day, lastActivity: now - 2 * day }
        ],
        replies: { t1: [{ id: "r1", body: "Sample reply. Hello from the demo.", authorUid: "u_b", authorName: "Another Fellow", institution: "Example State University", createdAt: now - 5 * day }] }
      };
      localStorage.setItem(KEY, JSON.stringify(d2));
      return d2;
    }
    function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
    function uid() { return "u_" + Math.random().toString(36).slice(2, 10); }
    function sessionUser(d) {
      if (!d.session) return null;
      var u = d.users[d.session];
      return u ? { uid: u.uid, email: u.email, emailVerified: true } : null;
    }
    function fire() { var u = sessionUser(load()); listeners.forEach(function (f) { f(u); }); }
    function delay(v) { return Promise.resolve(v); }
    function reject(code) { var e = new Error(code); e.code = code; return Promise.reject(e); }
    return {
      onAuth: function (cb) { listeners.push(cb); cb(sessionUser(load())); },
      signUp: function (email, pw) {
        var d = load(); email = email.toLowerCase();
        if (d.users[email]) return reject("auth/email-already-in-use");
        if (pw.length < 8) return reject("auth/weak-password");
        var id = uid(); d.users[email] = { uid: id, email: email, pw: pw }; d.session = email; save(d);
        return delay({ uid: id, email: email, emailVerified: true });
      },
      signIn: function (email, pw) {
        var d = load(); var u = d.users[email.toLowerCase()];
        if (!u || u.pw !== pw) return reject("auth/invalid-credential");
        d.session = u.email; save(d); fire(); return delay();
      },
      signOut: function () { var d = load(); d.session = null; save(d); fire(); return delay(); },
      resetPassword: function () { return delay(); },
      resendVerification: function () { return delay(); },
      getMember: function (id) { return delay(load().members[id] || null); },
      createMember: function (id, m) {
        var d = load(); d.members[id] = { name: m.name, institution: m.institution, approved: false, createdAt: Date.now() };
        save(d); return delay();
      },
      listTopics: function () { return delay(load().topics.slice()); },
      getTopic: function (id) { return delay(load().topics.filter(function (t) { return t.id === id; })[0] || null); },
      listReplies: function (id) { return delay((load().replies[id] || []).slice()); },
      addTopic: function (t) {
        var d = load(); var id = "t" + Math.random().toString(36).slice(2, 8);
        d.topics.push(Object.assign({ id: id, pinned: false, replyCount: 0, createdAt: Date.now(), lastActivity: Date.now() }, t));
        save(d); return delay(id);
      },
      addReply: function (tid, r) {
        var d = load(); d.replies[tid] = d.replies[tid] || [];
        d.replies[tid].push(Object.assign({ id: "r" + Math.random().toString(36).slice(2, 8), createdAt: Date.now() }, r));
        d.topics.forEach(function (t) { if (t.id === tid) { t.replyCount++; t.lastActivity = Date.now(); } });
        save(d); return delay();
      },
      deleteReply: function (tid, rid) {
        var d = load();
        d.replies[tid] = (d.replies[tid] || []).filter(function (r) { return r.id !== rid; });
        d.topics.forEach(function (t) { if (t.id === tid && t.replyCount > 0) t.replyCount--; });
        save(d); return delay();
      },
      deleteTopic: function (tid) {
        var d = load(); d.topics = d.topics.filter(function (t) { return t.id !== tid; }); delete d.replies[tid];
        save(d); return delay();
      },
      pinTopic: function (tid, on) {
        var d = load(); d.topics.forEach(function (t) { if (t.id === tid) t.pinned = !!on; }); save(d); return delay();
      },
      listMembers: function () {
        var d = load();
        return delay(Object.keys(d.members).map(function (k) { return Object.assign({ uid: k }, d.members[k]); }));
      },
      setApproved: function (id, on) { var d = load(); if (d.members[id]) d.members[id].approved = !!on; save(d); return delay(); },
      removeMember: function (id) { var d = load(); delete d.members[id]; save(d); return delay(); }
    };
  }

  /* ---------------------------------------------------------- Firebase backend */
  function makeFirebase() {
    var base = "https://www.gstatic.com/firebasejs/" + FB_VERSION + "/";
    var ready = Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js")
    ]).then(function (m) {
      var app = m[0].initializeApp(cfg);
      return { A: m[1], F: m[2], auth: m[1].getAuth(app), db: m[2].getFirestore(app) };
    });
    function ms(v) { return v && v.toMillis ? v.toMillis() : (v || 0); }
    function shape(snap) {
      var d = snap.data();
      d.id = snap.id;
      d.createdAt = ms(d.createdAt);
      if (d.lastActivity !== undefined) d.lastActivity = ms(d.lastActivity);
      return d;
    }
    function user(u) { return u ? { uid: u.uid, email: u.email, emailVerified: u.emailVerified } : null; }
    return {
      onAuth: function (cb) { ready.then(function (k) { k.A.onAuthStateChanged(k.auth, function (u) { cb(user(u)); }); }); },
      signUp: function (email, pw) {
        return ready.then(function (k) {
          return k.A.createUserWithEmailAndPassword(k.auth, email, pw).then(function (c) {
            k.A.sendEmailVerification(c.user).catch(function () {});
            return user(c.user);
          });
        });
      },
      signIn: function (email, pw) { return ready.then(function (k) { return k.A.signInWithEmailAndPassword(k.auth, email, pw); }); },
      signOut: function () { return ready.then(function (k) { return k.A.signOut(k.auth); }); },
      resetPassword: function (email) { return ready.then(function (k) { return k.A.sendPasswordResetEmail(k.auth, email); }); },
      resendVerification: function () { return ready.then(function (k) { return k.A.sendEmailVerification(k.auth.currentUser); }); },
      getMember: function (id) {
        return ready.then(function (k) {
          return k.F.getDoc(k.F.doc(k.db, "members", id)).then(function (s) { return s.exists() ? s.data() : null; });
        });
      },
      createMember: function (id, m) {
        return ready.then(function (k) {
          return k.F.setDoc(k.F.doc(k.db, "members", id), {
            name: m.name, institution: m.institution, approved: false, createdAt: k.F.serverTimestamp()
          });
        });
      },
      listTopics: function () {
        return ready.then(function (k) {
          var q = k.F.query(k.F.collection(k.db, "topics"), k.F.orderBy("lastActivity", "desc"), k.F.limit(150));
          return k.F.getDocs(q).then(function (s) { return s.docs.map(shape); });
        });
      },
      getTopic: function (id) {
        return ready.then(function (k) {
          return k.F.getDoc(k.F.doc(k.db, "topics", id)).then(function (s) { return s.exists() ? shape(s) : null; });
        });
      },
      listReplies: function (id) {
        return ready.then(function (k) {
          var q = k.F.query(k.F.collection(k.db, "topics", id, "replies"), k.F.orderBy("createdAt", "asc"));
          return k.F.getDocs(q).then(function (s) { return s.docs.map(shape); });
        });
      },
      addTopic: function (t) {
        return ready.then(function (k) {
          return k.F.addDoc(k.F.collection(k.db, "topics"), {
            category: t.category, title: t.title, body: t.body, authorUid: t.authorUid,
            authorName: t.authorName, institution: t.institution, pinned: false, replyCount: 0,
            createdAt: k.F.serverTimestamp(), lastActivity: k.F.serverTimestamp()
          }).then(function (r) { return r.id; });
        });
      },
      addReply: function (tid, r) {
        return ready.then(function (k) {
          var F = k.F, batch = F.writeBatch(k.db);
          var ref = F.doc(F.collection(k.db, "topics", tid, "replies"));
          batch.set(ref, {
            body: r.body, authorUid: r.authorUid, authorName: r.authorName,
            institution: r.institution, createdAt: F.serverTimestamp()
          });
          batch.update(F.doc(k.db, "topics", tid), { replyCount: F.increment(1), lastActivity: F.serverTimestamp() });
          return batch.commit();
        });
      },
      deleteReply: function (tid, rid) {
        return ready.then(function (k) {
          var F = k.F, batch = F.writeBatch(k.db);
          batch.delete(F.doc(k.db, "topics", tid, "replies", rid));
          batch.update(F.doc(k.db, "topics", tid), { replyCount: F.increment(-1) });
          return batch.commit();
        });
      },
      deleteTopic: function (tid) {
        return ready.then(function (k) {
          var F = k.F;
          return F.getDocs(F.collection(k.db, "topics", tid, "replies")).then(function (s) {
            var batch = F.writeBatch(k.db);
            s.docs.forEach(function (d) { batch.delete(d.ref); });
            batch.delete(F.doc(k.db, "topics", tid));
            return batch.commit();
          });
        });
      },
      pinTopic: function (tid, on) {
        return ready.then(function (k) { return k.F.updateDoc(k.F.doc(k.db, "topics", tid), { pinned: !!on }); });
      },
      listMembers: function () {
        return ready.then(function (k) {
          return k.F.getDocs(k.F.collection(k.db, "members")).then(function (s) {
            return s.docs.map(function (d) { var x = d.data(); x.uid = d.id; x.createdAt = ms(x.createdAt); return x; });
          });
        });
      },
      setApproved: function (id, on) {
        return ready.then(function (k) { return k.F.updateDoc(k.F.doc(k.db, "members", id), { approved: !!on }); });
      },
      removeMember: function (id) {
        return ready.then(function (k) { return k.F.deleteDoc(k.F.doc(k.db, "members", id)); });
      }
    };
  }

  /* ---------------------------------------------------------- shell */
  function bar() {
    var b = h("div", { class: "board-bar" });
    if (demo) b.appendChild(msg("info", "Demo mode. Nothing here is saved to a server. Posts stay in this browser only. To try the admin tools, join with the admin email address."));
    var row = h("div", { class: "board-bar-row" });
    if (state.user) {
      var name = state.member ? state.member.name : state.user.email;
      row.appendChild(h("span", null, "Signed in as ", h("strong", null, name), isAdmin() ? " (admin)" : ""));
      var links = h("span", { class: "bar-links" });
      if (isAdmin()) links.appendChild(h("a", { href: "#/admin" }, "Admin"));
      links.appendChild(h("button", { type: "button", class: "linklike", onclick: function () {
        api.signOut().then(function () { state.flash = ""; go("#/"); });
      } }, "Sign out"));
      row.appendChild(links);
    } else {
      row.appendChild(h("span", null, "Reading is open to everyone. To post, you need an account."));
      row.appendChild(h("span", { class: "bar-links" },
        h("a", { href: "#/signin" }, "Sign in"),
        h("a", { class: "btn btn-primary btn-small", href: "#/join" }, "Join")
      ));
    }
    b.appendChild(row);

    if (state.user && !state.member && !isAdmin()) {
      b.appendChild(msg("info", "Your sign-in worked, but your profile is not finished. Please finish it below."));
    } else if (state.user && !isAdmin() && state.member && !state.member.approved) {
      b.appendChild(msg("info", "Your account is waiting for my approval. You can read everything now, and you can post once I approve you. This usually takes a day or two."));
    }
    if (state.user && !state.user.emailVerified) {
      var note = h("p", { class: "notice notice-info", role: "status" },
        "Please confirm your email address using the message we sent you. Check your spam folder. ",
        h("button", { type: "button", class: "linklike", onclick: function (e) {
          e.target.disabled = true;
          api.resendVerification().then(function () { e.target.textContent = "Sent again."; }, function (err) { e.target.textContent = friendly(err); });
        } }, "Send it again")
      );
      b.appendChild(note);
    }
    if (isAdmin() === false && S.adminEmail && state.user && String(state.user.email).toLowerCase() === String(S.adminEmail).toLowerCase() && !state.user.emailVerified) {
      b.appendChild(msg("info", "Admin tools turn on once you confirm your email address."));
    }
    if (state.flash) { b.appendChild(msg("ok", state.flash)); state.flash = ""; }
    return b;
  }
  function show(content) {
    root.textContent = "";
    root.appendChild(bar());
    append(root, content);
  }
  function loading() { show(h("p", { class: "fine" }, "Loading…")); }
  function failed(err) {
    show([msg("error", friendly(err)), h("p", null, h("a", { href: "#/" }, "Back to the board"))]);
  }

  /* ---------------------------------------------------------- views */
  function viewList() {
    loading();
    api.listTopics().then(function (topics) {
      topics.sort(function (a, b) {
        if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
        return (b.lastActivity || 0) - (a.lastActivity || 0);
      });
      var head = h("div", { class: "board-head" });
      var chips = h("div", { class: "topics", role: "group", "aria-label": "Filter by category" });
      ["All"].concat(CATEGORIES).forEach(function (c) {
        chips.appendChild(h("button", {
          type: "button", class: "chip", "aria-pressed": c === state.filter ? "true" : "false",
          onclick: function () { state.filter = c; viewList(); }
        }, c));
      });
      head.appendChild(chips);
      if (canPost()) head.appendChild(h("a", { class: "btn btn-primary", href: "#/new" }, "Start a topic"));
      else if (!state.user) head.appendChild(h("a", { class: "btn btn-primary", href: "#/join" }, "Join to post"));

      var shown = topics.filter(function (t) { return state.filter === "All" || t.category === state.filter; });
      var list = h("ul", { class: "topic-list" });
      shown.forEach(function (t) {
        var meta = [t.category, t.authorName + (t.institution ? ", " + t.institution : ""), when(t.lastActivity || t.createdAt),
          (t.replyCount || 0) + ((t.replyCount || 0) === 1 ? " reply" : " replies")].join(" · ");
        list.appendChild(h("li", { class: "topic" + (t.pinned ? " is-pinned" : "") },
          h("h3", null, h("a", { href: "#/t/" + t.id }, t.title), t.pinned ? h("span", { class: "pin" }, "Pinned") : null),
          h("p", { class: "meta" }, meta)
        ));
      });
      show([
        head,
        shown.length ? list : h("p", { class: "empty" }, topics.length ? "Nothing in this category yet." : "No topics yet. The first one is yours."),
      ]);
    }).catch(failed);
  }

  function viewTopic(id) {
    loading();
    Promise.all([api.getTopic(id), api.listReplies(id)]).then(function (res) {
      var t = res[0], replies = res[1];
      if (!t) { show([msg("error", "That topic is not here. It may have been removed."), h("p", null, h("a", { href: "#/" }, "Back to the board"))]); return; }
      var mine = state.user && t.authorUid === state.user.uid;
      var out = [h("p", null, h("a", { href: "#/" }, "← All topics"))];
      var art = h("article", { class: "post" },
        h("p", { class: "eyebrow" }, t.category),
        h("h2", null, t.title),
        h("p", { class: "meta" }, t.authorName + (t.institution ? ", " + t.institution : "") + " · " + when(t.createdAt)),
        bodyNode(t.body)
      );
      var tools = h("p", { class: "post-tools" });
      if (isAdmin()) {
        tools.appendChild(h("button", { type: "button", class: "linklike", onclick: function () {
          api.pinTopic(t.id, !t.pinned).then(function () { viewTopic(t.id); }, failed);
        } }, t.pinned ? "Unpin" : "Pin to top"));
      }
      if (isAdmin() || (mine && !(t.replyCount > 0))) {
        tools.appendChild(h("button", { type: "button", class: "linklike danger", onclick: function () {
          if (!window.confirm("Delete this topic" + (isAdmin() && replies.length ? " and its replies" : "") + "? This cannot be undone.")) return;
          api.deleteTopic(t.id).then(function () { state.flash = "Topic deleted."; go("#/"); }, failed);
        } }, "Delete topic"));
      }
      if (tools.childNodes.length) art.appendChild(tools);
      out.push(art);

      out.push(h("h3", { class: "replies-head" }, replies.length + (replies.length === 1 ? " reply" : " replies")));
      var rl = h("ul", { class: "reply-list" });
      replies.forEach(function (r) {
        var li = h("li", { class: "reply" },
          h("p", { class: "meta" }, r.authorName + (r.institution ? ", " + r.institution : "") + " · " + when(r.createdAt)),
          bodyNode(r.body)
        );
        if (isAdmin() || (state.user && r.authorUid === state.user.uid)) {
          li.appendChild(h("p", { class: "post-tools" }, h("button", { type: "button", class: "linklike danger", onclick: function () {
            if (!window.confirm("Delete this reply? This cannot be undone.")) return;
            api.deleteReply(t.id, r.id).then(function () { viewTopic(t.id); }, failed);
          } }, "Delete reply")));
        }
        rl.appendChild(li);
      });
      if (replies.length) out.push(rl);

      if (canPost()) {
        var form = h("form", { class: "board-form", novalidate: true },
          field("reply-body", "Your reply", { type: "textarea", rows: 5, max: 6000 }),
          h("button", { class: "btn btn-primary", type: "submit" }, "Post reply")
        );
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var body = form.elements["reply-body"].value.trim();
          if (!body) { setNote(form, "error", "Please write something first."); return; }
          lock(form, true);
          api.addReply(t.id, { body: body, authorUid: state.user.uid, authorName: state.member.name, institution: state.member.institution })
            .then(function () { viewTopic(t.id); }, function (err) { lock(form, false); setNote(form, "error", friendly(err)); });
        });
        out.push(h("h3", null, "Add a reply"), form);
      } else {
        out.push(h("p", { class: "fine" }, state.user
          ? "You can reply once your account is approved."
          : [h("a", { href: "#/signin" }, "Sign in"), " or ", h("a", { href: "#/join" }, "join"), " to reply."]));
      }
      show(out);
    }).catch(failed);
  }

  function viewNew() {
    if (!canPost()) { go(state.user ? "#/" : "#/signin"); return; }
    var form = h("form", { class: "board-form", novalidate: true },
      field("new-category", "Category", { type: "select", options: CATEGORIES }),
      field("new-title", "Title", { max: 140, hint: "A specific question works better than a broad one." }),
      field("new-body", "Your post", { type: "textarea", rows: 9, max: 8000, hint: "Leave out student names. Remember that anyone can read this." }),
      h("button", { class: "btn btn-primary", type: "submit" }, "Post topic")
    );
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var title = form.elements["new-title"].value.trim(), body = form.elements["new-body"].value.trim();
      if (!title || !body) { setNote(form, "error", "Please add a title and some text."); return; }
      lock(form, true);
      api.addTopic({ category: form.elements["new-category"].value, title: title, body: body,
        authorUid: state.user.uid, authorName: state.member.name, institution: state.member.institution })
        .then(function (id) { go("#/t/" + id); }, function (err) { lock(form, false); setNote(form, "error", friendly(err)); });
    });
    show([h("p", null, h("a", { href: "#/" }, "← All topics")), h("h2", null, "Start a topic"), form]);
  }

  function profileForm(intro, onDone) {
    var form = h("form", { class: "board-form", novalidate: true },
      intro,
      field("p-name", "Your name", { autocomplete: "name", max: 80 }),
      field("p-inst", "Your college or university", { max: 120 }),
      h("button", { class: "btn btn-primary", type: "submit" }, "Save profile")
    );
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.elements["p-name"].value.trim(), inst = form.elements["p-inst"].value.trim();
      if (!name || !inst) { setNote(form, "error", "Please fill in both fields."); return; }
      lock(form, true);
      api.createMember(state.user.uid, { name: name, institution: inst })
        .then(function () { return api.getMember(state.user.uid); })
        .then(function (m) { state.member = m; onDone(); }, function (err) { lock(form, false); setNote(form, "error", friendly(err)); });
    });
    return form;
  }

  function viewJoin() {
    if (state.user) {
      if (!state.member) {
        show([h("h2", null, "Finish your profile"), profileForm(h("p", null, "Your name and college appear on your posts."), function () {
          state.flash = isAdmin() ? "Profile saved." : "Profile saved. I will review your account soon."; go("#/");
        })]);
      } else { go("#/"); }
      return;
    }
    var form = h("form", { class: "board-form", novalidate: true },
      h("p", null, "Anyone can read the board. To post, make an account. I approve each one by hand, which keeps spam out. It usually takes a day or two."),
      field("j-name", "Your name", { autocomplete: "name", max: 80 }),
      field("j-inst", "Your college or university", { max: 120 }),
      field("j-email", "Email address", { type: "email", autocomplete: "email", max: 120, hint: "Your email is never shown on the board." }),
      field("j-pw", "Password", { type: "password", autocomplete: "new-password", min: 8, max: 100, hint: "At least 8 characters." }),
      h("div", { class: "field check" },
        h("input", { id: "j-agree", type: "checkbox", required: true }),
        h("label", { for: "j-agree" }, "I have read the ground rules below and understand that posts here are public.")
      ),
      h("button", { class: "btn btn-primary", type: "submit" }, "Create account")
    );
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = form.elements, name = f["j-name"].value.trim(), inst = f["j-inst"].value.trim(),
        email = f["j-email"].value.trim(), pw = f["j-pw"].value;
      if (!name || !inst || !email) { setNote(form, "error", "Please fill in every field."); return; }
      if (pw.length < 8) { setNote(form, "error", "Please choose a password with at least 8 characters."); return; }
      if (!f["j-agree"].checked) { setNote(form, "error", "Please tick the box to confirm you have read the ground rules."); return; }
      lock(form, true); signingUp = true;
      api.signUp(email, pw).then(function (u) {
        state.user = u;
        return api.createMember(u.uid, { name: name, institution: inst });
      }).then(function () { return api.getMember(state.user.uid); })
        .then(function (m) {
          state.member = m; signingUp = false;
          notifyAdmin(name, inst, email);
          state.flash = "Welcome, " + name + ". Check your email to confirm your address. I will approve your account soon, and then you can post.";
          go("#/");
        }, function (err) { signingUp = false; lock(form, false); setNote(form, "error", friendly(err)); });
    });
    show([h("h2", null, "Join the board"), form,
      h("p", { class: "fine" }, "Already have an account? ", h("a", { href: "#/signin" }, "Sign in"), "."),
      S.contactEmail ? h("p", { class: "fine" }, "Trouble joining, or a question first? ",
        h("a", { href: "mailto:" + S.contactEmail + "?subject=" + encodeURIComponent("Discussion board: joining") }, "Write to me"),
        ".") : null]);
  }

  function viewSignIn() {
    if (state.user) { go("#/"); return; }
    var form = h("form", { class: "board-form", novalidate: true },
      field("s-email", "Email address", { type: "email", autocomplete: "email" }),
      field("s-pw", "Password", { type: "password", autocomplete: "current-password" }),
      h("button", { class: "btn btn-primary", type: "submit" }, "Sign in"),
      h("p", { class: "fine" }, h("button", { type: "button", class: "linklike", onclick: function () {
        var email = form.elements["s-email"].value.trim();
        if (!email) { setNote(form, "error", "Type your email address above first, then choose this link again."); return; }
        api.resetPassword(email).then(function () {
          setNote(form, "ok", "If that address has an account, a reset link is on its way. Check your spam folder.");
        }, function (err) { setNote(form, "error", friendly(err)); });
      } }, "Forgot your password?"))
    );
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = form.elements["s-email"].value.trim(), pw = form.elements["s-pw"].value;
      if (!email || !pw) { setNote(form, "error", "Please enter your email and password."); return; }
      lock(form, true);
      api.signIn(email, pw).then(function () { go("#/"); }, function (err) { lock(form, false); setNote(form, "error", friendly(err)); });
    });
    show([h("h2", null, "Sign in"), form, h("p", { class: "fine" }, "New here? ", h("a", { href: "#/join" }, "Join the board"), ".")]);
  }

  function viewAdmin() {
    if (!isAdmin()) { go("#/"); return; }
    loading();
    api.listMembers().then(function (members) {
      members.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      var pending = members.filter(function (m) { return !m.approved; });
      var approved = members.filter(function (m) { return m.approved; });
      function row(m, isPending) {
        var li = h("li", { class: "member" },
          h("div", null, h("strong", null, m.name), h("br"), h("span", { class: "meta" }, m.institution + (m.createdAt ? " · joined " + when(m.createdAt) : "")))
        );
        var actions = h("div", { class: "member-actions" });
        actions.appendChild(h("button", { type: "button", class: "btn btn-small " + (isPending ? "btn-primary" : "btn-quiet"), onclick: function () {
          api.setApproved(m.uid, isPending).then(viewAdmin, failed);
        } }, isPending ? "Approve" : "Revoke"));
        actions.appendChild(h("button", { type: "button", class: "btn btn-small btn-quiet", onclick: function () {
          if (!window.confirm("Remove " + m.name + " from the member list?")) return;
          api.removeMember(m.uid).then(viewAdmin, failed);
        } }, isPending ? "Decline" : "Remove"));
        li.appendChild(actions);
        return li;
      }
      var pl = h("ul", { class: "member-list" }, pending.map(function (m) { return row(m, true); }));
      var al = h("ul", { class: "member-list" }, approved.map(function (m) { return row(m, false); }));
      show([
        h("p", null, h("a", { href: "#/" }, "← All topics")),
        h("h2", null, "Admin"),
        h("h3", null, "Waiting for approval (" + pending.length + ")"),
        pending.length ? pl : h("p", { class: "empty" }, "No one is waiting."),
        h("h3", null, "Approved members (" + approved.length + ")"),
        approved.length ? al : h("p", { class: "empty" }, "No approved members yet."),
        h("p", { class: "fine" }, "To delete a post, open it and use the delete link. Removing a member does not delete their posts.")
      ]);
    }).catch(failed);
  }

  /* ---------------------------------------------------------- router */
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/");
    var gate = state.user && !state.member && !isAdmin();
    var r = parts[0];
    if (gate && r !== "join") { go("#/join"); return; }
    if (r === "t" && parts[1]) viewTopic(parts[1]);
    else if (r === "new") viewNew();
    else if (r === "join") viewJoin();
    else if (r === "signin") viewSignIn();
    else if (r === "admin") viewAdmin();
    else viewList();
    if (r) root.scrollIntoView({ block: "start" });
  }

  /* ---------------------------------------------------------- start */
  if (!hasFirebase && !demo) {
    root.appendChild(h("div", { class: "card soon" },
      h("h3", null, "The board opens soon"),
      h("p", null, "The discussion board is being set up. The newsletter is the quickest way to hear when it opens."),
      h("p", null, h("a", { class: "btn btn-primary", href: "newsletter.html" }, "Subscribe to the newsletter"))
    ));
    return;
  }

  try {
    api = demo ? makeDemo() : makeFirebase();
  } catch (e) {
    root.appendChild(msg("error", "The board could not start. Please try again later."));
    return;
  }
  root.appendChild(h("p", { class: "fine" }, "Loading…"));

  var first = true;
  api.onAuth(function (u) {
    if (signingUp) return;
    state.user = u; state.member = null;
    var done = function () {
      if (first) { first = false; window.addEventListener("hashchange", route); }
      route();
    };
    if (!u) { done(); return; }
    api.getMember(u.uid).then(function (m) { state.member = m; done(); }, function () { done(); });
  });
})();
