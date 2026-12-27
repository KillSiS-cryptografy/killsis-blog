document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("stats-box");
  function num(o, keys) {
    if (!o) return null;
    for (var i = 0; i < keys.length; i++) {
      if (o[keys[i]] != null && o[keys[i]] !== "") return Number(o[keys[i]]) || 0;
    }
    return null;
  }
  function bar(label, value, max, href) {
    var pct = max > 0 ? Math.max(2, Math.round(value * 100 / max)) : 0;
    var blocks = "";
    var n = max > 0 ? Math.round(value * 24 / max) : 0;
    for (var i = 0; i < n; i++) blocks += "█";
    var name = href ? '<a href="' + esc(href) + '">' + esc(label) + "</a>" : esc(label);
    return '<div style="margin:8px 0"><div>' + name +
      ' <span class="mono">' + value + '</span></div>' +
      '<div class="mono" style="color:#33ff66;white-space:nowrap;overflow:hidden">' + blocks + "</div>" +
      '<div style="background:#1a1a1a;border:1px solid #333;height:10px">' +
      '<div style="background:#cc0000;height:10px;width:' + pct + '%"></div></div></div>';
  }
  function bars(title, items) {
    var h = '<div class="box"><h3>:: ' + esc(title) + ' ::</h3><div class="in">';
    if (!items.length) return h + '<p class="small">Nimic inca.</p></div></div>';
    var max = 0;
    items.forEach(function (it) { if (it.value > max) max = it.value; });
    items.slice(0, 10).forEach(function (it) { h += bar(it.label, it.value, max, it.href); });
    return h + "</div></div>";
  }
  function render(s, topPosts, topCommenters) {
    var mode = (s && (s.mode || s.db_mode || s.db)) || (KS.demo ? "local (browser)" : "Supabase");
    var totals = [
      ["postari", num(s, ["posts", "posts_count", "total_posts", "postari"])],
      ["comentarii", num(s, ["comments", "comments_count", "total_comments", "comentarii"])],
      ["membri", num(s, ["members", "users", "members_count", "users_count", "total_members", "membri"])],
      ["shout-uri", num(s, ["shouts", "shouts_count", "total_shouts"])],
      ["reactii", num(s, ["reactions", "reactions_count", "total_reactions", "reactii"])],
      ["vizite", num(s, ["views", "views_count", "total_views", "vizite"])],
      ["sondaje", num(s, ["polls", "polls_count", "total_polls", "sondaje"])]
    ].filter(function (t) { return t[1] != null; });
    var h = '<p class="mono">DB: ' + esc(mode) + "</p>";
    if (totals.length) {
      h += '<table class="archive"><tr>' + totals.map(function (t) {
        return "<th>" + esc(t[0]) + "</th>";
      }).join("") + "</tr><tr>" + totals.map(function (t) {
        return '<td class="mono" style="font-size:22px;text-align:center">' + t[1] + "</td>";
      }).join("") + "</tr></table><hr class=\"sep\">";
    }
    h += bars("TOP POSTARI", topPosts);
    h += bars("TOP COMENTATORI", topCommenters);
    box.innerHTML = h;
  }
  function normPosts(rows) {
    return (rows || []).map(function (p) {
      return {
        label: p.title || p.titlu || "postare",
        value: num(p, ["comments_count", "comment_count", "comments", "count", "reactions_count", "score"]) || 0,
        href: p.id ? "index.html#post/" + encodeURIComponent(p.id) : ""
      };
    }).sort(function (a, b) { return b.value - a.value; });
  }
  function normPeople(rows) {
    return (rows || []).map(function (m) {
      return {
        label: m.username || m.author_name || m.name || "anonymous",
        value: num(m, ["comments_count", "comment_count", "comments", "count", "score"]) || 0,
        href: m.id ? "profil.html?id=" + encodeURIComponent(m.id) : ""
      };
    }).filter(function (m) { return m.value > 0; })
      .sort(function (a, b) { return b.value - a.value; });
  }
  function fallback() {
    var jobs = [KS.listPosts().catch(function () { return []; })];
    jobs.push(typeof KS.commentCounts === "function" ?
      KS.commentCounts().catch(function () { return {}; }) : Promise.resolve({}));
    jobs.push(typeof KS.members === "function" ?
      KS.members().catch(function () { return []; }) : Promise.resolve([]));
    return Promise.all(jobs).then(function (r) {
      var posts = r[0] || [], counts = r[1] || {}, members = Array.isArray(r[2]) ? r[2] : [];
      var totalComments = 0;
      Object.keys(counts).forEach(function (k) { totalComments += counts[k] || 0; });
      var topPosts = posts.map(function (p) {
        return { id: p.id, title: p.title, comments_count: counts[p.id] || 0 };
      });
      render(
        { posts: posts.length, comments: totalComments, members: members.length || null },
        normPosts(topPosts),
        normPeople(members)
      );
    });
  }
  box.innerHTML = '<p class="small">se incarca statisticile...</p>';
  if (typeof KS.stats !== "function") {
    fallback().catch(function (e) {
      box.innerHTML = '<p class="red">Statisticile nu sunt disponibile inca. ' + esc(e.message) + "</p>";
    });
    return;
  }
  KS.stats().then(function (s) {
    s = s || {};
    var topPosts = normPosts(s.top_posts || s.topPosts || s.postari_top);
    var topCommenters = normPeople(s.top_commenters || s.topCommenters || s.comentatori_top);
    if (topPosts.length || topCommenters.length) {
      render(s, topPosts, topCommenters);
      return null;
    }
    var jobs = [KS.listPosts().catch(function () { return []; })];
    jobs.push(typeof KS.commentCounts === "function" ?
      KS.commentCounts().catch(function () { return {}; }) : Promise.resolve({}));
    jobs.push(typeof KS.members === "function" ?
      KS.members().catch(function () { return []; }) : Promise.resolve([]));
    return Promise.all(jobs).then(function (r) {
      var counts = r[1] || {};
      render(s,
        normPosts((r[0] || []).map(function (p) {
          return { id: p.id, title: p.title, comments_count: counts[p.id] || 0 };
        })),
        normPeople(Array.isArray(r[2]) ? r[2] : []));
    });
  }).catch(function () {
    fallback().catch(function (e) {
      box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
    });
  });
});
