function esc(s) {
  return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function fmtDate(iso) {
  if (!iso) return "";
  return String(iso).slice(0, 10);
}
function fmtTime(iso) {
  if (!iso || String(iso).length < 16) return "";
  return String(iso).slice(11, 16);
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
function ksObj() {
  return typeof KS !== "undefined" ? KS : null;
}
function ksFn(name) {
  var k = ksObj();
  return k && typeof k[name] === "function" ? k[name] : null;
}
function ksTry(name, args) {
  var fn = ksFn(name);
  if (!fn) return Promise.resolve(null);
  try {
    return Promise.resolve(fn.apply(ksObj(), args || [])).catch(function () { return null; });
  } catch (e) {
    return Promise.resolve(null);
  }
}
function meNow() {
  var fn = ksFn("currentUser");
  if (!fn) return null;
  try { return fn.call(ksObj()) || null; } catch (e) { return null; }
}
function normArray(raw, key) {
  if (Array.isArray(raw)) return raw;
  if (raw && key && Array.isArray(raw[key])) return raw[key];
  if (raw && Array.isArray(raw.data)) return raw.data;
  if (raw && Array.isArray(raw.items)) return raw.items;
  return [];
}
function qsParam(name) {
  try {
    return new URLSearchParams(location.search).get(name) || "";
  } catch (e) {
    return "";
  }
}
var membersById = {};
var membersByName = {};
var membersPromise = null;
var postsCache = null;
var reactionCache = {};
var allReactionsPromise = null;
var currentPostId = null;
var myActorIds = [];
var pollState = { poll: null, options: [], counts: [] };
function rememberActor(v) {
  if (v == null || v === "") return;
  var s = String(v);
  if (myActorIds.indexOf(s) === -1) myActorIds.push(s);
}
function resolveActors() {
  var me = meNow();
  if (me) rememberActor(me.id);
  ["actorId", "anonId"].forEach(function (name) {
    var fn = ksFn(name);
    if (!fn) return;
    try {
      var v = fn.call(ksObj());
      if (v && typeof v.then === "function") v.then(rememberActor).catch(function () {});
      else rememberActor(v);
    } catch (e) {}
  });
}
function loadMembers() {
  if (membersPromise) return membersPromise;
  membersPromise = ksTry("members", []).then(function (raw) {
    normArray(raw, "members").forEach(function (m) {
      if (!m) return;
      if (m.id != null) membersById[String(m.id)] = m;
      if (m.username) membersByName[String(m.username).toLowerCase()] = m;
      if (m.name) membersByName[String(m.name).toLowerCase()] = m;
    });
    return membersById;
  });
  return membersPromise;
}
function memberFor(id, name) {
  if (id != null && membersById[String(id)]) return membersById[String(id)];
  if (name && membersByName[String(name).toLowerCase()]) return membersByName[String(name).toLowerCase()];
  return null;
}
function isBannedMe() {
  var me = meNow();
  if (!me) return false;
  if (me.banned || me.is_banned || me.ban) return true;
  var m = memberFor(me.id, me.username);
  return !!(m && (m.banned || m.is_banned || m.ban));
}
function rankHtml(member) {
  if (!member) return "";
  var rank = member.rank || member.title || member.role || (member.is_admin ? "admin" : "");
  if (!rank) return "";
  var cls = "rank-badge";
  var low = String(rank).toLowerCase();
  if (low.indexOf("admin") !== -1) cls += " rank-admin";
  else if (low.indexOf("mod") !== -1) cls += " rank-mod";
  else if (low.indexOf("veteran") !== -1 || low.indexOf("elite") !== -1) cls += " rank-veteran";
  return ' <span class="' + cls + '">' + esc(rank) + "</span>";
}
function signatureHtml(id, name) {
  var m = memberFor(id, name);
  var sig = m && (m.signature || m.sig || "");
  if (!sig) return "";
  return '<div class="signature">-- ' + esc(sig) + "</div>";
}
function loadPostsCached() {
  if (postsCache) return postsCache;
  if (!ksFn("listPosts")) return Promise.resolve([]);
  postsCache = Promise.resolve().then(function () { return KS.listPosts(); })
    .then(function (raw) { return normArray(raw, "posts"); });
  postsCache.catch(function () { postsCache = null; });
  return postsCache;
}
function reactionHtml(type, id) {
  return '<span class="reactions" data-target-type="' + esc(type) + '" data-target-id="' + esc(id) + '">' +
    '<button type="button" class="react-btn" data-kind="skull">SKULL <span class="react-count">0</span></button> ' +
    '<button type="button" class="react-btn" data-kind="down">DOWN <span class="react-count">0</span></button></span>';
}
function localMine(type, id) {
  try {
    var map = JSON.parse(localStorage.getItem("killsis_reactions") || "{}");
    return map[type + ":" + id] || null;
  } catch (e) {
    return null;
  }
}
function setLocalMine(type, id, kind) {
  try {
    var map = JSON.parse(localStorage.getItem("killsis_reactions") || "{}");
    if (kind) map[type + ":" + id] = kind;
    else delete map[type + ":" + id];
    localStorage.setItem("killsis_reactions", JSON.stringify(map));
  } catch (e) {}
}
function kindNorm(k) {
  var s = String(k || "").toLowerCase();
  if (s === "skull" || s === "up" || s === "like" || s === "plus") return "skull";
  if (s === "down" || s === "dislike" || s === "minus") return "down";
  return s;
}
function parseReactionRows(rows, type, id) {
  var state = { skull: 0, down: 0, mine: null, found: false };
  if (!Array.isArray(rows)) return state;
  rows.forEach(function (r) {
    if (!r || typeof r !== "object") return;
    var rType = r.target_type || r.type || (r.post_id != null ? "post" : r.comment_id != null ? "comment" : null);
    var rId = r.target_id != null ? r.target_id : r.post_id != null ? r.post_id : r.comment_id;
    if (rType && String(rType) !== String(type)) return;
    if (rId != null && String(rId) !== String(id)) return;
    var kind = kindNorm(r.kind || r.reaction || r.value);
    if (kind !== "skull" && kind !== "down") return;
    state.found = true;
    state[kind] += 1;
    var actor = r.actor_id != null ? r.actor_id : r.user_id != null ? r.user_id :
      r.author_id != null ? r.author_id : r.anon_id != null ? r.anon_id : r.profile_id;
    if (r.mine || r.is_mine || (actor != null && myActorIds.indexOf(String(actor)) !== -1)) state.mine = kind;
  });
  return state;
}
function parseReactionCounts(raw, type, id) {
  var state = { skull: 0, down: 0, mine: null, found: false };
  if (raw == null) return state;
  if (Array.isArray(raw)) return parseReactionRows(raw, type, id);
  if (typeof raw !== "object") return state;
  var node = raw;
  if (raw[type + ":" + id] && typeof raw[type + ":" + id] === "object") node = raw[type + ":" + id];
  else if (raw[id] && typeof raw[id] === "object") node = raw[id];
  else if (raw.counts && typeof raw.counts === "object") node = raw.counts;
  if (node && typeof node === "object" &&
      ("skull" in node || "down" in node || "up" in node || "dislike" in node || "like" in node)) {
    state.skull = Number(node.skull != null ? node.skull : node.up != null ? node.up : node.like) || 0;
    state.down = Number(node.down != null ? node.down : node.dislike) || 0;
    state.found = true;
  }
  var mine = (node && (node.mine || node.my_reaction || node.my_kind)) || raw.mine || raw.my_reaction || null;
  if (Array.isArray(mine)) mine = mine.length ? mine[0] : null;
  if (mine) state.mine = kindNorm(mine);
  return state;
}
function fetchReactionState(type, id) {
  var key = type + ":" + id;
  if (reactionCache[key]) return reactionCache[key];
  var promise = ksTry("reactionCounts", [type, id]).then(function (raw) {
    var state = parseReactionCounts(raw, type, id);
    if (state.found) {
      if (!state.mine) state.mine = localMine(type, id);
      return state;
    }
    return ksTry("listReactions", [type, id]).then(function (rowsRaw) {
      var rows = normArray(rowsRaw, "reactions");
      var fromRows = parseReactionRows(rows, type, id);
      if (fromRows.found || rows.length) {
        if (!fromRows.mine) fromRows.mine = localMine(type, id);
        return fromRows;
      }
      if (!ksFn("listReactions")) {
        state.mine = localMine(type, id);
        return state;
      }
      if (!allReactionsPromise) {
        allReactionsPromise = ksTry("listReactions", []).then(function (allRaw) {
          return normArray(allRaw, "reactions");
        });
      }
      return allReactionsPromise.then(function (all) {
        var fromAll = parseReactionRows(all, type, id);
        if (!fromAll.mine) fromAll.mine = localMine(type, id);
        return fromAll;
      });
    });
  });
  reactionCache[key] = promise;
  return promise;
}
function paintReactions(type, id, state) {
  document.querySelectorAll(".reactions").forEach(function (box) {
    if (box.getAttribute("data-target-type") !== String(type)) return;
    if (box.getAttribute("data-target-id") !== String(id)) return;
    box.querySelectorAll(".react-btn").forEach(function (btn) {
      var kind = btn.getAttribute("data-kind");
      var count = btn.querySelector(".react-count");
      if (count) count.textContent = String(state[kind] || 0);
      if (state.mine === kind) btn.classList.add("mine");
      else btn.classList.remove("mine");
    });
  });
}
function hydrateReactions(root) {
  var scope = root || document;
  scope.querySelectorAll(".reactions").forEach(function (box) {
    var type = box.getAttribute("data-target-type");
    var id = box.getAttribute("data-target-id");
    fetchReactionState(type, id).then(function (state) { paintReactions(type, id, state); });
  });
}
function postHtml(p, full, commentCount) {
  var ps = paras(p.body);
  var shown = full ? ps : ps.slice(0, 2);
  var me = meNow();
  var h = '<div class="post"><h2>';
  if (p.pinned) h += '<span class="pin-marker">[PIN]</span> ';
  h += '<a href="index.html#post/' + encodeURIComponent(p.id) + '">' + esc(p.title) + "</a></h2>";
  h += '<div class="meta">postat pe ' + esc(fmtDate(p.created_at)) + " de " + authorLink(p.author_name || "KillSiS", p.author_id);
  if (p.category) {
    h += ' | categorie: <a class="cat-label" href="index.html?cat=' + encodeURIComponent(p.category) + '">' +
      esc(p.category) + "</a>";
  }
  h += " | taguri: ";
  tagsOf(p).forEach(function (t) {
    h += '<a class="tag" href="index.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + "</a> ";
  });
  h += "</div>";
  shown.forEach(function (t) { h += "<p>" + esc(t) + "</p>"; });
  if (!full && ps.length > 2) h += '<p><a href="index.html#post/' + encodeURIComponent(p.id) + '">citeste tot &gt;&gt;&gt;</a></p>';
  h += '<p class="small post-stats">[ ' + (Number(p.views) || 0) + " vizualizari ] [ " +
    '<a href="index.html#post/' + encodeURIComponent(p.id) + '">comentarii (' + (commentCount || 0) + ")</a> ] " +
    reactionHtml("post", p.id);
  if (full) {
    h += ' <button type="button" class="share-btn" data-id="' + esc(p.id) + '">COPIAZA LINK</button>';
  }
  if (me && me.is_admin && ksFn("pinPost")) {
    h += ' <button type="button" class="pin-btn" data-id="' + esc(p.id) + '" data-pinned="' +
      (p.pinned ? "1" : "0") + '">' + (p.pinned ? "UNPIN" : "PIN") + "</button>";
  }
  h += "</p>";
  if (full) {
    h += '<div id="comments"></div>';
    h += '<p><a href="index.html">&lt;&lt;&lt; inapoi la prima pagina</a></p>';
  }
  return h + "</div>";
}
function commentForm(postId, parentId) {
  if (isBannedMe()) {
    return '<div class="banned-notice">Contul tau e banat. Nu poti comenta.</div>';
  }
  var me = meNow();
  var who = me ? "comentezi ca <b>" + esc(me.username) + "</b>" :
    'comentezi ca <b>anonymous</b> (sau <a href="login.html">logheaza-te</a>)';
  return '<form class="comment-form" data-post="' + esc(postId) + '" data-parent="' + esc(parentId || "") + '">' +
    '<div class="small">' + who + "</div>" +
    '<textarea rows="3" maxlength="2000" placeholder="scrie comentariul..."></textarea>' +
    '<p><input type="submit" value="' + (parentId ? "RASPUNDE" : "TRIMITE COMENTARIUL") + '"></p></form>';
}
function commentHtml(c, isReply) {
  var me = meNow();
  var member = memberFor(c.author_id, c.author_name);
  var h = '<div class="comment' + (isReply ? " reply" : "") + '"><div class="who">' +
    authorLink(c.author_name, c.author_id) + rankHtml(member) +
    ' <span class="small">' + esc(fmtDate(c.created_at)) + "</span></div><p>" + esc(c.body) + "</p>" +
    signatureHtml(c.author_id, c.author_name) +
    '<p class="small">' + reactionHtml("comment", c.id);
  if (!isReply) h += ' [ <a href="#" class="reply-link" data-id="' + esc(c.id) + '">reply</a> ]';
  if (me && me.is_admin && ksFn("deleteComment")) {
    h += ' <button type="button" class="comment-del" data-id="' + esc(c.id) + '">STERGE</button>';
  }
  h += "</p>";
  if (!isReply) h += '<div class="reply-slot" id="reply-' + esc(c.id) + '"></div>';
  return h;
}
function renderComments(postId) {
  var box = document.getElementById("comments");
  if (!box) return;
  currentPostId = postId;
  loadMembers().then(function () {
    return KS.listComments(postId);
  }).then(function (comments) {
    comments = normArray(comments, "comments");
    var tops = comments.filter(function (c) { return !c.parent_id; });
    var h = '<hr class="sep"><h3 class="mono" style="color:#33ff66">:: comentarii (' + comments.length + ") ::</h3>";
    if (isBannedMe()) h += '<div class="banned-notice">Esti banat pe site-ul asta. Poti citi, dar nu poti comenta.</div>';
    if (!comments.length) h += '<p class="small">Niciun comentariu inca. Sparge gheata.</p>';
    tops.forEach(function (c) {
      h += commentHtml(c, false);
      comments.filter(function (r) { return String(r.parent_id) === String(c.id); }).forEach(function (r) {
        h += commentHtml(r, true) + "</div>";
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
    hydrateReactions(box);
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
function toolbarHtml(sort, q, tag, cat) {
  var opts = [["noi", "CELE MAI NOI"], ["hot", "HOT"], ["comentate", "CELE MAI COMENTATE"]];
  var h = '<div class="toolbar">SORTEAZA: ';
  opts.forEach(function (o) {
    var params = ["sort=" + o[0]];
    if (q) params.push("q=" + encodeURIComponent(q));
    if (tag) params.push("tag=" + encodeURIComponent(tag));
    if (cat) params.push("cat=" + encodeURIComponent(cat));
    h += '[ <a href="index.html?' + params.join("&amp;") + '"' +
      (sort === o[0] ? ' class="active"' : "") + ">" + o[1] + "</a> ] ";
  });
  h += "</div>";
  var filters = [];
  if (q) filters.push('cautare: "' + esc(q) + '"');
  if (tag) filters.push("tag: #" + esc(tag));
  if (cat) filters.push("categorie: " + esc(cat));
  if (filters.length) {
    h += '<div class="filter-line">Filtru activ: ' + filters.join(" | ") +
      ' [ <a href="index.html?sort=' + esc(sort) + '">sterge filtrul</a> ]</div>';
  }
  return h;
}
function incViewsOnce(p) {
  var key = "killsis_viewed_" + p.id;
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch (e) {}
  if (ksFn("incViews")) {
    p.views = (Number(p.views) || 0) + 1;
    ksTry("incViews", [p.id]);
  }
}
function renderPosts() {
  var box = document.getElementById("posts");
  if (!box) return;
  var countsPromise = ksFn("commentCounts") ? ksTry("commentCounts", []) : Promise.resolve({});
  Promise.all([loadPostsCached(), countsPromise]).then(function (r) {
    var posts = (r[0] || []).slice();
    var counts = r[1] || {};
    var hash = location.hash || "";
    if (hash.indexOf("#post/") === 0) {
      var want = decodeURIComponent(hash.slice(6));
      for (var i = 0; i < posts.length; i++) {
        if (String(posts[i].id) === want) {
          incViewsOnce(posts[i]);
          box.innerHTML = postHtml(posts[i], true, counts[posts[i].id]);
          document.title = posts[i].title + " - KillSiS";
          window.scrollTo(0, 0);
          hydrateReactions(box);
          renderComments(posts[i].id);
          return;
        }
      }
      box.innerHTML = '<p class="red">Postarea nu exista.</p><p><a href="index.html">&lt;&lt;&lt; inapoi</a></p>';
      return;
    }
    var sort = qsParam("sort") || "noi";
    if (["noi", "hot", "comentate"].indexOf(sort) === -1) sort = "noi";
    var q = qsParam("q").trim().toLowerCase();
    var tag = qsParam("tag").trim().toLowerCase();
    var cat = qsParam("cat").trim().toLowerCase();
    var shown = posts.filter(function (p) {
      if (tag && tagsOf(p).map(function (t) { return t.toLowerCase(); }).indexOf(tag) === -1) return false;
      if (cat && String(p.category || "").toLowerCase() !== cat) return false;
      if (q) {
        var hay = (String(p.title || "") + " " + String(p.body || "") + " " +
          tagsOf(p).join(" ") + " " + String(p.category || "")).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    shown.sort(function (a, b) {
      var pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      if (pinDiff) return pinDiff;
      if (sort === "hot") {
        var hotA = (Number(a.views) || 0) + (counts[a.id] || 0) * 10;
        var hotB = (Number(b.views) || 0) + (counts[b.id] || 0) * 10;
        if (hotB !== hotA) return hotB - hotA;
      }
      if (sort === "comentate") {
        var cDiff = (counts[b.id] || 0) - (counts[a.id] || 0);
        if (cDiff) return cDiff;
      }
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
    var h = toolbarHtml(sort, qsParam("q").trim(), qsParam("tag").trim(), qsParam("cat").trim());
    if (!shown.length) {
      h += '<p class="small">' + (posts.length ? "Nicio postare pentru filtrul asta." : "Nicio postare inca.") + "</p>";
      box.innerHTML = h;
      return;
    }
    h += shown.map(function (p) { return postHtml(p, false, counts[p.id]); }).join("");
    box.innerHTML = h;
    hydrateReactions(box);
  }).catch(function (e) {
    box.innerHTML = '<p class="red">Postarile nu s-au putut incarca: ' + esc(e.message) + "</p>";
  });
}
function renderArchive() {
  var box = document.getElementById("archive");
  if (!box) return;
  loadPostsCached().then(function (posts) {
    var h = '<table class="archive"><tr><th>Data</th><th>Titlu</th><th>Categorie</th><th>Taguri</th></tr>';
    (posts || []).forEach(function (p) {
      h += "<tr><td>" + esc(fmtDate(p.created_at)) + '</td><td>' + (p.pinned ? "[PIN] " : "") +
        '<a href="index.html#post/' + encodeURIComponent(p.id) + '">' + esc(p.title) + "</a></td><td>" +
        esc(p.category || "-") + "</td><td>" + esc(tagsOf(p).join(", ")) + "</td></tr>";
    });
    box.innerHTML = h + "</table>";
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
}
function updateNav() {
  var slot = document.getElementById("nav-auth");
  if (!slot) return;
  var me = meNow();
  if (!me) {
    slot.innerHTML = '[ <a href="login.html">LOGIN</a> ]';
    return;
  }
  slot.innerHTML = '[ <a href="profil.html">' + esc(me.username) + (me.is_admin ? " (admin)" : "") +
    (isBannedMe() ? ' <span class="red">(banat)</span>' : "") + '</a> ]' +
    ' [ <a href="mesaje.html">MESAJE <span id="badge-msg"></span></a> ]' +
    ' [ <a href="notificari.html">NOTIFICARI <span id="badge-notif"></span></a> ]' +
    (me.is_admin ? ' [ <a href="admin.html">ADMIN</a> ]' : "") +
    ' [ <a href="#" id="logout-link">LOGOUT</a> ]';
  var out = document.getElementById("logout-link");
  if (out) out.addEventListener("click", function (ev) {
    ev.preventDefault();
    KS.logout().then(function () { location.href = "index.html"; });
  });
  if (!ksFn("counts")) return;
  ksTry("counts", []).then(function (c) {
    if (!c) return;
    var bm = document.getElementById("badge-msg");
    var bn = document.getElementById("badge-notif");
    if (bm && c.messages) bm.innerHTML = '<span class="badge">' + c.messages + "</span>";
    if (bn && c.notifications) bn.innerHTML = '<span class="badge">' + c.notifications + "</span>";
  });
}
function injectNavExtra() {
  var nav = document.querySelector("nav");
  if (!nav || document.getElementById("nav-extra") || nav.querySelector('a[href="membri.html"]')) return;
  var span = document.createElement("span");
  span.id = "nav-extra";
  span.innerHTML = '[ <a href="membri.html">MEMBRI</a> ] [ <a href="shoutbox.html">SHOUTBOX</a> ] ' +
    '[ <a href="statistici.html">STATISTICI</a> ] [ <a href="feed.xml">RSS</a> ] ';
  var auth = document.getElementById("nav-auth");
  if (auth && auth.parentNode === nav) nav.insertBefore(span, auth);
  else nav.appendChild(span);
}
function announce() {
  if (!ksFn("getSetting")) return;
  ksTry("getSetting", ["announce"]).then(function (raw) {
    var text = "";
    if (typeof raw === "string") text = raw;
    else if (raw && typeof raw === "object") text = raw.value || raw.text || raw.setting || "";
    if (!String(text).trim()) return;
    var mq = document.querySelector("marquee");
    if (mq) mq.textContent = String(text);
  });
}
function dbStatus() {
  if (document.getElementById("db-status")) return;
  var k = ksObj();
  var line = document.createElement("div");
  line.id = "db-status";
  line.className = "db-status";
  line.textContent = k && k.demo ? "DB: local" : "DB: supabase";
  var boxes = document.querySelectorAll(".side .box");
  for (var i = 0; i < boxes.length; i++) {
    var head = boxes[i].querySelector("h3");
    if (head && head.textContent.toUpperCase().indexOf("STATUS") !== -1) {
      var inside = boxes[i].querySelector(".in") || boxes[i];
      inside.appendChild(line);
      return;
    }
  }
  var side = document.querySelector(".side");
  if (!side) return;
  var box = document.createElement("div");
  box.className = "box";
  box.innerHTML = "<h3>:: STATUS ::</h3>";
  var inner = document.createElement("div");
  inner.className = "in";
  inner.appendChild(line);
  box.appendChild(inner);
  side.appendChild(box);
}
function applyTheme(name, save) {
  var valid = ["verde", "rosu", "amber"];
  if (valid.indexOf(name) === -1) name = "verde";
  if (document.body) {
    document.body.classList.remove("theme-verde", "theme-rosu", "theme-amber");
    document.body.classList.add("theme-" + name);
  }
  if (save) {
    try { localStorage.setItem("killsis_theme", name); } catch (e) {}
  }
  document.querySelectorAll(".theme-btn").forEach(function (btn) {
    if (btn.getAttribute("data-theme") === name) btn.classList.add("active");
    else btn.classList.remove("active");
  });
  return name;
}
function currentTheme() {
  try { return localStorage.getItem("killsis_theme") || "verde"; } catch (e) { return "verde"; }
}
function cycleTheme() {
  var order = ["verde", "rosu", "amber"];
  var next = order[(order.indexOf(currentTheme()) + 1) % order.length];
  applyTheme(next, true);
}
function sideBox(title, innerHtml, id) {
  var box = document.createElement("div");
  box.className = "box";
  if (id) box.id = id;
  box.innerHTML = "<h3>:: " + title + ' ::</h3><div class="in">' + innerHtml + "</div>";
  return box;
}
var QUOTES = [
  "Informatia vrea sa fie libera.",
  "The quieter you become, the more you can hear.",
  "Hack the planet!",
  "Privacy is not a crime.",
  "Code is poetry.",
  "In a world without walls, who needs windows?",
  "Nu iertam. Nu uitam.",
  "Cunoasterea e putere, accesul e totul.",
  "Singurul sistem sigur e cel oprit si ingropat in beton.",
  "Curiozitatea a omorat pisica, dar a construit internetul.",
  "Trust, but verify.",
  "Nu exista patch pentru prostie.",
  "Cine controleaza trecutul controleaza viitorul.",
  "Stay hungry, stay foolish."
];
function quoteOfDay() {
  var now = new Date();
  var start = new Date(now.getFullYear(), 0, 0);
  var day = Math.floor((now - start) / 86400000);
  return QUOTES[day % QUOTES.length];
}
function loadTagCloud() {
  var el = document.getElementById("tag-cloud");
  if (!el) return;
  loadPostsCached().then(function (posts) {
    var counts = {};
    (posts || []).forEach(function (p) {
      tagsOf(p).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    var tags = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    if (!tags.length) {
      el.innerHTML = '<span class="small">Niciun tag inca.</span>';
      return;
    }
    var max = counts[tags[0]] || 1;
    el.innerHTML = tags.map(function (t) {
      var ratio = counts[t] / max;
      var cls = ratio > 0.75 ? "tag-xl" : ratio > 0.5 ? "tag-l" : ratio > 0.25 ? "tag-m" : "tag-s";
      return '<a class="' + cls + '" href="index.html?tag=' + encodeURIComponent(t) + '">#' + esc(t) + "</a>";
    }).join(" ");
  }).catch(function () {
    el.innerHTML = '<span class="small">Tagurile nu s-au incarcat.</span>';
  });
}
function pollOptions(poll) {
  var raw = poll.options || poll.choices || poll.answers || [];
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch (e) { raw = raw.split("|"); }
  }
  if (!Array.isArray(raw)) raw = [];
  return raw.map(function (o) {
    if (o && typeof o === "object") {
      return { label: String(o.label || o.text || o.title || o.name || o.option || ""),
        votes: Number(o.votes != null ? o.votes : o.count) || 0 };
    }
    return { label: String(o), votes: 0 };
  }).filter(function (o) { return o.label; });
}
function parsePollResults(raw, options) {
  var counts = options.map(function (o) { return o.votes || 0; });
  var rows = null;
  if (Array.isArray(raw)) rows = raw;
  else if (raw && Array.isArray(raw.results)) rows = raw.results;
  else if (raw && Array.isArray(raw.counts)) rows = raw.counts;
  else if (raw && Array.isArray(raw.votes)) rows = raw.votes;
  if (rows) {
    rows.forEach(function (r, i) {
      if (typeof r === "number") {
        if (i < counts.length) counts[i] = r;
      } else if (r && typeof r === "object") {
        var idx = r.option_index != null ? Number(r.option_index) :
          r.index != null ? Number(r.index) : r.option != null && !isNaN(Number(r.option)) ? Number(r.option) : i;
        var n = Number(r.votes != null ? r.votes : r.count != null ? r.count : r.total) || 0;
        if (idx >= 0 && idx < counts.length) counts[idx] = n;
      }
    });
    return counts;
  }
  if (raw && typeof raw === "object") {
    var any = false;
    counts.forEach(function (c, i) {
      if (raw[i] != null) { counts[i] = Number(raw[i]) || 0; any = true; }
      else if (raw[String(i)] != null) { counts[i] = Number(raw[String(i)]) || 0; any = true; }
    });
    if (any) return counts;
  }
  return counts;
}
function pollVotedKey(poll) {
  return "killsis_poll_voted_" + (poll && poll.id != null ? poll.id : "activ");
}
function renderPoll() {
  var el = document.getElementById("poll-box");
  if (!el) return;
  var poll = pollState.poll;
  if (!poll) {
    el.innerHTML = '<span class="small">Niciun sondaj activ acum.</span>';
    return;
  }
  var voted = null;
  try { voted = localStorage.getItem(pollVotedKey(poll)); } catch (e) {}
  if (voted == null && poll.my_vote != null) voted = String(poll.my_vote);
  if (voted == null && poll.voted) voted = "1";
  var total = pollState.counts.reduce(function (a, b) { return a + b; }, 0);
  var h = '<div class="poll-q">' + esc(poll.question || poll.title || "Sondaj") + "</div>";
  pollState.options.forEach(function (o, i) {
    if (voted == null) {
      h += '<button type="button" class="poll-vote" data-idx="' + i + '">' + esc(o.label) + "</button>";
    } else {
      var n = pollState.counts[i] || 0;
      var pct = total ? Math.round(n * 100 / total) : 0;
      h += '<div class="poll-row"><div class="poll-label">' + esc(o.label) +
        (String(voted) === String(i) ? " *" : "") + " - " + n + " (" + pct + '%)</div>' +
        '<div class="poll-bar-wrap"><div class="poll-bar" style="width:' + pct + '%"></div></div></div>';
    }
  });
  h += '<div class="small">total voturi: ' + total + "</div>";
  el.innerHTML = h;
}
function loadPoll() {
  var el = document.getElementById("poll-box");
  if (!el) return;
  if (!ksFn("getPoll")) {
    el.innerHTML = '<span class="small">Sondajul nu e disponibil inca.</span>';
    return;
  }
  ksTry("getPoll", []).then(function (raw) {
    var poll = raw && raw.poll ? raw.poll : raw;
    if (!poll || !(poll.question || poll.title)) {
      pollState = { poll: null, options: [], counts: [] };
      renderPoll();
      return null;
    }
    pollState.poll = poll;
    pollState.options = pollOptions(poll);
    pollState.counts = pollState.options.map(function (o) { return o.votes || 0; });
    if (!ksFn("pollResults")) {
      renderPoll();
      return null;
    }
    var args = poll.id != null ? [poll.id] : [];
    return ksTry("pollResults", args).then(function (res) {
      pollState.counts = parsePollResults(res, pollState.options);
      renderPoll();
    });
  });
}
function loadShoutMini() {
  var el = document.getElementById("shout-mini-list");
  if (!el) return;
  if (!ksFn("listShout")) {
    el.innerHTML = '<span class="small">Shoutbox indisponibil inca.</span>';
    return;
  }
  Promise.all([ksTry("listShout", [8]), loadMembers()]).then(function (r) {
    var shouts = normArray(r[0], "shouts").slice(0, 8);
    if (!shouts.length) {
      el.innerHTML = '<span class="small">Liniste totala. Striga tu primul.</span>';
      return;
    }
    var me = meNow();
    el.innerHTML = shouts.map(function (s) {
      var name = s.author_name || s.username || s.name || "anonymous";
      var body = s.body || s.message || s.text || "";
      var h = '<div class="shout-item">' + authorLink(name, s.author_id) +
        ' <span class="small">' + esc(fmtTime(s.created_at)) + "</span>: " + esc(body);
      if (me && me.is_admin && ksFn("deleteShout")) {
        h += ' <button type="button" class="shout-mini-del" data-id="' + esc(s.id) + '">x</button>';
      }
      return h + "</div>";
    }).join("");
  });
}
function randomPost() {
  loadPostsCached().then(function (posts) {
    if (!posts || !posts.length) {
      alert("Nicio postare inca.");
      return;
    }
    var p = posts[Math.floor(Math.random() * posts.length)];
    location.href = "index.html#post/" + encodeURIComponent(p.id);
  }).catch(function () { alert("Postarile nu s-au putut incarca."); });
}
var musicCtx = null;
var musicGain = null;
var musicTimer = null;
var musicStep = 0;
var musicNextTime = 0;
var musicNoise = null;
var musicPads = [];
var MUSIC_BARS = [
  { root: 55, chord: [110, 130.81, 164.81] },
  { root: 55, chord: [110, 130.81, 164.81] },
  { root: 43.65, chord: [87.31, 110, 130.81] },
  { root: 41.2, chord: [82.41, 103.83, 123.47] }
];
function musicVolume() {
  var slider = document.getElementById("music-vol");
  var v = slider ? Number(slider.value) : 50;
  return Math.max(0, Math.min(100, isNaN(v) ? 50 : v)) / 100 * 0.9;
}
function playBass(freq, time, dur) {
  var osc = musicCtx.createOscillator();
  var filter = musicCtx.createBiquadFilter();
  var gain = musicCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.value = freq;
  filter.type = "lowpass";
  filter.frequency.value = 320;
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(0.5, time + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(musicGain);
  osc.start(time);
  osc.stop(time + dur + 0.05);
}
function playHat(time, open) {
  var src = musicCtx.createBufferSource();
  var filter = musicCtx.createBiquadFilter();
  var gain = musicCtx.createGain();
  var dur = open ? 0.14 : 0.04;
  src.buffer = musicNoise;
  filter.type = "highpass";
  filter.frequency.value = 6500;
  gain.gain.setValueAtTime(open ? 0.1 : 0.14, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(musicGain);
  src.start(time);
  src.stop(time + dur + 0.02);
}
function playPad(freqs, time, dur) {
  freqs.forEach(function (freq) {
    [-7, 7].forEach(function (cents) {
      var osc = musicCtx.createOscillator();
      var gain = musicCtx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      osc.detune.value = cents;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.045, time + 0.5);
      gain.gain.setValueAtTime(0.045, time + Math.max(0.5, dur - 0.4));
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(gain);
      gain.connect(musicGain);
      osc.start(time);
      osc.stop(time + dur + 0.05);
      musicPads.push(osc);
      osc.onended = function () {
        var i = musicPads.indexOf(osc);
        if (i !== -1) musicPads.splice(i, 1);
      };
    });
  });
}
function scheduleMusicStep(step, time) {
  var stepDur = 60 / 112 / 2;
  var bar = MUSIC_BARS[Math.floor(step / 8) % MUSIC_BARS.length];
  var pos = step % 8;
  var mult = [1, 1, 2, 1, 1.5, 1, 2, 1.189][pos];
  playBass(bar.root * mult, time, stepDur * 0.92);
  if (pos % 2 === 1) playHat(time, pos === 7);
  if (pos === 0) playPad(bar.chord, time, stepDur * 8);
}
function setMusicUi(playing) {
  var btn = document.getElementById("music-btn");
  var status = document.getElementById("music-status");
  if (btn) btn.textContent = playing ? "STOP" : "PLAY";
  if (status) status.textContent = playing ? "canta: loop intunecat generat live" : "loop generat live, fara fisiere";
}
function toggleMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
    musicPads.slice().forEach(function (osc) { try { osc.stop(); } catch (e) {} });
    musicPads = [];
    setMusicUi(false);
    return;
  }
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) {
    alert("Browserul tau nu stie WebAudio.");
    return;
  }
  if (!musicCtx) {
    musicCtx = new AC();
    musicGain = musicCtx.createGain();
    musicGain.connect(musicCtx.destination);
    var len = musicCtx.sampleRate;
    musicNoise = musicCtx.createBuffer(1, len, musicCtx.sampleRate);
    var data = musicNoise.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  musicGain.gain.value = musicVolume();
  if (musicCtx.resume) musicCtx.resume();
  musicStep = 0;
  musicNextTime = musicCtx.currentTime + 0.06;
  var stepDur = 60 / 112 / 2;
  musicTimer = setInterval(function () {
    while (musicNextTime < musicCtx.currentTime + 0.25) {
      scheduleMusicStep(musicStep, musicNextTime);
      musicStep += 1;
      musicNextTime += stepDur;
    }
  }, 90);
  setMusicUi(true);
}
function injectSidebar() {
  var side = document.querySelector(".side");
  if (!side || document.getElementById("box-cautare")) return;
  var search = sideBox("CAUTARE",
    '<form id="side-search-form"><input type="text" id="side-search" placeholder="cauta in postari..." value="' +
    esc(qsParam("q")) + '"><p><input type="submit" value="CAUTA"></p></form>', "box-cautare");
  side.insertBefore(search, side.firstChild);
  side.appendChild(sideBox("TAGURI", '<div id="tag-cloud" class="tag-cloud"><span class="small">se incarca...</span></div>'));
  side.appendChild(sideBox("SONDAJ", '<div id="poll-box"><span class="small">se incarca...</span></div>'));
  side.appendChild(sideBox("SHOUTBOX",
    '<div id="shout-mini-list" class="shout-list"><span class="small">se incarca...</span></div>' +
    '<form id="shout-mini-form" class="shout-form"><input type="text" id="shout-mini-input" maxlength="200" placeholder="striga ceva...">' +
    '<p><input type="submit" value="STRIGA"></p></form>' +
    '<div class="small">[ <a href="shoutbox.html">toate strigatele &gt;&gt;</a> ]</div>'));
  side.appendChild(sideBox("CITATUL ZILEI", '<div class="quote-box">"' + esc(quoteOfDay()) + '"</div>'));
  side.appendChild(sideBox("TEMA",
    '<div class="theme-btns"><button type="button" class="theme-btn" data-theme="verde">VERDE</button> ' +
    '<button type="button" class="theme-btn" data-theme="rosu">ROSU</button> ' +
    '<button type="button" class="theme-btn" data-theme="amber">AMBER</button></div>'));
  var vol = 50;
  try {
    var savedVol = parseInt(localStorage.getItem("killsis_vol") || "50", 10);
    if (!isNaN(savedVol)) vol = Math.max(0, Math.min(100, savedVol));
  } catch (e) {}
  side.appendChild(sideBox("MUZICA",
    '<div class="player"><button type="button" id="music-btn">PLAY</button>' +
    '<input type="range" id="music-vol" min="0" max="100" value="' + vol + '">' +
    '<div class="small" id="music-status">loop generat live, fara fisiere</div></div>'));
  side.appendChild(sideBox("RANDOM", '<button type="button" id="random-btn">POSTARE RANDOM</button>'));
  document.getElementById("side-search-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = document.getElementById("side-search").value.trim();
    location.href = "index.html" + (q ? "?q=" + encodeURIComponent(q) : "");
  });
  document.getElementById("shout-mini-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var input = document.getElementById("shout-mini-input");
    var body = input.value.trim();
    if (!body) return;
    if (isBannedMe()) { alert("Esti banat. Nu poti striga."); return; }
    if (!ksFn("addShout")) { alert("Shoutbox indisponibil inca."); return; }
    Promise.resolve().then(function () { return KS.addShout(body); })
      .then(function () { input.value = ""; loadShoutMini(); })
      .catch(function (e) { alert(e.message); });
  });
  side.querySelectorAll(".theme-btn").forEach(function (btn) {
    btn.addEventListener("click", function () { applyTheme(btn.getAttribute("data-theme"), true); });
  });
  applyTheme(currentTheme(), false);
  document.getElementById("music-btn").addEventListener("click", toggleMusic);
  document.getElementById("music-vol").addEventListener("input", function (ev) {
    try { localStorage.setItem("killsis_vol", ev.target.value); } catch (e) {}
    if (musicGain) musicGain.gain.value = musicVolume();
  });
  document.getElementById("random-btn").addEventListener("click", randomPost);
  loadTagCloud();
  loadPoll();
  loadShoutMini();
  setInterval(function () {
    if (document.getElementById("poll-box")) loadPoll();
    if (document.getElementById("shout-mini-list")) loadShoutMini();
  }, 15000);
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
function backToTop() {
  if (document.getElementById("back-top")) return;
  var btn = document.createElement("button");
  btn.type = "button";
  btn.id = "back-top";
  btn.textContent = "^ SUS";
  btn.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  document.body.appendChild(btn);
  function onScroll() {
    if (window.scrollY > 400) btn.classList.add("show");
    else btn.classList.remove("show");
  }
  window.addEventListener("scroll", onScroll);
  onScroll();
}
document.addEventListener("click", function (ev) {
  var t = ev.target;
  if (!t || typeof t.closest !== "function") return;
  var reactBtn = t.closest(".react-btn");
  if (reactBtn) {
    var wrap = reactBtn.closest(".reactions");
    if (!wrap) return;
    var type = wrap.getAttribute("data-target-type");
    var id = wrap.getAttribute("data-target-id");
    var kind = reactBtn.getAttribute("data-kind");
    if (isBannedMe()) { alert("Esti banat. Fara reactii."); return; }
    if (!ksFn("toggleReaction")) { alert("Reactiile nu sunt disponibile inca."); return; }
    var before = localMine(type, id);
    reactBtn.disabled = true;
    Promise.resolve().then(function () { return KS.toggleReaction(type, id, kind); })
      .then(function (raw) {
        var state = parseReactionCounts(raw, type, id);
        if (state.found) {
          if (!state.mine && raw && typeof raw === "object" && ("mine" in raw || "my_reaction" in raw)) {
            setLocalMine(type, id, null);
          } else if (state.mine) {
            setLocalMine(type, id, state.mine);
          } else {
            state.mine = before === kind ? null : kind;
            setLocalMine(type, id, state.mine);
          }
          reactionCache[type + ":" + id] = Promise.resolve(state);
          paintReactions(type, id, state);
          return null;
        }
        setLocalMine(type, id, before === kind ? null : kind);
        delete reactionCache[type + ":" + id];
        allReactionsPromise = null;
        return fetchReactionState(type, id).then(function (fresh) { paintReactions(type, id, fresh); });
      })
      .catch(function (e) { alert(e.message); })
      .then(function () { reactBtn.disabled = false; });
    return;
  }
  var shareBtn = t.closest(".share-btn");
  if (shareBtn) {
    var url = location.origin + location.pathname + "#post/" + encodeURIComponent(shareBtn.getAttribute("data-id"));
    function done() {
      var old = shareBtn.textContent;
      shareBtn.textContent = "LINK COPIAT!";
      setTimeout(function () { shareBtn.textContent = old; }, 1600);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(function () { prompt("Copiaza linkul:", url); });
    } else {
      prompt("Copiaza linkul:", url);
    }
    return;
  }
  var pinBtn = t.closest(".pin-btn");
  if (pinBtn) {
    if (!ksFn("pinPost")) return;
    var pinned = pinBtn.getAttribute("data-pinned") === "1";
    Promise.resolve().then(function () { return KS.pinPost(pinBtn.getAttribute("data-id"), !pinned); })
      .then(function () { postsCache = null; renderPosts(); })
      .catch(function (e) { alert(e.message); });
    return;
  }
  var commentDel = t.closest(".comment-del");
  if (commentDel) {
    if (!ksFn("deleteComment")) return;
    if (!confirm("Stergi comentariul asta definitiv?")) return;
    Promise.resolve().then(function () { return KS.deleteComment(commentDel.getAttribute("data-id")); })
      .then(function () { if (currentPostId != null) renderComments(currentPostId); })
      .catch(function (e) { alert(e.message); });
    return;
  }
  var shoutDel = t.closest(".shout-mini-del");
  if (shoutDel) {
    if (!ksFn("deleteShout")) return;
    Promise.resolve().then(function () { return KS.deleteShout(shoutDel.getAttribute("data-id")); })
      .then(function () { loadShoutMini(); })
      .catch(function (e) { alert(e.message); });
    return;
  }
  var pollBtn = t.closest(".poll-vote");
  if (pollBtn) {
    var poll = pollState.poll;
    if (!poll) return;
    if (isBannedMe()) { alert("Esti banat. Fara vot."); return; }
    if (!ksFn("votePoll")) { alert("Votul nu e disponibil inca."); return; }
    var idx = Number(pollBtn.getAttribute("data-idx"));
    pollBtn.disabled = true;
    Promise.resolve().then(function () {
      return poll.id != null ? KS.votePoll(poll.id, idx) : KS.votePoll(idx);
    }).then(function () {
      try { localStorage.setItem(pollVotedKey(poll), String(idx)); } catch (e) {}
      loadPoll();
    }).catch(function (e) {
      pollBtn.disabled = false;
      alert(e.message);
    });
  }
});
document.addEventListener("keydown", function (ev) {
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  var t = ev.target;
  var tag = t && t.tagName ? String(t.tagName).toLowerCase() : "";
  if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
  var key = String(ev.key || "").toLowerCase();
  if (key === "/") {
    ev.preventDefault();
    var search = document.getElementById("side-search");
    if (search) search.focus();
    else location.href = "index.html";
  } else if (key === "h") {
    location.href = "index.html";
  } else if (key === "m") {
    location.href = "membri.html";
  } else if (key === "s") {
    location.href = "shoutbox.html";
  } else if (key === "t") {
    cycleTheme();
  } else if (key === "r") {
    randomPost();
  }
});
document.addEventListener("contextmenu", function (ev) {
  ev.preventDefault();
  alert("Click dreapta dezactivat. Nu fura codul, frate.");
});
window.addEventListener("hashchange", renderPosts);
applyTheme(currentTheme(), false);
document.addEventListener("DOMContentLoaded", function () {
  stars();
  counter();
  clock();
  resolveActors();
  loadMembers();
  injectNavExtra();
  announce();
  injectSidebar();
  dbStatus();
  updateNav();
  renderPosts();
  renderArchive();
  guestbook();
  backToTop();
  ksTry("touchSeen", []);
});
