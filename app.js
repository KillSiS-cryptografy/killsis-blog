function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function fmtDate(iso) {
  if (!iso) return "";
  return String(iso).slice(0, 10);
}
function paras(body) {
  return String(body || "").split(/\n\s*\n/).filter(function (p) { return p.trim(); });
}
function tagsOf(p) {
  return String(p.tags || "").split(",").map(function (t) { return t.trim(); }).filter(Boolean);
}
function authorLink(name, id) {
  if (!id) return "<b>" + esc(name || "anonymous") + "</b>";
  return '<a href="profil.html?id=' + encodeURIComponent(id) + '"><b>' + esc(name) + "</b></a>";
}
function postHtml(p, full, commentCount) {
  var ps = paras(p.body);
  var shown = full ? ps : ps.slice(0, 2);
  var h = '<div class="post"><h2><a href="index.html#post/' + encodeURIComponent(p.id) + '">' + esc(p.title) + "</a></h2>";
  h += '<div class="meta">postat pe ' + esc(fmtDate(p.created_at)) + " de " + authorLink(p.author_name || "KillSiS", p.author_id) + " | taguri: ";
  tagsOf(p).forEach(function (t) { h += '<span class="tag">#' + esc(t) + "</span> "; });
  h += "</div>";
  shown.forEach(function (t) { h += "<p>" + esc(t) + "</p>"; });
  if (!full && ps.length > 2) h += '<p><a href="index.html#post/' + encodeURIComponent(p.id) + '">citeste tot &gt;&gt;&gt;</a></p>';
  if (!full) {
    h += '<p class="small">[ <a href="index.html#post/' + encodeURIComponent(p.id) + '">comentarii (' +
      (commentCount || 0) + ")</a> ]</p>";
  }
  if (full) {
    h += '<div id="comments"></div>';
    h += '<p><a href="index.html">&lt;&lt;&lt; inapoi la prima pagina</a></p>';
  }
  return h + "</div>";
}
function commentForm(postId, parentId) {
  var me = KS.currentUser();
  var who = me ? "comentezi ca <b>" + esc(me.username) + "</b>" :
    'comentezi ca <b>anonymous</b> (sau <a href="login.html">logheaza-te</a>)';
  return '<form class="comment-form" data-post="' + esc(postId) + '" data-parent="' + esc(parentId || "") + '">' +
    '<div class="small">' + who + "</div>" +
    '<textarea rows="3" maxlength="2000" placeholder="scrie comentariul..."></textarea>' +
    '<p><input type="submit" value="' + (parentId ? "RASPUNDE" : "TRIMITE COMENTARIUL") + '"></p></form>';
}
function renderComments(postId) {
  var box = document.getElementById("comments");
  if (!box) return;
  KS.listComments(postId).then(function (comments) {
    var tops = comments.filter(function (c) { return !c.parent_id; });
    var h = '<hr class="sep"><h3 class="mono" style="color:#33ff66">:: comentarii (' + comments.length + ") ::</h3>";
    if (!comments.length) h += '<p class="small">Niciun comentariu inca. Sparge gheata.</p>';
    tops.forEach(function (c) {
      h += '<div class="comment"><div class="who">' + authorLink(c.author_name, c.author_id) +
        ' <span class="small">' + esc(fmtDate(c.created_at)) + "</span></div><p>" + esc(c.body) + "</p>" +
        '<p class="small">[ <a href="#" class="reply-link" data-id="' + esc(c.id) + '">reply</a> ]</p>' +
        '<div class="reply-slot" id="reply-' + esc(c.id) + '"></div>';
      comments.filter(function (r) { return r.parent_id === c.id; }).forEach(function (r) {
        h += '<div class="comment reply"><div class="who">' + authorLink(r.author_name, r.author_id) +
          ' <span class="small">' + esc(fmtDate(r.created_at)) + "</span></div><p>" + esc(r.body) + "</p></div>";
      });
      h += "</div>";
    });
    h += commentForm(postId, null);
    box.innerHTML = h;
    box.querySelectorAll(".reply-link").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var slot = document.getElementById("reply-" + a.getAttribute("data-id"));
        slot.innerHTML = slot.innerHTML ? "" : commentForm(postId, a.getAttribute("data-id"));
        bindCommentForms(postId);
      });
    });
    bindCommentForms(postId);
  }).catch(function (e) {
    box.innerHTML = '<p class="red">Comentariile nu s-au putut incarca: ' + esc(e.message) + "</p>";
  });
}
function bindCommentForms(postId) {
  document.querySelectorAll(".comment-form").forEach(function (form) {
    if (form.getAttribute("data-bound")) return;
    form.setAttribute("data-bound", "1");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var body = form.querySelector("textarea").value;
      KS.addComment(postId, body, form.getAttribute("data-parent") || null)
        .then(function () { renderComments(postId); updateNav(); })
        .catch(function (e) { alert(e.message); });
    });
  });
}
function renderPosts() {
  var box = document.getElementById("posts");
  if (!box) return;
  Promise.all([KS.listPosts(), KS.commentCounts()]).then(function (r) {
    var posts = r[0] || [], counts = r[1] || {};
    var hash = location.hash || "";
    if (hash.indexOf("#post/") === 0) {
      var want = decodeURIComponent(hash.slice(6));
      for (var i = 0; i < posts.length; i++) {
        if (String(posts[i].id) === want) {
          box.innerHTML = postHtml(posts[i], true, counts[posts[i].id]);
          document.title = posts[i].title + " - KillSiS";
          window.scrollTo(0, 0);
          renderComments(posts[i].id);
          return;
        }
      }
      box.innerHTML = '<p class="red">Postarea nu exista.</p><p><a href="index.html">&lt;&lt;&lt; inapoi</a></p>';
      return;
    }
    if (!posts.length) {
      box.innerHTML = '<p class="small">Nicio postare inca.</p>';
      return;
    }
    box.innerHTML = posts.map(function (p) { return postHtml(p, false, counts[p.id]); }).join("");
  }).catch(function (e) {
    box.innerHTML = '<p class="red">Postarile nu s-au putut incarca: ' + esc(e.message) + "</p>";
  });
}
function renderArchive() {
  var box = document.getElementById("archive");
  if (!box) return;
  KS.listPosts().then(function (posts) {
    var h = '<table class="archive"><tr><th>Data</th><th>Titlu</th><th>Taguri</th></tr>';
    (posts || []).forEach(function (p) {
      h += "<tr><td>" + esc(fmtDate(p.created_at)) + '</td><td><a href="index.html#post/' +
        encodeURIComponent(p.id) + '">' + esc(p.title) + "</a></td><td>" + esc(tagsOf(p).join(", ")) + "</td></tr>";
    });
    box.innerHTML = h + "</table>";
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
}
function updateNav() {
  var slot = document.getElementById("nav-auth");
  if (!slot) return;
  var me = KS.currentUser();
  if (!me) {
    slot.innerHTML = '[ <a href="login.html">LOGIN</a> ]';
    return;
  }
  slot.innerHTML = '[ <a href="profil.html">' + esc(me.username) + (me.is_admin ? " (admin)" : "") + '</a> ]' +
    ' [ <a href="mesaje.html">MESAJE <span id="badge-msg"></span></a> ]' +
    ' [ <a href="notificari.html">NOTIFICARI <span id="badge-notif"></span></a> ]' +
    (me.is_admin ? ' [ <a href="admin.html">ADMIN</a> ]' : "") +
    ' [ <a href="#" id="logout-link">LOGOUT</a> ]';
  var out = document.getElementById("logout-link");
  if (out) out.addEventListener("click", function (ev) {
    ev.preventDefault();
    KS.logout().then(function () { location.href = "index.html"; });
  });
  KS.counts().then(function (c) {
    var bm = document.getElementById("badge-msg");
    var bn = document.getElementById("badge-notif");
    if (bm && c.messages) bm.innerHTML = '<span class="badge">' + c.messages + "</span>";
    if (bn && c.notifications) bn.innerHTML = '<span class="badge">' + c.notifications + "</span>";
  });
}
function demoBanner() {
  if (!KS.demo) return;
  var nav = document.querySelector("nav");
  if (!nav) return;
  var div = document.createElement("div");
  div.className = "demo-banner";
  div.textContent = "MOD DEMO LOCAL: conturile, comentariile si mesajele traiesc doar in browserul tau. Pentru multi-user real, vezi README (Supabase).";
  nav.parentNode.insertBefore(div, nav.nextSibling);
}
function counter() {
  var el = document.getElementById("counter");
  if (!el) return;
  var n = parseInt(localStorage.getItem("killsis_hits") || "13337", 10) + 1;
  localStorage.setItem("killsis_hits", String(n));
  var s = String(n);
  while (s.length < 8) s = "0" + s;
  var h = '<div class="digits">';
  for (var i = 0; i < s.length; i++) h += "<span>" + s[i] + "</span>";
  el.innerHTML = h + '</div><div class="small">esti vizitatorul nr. ' + n + "</div>";
}
function clock() {
  var el = document.getElementById("clock");
  if (!el) return;
  function tick() {
    var d = new Date();
    function pad(x) { return (x < 10 ? "0" : "") + x; }
    el.textContent = pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear() +
      "  " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }
  tick();
  setInterval(tick, 1000);
}
function stars() {
  var c = document.getElementById("stars");
  if (!c) return;
  var ctx = c.getContext("2d");
  function draw() {
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
    for (var i = 0; i < 160; i++) {
      var g = 60 + Math.floor(Math.random() * 140);
      ctx.fillStyle = "rgb(" + g + "," + g + "," + g + ")";
      ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 1.4, 1.4);
    }
  }
  draw();
  window.addEventListener("resize", draw);
}
function guestbook() {
  var list = document.getElementById("gb-list");
  var form = document.getElementById("gb-form");
  if (!list || !form) return;
  function load() {
    var entries = [];
    try { entries = JSON.parse(localStorage.getItem("killsis_guestbook") || "[]"); } catch (e) { entries = []; }
    if (!entries.length) {
      list.innerHTML = '<p class="small">Nimeni n-a semnat inca. Fii primul.</p>';
      return;
    }
    var h = "";
    for (var i = entries.length - 1; i >= 0; i--) {
      h += '<div class="gb-entry"><div class="who">' + esc(entries[i].nume) + " - " + esc(entries[i].cand) +
        "</div><p>" + esc(entries[i].mesaj) + "</p></div>";
    }
    list.innerHTML = h;
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nume = document.getElementById("gb-nume").value.trim();
    var mesaj = document.getElementById("gb-mesaj").value.trim();
    if (!nume || !mesaj) { alert("Completeaza numele si mesajul."); return; }
    var entries = [];
    try { entries = JSON.parse(localStorage.getItem("killsis_guestbook") || "[]"); } catch (e) { entries = []; }
    entries.push({ nume: nume, mesaj: mesaj, cand: new Date().toLocaleString("ro-RO") });
    localStorage.setItem("killsis_guestbook", JSON.stringify(entries));
    form.reset();
    load();
    alert("Mersi ca ai semnat in guestbook!");
  });
  load();
}
document.addEventListener("contextmenu", function (ev) {
  ev.preventDefault();
  alert("Click dreapta dezactivat. Nu fura codul, frate.");
});
window.addEventListener("hashchange", renderPosts);
document.addEventListener("DOMContentLoaded", function () {
  stars();
  counter();
  clock();
  demoBanner();
  updateNav();
  renderPosts();
  renderArchive();
  guestbook();
});
