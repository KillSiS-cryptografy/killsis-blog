# killsis-blog v3

Blogul KillSiS, stil 2003. Conturi, postari cu categorii si pin,
comentarii cu reply, reactii, shoutbox, sondaje, membri cu rank,
statistici, profile cu bio si semnatura, mesaje private, notificari,
banda de anunt, RSS. HTML, CSS si JavaScript vanilla, fara
framework-uri, fara CDN. Hostat pe GitHub Pages.

Site: https://killsis-cryptografy.github.io/killsis-blog/

Nu iertam. Nu uitam.

## Ce e nou in v3

- **Membri** (`membri.html`): toti userii, simbol avatar, rank
  (ROOT / elite / hacker / script kiddie / noob), postari, comentarii,
  reactii, scor, ultima activitate, marcaj BANAT, cautare.
- **Shoutbox** (`shoutbox.html`): ultimele 50 de shout-uri, postezi
  logat sau ca **anonymous**, se reincarca singur la 10 secunde,
  adminul sterge shout-uri.
- **Statistici** (`statistici.html`): totaluri, top postari si top
  comentatori cu bare, modul DB afisat pe pagina.
- **Admin extins** (`admin.html`): dashboard, banda de anunt,
  postare cu categorie (general, ispravi, proiecte, tutoriale,
  anunturi), pin / despinde, editare postari, stergere, sondaje,
  ban / deban membri, moderare comentarii recente.
- **Profil extins** (`profil.html`): simbol avatar, rank, bio,
  semnatura, statistici, badge-uri, ultima activitate, editare
  bio / semnatura / simbol pentru contul propriu, mesaj privat.
- **RSS** (`feed.xml`) si **sitemap** (`sitemap.xml`), link RSS in
  meniul fiecarei pagini.
- Reactii la postari, sondaje cu vot, banda de anunt controlata
  din admin.

## Cum postezi

1. Logheaza-te ca admin (`login.html`).
2. Intra in `admin.html`, completeaza titlu, categorie, taguri si
   textul (paragrafele separate cu un rand gol).
3. **PUBLICA POSTAREA**. Postarea apare pe prima pagina.
4. Tot din admin: **PIN** tine postarea sus, **EDITEAZA** o incarca
   inapoi in formular, **STERGE** o scoate definitiv.
5. Banda de anunt, sondajul nou si moderarea sunt tot in `admin.html`.

## Puteri de admin si moderare

- Postari: creeaza, editeaza, pin / despinde, sterge.
- Banda de anunt: textul de sus de pe site, gol = fara banda.
- Sondaje: intrebare + optiuni, cate una pe rand.
- Membri: ban / deban (nu te poti bana singur). Banatii apar cu
  marcaj BANAT in lista de membri si pe profil.
- Comentarii: ultimele 30, agregate din toate postarile, cu stergere.
- Shoutbox: stergere shout-uri direct din `shoutbox.html`.
- Dashboard cu totaluri: postari, comentarii, membri, shout-uri,
  reactii, vizite.

## Ce poate face fiecare

- **Admin (KillSiS, ROOT)**: tot ce e mai sus, plus notificari la
  comentarii si mesaje, mesaje private pe profil.
- **User logat**: comenteaza cu username-ul lui, reactioneaza,
  voteaza in sondaje, striga in shoutbox cu nume, are profil cu
  bio / semnatura / simbol, trimite si primeste mesaje private,
  primeste notificari.
- **Anonim**: citeste tot, comenteaza si striga ca **anonymous**.
  Fara cont nu trimite mesaje private.

## Baza de date: local vs Supabase

GitHub Pages serveste doar fisiere statice. Blogul are doua moduri:

### 1. Mod local (implicit, merge imediat)

Daca `config.js` e gol, totul traieste in `localStorage`, in
browserul fiecarui vizitator: conturi (parola hash-uita SHA-256 cu
salt, niciodata in clar), postari, comentarii, reactii, shout-uri,
sondaje, mesaje, notificari, setari.

- Primul cont creat pe un browser devine **admin** (sau contul cu
  emailul din `ADMIN_EMAIL`, daca il completezi in `config.js`).
- Limita: datele nu ajung la alti vizitatori. Fiecare browser are
  lumea lui.

### 2. Mod multi-user (Supabase gratuit)

Pentru conturi adevarate si date vazute de toti, blogul vorbeste cu
Supabase (Postgres + Auth) prin REST, cu `fetch` simplu.

Pasii, o singura data, ~10 minute:

1. Fa cont gratuit pe https://supabase.com si creeaza un proiect nou
   (regiune din Europa, parola de baza de date o tii minte).
2. In proiect: **SQL Editor** -> **New query**.
3. Deschide `schema.sql` din repo, inlocuieste `SCHIMBA_CU_EMAILUL_TAU`
   cu emailul tau, lipeste tot in SQL Editor si apasa **Run**.
   Asta creeaza tabelele, regulile RLS, trigger-ele de notificari si
   cele 3 postari de start. La upgrade la v3, ruleaza schema din nou
   ca sa apara tabelele noi (shoutbox, sondaje, reactii, setari).
4. In proiect: **Settings -> API**. Copiaza **Project URL** si cheia
   **anon public**.
5. In `config.js` completeaza:

   ```js
   var SUPABASE_URL = "https://xxxx.supabase.co";
   var SUPABASE_ANON_KEY = "eyJ...";
   var ADMIN_EMAIL = "emailul-tau@exemplu.ro";
   ```

6. Commit + push. GitHub Pages reconstruieste site-ul.
7. Intra pe site, **Login -> Cont nou** cu emailul de admin. Contul
   primeste automat drepturi de admin. Daca Supabase cere confirmare
   pe email, confirma din inbox, apoi logheaza-te. (Confirmarea se
   poate opri din Authentication -> Providers -> Email.)
8. Postezi din `admin.html`. Gata.

Cheia `anon` e publica prin design, nu e un secret. Protectia o dau
regulile RLS din `schema.sql`: postari si moderare doar adminul,
mesaje doar participantii, notificari doar proprietarul, comentarii
si shout-uri anonime doar ca "anonymous".

## Fisiere

- `index.html` - prima pagina, postari + comentarii cu reply
- `arhiva.html` - tabel cu toate postarile
- `despre.html` - despre KillSiS + proiecte
- `guestbook.html` - cartea de oaspeti
- `links.html` - linkuri / webring
- `membri.html` + `membri.js` - membri, rank, scor, cautare
- `shoutbox.html` + `shoutbox.js` - shoutbox, refresh la 10 secunde
- `statistici.html` + `statistici.js` - totaluri si topuri cu bare
- `login.html` + `login.js` - login, cont nou, continua anonim
- `admin.html` + `admin.js` - dashboard, postari, anunt, sondaje, moderare
- `profil.html` + `profil.js` - profil, badge-uri, editare, mesaj privat
- `mesaje.html` + `mesaje.js` - inbox + conversatii
- `notificari.html` + `notificari.js` - notify box
- `feed.xml` - RSS 2.0 cu postarile de start
- `sitemap.xml` - toate paginile
- `config.js` - datele Supabase (gol = mod local)
- `db.js` - stratul de date: local sau Supabase REST
- `app.js` - postari, comentarii, meniu, contor, ceas, stele
- `posts.js` - cele 3 postari de start
- `schema.sql` - baza de date Supabase, de lipit in SQL Editor
- `style.css` - designul 2003

## Limite

- Mod local = doar browserul tau. Fara Supabase, vizitatorii nu se
  vad intre ei.
- Supabase gratuit: proiectul se pauzeaza dupa ~1 saptamana fara
  activitate (il reactivezi cu un click din dashboard).
- Guestbook-ul si contorul de vizitatori raman locale, ca pe vremuri.
- Comentariile si shout-urile anonime pot fi spam. Adminul le sterge
  din `admin.html` si din `shoutbox.html`, si poate bana conturi.
