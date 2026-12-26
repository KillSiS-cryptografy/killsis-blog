document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("profile-box");
  var q = new URLSearchParams(location.search);
  var me = KS.currentUser();
  var key = q.get("id") || q.get("u") || (me && me.id);
  if (!key) {
    box.innerHTML = '<p>Nu esti logat. <a href="login.html">Login / cont nou</a></p>' +
      '<div id="admin-link"></div>';
    KS.adminProfile().then(function (a) {
      if (a) document.getElementById("admin-link").innerHTML =
        '<p>Profilul lui KillSiS: <a href="profil.html?id=' + encodeURIComponent(a.id) + '">' + esc(a.username) + "</a></p>";
    });
    return;
  }
  KS.getProfile(key).then(function (p) {
    if (!p) {
      box.innerHTML = '<p class="red">Profilul nu exista (inca).</p>';
      return;
    }
    var mine = me && me.id === p.id;
    var h = '<div class="box"><h3>:: ' + esc(p.username) + (p.is_admin ? " [ADMIN]" : "") + ' ::</h3><div class="in">' +
      '<p class="mono">user: ' + esc(p.username) + "<br>rol: " + (p.is_admin ? "admin / KillSiS" : "vizitator") + "</p>";
    if (mine) {
      h += '<p><a href="mesaje.html">Mesajele mele</a> | <a href="notificari.html">Notificari</a>' +
        (p.is_admin ? ' | <a href="admin.html">Admin: postare noua</a>' : "") + "</p>";
    } else if (me) {
      h += '<form id="pm-form"><p>Mesaj privat catre <b>' + esc(p.username) + '</b>:<br>' +
        '<textarea id="pm-body" rows="4" maxlength="2000"></textarea></p>' +
        '<p><input type="submit" value="TRIMITE MESAJUL"></p></form><p class="red" id="pm-err"></p>';
    } else {
      h += '<p>Ca sa-i scrii in privat, <a href="login.html">logheaza-te sau fa-ti cont</a>. ' +
        "Anonim poti doar comenta la postari.</p>";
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
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
});
