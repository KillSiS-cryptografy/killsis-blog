document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("profile-box");
  var q = new URLSearchParams(location.search);
  var me = KS.currentUser();
  var key = q.get("id") || q.get("u") || (me && me.id);
  var SYMBOLS = ["[#]", "[K]", "[X]", "[@]", "[0]", "[1]", "[*]", "[+]", "[~]", "[^]", "[$]", "[%]"];
  var SEL = 'style="background:#000;color:#33ff66;border:2px inset #666;font-family:Courier New,monospace;font-size:15px;padding:5px"';
  if (!key) {
    box.innerHTML = '<p>Nu esti logat. <a href="login.html">Login / cont nou</a></p>' +
      '<p><a href="membri.html">Vezi toti membrii</a></p><div id="admin-link"></div>';
    KS.adminProfile().then(function (a) {
      if (a) document.getElementById("admin-link").innerHTML =
        '<p>Profilul lui KillSiS: <a href="profil.html?id=' + encodeURIComponent(a.id) + '">' + esc(a.username) + "</a></p>";
    });
    return;
  }
  function num(m, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (m && m[keys[i]] != null) return Number(m[keys[i]]) || 0;
    }
    return 0;
  }
  function memberFor(p) {
    if (typeof KS.members !== "function") return Promise.resolve(null);
    return KS.members().then(function (rows) {
      var list = Array.isArray(rows) ? rows : (rows && (rows.members || rows.rows)) || [];
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(p.id) ||
            String(list[i].username || "").toLowerCase() === String(p.username || "").toLowerCase()) {
          return list[i];
        }
      }
      return null;
    }).catch(function () { return null; });
  }
  KS.getProfile(key).then(function (p) {
    if (!p) {
      box.innerHTML = '<p class="red">Profilul nu exista (inca).</p>' +
        '<p><a href="membri.html">Vezi toti membrii</a></p>';
      return null;
    }
    return memberFor(p).then(function (m) {
      var d = {};
      Object.keys(p).forEach(function (k) { d[k] = p[k]; });
      if (m) Object.keys(m).forEach(function (k) { if (d[k] == null) d[k] = m[k]; });
      var mine = me && String(me.id) === String(p.id);
      var posts = num(d, ["posts_count", "post_count", "posts"]);
      var comments = num(d, ["comments_count", "comment_count", "comments"]);
      var reactions = num(d, ["reactions_count", "reaction_count", "reactions"]);
      var score = d.score != null ? Number(d.score) || 0 : posts * 10 + comments * 3 + reactions * 2;
      var rank = d.is_admin ? "ROOT" : (d.rank || d.rang ||
        (score >= 200 ? "elite" : score >= 80 ? "hacker" : score >= 25 ? "script kiddie" : "noob"));
      var avatar = d.avatar_symbol || d.avatar || d.simbol || "[#]";
      var bio = d.bio || "";
      var signature = d.signature || d.semnatura || "";
      var banned = !!(d.banned || d.is_banned || d.banat);
      var seen = d.last_seen || d.last_seen_at || d.last_active || d.last_active_at || "";
      var since = d.created_at || d.joined_at || "";
      var days = since ? Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 86400000)) : null;
      var badges = [];
      if (d.is_admin) badges.push("ROOT");
      if (days != null && days >= 30) badges.push("membru vechi");
      else if (days != null) badges.push("cont nou");
      if (comments >= 5) badges.push("comentator activ");
      if (posts >= 1) badges.push("autor");
      if (reactions >= 5) badges.push("popular");
      if (score >= 200 && !d.is_admin) badges.push("elite");
      if (banned) badges.push("BANAT");
      var h = '<div class="box"><h3>:: ' + esc(avatar) + " " + esc(p.username) +
        (d.is_admin ? " [ROOT]" : "") + ' ::</h3><div class="in">' +
        '<p class="mono" style="font-size:26px;margin:4px 0">' + esc(avatar) + " " + esc(p.username) + "</p>" +
        "<p>" + (rank === "ROOT" ? '<span class="badge">ROOT</span>' :
          '<span class="mono">[' + esc(rank) + "]</span>") +
        (banned ? ' <span class="badge">BANAT</span>' : "") + "</p>" +
        (bio ? "<p>" + esc(bio) + "</p>" : '<p class="small">Fara bio. Tacut ca un rootkit.</p>') +
        (signature ? '<hr class="sep"><p class="mono">' + esc(signature) + "</p>" : "") +
        '<table class="archive"><tr><th>postari</th><th>comentarii</th><th>reactii</th><th>scor</th></tr>' +
        '<tr><td class="mono">' + posts + '</td><td class="mono">' + comments +
        '</td><td class="mono">' + reactions + '</td><td class="mono">' + score + "</td></tr></table>" +
        '<p class="mono">rol: ' + (d.is_admin ? "admin / KillSiS" : "membru") +
        (since ? "<br>membru din: " + esc(fmtDate(since)) +
          (days != null ? " (" + days + " zile)" : "") : "") +
        (seen ? "<br>ultima activitate: " + esc(fmtDate(seen)) : "") + "</p>" +
        (badges.length ? "<p>" + badges.map(function (b) {
          return '<span class="badge">' + esc(b) + "</span>";
        }).join(" ") + "</p>" : "");
      if (mine) {
        h += '<p><a href="mesaje.html">Mesajele mele</a> | <a href="notificari.html">Notificari</a> | ' +
          '<a href="membri.html">Membri</a>' +
          (d.is_admin ? ' | <a href="admin.html">Admin</a>' : "") + "</p>";
        if (typeof KS.updateProfile === "function") {
          h += '<hr class="sep"><h3 class="mono" style="color:#33ff66">:: editeaza profilul ::</h3>' +
            '<form id="edit-profile-form">' +
            '<p>Simbol avatar:<br><select id="ep-avatar" ' + SEL + ">" +
            (SYMBOLS.indexOf(avatar) === -1 ? [avatar].concat(SYMBOLS) : SYMBOLS).map(function (s) {
              return '<option value="' + esc(s) + '"' + (s === avatar ? " selected" : "") + ">" + esc(s) + "</option>";
            }).join("") + "</select></p>" +
            '<p>Bio:<br><textarea id="ep-bio" rows="3" maxlength="300">' + esc(bio) + "</textarea></p>" +
            '<p>Semnatura:<br><input type="text" id="ep-signature" maxlength="120" value="' + esc(signature) + '"></p>' +
            '<p><input type="submit" value="SALVEAZA PROFILUL"></p></form><p class="red" id="ep-err"></p>';
        } else {
          h += '<p class="small">Editarea profilului nu e disponibila inca.</p>';
        }
      } else if (me) {
        h += '<form id="pm-form"><p>Mesaj privat catre <b>' + esc(p.username) + '</b>:<br>' +
          '<textarea id="pm-body" rows="4" maxlength="2000"></textarea></p>' +
          '<p><input type="submit" value="TRIMITE MESAJUL"></p></form><p class="red" id="pm-err"></p>';
      } else {
        h += '<p>Ca sa-i scrii in privat, <a href="login.html">logheaza-te sau fa-ti cont</a>. ' +
          "Anonim poti comenta si striga in shoutbox.</p>";
      }
      h += "</div></div>";
      box.innerHTML = h;
      var form = document.getElementById("pm-form");
      if (form) form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        KS.sendMessage(p.id, document.getElementById("pm-body").value).then(function () {
          location.href = "mesaje.html?cu=" + encodeURIComponent(p.id);
        }).catch(function (e) {
          document.getElementById("pm-err").textContent = e.message;
        });
      });
      var edit = document.getElementById("edit-profile-form");
      if (edit) edit.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var fields = {
          bio: document.getElementById("ep-bio").value.trim(),
          signature: document.getElementById("ep-signature").value.trim(),
          avatar: document.getElementById("ep-avatar").value,
          avatar_symbol: document.getElementById("ep-avatar").value
        };
        KS.updateProfile(fields).then(function () {
          location.reload();
        }).catch(function (e) {
          document.getElementById("ep-err").textContent = e.message;
        });
      });
    });
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
});
