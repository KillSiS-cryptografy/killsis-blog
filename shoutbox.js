document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("shout-list");
  var form = document.getElementById("shout-form");
  var input = document.getElementById("shout-body");
  var count = document.getElementById("shout-count");
  var err = document.getElementById("shout-err");
  var who = document.getElementById("shout-who");
  var me = KS.currentUser();
  var MAX = 280;
  if (who) {
    who.innerHTML = me ? "strigi ca <b>" + esc(me.username) + "</b>" :
      "strigi ca <b>anonymous</b>. <a href=\"login.html\">Login</a> daca vrei nume.";
  }
  function updateCount() {
    if (count) count.textContent = input.value.length + " / " + MAX;
  }
  if (input) input.addEventListener("input", updateCount);
  updateCount();
  function authorOf(s) { return s.author_name || s.username || s.name || s.nume || "anonymous"; }
  function bodyOf(s) { return s.body || s.text || s.message || s.mesaj || ""; }
  function load() {
    if (typeof KS.listShout !== "function") {
      box.innerHTML = '<p class="red">Shoutbox-ul nu e disponibil inca.</p>';
      return Promise.resolve();
    }
    return KS.listShout(50).then(function (rows) {
      var list = Array.isArray(rows) ? rows : (rows && (rows.shouts || rows.rows)) || [];
      list = list.slice(-50).reverse();
      if (!list.length) {
        box.innerHTML = '<p class="small">Liniste. Striga tu primul.</p>';
        return;
      }
      box.innerHTML = list.map(function (s) {
        var del = "";
        if (me && me.is_admin && typeof KS.deleteShout === "function") {
          del = ' <button type="button" class="del-shout" data-id="' + esc(s.id) + '">STERGE</button>';
        }
        var name = s.author_id ?
          '<a href="profil.html?id=' + encodeURIComponent(s.author_id) + '">' + esc(authorOf(s)) + "</a>" :
          esc(authorOf(s));
        return '<div class="comment"><div class="who">' + name +
          ' <span class="small">' + esc(fmtDate(s.created_at)) + "</span>" + del +
          "</div><p>" + esc(bodyOf(s)) + "</p></div>";
      }).join("");
      box.querySelectorAll(".del-shout").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!confirm("Stergi shout-ul asta?")) return;
          KS.deleteShout(b.getAttribute("data-id")).then(load)
            .catch(function (e) { err.textContent = e.message; });
        });
      });
    }).catch(function (e) {
      box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
    });
  }
  if (form) form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var body = input.value.trim();
    if (!body) { err.textContent = "Shout-ul e gol."; return; }
    if (typeof KS.addShout !== "function") {
      err.textContent = "Shoutbox-ul nu e disponibil inca.";
      return;
    }
    err.textContent = "";
    KS.addShout(body).then(function () {
      input.value = "";
      updateCount();
      return load();
    }).catch(function (e) { err.textContent = e.message; });
  });
  load();
  setInterval(load, 10000);
});
