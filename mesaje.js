document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("msg-box");
  var me = KS.currentUser();
  if (!me) {
    box.innerHTML = '<p class="red">Trebuie sa fii logat ca sa vezi mesajele private.</p>' +
      '<p><a href="login.html">Login / cont nou</a></p>';
    return;
  }
  var q = new URLSearchParams(location.search);
  var otherId = q.get("cu");
  Promise.all([KS.allMessages(), KS.listProfiles()]).then(function (r) {
    var msgs = r[0], profiles = {};
    r[1].forEach(function (p) { profiles[p.id] = p; });
    if (otherId) {
      var other = profiles[otherId];
      var thread = msgs.filter(function (m) {
        return (m.sender_id === me.id && m.recipient_id === otherId) ||
          (m.sender_id === otherId && m.recipient_id === me.id);
      });
      var h = '<p><a href="mesaje.html">&lt;&lt;&lt; toate conversatiile</a></p>' +
        '<h3 class="mono" style="color:#33ff66">:: conversatie cu ' + esc(other ? other.username : "user") + " ::</h3>";
      if (!thread.length) h += '<p class="small">Niciun mesaj inca. Scrie primul.</p>';
      thread.forEach(function (m) {
        var mine = m.sender_id === me.id;
        h += '<div class="comment' + (mine ? " mine" : "") + '"><div class="who">' +
          esc(mine ? me.username : (other ? other.username : "user")) +
          ' <span class="small">' + esc(fmtDate(m.created_at)) + "</span></div><p>" + esc(m.body) + "</p></div>";
      });
      h += '<form id="reply-form"><p><textarea id="reply-body" rows="3" maxlength="2000" placeholder="raspunsul tau..."></textarea></p>' +
        '<p><input type="submit" value="TRIMITE"></p></form><p class="red" id="reply-err"></p>';
      box.innerHTML = h;
      KS.markMessagesRead(otherId).then(updateNav);
      document.getElementById("reply-form").addEventListener("submit", function (ev) {
        ev.preventDefault();
        KS.sendMessage(otherId, document.getElementById("reply-body").value)
          .then(function () { location.reload(); })
          .catch(function (e) { document.getElementById("reply-err").textContent = e.message; });
      });
      return;
    }
    var conv = {};
    msgs.forEach(function (m) {
      var other = m.sender_id === me.id ? m.recipient_id : m.sender_id;
      if (!conv[other]) conv[other] = { last: m, unread: 0 };
      conv[other].last = m;
      if (m.recipient_id === me.id && !m.read_at) conv[other].unread++;
    });
    var ids = Object.keys(conv);
    var h2 = "";
    if (!ids.length) {
      h2 = '<p class="small">Inbox gol. Niciun mesaj privat inca.</p><div id="admin-pm"></div>';
      box.innerHTML = h2;
      KS.adminProfile().then(function (a) {
        if (a && a.id !== me.id) document.getElementById("admin-pm").innerHTML =
          '<p>Scrie-i lui KillSiS: <a href="profil.html?id=' + encodeURIComponent(a.id) + '">' + esc(a.username) + "</a></p>";
      });
      return;
    }
    ids.sort(function (a, b) { return conv[b].last.created_at < conv[a].last.created_at ? -1 : 1; });
    ids.forEach(function (id) {
      var p = profiles[id];
      h2 += '<div class="gb-entry"><div class="who"><a href="mesaje.html?cu=' + encodeURIComponent(id) + '">' +
        esc(p ? p.username : "user") + "</a>" +
        (conv[id].unread ? ' <span class="badge">' + conv[id].unread + " noi</span>" : "") +
        '</div><p class="small">' + esc(String(conv[id].last.body).slice(0, 120)) + "</p></div>";
    });
    box.innerHTML = h2;
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
});
