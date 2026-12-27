document.addEventListener("DOMContentLoaded", function () {
  var err = document.getElementById("login-err");
  var state = document.getElementById("login-state");
  var me = KS.currentUser();
  if (me) {
    state.innerHTML = '<p>Esti logat ca <b>' + esc(me.username) + "</b>" + (me.is_admin ? " (admin)" : "") +
      '. <a href="profil.html">Profilul meu</a> | <a href="mesaje.html">Mesaje</a>' +
      (me.is_admin ? ' | <a href="admin.html">Admin: postare noua</a>' : "") + "</p>";
  }
  var hint = document.getElementById("admin-hint");
  if (hint) hint.textContent = ADMIN_EMAIL ? "contul de admin = admin" : "primul cont = admin";
  document.getElementById("login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    KS.login(document.getElementById("li-email").value, document.getElementById("li-pass").value)
      .then(function () { location.href = "index.html"; })
      .catch(function (e) { err.textContent = e.message; });
  });
  document.getElementById("signup-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    KS.signup(
      document.getElementById("su-email").value,
      document.getElementById("su-pass").value,
      document.getElementById("su-user").value
    ).then(function (u) {
      if (u && u.needs_confirm) {
        err.className = "green";
        err.textContent = "Cont creat. Verifica emailul pentru confirmare, apoi logheaza-te.";
        return;
      }
      location.href = u && u.is_admin ? "admin.html" : "index.html";
    }).catch(function (e) { err.textContent = e.message; });
  });
  document.getElementById("anon-btn").addEventListener("click", function () {
    KS.logout().then(function () { location.href = "index.html"; });
  });
});
