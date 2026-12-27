var KS = (function () {
  var demo = !(typeof SUPABASE_URL === "string" && SUPABASE_URL && typeof SUPABASE_ANON_KEY === "string" && SUPABASE_ANON_KEY);
  var P = "killsis_v2_";
  function load(k, fb) {
    try {
      var v = JSON.parse(localStorage.getItem(P + k) || "null");
      return v === null ? fb : v;
    } catch (e) { return fb; }
  }
  function save(k, v) { localStorage.setItem(P + k, JSON.stringify(v)); }
  function uid() {
    return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function now() { return new Date().toISOString(); }
  function normPost(p) {
    p = p || {};
    var out = {};
    for (var k in p) out[k] = p[k];
    out.category = p.category || "general";
    out.pinned = !!p.pinned;
    out.views = parseInt(p.views, 10) || 0;
    return out;
  }
  function seedPosts() {
    var posts = load("posts", null);
    if (posts) {
      posts = posts.map(normPost);
      save("posts", posts);
      return posts;
    }
    posts = [];
    if (typeof POSTS !== "undefined") {
      for (var i = 0; i < POSTS.length; i++) {
        posts.push({
          id: "seed-" + (i + 1),
          author_id: null,
          author_name: "KillSiS",
          title: POSTS[i].titlu,
          tags: POSTS[i].taguri.join(", "),
          body: POSTS[i].text.join("\n\n"),
          category: "general",
          pinned: false,
          views: 0,
          created_at: POSTS[i].data + "T12:00:00.000Z"
        });
      }
    }
    save("posts", posts);
    return posts;
  }
  function hex(buf) {
    var b = new Uint8Array(buf), s = "";
    for (var i = 0; i < b.length; i++) s += ("0" + b[i].toString(16)).slice(-2);
    return s;
  }
  function hashPass(pass, salt) {
    var data = new TextEncoder().encode(salt + ":" + pass);
    return crypto.subtle.digest("SHA-256", data).then(hex);
  }
  function session() { return load("session", null); }
  function normUser(u) {
    u = u || {};
    var out = {};
    for (var k in u) out[k] = u[k];
    out.bio = u.bio || "";
    out.signature = u.signature || "";
    out.avatar = u.avatar || "*";
    out.banned = !!u.banned;
    out.last_seen = u.last_seen || null;
    out.created_at = u.created_at || null;
    return out;
  }
  function users() { return load("users", []).map(normUser); }
  function saveUsers(list) { save("users", list.map(normUser)); }
  function publicUser(u) {
    if (!u) return null;
    u = normUser(u);
    return {
      id: u.id, email: u.email, username: u.username, is_admin: !!u.is_admin,
      bio: u.bio, signature: u.signature, avatar: u.avatar, banned: u.banned,
      last_seen: u.last_seen, created_at: u.created_at
    };
  }
  function profileRow(r) {
    if (!r) return null;
    r = normUser(r);
    return {
      id: r.id, username: r.username, is_admin: !!r.is_admin,
      bio: r.bio, signature: r.signature, avatar: r.avatar, banned: r.banned,
      last_seen: r.last_seen, created_at: r.created_at
    };
  }
  function demoUser() {
    var s = session();
    if (!s) return null;
    var list = users();
    for (var i = 0; i < list.length; i++) if (list[i].id === s.id) return publicUser(list[i]);
    return null;
  }
  function notify(userId, kind, text, link) {
    if (!userId) return;
    var list = load("notifications", []);
    list.push({ id: uid(), user_id: userId, kind: kind, text: text, link: link || "", read_at: null, created_at: now() });
    save("notifications", list);
  }
  function sbHeaders(auth, extra) {
    var s = session();
    var h = { "apikey": SUPABASE_ANON_KEY, "Content-Type": "application/json" };
    h["Authorization"] = "Bearer " + (auth && s && s.access_token ? s.access_token : SUPABASE_ANON_KEY);
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }
  function sb(path, opts) {
    opts = opts || {};
    return fetch(SUPABASE_URL.replace(/\/$/, "") + path, {
      method: opts.method || "GET",
      headers: sbHeaders(opts.auth !== false, opts.headers),
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = t; }
        if (!r.ok) {
          var msg = data && (data.message || data.msg || data.error_description || data.error) || ("eroare " + r.status);
          throw new Error(msg);
        }
        return data;
      });
    });
  }
  function sbUser() {
    var s = session();
    if (!s || !s.user) return null;
    var pr = normUser(s.profile || {});
    return {
      id: s.user.id,
      email: s.user.email,
      username: s.username || pr.username || (s.user.user_metadata && s.user.user_metadata.username) || s.user.email,
      is_admin: !!(pr.is_admin || (ADMIN_EMAIL && s.user.email && s.user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase())),
      bio: pr.bio, signature: pr.signature, avatar: pr.avatar, banned: pr.banned,
      last_seen: pr.last_seen, created_at: pr.created_at
    };
  }
  function currentUser() { return demo ? demoUser() : sbUser(); }
  function anonId() {
    var a = load("anon", null);
    if (!a) {
      a = "anon-" + uid();
      save("anon", a);
    }
    return a;
  }
  function actorId() {
    var me = currentUser();
    return me ? me.id : anonId();
  }
  function touchSeen() {
    var me = currentUser();
    if (!me) return Promise.resolve(null);
    var stamp = now();
    if (demo) {
      var list = users();
      list.forEach(function (u) { if (u.id === me.id) u.last_seen = stamp; });
      saveUsers(list);
      return Promise.resolve(currentUser());
    }
    var s = session();
    if (s) {
      s.profile = normUser(s.profile || {});
      s.profile.last_seen = stamp;
      save("session", s);
    }
    return sb("/rest/v1/profiles?id=eq." + me.id, { method: "PATCH", body: { last_seen: stamp } })
      .then(function () { return currentUser(); })
      .catch(function () { return currentUser(); });
  }
  function checkBanned() {
    var me = currentUser();
    if (!me) return Promise.resolve();
    if (demo) return me.banned ? Promise.reject(new Error("Esti banat.")) : Promise.resolve();
    return sb("/rest/v1/profiles?id=eq." + me.id + "&select=banned", { auth: false })
      .then(function (rows) {
        if (rows && rows[0] && rows[0].banned) throw new Error("Esti banat.");
      })
      .catch(function (e) {
        if (e && e.message === "Esti banat.") throw e;
        return null;
      });
  }
  function signup(email, pass, username) {
    email = email.trim().toLowerCase();
    username = username.trim();
    if (!email || !pass || !username) return Promise.reject(new Error("Completeaza email, parola si username."));
    if (pass.length < 6) return Promise.reject(new Error("Parola trebuie sa aiba minim 6 caractere."));
    if (!demo) {
      return sb("/auth/v1/signup", { method: "POST", auth: false, body: { email: email, password: pass, data: { username: username } } })
        .then(function (data) {
          if (data && data.access_token) {
            var profile = { id: data.user.id, username: username, bio: "", signature: "", avatar: "*", banned: false, last_seen: now() };
            save("session", { access_token: data.access_token, refresh_token: data.refresh_token, user: data.user, username: username, profile: profile });
            return sb("/rest/v1/profiles", { method: "POST", body: profile })
              .catch(function () {
                return sb("/rest/v1/profiles", { method: "POST", body: { id: data.user.id, username: username } }).catch(function () { return null; });
              })
              .then(function () { return currentUser(); });
          }
          return { needs_confirm: true };
        });
    }
    var list = users();
    for (var i = 0; i < list.length; i++) {
      if (list[i].email === email) return Promise.reject(new Error("Exista deja cont cu emailul asta."));
      if (list[i].username.toLowerCase() === username.toLowerCase()) return Promise.reject(new Error("Username-ul e luat."));
    }
    var salt = uid() + uid();
    return hashPass(pass, salt).then(function (hash) {
      var admin = ADMIN_EMAIL ? email === ADMIN_EMAIL.toLowerCase() : list.length === 0;
      var stamp = now();
      var u = {
        id: uid(), email: email, username: username, salt: salt, hash: hash, is_admin: admin,
        bio: "", signature: "", avatar: "*", banned: false, last_seen: stamp, created_at: stamp
      };
      list.push(u);
      saveUsers(list);
      save("session", { id: u.id });
      return publicUser(u);
    });
  }
  function login(email, pass) {
    email = email.trim().toLowerCase();
    if (!demo) {
      return sb("/auth/v1/token?grant_type=password", { method: "POST", auth: false, body: { email: email, password: pass } })
        .then(function (data) {
          save("session", { access_token: data.access_token, refresh_token: data.refresh_token, user: data.user, username: data.user.user_metadata && data.user.user_metadata.username });
          return sb("/rest/v1/profiles?id=eq." + data.user.id + "&select=*")
            .then(function (rows) {
              if (rows && rows[0]) {
                var s = session();
                s.username = rows[0].username;
                s.profile = profileRow(rows[0]);
                save("session", s);
              }
              return touchSeen();
            })
            .catch(function () { return currentUser(); });
        });
    }
    var list = users(), found = null;
    for (var i = 0; i < list.length; i++) if (list[i].email === email) found = list[i];
    if (!found) return Promise.reject(new Error("Email sau parola gresite."));
    return hashPass(pass, found.salt).then(function (hash) {
      if (hash !== found.hash) throw new Error("Email sau parola gresite.");
      found.last_seen = now();
      saveUsers(list);
      save("session", { id: found.id });
      return publicUser(found);
    });
  }
  function logout() {
    localStorage.removeItem(P + "session");
    return Promise.resolve();
  }
  function sortPosts(list) {
    return list.map(normPost).sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.created_at < a.created_at ? -1 : 1;
    });
  }
  function listPosts() {
    if (!demo) {
      return sb("/rest/v1/posts?select=*&order=pinned.desc,created_at.desc", { auth: false })
        .then(sortPosts)
        .catch(function () {
          return sb("/rest/v1/posts?select=*&order=created_at.desc", { auth: false }).then(sortPosts);
        });
    }
    return Promise.resolve(sortPosts(seedPosts().slice()));
  }
  function createPost(title, tags, body, category) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate posta."));
    category = (category || "general").trim() || "general";
    if (!demo) {
      var row = { author_id: me.id, author_name: me.username, title: title, tags: tags, body: body, category: category, pinned: false, views: 0 };
      return sb("/rest/v1/posts", { method: "POST", body: row, headers: { "Prefer": "return=representation" } })
        .then(function (rows) { return rows && rows[0] ? normPost(rows[0]) : normPost(row); })
        .catch(function () {
          return sb("/rest/v1/posts", { method: "POST", body: { author_id: me.id, author_name: me.username, title: title, tags: tags, body: body } })
            .then(function () { return normPost(row); });
        });
    }
    var posts = seedPosts();
    var p = { id: uid(), author_id: me.id, author_name: me.username, title: title, tags: tags, body: body, category: category, pinned: false, views: 0, created_at: now() };
    posts.unshift(p);
    save("posts", posts);
    return Promise.resolve(p);
  }
  function editPost(id, fields) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate edita."));
    fields = fields || {};
    var patch = {};
    ["title", "tags", "body", "category"].forEach(function (k) {
      if (fields[k] !== undefined) patch[k] = String(fields[k]);
    });
    if (fields.pinned !== undefined) patch.pinned = !!fields.pinned;
    if (fields.views !== undefined) patch.views = parseInt(fields.views, 10) || 0;
    if (!demo) {
      return sb("/rest/v1/posts?id=eq." + encodeURIComponent(id), {
        method: "PATCH", body: patch, headers: { "Prefer": "return=representation" }
      }).then(function (rows) { return rows && rows[0] ? normPost(rows[0]) : null; });
    }
    var posts = seedPosts(), found = null;
    posts = posts.map(function (p) {
      if (p.id !== id) return p;
      for (var k in patch) p[k] = patch[k];
      found = normPost(p);
      return found;
    });
    if (!found) return Promise.reject(new Error("Postarea nu exista."));
    save("posts", posts);
    return Promise.resolve(found);
  }
  function pinPost(id, pinned) {
    return editPost(id, { pinned: !!pinned });
  }
  function incViews(postId) {
    if (!demo) {
      return sb("/rest/v1/rpc/inc_post_views", { method: "POST", auth: false, body: { post_id: postId } })
        .then(function (v) { return parseInt(v, 10) || 0; })
        .catch(function () {
          var local = load("views_local", {});
          local[postId] = (parseInt(local[postId], 10) || 0) + 1;
          save("views_local", local);
          return local[postId];
        });
    }
    var posts = seedPosts(), count = 0;
    posts = posts.map(function (p) {
      if (p.id === postId) {
        p.views = (parseInt(p.views, 10) || 0) + 1;
        count = p.views;
      }
      return normPost(p);
    });
    save("posts", posts);
    return Promise.resolve(count);
  }
  function deletePost(id) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate sterge."));
    if (!demo) return sb("/rest/v1/posts?id=eq." + encodeURIComponent(id), { method: "DELETE" });
    save("posts", seedPosts().filter(function (p) { return p.id !== id; }));
    save("comments", load("comments", []).filter(function (c) { return c.post_id !== id; }));
    save("reactions", load("reactions", []).filter(function (r) {
      return !(r.target_type === "post" && r.target_id === id);
    }));
    return Promise.resolve();
  }
  function listComments(postId) {
    if (!demo) return sb("/rest/v1/comments?post_id=eq." + encodeURIComponent(postId) + "&select=*&order=created_at.asc", { auth: false });
    return Promise.resolve(load("comments", []).filter(function (c) { return c.post_id === postId; }));
  }
  function allComments() {
    if (!demo) return sb("/rest/v1/comments?select=*&order=created_at.asc", { auth: false }).catch(function () { return []; });
    return Promise.resolve(load("comments", []));
  }
  function commentCounts() {
    if (!demo) {
      return sb("/rest/v1/comments?select=post_id", { auth: false }).then(function (rows) {
        var counts = {};
        (rows || []).forEach(function (r) { counts[r.post_id] = (counts[r.post_id] || 0) + 1; });
        return counts;
      }).catch(function () { return {}; });
    }
    var counts = {};
    load("comments", []).forEach(function (c) { counts[c.post_id] = (counts[c.post_id] || 0) + 1; });
    return Promise.resolve(counts);
  }
  function addComment(postId, body, parentId) {
    var me = currentUser();
    body = body.trim();
    if (!body) return Promise.reject(new Error("Comentariul e gol."));
    return checkBanned().then(function () {
      if (!demo) {
        return sb("/rest/v1/comments", {
          method: "POST",
          body: {
            post_id: postId,
            parent_id: parentId || null,
            author_id: me ? me.id : null,
            author_name: me ? me.username : "anonymous",
            body: body
          }
        });
      }
      var comments = load("comments", []);
      var c = {
        id: uid(), post_id: postId, parent_id: parentId || null,
        author_id: me ? me.id : null, author_name: me ? me.username : "anonymous",
        body: body, created_at: now()
      };
      comments.push(c);
      save("comments", comments);
      var posts = seedPosts(), post = null, parent = null, i;
      for (i = 0; i < posts.length; i++) if (posts[i].id === postId) post = posts[i];
      for (i = 0; i < comments.length; i++) if (comments[i].id === parentId) parent = comments[i];
      var link = "index.html#post/" + postId;
      if (parent && parent.author_id && (!me || parent.author_id !== me.id)) {
        notify(parent.author_id, "reply", c.author_name + " ti-a raspuns la comentariu", link);
      } else if (post && post.author_id && (!me || post.author_id !== me.id)) {
        notify(post.author_id, "comment", c.author_name + " a comentat la postarea ta: " + post.title, link);
      } else if (!post || !post.author_id) {
        var list = users();
        for (i = 0; i < list.length; i++) {
          if (list[i].is_admin && (!me || list[i].id !== me.id)) {
            notify(list[i].id, "comment", c.author_name + " a comentat pe blog", link);
          }
        }
      }
      return c;
    });
  }
  function deleteComment(id) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate sterge."));
    if (!demo) return sb("/rest/v1/comments?id=eq." + encodeURIComponent(id), { method: "DELETE" });
    save("comments", load("comments", []).filter(function (c) { return c.id !== id; }));
    save("reactions", load("reactions", []).filter(function (r) {
      return !(r.target_type === "comment" && r.target_id === id);
    }));
    return Promise.resolve();
  }
  function listProfiles() {
    if (!demo) {
      return sb("/rest/v1/profiles?select=id,username,is_admin,bio,signature,avatar,banned,last_seen,created_at&order=username.asc", { auth: false })
        .then(function (rows) { return (rows || []).map(profileRow); })
        .catch(function () {
          return sb("/rest/v1/profiles?select=id,username,is_admin&order=username.asc", { auth: false })
            .then(function (rows) { return (rows || []).map(profileRow); });
        });
    }
    return Promise.resolve(users().map(publicUser));
  }
  function getProfile(key) {
    return listProfiles().then(function (rows) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].id === key || rows[i].username.toLowerCase() === String(key).toLowerCase()) return rows[i];
      }
      return null;
    });
  }
  function adminProfile() {
    return listProfiles().then(function (rows) {
      for (var i = 0; i < rows.length; i++) if (rows[i].is_admin) return rows[i];
      return null;
    });
  }
  function rankFor(isAdmin, score) {
    if (isAdmin) return "ROOT";
    if (score >= 50) return "elite";
    if (score >= 20) return "hacker";
    if (score >= 5) return "script kiddie";
    return "noob";
  }
  function enrichMembers(profiles, posts, comments, reactions) {
    return profiles.map(function (p) {
      p = profileRow(p);
      var pc = 0, cc = 0, rc = 0;
      posts.forEach(function (x) { if (x.author_id === p.id) pc++; });
      comments.forEach(function (x) { if (x.author_id === p.id) cc++; });
      reactions.forEach(function (x) { if (x.actor_id === p.id) rc++; });
      p.posts = pc;
      p.comments = cc;
      p.reactions = rc;
      p.rank = rankFor(p.is_admin, cc + rc);
      return p;
    });
  }
  function members() {
    if (!demo) {
      return Promise.all([
        listProfiles(),
        sb("/rest/v1/posts?select=author_id", { auth: false }).catch(function () { return []; }),
        sb("/rest/v1/comments?select=author_id", { auth: false }).catch(function () { return []; }),
        listReactions()
      ]).then(function (r) {
        return enrichMembers(r[0], r[1] || [], r[2] || [], r[3] || []);
      }).catch(function () {
        return enrichMembers(users(), seedPosts(), load("comments", []), load("reactions", []));
      });
    }
    return Promise.resolve(enrichMembers(users(), seedPosts(), load("comments", []), load("reactions", [])));
  }
  function updateProfile(fields) {
    var me = currentUser();
    if (!me) return Promise.reject(new Error("Trebuie sa fii logat."));
    fields = fields || {};
    var patch = {};
    if (fields.bio !== undefined) patch.bio = String(fields.bio).slice(0, 500);
    if (fields.signature !== undefined) patch.signature = String(fields.signature).slice(0, 200);
    if (fields.avatar !== undefined) patch.avatar = String(fields.avatar).slice(0, 16) || "*";
    if (!demo) {
      return sb("/rest/v1/profiles?id=eq." + me.id, {
        method: "PATCH", body: patch, headers: { "Prefer": "return=representation" }
      }).then(function (rows) {
        var s = session();
        if (s) {
          s.profile = profileRow(rows && rows[0] ? rows[0] : Object.assign({}, s.profile || {}, patch));
          save("session", s);
        }
        return currentUser();
      }).catch(function () {
        var s = session();
        if (s) {
          s.profile = profileRow(Object.assign({}, s.profile || {}, patch));
          save("session", s);
        }
        return currentUser();
      });
    }
    var list = users(), found = null;
    list.forEach(function (u) {
      if (u.id === me.id) {
        for (var k in patch) u[k] = patch[k];
        found = u;
      }
    });
    if (!found) return Promise.reject(new Error("Profilul nu exista."));
    saveUsers(list);
    return Promise.resolve(publicUser(found));
  }
  function banUser(id, banned) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate bana."));
    if (id === me.id) return Promise.reject(new Error("Nu te poti bana singur."));
    banned = !!banned;
    if (!demo) {
      return sb("/rest/v1/profiles?id=eq." + encodeURIComponent(id), {
        method: "PATCH", body: { banned: banned }, headers: { "Prefer": "return=representation" }
      }).then(function (rows) { return rows && rows[0] ? profileRow(rows[0]) : null; });
    }
    var list = users(), found = null;
    list.forEach(function (u) {
      if (u.id === id) {
        u.banned = banned;
        found = u;
      }
    });
    if (!found) return Promise.reject(new Error("Userul nu exista."));
    saveUsers(list);
    return Promise.resolve(publicUser(found));
  }
  function sendMessage(toId, body) {
    var me = currentUser();
    if (!me) return Promise.reject(new Error("Trebuie sa fii logat ca sa trimiti mesaje private."));
    body = body.trim();
    if (!body) return Promise.reject(new Error("Mesajul e gol."));
    return checkBanned().then(function () {
      if (!demo) {
        return sb("/rest/v1/messages", { method: "POST", body: { sender_id: me.id, recipient_id: toId, body: body } });
      }
      var msgs = load("messages", []);
      var m = { id: uid(), sender_id: me.id, recipient_id: toId, body: body, read_at: null, created_at: now() };
      msgs.push(m);
      save("messages", msgs);
      notify(toId, "message", me.username + " ti-a trimis un mesaj privat", "mesaje.html?cu=" + me.id);
      return m;
    });
  }
  function allMessages() {
    var me = currentUser();
    if (!me) return Promise.resolve([]);
    if (!demo) {
      return sb("/rest/v1/messages?or=(sender_id.eq." + me.id + ",recipient_id.eq." + me.id + ")&select=*&order=created_at.asc");
    }
    return Promise.resolve(load("messages", []).filter(function (m) {
      return m.sender_id === me.id || m.recipient_id === me.id;
    }));
  }
  function markMessagesRead(otherId) {
    var me = currentUser();
    if (!me) return Promise.resolve();
    if (!demo) {
      return sb("/rest/v1/messages?recipient_id=eq." + me.id + "&sender_id=eq." + encodeURIComponent(otherId) + "&read_at=is.null",
        { method: "PATCH", body: { read_at: now() } }).catch(function () { return null; });
    }
    var msgs = load("messages", []);
    msgs.forEach(function (m) {
      if (m.recipient_id === me.id && m.sender_id === otherId && !m.read_at) m.read_at = now();
    });
    save("messages", msgs);
    return Promise.resolve();
  }
  function listNotifications() {
    var me = currentUser();
    if (!me) return Promise.resolve([]);
    if (!demo) return sb("/rest/v1/notifications?user_id=eq." + me.id + "&select=*&order=created_at.desc");
    return Promise.resolve(load("notifications", []).filter(function (n) { return n.user_id === me.id; }).reverse());
  }
  function markNotificationsRead() {
    var me = currentUser();
    if (!me) return Promise.resolve();
    if (!demo) {
      return sb("/rest/v1/notifications?user_id=eq." + me.id + "&read_at=is.null",
        { method: "PATCH", body: { read_at: now() } }).catch(function () { return null; });
    }
    var list = load("notifications", []);
    list.forEach(function (n) { if (n.user_id === me.id && !n.read_at) n.read_at = now(); });
    save("notifications", list);
    return Promise.resolve();
  }
  function counts() {
    var me = currentUser();
    if (!me) return Promise.resolve({ messages: 0, notifications: 0 });
    return Promise.all([allMessages(), listNotifications()]).then(function (r) {
      return {
        messages: r[0].filter(function (m) { return m.recipient_id === me.id && !m.read_at; }).length,
        notifications: r[1].filter(function (n) { return !n.read_at; }).length
      };
    }).catch(function () { return { messages: 0, notifications: 0 }; });
  }
  function normReaction(r) {
    return {
      id: r.id || null, target_type: r.target_type, target_id: String(r.target_id),
      actor_id: String(r.actor_id), kind: r.kind, created_at: r.created_at || null
    };
  }
  function toggleReactionLocal(targetType, targetId, kind) {
    var actor = actorId();
    var list = load("reactions", []).map(normReaction);
    var mine = null, i;
    for (i = 0; i < list.length; i++) {
      if (list[i].target_type === targetType && list[i].target_id === String(targetId) && list[i].actor_id === actor) mine = list[i];
    }
    var result = kind;
    if (mine && mine.kind === kind) {
      list = list.filter(function (r) { return r !== mine; });
      result = null;
    } else if (mine) {
      mine.kind = kind;
    } else {
      list.push({ id: uid(), target_type: targetType, target_id: String(targetId), actor_id: actor, kind: kind, created_at: now() });
    }
    save("reactions", list);
    return { target_type: targetType, target_id: String(targetId), kind: result };
  }
  function toggleReaction(targetType, targetId, kind) {
    if (targetType !== "post" && targetType !== "comment") return Promise.reject(new Error("Tip de tinta invalid."));
    if (kind !== "skull" && kind !== "down") return Promise.reject(new Error("Reactie invalida."));
    targetId = String(targetId);
    if (demo) return Promise.resolve(toggleReactionLocal(targetType, targetId, kind));
    var actor = actorId();
    return listReactions().then(function (list) {
      var mine = null;
      list.forEach(function (r) {
        if (r.target_type === targetType && r.target_id === targetId && r.actor_id === actor) mine = r;
      });
      if (mine && mine.kind === kind) {
        return sb("/rest/v1/reactions?id=eq." + encodeURIComponent(mine.id), { method: "DELETE" })
          .then(function () { return { target_type: targetType, target_id: targetId, kind: null }; });
      }
      if (mine) {
        return sb("/rest/v1/reactions?id=eq." + encodeURIComponent(mine.id), { method: "PATCH", body: { kind: kind } })
          .then(function () { return { target_type: targetType, target_id: targetId, kind: kind }; });
      }
      return sb("/rest/v1/reactions", {
        method: "POST",
        body: { target_type: targetType, target_id: targetId, actor_id: actor, kind: kind }
      }).then(function () { return { target_type: targetType, target_id: targetId, kind: kind }; });
    }).catch(function () {
      return toggleReactionLocal(targetType, targetId, kind);
    });
  }
  function listReactions() {
    if (!demo) {
      return sb("/rest/v1/reactions?select=*&order=created_at.asc", { auth: false })
        .then(function (rows) { return (rows || []).map(normReaction); })
        .catch(function () { return load("reactions", []).map(normReaction); });
    }
    return Promise.resolve(load("reactions", []).map(normReaction));
  }
  function reactionCounts() {
    var actor = actorId();
    return listReactions().then(function (list) {
      var map = {};
      list.forEach(function (r) {
        var key = r.target_type + ":" + r.target_id;
        if (!map[key]) map[key] = { skull: 0, down: 0, mine: null };
        if (r.kind === "skull" || r.kind === "down") map[key][r.kind]++;
        if (r.actor_id === actor) map[key].mine = r.kind;
      });
      return map;
    });
  }
  function normShout(s) {
    return {
      id: s.id, author_id: s.author_id || null,
      author_name: s.author_name || "anonymous", body: s.body, created_at: s.created_at
    };
  }
  function listShout(limit) {
    limit = parseInt(limit, 10) || 50;
    if (limit < 1) limit = 50;
    if (!demo) {
      return sb("/rest/v1/shoutbox?select=*&order=created_at.desc&limit=" + limit, { auth: false })
        .then(function (rows) { return (rows || []).map(normShout).reverse(); })
        .catch(function () { return load("shoutbox", []).map(normShout).slice(-limit); });
    }
    return Promise.resolve(load("shoutbox", []).map(normShout).slice(-limit));
  }
  function addShoutLocal(body) {
    var me = currentUser();
    var list = load("shoutbox", []);
    var s = {
      id: uid(), author_id: me ? me.id : null,
      author_name: me ? me.username : "anonymous", body: body, created_at: now()
    };
    list.push(s);
    save("shoutbox", list);
    return s;
  }
  function addShout(body) {
    body = String(body || "").trim().slice(0, 500);
    if (!body) return Promise.reject(new Error("Mesajul e gol."));
    var me = currentUser();
    return checkBanned().then(function () {
      if (!demo) {
        return sb("/rest/v1/shoutbox", {
          method: "POST",
          body: { author_id: me ? me.id : null, author_name: me ? me.username : "anonymous", body: body },
          headers: { "Prefer": "return=representation" }
        }).then(function (rows) {
          return rows && rows[0] ? normShout(rows[0]) : addShoutLocal(body);
        }).catch(function () { return addShoutLocal(body); });
      }
      return addShoutLocal(body);
    });
  }
  function deleteShout(id) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate sterge."));
    if (!demo) {
      return sb("/rest/v1/shoutbox?id=eq." + encodeURIComponent(id), { method: "DELETE" })
        .catch(function () {
          save("shoutbox", load("shoutbox", []).filter(function (s) { return s.id !== id; }));
          return null;
        });
    }
    save("shoutbox", load("shoutbox", []).filter(function (s) { return s.id !== id; }));
    return Promise.resolve();
  }
  function getSetting(key, fallback) {
    var local = load("settings", {});
    if (!demo) {
      return sb("/rest/v1/settings?key=eq." + encodeURIComponent(key) + "&select=value", { auth: false })
        .then(function (rows) {
          if (rows && rows[0]) return rows[0].value;
          return local[key] !== undefined ? local[key] : fallback;
        })
        .catch(function () { return local[key] !== undefined ? local[key] : fallback; });
    }
    return Promise.resolve(local[key] !== undefined ? local[key] : fallback);
  }
  function setSetting(key, value) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate schimba setari."));
    function saveLocal() {
      var local = load("settings", {});
      local[key] = value;
      save("settings", local);
      return value;
    }
    if (!demo) {
      return sb("/rest/v1/settings", {
        method: "POST",
        body: { key: key, value: value, updated_at: now() },
        headers: { "Prefer": "resolution=merge-duplicates,return=representation" }
      }).then(function () { return saveLocal(); })
        .catch(function () { return saveLocal(); });
    }
    return Promise.resolve(saveLocal());
  }
  function normPoll(p) {
    if (!p) return null;
    var options = p.options;
    if (typeof options === "string") {
      try { options = JSON.parse(options); } catch (e) { options = []; }
    }
    return {
      id: p.id, question: p.question,
      options: Array.isArray(options) ? options : [],
      created_at: p.created_at || null
    };
  }
  function getPoll() {
    if (!demo) {
      return sb("/rest/v1/polls?select=*&order=created_at.desc&limit=1", { auth: false })
        .then(function (rows) { return rows && rows[0] ? normPoll(rows[0]) : null; })
        .catch(function () {
          var list = load("polls", []);
          return list.length ? normPoll(list[list.length - 1]) : null;
        });
    }
    var list = load("polls", []);
    return Promise.resolve(list.length ? normPoll(list[list.length - 1]) : null);
  }
  function createPollLocal(question, options) {
    var list = load("polls", []);
    var poll = { id: uid(), question: question, options: options, created_at: now() };
    list.push(poll);
    save("polls", list);
    return normPoll(poll);
  }
  function createPoll(question, options) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate face sondaje."));
    question = String(question || "").trim();
    options = (options || []).map(function (o) { return String(o).trim(); }).filter(function (o) { return o; });
    if (!question || options.length < 2) return Promise.reject(new Error("Sondajul are nevoie de intrebare si minim 2 optiuni."));
    if (!demo) {
      return sb("/rest/v1/polls", {
        method: "POST",
        body: { question: question, options: options, created_by: me.id },
        headers: { "Prefer": "return=representation" }
      }).then(function (rows) {
        return rows && rows[0] ? normPoll(rows[0]) : createPollLocal(question, options);
      }).catch(function () { return createPollLocal(question, options); });
    }
    return Promise.resolve(createPollLocal(question, options));
  }
  function pollResultsLocal(pollId) {
    var polls = load("polls", []), poll = null;
    polls.forEach(function (p) { if (String(p.id) === String(pollId)) poll = normPoll(p); });
    var counts = poll ? poll.options.map(function () { return 0; }) : [];
    var actor = actorId(), myVote = null, total = 0;
    load("poll_votes", []).forEach(function (v) {
      if (String(v.poll_id) !== String(pollId)) return;
      var idx = parseInt(v.option_index, 10);
      if (counts[idx] === undefined) counts[idx] = 0;
      counts[idx]++;
      total++;
      if (v.actor_id === actor) myVote = idx;
    });
    return { counts: counts, total: total, myVote: myVote };
  }
  function pollResults(pollId) {
    if (!demo) {
      return Promise.all([
        sb("/rest/v1/polls?id=eq." + encodeURIComponent(pollId) + "&select=*", { auth: false }),
        sb("/rest/v1/poll_votes?poll_id=eq." + encodeURIComponent(pollId) + "&select=actor_id,option_index", { auth: false })
      ]).then(function (r) {
        var poll = r[0] && r[0][0] ? normPoll(r[0][0]) : null;
        var counts = poll ? poll.options.map(function () { return 0; }) : [];
        var actor = actorId(), myVote = null, total = 0;
        (r[1] || []).forEach(function (v) {
          var idx = parseInt(v.option_index, 10);
          if (counts[idx] === undefined) counts[idx] = 0;
          counts[idx]++;
          total++;
          if (String(v.actor_id) === actor) myVote = idx;
        });
        return { counts: counts, total: total, myVote: myVote };
      }).catch(function () { return pollResultsLocal(pollId); });
    }
    return Promise.resolve(pollResultsLocal(pollId));
  }
  function votePoll(pollId, optionIndex) {
    var idx = parseInt(optionIndex, 10);
    if (isNaN(idx) || idx < 0) return Promise.reject(new Error("Optiune invalida."));
    var actor = actorId();
    function voteLocal() {
      var votes = load("poll_votes", []);
      var exists = votes.some(function (v) {
        return String(v.poll_id) === String(pollId) && v.actor_id === actor;
      });
      if (!exists) {
        votes.push({ id: uid(), poll_id: pollId, actor_id: actor, option_index: idx, created_at: now() });
        save("poll_votes", votes);
      }
      return pollResultsLocal(pollId);
    }
    if (demo) return Promise.resolve(voteLocal());
    return pollResults(pollId).then(function (res) {
      if (res.myVote !== null && res.myVote !== undefined) return res;
      return sb("/rest/v1/poll_votes", {
        method: "POST",
        body: { poll_id: pollId, actor_id: actor, option_index: idx }
      }).then(function () { return pollResults(pollId); })
        .catch(function () { return voteLocal(); });
    });
  }
  function stats() {
    var messagesP;
    if (demo) {
      messagesP = Promise.resolve(load("messages", []));
    } else {
      messagesP = sb("/rest/v1/messages?select=id", { auth: false }).catch(function () { return []; });
    }
    return Promise.all([
      listProfiles().catch(function () { return []; }),
      listPosts().catch(function () { return []; }),
      allComments(),
      messagesP,
      listShout(10000),
      listReactions()
    ]).then(function (r) {
      var profiles = r[0] || [], posts = r[1] || [], comments = r[2] || [];
      var messages = r[3] || [], shouts = r[4] || [], reactions = r[5] || [];
      var views = 0;
      posts.forEach(function (p) { views += parseInt(p.views, 10) || 0; });
      var commentByPost = {}, commentByName = {};
      comments.forEach(function (c) {
        commentByPost[c.post_id] = (commentByPost[c.post_id] || 0) + 1;
        var name = c.author_name || "anonymous";
        commentByName[name] = (commentByName[name] || 0) + 1;
      });
      var reactByPost = {};
      reactions.forEach(function (x) {
        if (x.target_type !== "post") return;
        if (!reactByPost[x.target_id]) reactByPost[x.target_id] = { skull: 0, down: 0 };
        if (x.kind === "skull" || x.kind === "down") reactByPost[x.target_id][x.kind]++;
      });
      var topPosts = posts.map(function (p) {
        var rx = reactByPost[String(p.id)] || { skull: 0, down: 0 };
        var score = (parseInt(p.views, 10) || 0) + (commentByPost[p.id] || 0) * 3 + rx.skull * 5 - rx.down * 2;
        return { id: p.id, title: p.title, views: parseInt(p.views, 10) || 0, score: score };
      }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5);
      var topCommenters = Object.keys(commentByName).map(function (name) {
        return { name: name, count: commentByName[name] };
      }).sort(function (a, b) { return b.count - a.count; }).slice(0, 5);
      return {
        users: profiles.length,
        posts: posts.length,
        comments: comments.length,
        messages: messages.length,
        shouts: shouts.length,
        views: views,
        reactions: reactions.length,
        topPosts: topPosts,
        topCommenters: topCommenters
      };
    });
  }
  return {
    demo: demo,
    currentUser: currentUser,
    signup: signup,
    login: login,
    logout: logout,
    listPosts: listPosts,
    createPost: createPost,
    editPost: editPost,
    pinPost: pinPost,
    incViews: incViews,
    deletePost: deletePost,
    listComments: listComments,
    commentCounts: commentCounts,
    addComment: addComment,
    deleteComment: deleteComment,
    listProfiles: listProfiles,
    getProfile: getProfile,
    adminProfile: adminProfile,
    members: members,
    updateProfile: updateProfile,
    banUser: banUser,
    sendMessage: sendMessage,
    allMessages: allMessages,
    markMessagesRead: markMessagesRead,
    listNotifications: listNotifications,
    markNotificationsRead: markNotificationsRead,
    counts: counts,
    anonId: anonId,
    actorId: actorId,
    touchSeen: touchSeen,
    toggleReaction: toggleReaction,
    listReactions: listReactions,
    reactionCounts: reactionCounts,
    listShout: listShout,
    addShout: addShout,
    deleteShout: deleteShout,
    getSetting: getSetting,
    setSetting: setSetting,
    getPoll: getPoll,
    createPoll: createPoll,
    votePoll: votePoll,
    pollResults: pollResults,
    stats: stats
  };
})();
