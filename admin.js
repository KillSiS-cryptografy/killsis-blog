document.addEventListener("DOMContentLoaded", function () {
  var box = document.getElementById("admin-box");
  var me = KS.currentUser();
  if (!me) {
    box.innerHTML = '<p class="red">ACCES INTERZIS.</p><p>Trebuie sa fii logat ca admin. <a href="login.html">Login</a></p>';
    return;
  }
  if (!me.is_admin) {
    box.innerHTML = '<p class="red">ACCES INTERZIS.</p><p>Esti logat ca <b>' + esc(me.username) +
      "</b>, dar nu esti admin. Doar KillSiS posteaza aici.</p>";
    return;
  }
  box.innerHTML =
    '<div class="box"><h3>:: POSTARE NOUA ::</h3><div class="in">' +
    '<form id="post-form">' +
    '<p>Titlu:<br><input type="text" id="pf-title" maxlength="160"></p>' +
    '<p>Taguri (separate cu virgula):<br><input type="text" id="pf-tags" maxlength="160" placeholder="github, lansare"></p>' +
    '<p>Textul (paragrafele separate cu un rand gol):<br><textarea id="pf-body" rows="12" maxlength="20000"></textarea></p>' +
    '<p><input type="submit" value="PUBLICA POSTAREA"></p></form>' +
    '<p class="red" id="pf-err"></p></div></div>' +
    '<h3 class="mono" style="color:#33ff66">:: postarile existente ::</h3><div id="admin-posts"></div>';
  function loadPosts() {
    KS.listPosts().then(function (posts) {
      var list = document.getElementById("admin-posts");
      if (!posts.length) {
        list.innerHTML = '<p class="small">Nicio postare.</p>';
        return;
      }
      list.innerHTML = posts.map(function (p) {
        return '<div class="gb-entry"><div class="who">' + esc(fmtDate(p.created_at)) + '</div><p><a href="index.html#post/' +
          encodeURIComponent(p.id) + '">' + esc(p.title) + '</a> <button type="button" class="del-post" data-id="' +
          esc(p.id) + '">STERGE</button></p></div>';
      }).join("");
      list.querySelectorAll(".del-post").forEach(function (b) {
        b.addEventListener("click", function () {
          if (!confirm("Stergi postarea asta definitiv?")) return;
          KS.deletePost(b.getAttribute("data-id")).then(loadPosts)
            .catch(function (e) { alert(e.message); });
        });
      });
    });
  }
  document.getElementById("post-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var title = document.getElementById("pf-title").value.trim();
    var tags = document.getElementById("pf-tags").value.trim();
    var body = document.getElementById("pf-body").value.trim();
    if (!title || !body) {
      document.getElementById("pf-err").textContent = "Titlul si textul sunt obligatorii.";
      return;
    }
    KS.createPost(title, tags, body).then(function () {
      location.href = "index.html";
    }).catch(function (e) {
      document.getElementById("pf-err").textContent = e.message;
    });
  });
  loadPosts();
});
