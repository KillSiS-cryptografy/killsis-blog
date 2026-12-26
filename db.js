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
  function seedPosts() {
    var posts = load("posts", null);
    if (posts) return posts;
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
  function publicUser(u) {
    if (!u) return null;
    return { id: u.id, email: u.email, username: u.username, is_admin: !!u.is_admin };
  }
  function demoUser() {
    var s = session();
    if (!s) return null;
    var users = load("users", []);
    for (var i = 0; i < users.length; i++) if (users[i].id === s.id) return publicUser(users[i]);
    return null;
  }
  function notify(userId, kind, text, link) {
    if (!userId) return;
    var list = load("notifications", []);
    list.push({ id: uid(), user_id: userId, kind: kind, text: text, link: link || "", read_at: null, created_at: now() });
    save("notifications", list);
  }
  function sbHeaders(auth) {
    var s = session();
    var h = { "apikey": SUPABASE_ANON_KEY, "Content-Type": "application/json" };
    h["Authorization"] = "Bearer " + (auth && s && s.access_token ? s.access_token : SUPABASE_ANON_KEY);
    return h;
  }
  function sb(path, opts) {
    opts = opts || {};
    return fetch(SUPABASE_URL.replace(/\/$/, "") + path, {
      method: opts.method || "GET",
      headers: sbHeaders(opts.auth !== false),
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
    return {
      id: s.user.id,
      email: s.user.email,
      username: s.username || (s.user.user_metadata && s.user.user_metadata.username) || s.user.email,
      is_admin: !!(ADMIN_EMAIL && s.user.email && s.user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase())
    };
  }
  function currentUser() { return demo ? demoUser() : sbUser(); }
  function signup(email, pass, username) {
    email = email.trim().toLowerCase();
    username = username.trim();
    if (!email || !pass || !username) return Promise.reject(new Error("Completeaza email, parola si username."));
    if (pass.length < 6) return Promise.reject(new Error("Parola trebuie sa aiba minim 6 caractere."));
    if (!demo) {
      return sb("/auth/v1/signup", { method: "POST", auth: false, body: { email: email, password: pass, data: { username: username } } })
        .then(function (data) {
          if (data && data.access_token) {
            save("session", { access_token: data.access_token, refresh_token: data.refresh_token, user: data.user, username: username });
            return sb("/rest/v1/profiles", { method: "POST", body: { id: data.user.id, username: username } })
              .catch(function () { return null; })
              .then(function () { return currentUser(); });
          }
          return { needs_confirm: true };
        });
    }
    var users = load("users", []);
    for (var i = 0; i < users.length; i++) {
      if (users[i].email === email) return Promise.reject(new Error("Exista deja cont cu emailul asta."));
      if (users[i].username.toLowerCase() === username.toLowerCase()) return Promise.reject(new Error("Username-ul e luat."));
    }
    var salt = uid() + uid();
    return hashPass(pass, salt).then(function (hash) {
      var admin = ADMIN_EMAIL ? email === ADMIN_EMAIL.toLowerCase() : users.length === 0;
      var u = { id: uid(), email: email, username: username, salt: salt, hash: hash, is_admin: admin, created_at: now() };
      users.push(u);
      save("users", users);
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
          return sb("/rest/v1/profiles?id=eq." + data.user.id + "&select=username")
            .then(function (rows) {
              if (rows && rows[0]) {
                var s = session();
                s.username = rows[0].username;
                save("session", s);
              }
              return currentUser();
            })
            .catch(function () { return currentUser(); });
        });
    }
    var users = load("users", []), found = null;
    for (var i = 0; i < users.length; i++) if (users[i].email === email) found = users[i];
    if (!found) return Promise.reject(new Error("Email sau parola gresite."));
    return hashPass(pass, found.salt).then(function (hash) {
      if (hash !== found.hash) throw new Error("Email sau parola gresite.");
      save("session", { id: found.id });
      return publicUser(found);
    });
  }
  function logout() {
    localStorage.removeItem(P + "session");
    return Promise.resolve();
  }
  function listPosts() {
    if (!demo) return sb("/rest/v1/posts?select=*&order=created_at.desc", { auth: false });
    return Promise.resolve(seedPosts().slice().sort(function (a, b) { return b.created_at < a.created_at ? -1 : 1; }));
  }
  function createPost(title, tags, body) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate posta."));
    if (!demo) {
      return sb("/rest/v1/posts", { method: "POST", body: { author_id: me.id, author_name: me.username, title: title, tags: tags, body: body } });
    }
    var posts = seedPosts();
    var p = { id: uid(), author_id: me.id, author_name: me.username, title: title, tags: tags, body: body, created_at: now() };
    posts.unshift(p);
    save("posts", posts);
    return Promise.resolve(p);
  }
  function deletePost(id) {
    var me = currentUser();
    if (!me || !me.is_admin) return Promise.reject(new Error("Doar adminul poate sterge."));
    if (!demo) return sb("/rest/v1/posts?id=eq." + encodeURIComponent(id), { method: "DELETE" });
    save("posts", seedPosts().filter(function (p) { return p.id !== id; }));
    save("comments", load("comments", []).filter(function (c) { return c.post_id !== id; }));
    return Promise.resolve();
  }
  function listComments(postId) {
    if (!demo) return sb("/rest/v1/comments?post_id=eq." + encodeURIComponent(postId) + "&select=*&order=created_at.asc", { auth: false });
    return Promise.resolve(load("comments", []).filter(function (c) { return c.post_id === postId; }));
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
      var users = load("users", []);
      for (i = 0; i < users.length; i++) {
        if (users[i].is_admin && (!me || users[i].id !== me.id)) {
          notify(users[i].id, "comment", c.author_name + " a comentat pe blog", link);
        }
      }
    }
    return Promise.resolve(c);
  }
  function listProfiles() {
    if (!demo) return sb("/rest/v1/profiles?select=id,username,is_admin&order=username.asc", { auth: false });
    return Promise.resolve(load("users", []).map(publicUser));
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
  function sendMessage(toId, body) {
    var me = currentUser();
    if (!me) return Promise.reject(new Error("Trebuie sa fii logat ca sa trimiti mesaje private."));
    body = body.trim();
    if (!body) return Promise.reject(new Error("Mesajul e gol."));
    if (!demo) {
      return sb("/rest/v1/messages", { method: "POST", body: { sender_id: me.id, recipient_id: toId, body: body } });
    }
    var msgs = load("messages", []);
    var m = { id: uid(), sender_id: me.id, recipient_id: toId, body: body, read_at: null, created_at: now() };
    msgs.push(m);
    save("messages", msgs);
    notify(toId, "message", me.username + " ti-a trimis un mesaj privat", "mesaje.html?cu=" + me.id);
    return Promise.resolve(m);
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
  return {
    demo: demo,
    currentUser: currentUser,
    signup: signup,
    login: login,
    logout: logout,
    listPosts: listPosts,
    createPost: createPost,
    deletePost: deletePost,
    listComments: listComments,
    commentCounts: commentCounts,
    addComment: addComment,
    listProfiles: listProfiles,
    getProfile: getProfile,
    adminProfile: adminProfile,
    sendMessage: sendMessage,
    allMessages: allMessages,
    markMessagesRead: markMessagesRead,
    listNotifications: listNotifications,
    markNotificationsRead: markNotificationsRead,
    counts: counts
  };
})();
