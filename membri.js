document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("members-box");
  var search = document.getElementById("member-search");
  var all = [];
  function num(m, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (m[keys[i]] != null && m[keys[i]] !== "") return Number(m[keys[i]]) || 0;
    }
    return 0;
  }
  function postsOf(m) { return num(m, ["posts_count", "post_count", "posts", "nr_postari"]); }
  function commentsOf(m) { return num(m, ["comments_count", "comment_count", "comments", "nr_comentarii"]); }
  function reactionsOf(m) { return num(m, ["reactions_count", "reaction_count", "reactions", "nr_reactii"]); }
  function scoreOf(m) {
    if (m.score != null) return Number(m.score) || 0;
    if (m.scor != null) return Number(m.scor) || 0;
    return postsOf(m) * 10 + commentsOf(m) * 3 + reactionsOf(m) * 2;
  }
  function rankOf(m) {
    if (m.is_admin || m.admin) return "ROOT";
    if (m.rank) return String(m.rank);
    if (m.rang) return String(m.rang);
    var s = scoreOf(m);
    if (s >= 200) return "elite";
    if (s >= 80) return "hacker";
    if (s >= 25) return "script kiddie";
    return "noob";
  }
  function bannedOf(m) { return !!(m.banned || m.is_banned || m.banat); }
  function seenOf(m) {
    return m.last_seen || m.last_seen_at || m.last_active || m.last_active_at || m.ultima_activitate || "";
  }
  function avatarOf(m) {
    return m.avatar_symbol || m.avatar || m.simbol || "[#]";
  }
  function render() {
    var q = search ? search.value.trim().toLowerCase() : "";
    var rows = all.filter(function (m) {
      return !q || String(m.username || "").toLowerCase().indexOf(q) !== -1 ||
        rankOf(m).toLowerCase().indexOf(q) !== -1;
    });
    if (!rows.length) {
      box.innerHTML = '<p class="small">Niciun membru gasit.</p>';
      return;
    }
    var h = '<table class="archive"><tr><th>#</th><th></th><th>user</th><th>rank</th>' +
      '<th>postari</th><th>comentarii</th><th>reactii</th><th>scor</th><th>ultima activitate</th><th>status</th></tr>';
    rows.forEach(function (m, i) {
      var rank = rankOf(m);
      var badge = rank === "ROOT" ? '<span class="badge">ROOT</span>' :
        '<span class="mono">[' + esc(rank) + "]</span>";
      h += "<tr><td>" + (i + 1) + '</td><td class="mono">' + esc(avatarOf(m)) + "</td>" +
        '<td><a href="profil.html?id=' + encodeURIComponent(m.id || m.username || "") + '">' +
        esc(m.username || "anonymous") + "</a></td>" +
        "<td>" + badge + "</td>" +
        "<td>" + postsOf(m) + "</td><td>" + commentsOf(m) + "</td><td>" + reactionsOf(m) + "</td>" +
        '<td class="mono">' + scoreOf(m) + "</td>" +
        "<td>" + esc(seenOf(m) ? fmtDate(seenOf(m)) : "-") + "</td>" +
        "<td>" + (bannedOf(m) ? '<span class="badge">BANAT</span>' : '<span class="green">activ</span>') + "</td></tr>";
    });
    box.innerHTML = h + "</table>" +
      '<p class="small">' + rows.length + " membri afisati, sortati dupa scor.</p>";
  }
  if (typeof KS.members !== "function") {
    box.innerHTML = '<p class="red">Lista de membri nu e disponibila inca.</p>';
    return;
  }
  if (search) search.addEventListener("input", render);
  box.innerHTML = '<p class="small">se incarca membrii...</p>';
  KS.members().then(function (rows) {
    all = Array.isArray(rows) ? rows : (rows && (rows.members || rows.rows)) || [];
    all.sort(function (a, b) { return scoreOf(b) - scoreOf(a); });
    render();
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
});
