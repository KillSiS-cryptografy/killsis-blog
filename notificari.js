document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("notif-box");
  var me = KS.currentUser();
  if (!me) {
    box.innerHTML = '<p class="red">Trebuie sa fii logat ca sa vezi notificarile.</p>' +
      '<p><a href="login.html">Login / cont nou</a></p>';
    return;
  }
  KS.listNotifications().then(function (list) {
    if (!list.length) {
      box.innerHTML = '<p class="small">Notify box gol. Liniste totala.</p>';
      return;
    }
    var h = '<p><button id="mark-read" type="button">MARCHEAZA TOT CA CITIT</button></p>';
    list.forEach(function (n) {
      h += '<div class="gb-entry' + (n.read_at ? "" : " unread") + '"><div class="who">' +
        esc(n.kind) + ' <span class="small">' + esc(fmtDate(n.created_at)) + "</span>" +
        (n.read_at ? "" : ' <span class="badge">NOU</span>') + "</div><p>" + esc(n.text) +
        (n.link ? ' <a href="' + esc(n.link) + '">deschide &gt;&gt;&gt;</a>' : "") + "</p></div>";
    });
    box.innerHTML = h;
    document.getElementById("mark-read").addEventListener("click", function () {
      KS.markNotificationsRead().then(function () { location.reload(); });
    });
  }).catch(function (e) {
    box.innerHTML = '<p class="red">' + esc(e.message) + "</p>";
  });
});
