function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function slug(s) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function postHtml(p, full) {
  var paras = full ? p.text : p.text.slice(0, 2);
  var h = '<div class="post"><h2><a href="index.html#post/' + slug(p.titlu) + '">' + esc(p.titlu) + "</a></h2>";
  h += '<div class="meta">postat pe ' + esc(p.data) + " de <b>KillSiS</b> | taguri: ";
  for (var i = 0; i < p.taguri.length; i++) h += '<span class="tag">#' + esc(p.taguri[i]) + "</span> ";
  h += "</div>";
  for (var j = 0; j < paras.length; j++) h += "<p>" + esc(paras[j]) + "</p>";
  if (!full && p.text.length > 2) h += '<p><a href="index.html#post/' + slug(p.titlu) + '">citeste tot &gt;&gt;&gt;</a></p>';
  if (full) h += '<p><a href="index.html">&lt;&lt;&lt; inapoi la prima pagina</a></p>';
  h += "</div>";
  return h;
}
function renderPosts() {
  var box = document.getElementById("posts");
  if (!box) return;
  var hash = location.hash || "";
  if (hash.indexOf("#post/") === 0) {
    var want = hash.slice(6);
    for (var i = 0; i < POSTS.length; i++) {
      if (slug(POSTS[i].titlu) === want) {
        box.innerHTML = postHtml(POSTS[i], true);
        document.title = POSTS[i].titlu + " - KillSiS";
        window.scrollTo(0, 0);
        return;
      }
    }
  }
  var h = "";
  for (var k = 0; k < POSTS.length; k++) h += postHtml(POSTS[k], false);
  box.innerHTML = h;
}
function renderArchive() {
  var box = document.getElementById("archive");
  if (!box) return;
  var h = '<table class="archive"><tr><th>Data</th><th>Titlu</th><th>Taguri</th></tr>';
  for (var i = 0; i < POSTS.length; i++) {
    h += "<tr><td>" + esc(POSTS[i].data) + '</td><td><a href="index.html#post/' + slug(POSTS[i].titlu) + '">' +
      esc(POSTS[i].titlu) + "</a></td><td>" + esc(POSTS[i].taguri.join(", ")) + "</td></tr>";
  }
  box.innerHTML = h + "</table>";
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
  var d = new Date();
  function pad(x) { return (x < 10 ? "0" : "") + x; }
  el.textContent = pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear() +
    "  " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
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
document.addEventListener("contextmenu", function (ev) {
  ev.preventDefault();
  alert("Click dreapta dezactivat. Nu fura codul, frate.");
});
window.addEventListener("hashchange", renderPosts);
document.addEventListener("DOMContentLoaded", function () {
  stars();
  counter();
  clock();
  setInterval(clock, 1000);
  renderPosts();
  renderArchive();
  guestbook();
});
