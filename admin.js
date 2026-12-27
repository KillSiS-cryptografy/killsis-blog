document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("admin-box");
  var me = KS.currentUser();
  if (!me) {
    box.innerHTML = '<p class="red">ACCES INTERZIS.</p><p>Trebuie sa fii logat ca admin. <a href="login.html">Login</a></p>';
    return;
  }
  if (!me.is_admin) {
    box.innerHTML = '<p class="red">ACCES INTERZIS.</p><p>Esti logat ca <b>' + esc(me.username) +
      "</b>, dar nu esti admin. Doar KillSiS posteaza aici.</p>";
    return;
  }
  var CATS = ["general", "ispravi", "proiecte", "tutoriale", "anunturi"];
  var SEL = 'style="background:#000;color:#33ff66;border:2px inset #666;font-family:Courier New,monospace;font-size:15px;padding:5px"';
  var postsCache = [];
  var editingId = null;
  box.innerHTML =
    '<div class="box"><h3>:: DASHBOARD ::</h3><div class="in" id="dash">se incarca...</div></div>' +
    '<div class="box"><h3>:: BANDA DE ANUNT ::</h3><div class="in" id="announce-box">se incarca...</div></div>' +
    '<div class="box"><h3 id="post-form-title">:: POSTARE NOUA ::</h3><div class="in">' +
    '<form id="post-form">' +
    '<p>Titlu:<br><input type="text" id="pf-title" maxlength="160"></p>' +
    '<p>Categorie:<br><select id="pf-category" ' + SEL + ">" +
    CATS.map(function (c) { return '<option value="' + c + '">' + c + "</option>"; }).join("") +
    "</select></p>" +
    '<p>Taguri (separate cu virgula):<br><input type="text" id="pf-tags" maxlength="160" placeholder="github, lansare"></p>' +
    '<p>Textul (paragrafele separate cu un rand gol):<br><textarea id="pf-body" rows="12" maxlength="20000"></textarea></p>' +
    '<p><input type="submit" id="pf-submit" value="PUBLICA POSTAREA"> ' +
    '<button type="button" id="pf-cancel" style="display:none">RENUNTA LA EDITARE</button></p></form>' +
    '<p class="red" id="pf-err"></p></div></div>' +
    '<h3 class="mono" style="color:#33ff66">:: postarile existente ::</h3><div id="admin-posts"></div>' +
    '<div class="box"><h3>:: SONDAJ NOU ::</h3><div class="in" id="poll-box"></div></div>' +
    '<h3 class="mono" style="color:#33ff66">:: membri / moderare ::</h3><div id="admin-members"></div>' +
    '<h3 class="mono" style="color:#33ff66">:: comentarii recente ::</h3><div id="admin-comments"></div>';
  function unavailable(id, what) {
    document.getElementById(id).innerHTML = '<p class="small">' + esc(what) + " nu e disponibil inca.</p>";
  }
  function num(o, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (o && o[keys[i]] != null) return Number(o[keys[i]]) || 0;
    }
    return 0;
  }
  function loadDash() {
    var el = document.getElementById("dash");
    if (typeof KS.stats !== "function") {
      el.innerHTML = '<p class="small">Statisticile nu sunt disponibile inca. DB: ' +
        (KS.demo ? "local (browser)" : "Supabase") + "</p>";
      return;
    }
    KS.stats().then(function (s) {
      s = s || {};
      var rows = [
        ["postari", num(s, ["posts", "posts_count", "total_posts"])],
        ["comentarii", num(s, ["comments", "comments_count", "total_comments"])],
        ["membri", num(s, ["members", "users", "members_count", "users_count"])],
        ["shout-uri", num(s, ["shouts", "shouts_count", "total_shouts"])],
        ["reactii", num(s, ["reactions", "reactions_count", "total_reactions"])],
        ["vizite", num(s, ["views", "views_count", "total_views"])]
      ];
      el.innerHTML = '<p class="mono">root@killsis:~# status<br>DB: ' +
        esc(s.mode || s.db_mode || (KS.demo ? "local (browser)" : "Supabase")) + "</p>" +
        '<table class="archive"><tr>' + rows.map(function (r) {
          return "<th>" + r[0] + "</th>";
        }).join("") + "</tr><tr>" + rows.map(function (r) {
          return '<td class="mono" style="font-size:20px;text-align:center">' + r[1] + "</td>";
        }).join("") + "</tr></table>" +
        '<p class="small"><a href="statistici.html">statistici complete</a> | ' +
        '<a href="membri.html">membri</a> | <a href="shoutbox.html">shoutbox</a></p>';
    }).catch(function (e) {
      el.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
    });
  }
  function loadAnnounce() {
    var el = document.getElementById("announce-box");
    if (typeof KS.getSetting !== "function" || typeof KS.setSetting !== "function") {
      unavailable("announce-box", "Banda de anunt");
      return;
    }
    KS.getSetting("announce").then(function (v) {
      var text = "";
      if (typeof v === "string") text = v;
      else if (v) text = v.value || v.text || v.announce || "";
      el.innerHTML = '<form id="announce-form"><p>Textul benzii (gol = fara banda):<br>' +
        '<input type="text" id="announce-text" maxlength="200" value="' + esc(text) + '"></p>' +
        '<p><input type="submit" value="SALVEAZA ANUNTUL"></p></form><p class="red" id="announce-err"></p>';
      document.getElementById("announce-form").addEventListener("submit", function (ev) {
        ev.preventDefault();
        KS.setSetting("announce", document.getElementById("announce-text").value.trim())
          .then(function () {
            var e2 = document.getElementById("announce-err");
            e2.className = "green";
            e2.textContent = "Anunt salvat.";
          })
          .catch(function (e) { document.getElementById("announce-err").textContent = e.message; });
      });
    }).catch(function (e) {
      el.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
    });
  }
  function resetForm() {
    editingId = null;
    document.getElementById("post-form").reset();
    document.getElementById("post-form-title").textContent = ":: POSTARE NOUA ::";
    document.getElementById("pf-submit").value = "PUBLICA POSTAREA";
    document.getElementById("pf-cancel").style.display = "none";
    document.getElementById("pf-err").textContent = "";
  }
  function startEdit(p) {
    editingId = p.id;
    document.getElementById("pf-title").value = p.title || "";
    document.getElementById("pf-tags").value = p.tags || "";
    document.getElementById("pf-body").value = p.body || "";
    var cat = p.category || p.categorie || "general";
    document.getElementById("pf-category").value = CATS.indexOf(cat) !== -1 ? cat : "general";
    document.getElementById("post-form-title").textContent = ":: EDITEZI POSTAREA ::";
    document.getElementById("pf-submit").value = "SALVEAZA EDITAREA";
    document.getElementById("pf-cancel").style.display = "";
    document.getElementById("post-form").scrollIntoView();
  }
  function loadPosts() {
    KS.listPosts().then(function (posts) {
      postsCache = posts || [];
      var list = document.getElementById("admin-posts");
      if (!postsCache.length) {
        list.innerHTML = '<p class="small">Nicio postare.</p>';
        loadComments();
        return;
      }
      list.innerHTML = postsCache.map(function (p) {
        var pinned = !!(p.pinned || p.is_pinned);
        var cat = p.category || p.categorie || "";
        var pinBtn = typeof KS.pinPost === "function" ?
          ' <button type="button" class="pin-post" data-id="' + esc(p.id) + '">' +
          (pinned ? "DESPINDE" : "PIN") + "</button>" : "";
        var editBtn = typeof KS.editPost === "function" ?
          ' <button type="button" class="edit-post" data-id="' + esc(p.id) + '">EDITEAZA</button>' : "";
        return '<div class="gb-entry"><div class="who">' + esc(fmtDate(p.created_at)) +
          (pinned ? ' <span class="badge">PIN</span>' : "") +
          (cat ? ' <span class="small">[' + esc(cat) + "]</span>" : "") +
          '</div><p><a href="index.html#post/' + encodeURIComponent(p.id) + '">' + esc(p.title) +
          "</a>" + pinBtn + editBtn +
          ' <button type="button" class="del-post" data-id="' + esc(p.id) + '">STERGE</button></p></div>';
      }).join("");
      list.querySelectorAll(".del-post").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!confirm("Stergi postarea asta definitiv?")) return;
          KS.deletePost(b.getAttribute("data-id")).then(function () { loadPosts(); loadDash(); })
            .catch(function (e) { alert(e.message); });
        });
      });
      list.querySelectorAll(".pin-post").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = postsCache.filter(function (x) { return String(x.id) === b.getAttribute("data-id"); })[0];
          KS.pinPost(b.getAttribute("data-id"), !(p && (p.pinned || p.is_pinned)))
            .then(loadPosts).catch(function (e) { alert(e.message); });
        });
      });
      list.querySelectorAll(".edit-post").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = postsCache.filter(function (x) { return String(x.id) === b.getAttribute("data-id"); })[0];
          if (p) startEdit(p);
        });
      });
      loadComments();
    }).catch(function (e) {
      document.getElementById("admin-posts").innerHTML = '<p class="red">' + esc(e.message) + "</p>";
    });
  }
  function loadPoll() {
    var el = document.getElementById("poll-box");
    if (typeof KS.createPoll !== "function") {
      unavailable("poll-box", "Sondajul");
      return;
    }
    el.innerHTML = '<form id="poll-form">' +
      '<p>Intrebarea:<br><input type="text" id="poll-q" maxlength="160"></p>' +
      '<p>Optiunile (cate una pe rand, minim 2):<br>' +
      '<textarea id="poll-opts" rows="5" maxlength="1000" placeholder="da&#10;nu&#10;poate"></textarea></p>' +
      '<p><input type="submit" value="LANSEAZA SONDAJUL"></p></form><p class="red" id="poll-err"></p>';
    document.getElementById("poll-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var q = document.getElementById("poll-q").value.trim();
      var opts = document.getElementById("poll-opts").value.split("\n")
        .map(function (s) { return s.trim(); }).filter(Boolean);
      var err = document.getElementById("poll-err");
      if (!q || opts.length < 2) {
        err.textContent = "Intrebare + minim 2 optiuni.";
        return;
      }
      KS.createPoll(q, opts).then(function () {
        err.className = "green";
        err.textContent = "Sondaj lansat.";
        document.getElementById("poll-form").reset();
        loadDash();
      }).catch(function (e) { err.textContent = e.message; });
    });
  }
  function loadMembers() {
    var el = document.getElementById("admin-members");
    if (typeof KS.members !== "function") {
      unavailable("admin-members", "Moderarea membrilor");
      return;
    }
    KS.members().then(function (rows) {
      var list = Array.isArray(rows) ? rows : (rows && (rows.members || rows.rows)) || [];
      if (!list.length) {
        el.innerHTML = '<p class="small">Niciun membru inca.</p>';
        return;
      }
      el.innerHTML = list.map(function (m) {
        var banned = !!(m.banned || m.is_banned || m.banat);
        var btn = "";
        if (String(m.id) === String(me.id)) {
          btn = ' <span class="small">(tu)</span>';
        } else if (typeof KS.banUser === "function") {
          btn = ' <button type="button" class="ban-user" data-id="' + esc(m.id) + '" data-banned="' +
            (banned ? "1" : "0") + '">' + (banned ? "DEBANEAZA" : "BANEAZA") + "</button>";
        }
        return '<div class="gb-entry"><div class="who">' +
          esc(m.avatar_symbol || m.avatar || "[#]") + ' <a href="profil.html?id=' +
          encodeURIComponent(m.id || "") + '">' + esc(m.username || "anonymous") + "</a>" +
          (m.is_admin ? ' <span class="badge">ROOT</span>' : "") +
          (banned ? ' <span class="badge">BANAT</span>' : "") + btn + "</div></div>";
      }).join("");
      el.querySelectorAll(".ban-user").forEach(function (b) {
        b.addEventListener("click", function () {
          var ban = b.getAttribute("data-banned") !== "1";
          if (!confirm(ban ? "Banezi userul asta?" : "Debanezi userul asta?")) return;
          KS.banUser(b.getAttribute("data-id"), ban).then(loadMembers)
            .catch(function (e) { alert(e.message); });
        });
      });
    }).catch(function (e) {
      el.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
    });
  }
  function loadComments() {
    var el = document.getElementById("admin-comments");
    if (!postsCache.length) {
      el.innerHTML = '<p class="small">Nicio postare, niciun comentariu.</p>';
      return;
    }
    Promise.all(postsCache.map(function (p) {
      return KS.listComments(p.id).then(function (cs) {
        return (cs || []).map(function (c) {
          c._postTitle = p.title;
          return c;
        });
      }).catch(function () { return []; });
    })).then(function (groups) {
      var all = [];
      groups.forEach(function (g) { all = all.concat(g); });
      all.sort(function (a, b) { return String(b.created_at) < String(a.created_at) ? -1 : 1; });
      all = all.slice(0, 30);
      if (!all.length) {
        el.innerHTML = '<p class="small">Niciun comentariu inca.</p>';
        return;
      }
      el.innerHTML = all.map(function (c) {
        var del = typeof KS.deleteComment === "function" ?
          ' <button type="button" class="del-comment" data-id="' + esc(c.id) + '">STERGE</button>' : "";
        return '<div class="comment"><div class="who">' + esc(c.author_name || "anonymous") +
          ' <span class="small">' + esc(fmtDate(c.created_at)) + " la " + esc(c._postTitle || "") +
          "</span>" + del + "</div><p>" + esc(c.body) + "</p></div>";
      }).join("") + (typeof KS.deleteComment === "function" ? "" :
        '<p class="small">Stergerea comentariilor nu e disponibila inca.</p>');
      el.querySelectorAll(".del-comment").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!confirm("Stergi comentariul asta?")) return;
          KS.deleteComment(b.getAttribute("data-id")).then(function () { loadComments(); loadDash(); })
            .catch(function (e) { alert(e.message); });
        });
      });
    });
  }
  document.getElementById("pf-cancel").addEventListener("click", resetForm);
  document.getElementById("post-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var title = document.getElementById("pf-title").value.trim();
    var tags = document.getElementById("pf-tags").value.trim();
    var body = document.getElementById("pf-body").value.trim();
    var category = document.getElementById("pf-category").value;
    var err = document.getElementById("pf-err");
    if (!title || !body) {
      err.textContent = "Titlul si textul sunt obligatorii.";
      return;
    }
    var job;
    if (editingId) {
      if (typeof KS.editPost !== "function") {
        err.textContent = "Editarea nu e disponibila inca.";
        return;
      }
      job = KS.editPost(editingId, { title: title, tags: tags, body: body, category: category });
    } else {
      job = KS.createPost(title, tags, body, category);
    }
    job.then(function () {
      if (editingId) {
        resetForm();
        loadPosts();
        loadDash();
      } else {
        location.href = "index.html";
      }
    }).catch(function (e) { err.textContent = e.message; });
  });
  loadDash();
  loadAnnounce();
  loadPosts();
  loadPoll();
  loadMembers();
});
