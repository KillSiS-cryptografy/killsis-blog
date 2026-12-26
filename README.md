# killsis-blog v2

Blogul KillSiS, stil 2003, acum cu conturi: login, postare ca admin,
comentarii (logat sau anonim), profile, mesaje private, reply la
comentarii si notify box. HTML, CSS si JavaScript vanilla, fara
framework-uri, fara CDN. Hostat pe GitHub Pages.

Site: https://killsis-cryptografy.github.io/killsis-blog/

## Cum functioneaza (cinstit)

GitHub Pages serveste doar fisiere statice, nu are baza de date.
De aceea blogul are doua moduri:

### 1. Mod demo local (implicit, merge imediat)

Daca `config.js` e gol, totul traieste in `localStorage`, in browserul
fiecarui vizitator: conturi (parola hash-uita SHA-256 cu salt, niciodata
in clar), postari, comentarii, mesaje, notificari.

- Primul cont creat pe un browser devine **admin** (sau contul cu
  emailul din `ADMIN_EMAIL`, daca il completezi in `config.js`).
- Adminul posteaza din `admin.html`.
- Vizitatorii pot comenta logati sau ca **anonymous**.
- Mesajele private si notificarile functioneaza intre conturile create
  in acelasi browser.

Limita demo: datele NU ajung la alti vizitatori. Fiecare browser are
lumea lui. E pentru testat si pentru gustul de 2003.

### 2. Mod real multi-user (Supabase gratuit)

Pentru conturi adevarate, comentarii vazute de toti si mesaje private
reale, blogul vorbeste cu Supabase (Postgres + Auth) prin REST, cu
`fetch` simplu. Planul gratuit ajunge lejer pentru un blog personal.

Pasii, o singura data, ~10 minute:

1. Fa cont gratuit pe https://supabase.com si creeaza un proiect nou
   (alege o regiune din Europa, parola de baza de date o tii minte).
2. In proiect: **SQL Editor** -> **New query**.
3. Deschide `schema.sql` din repo, inlocuieste `SCHIMBA_CU_EMAILUL_TAU`
   cu emailul tau (apare o singura data, in functia `handle_new_user`),
   lipeste tot continutul in SQL Editor si apasa **Run**.
   Asta creeaza tabelele, regulile de securitate (RLS), trigger-ele de
   notificari si cele 3 postari de start.
4. In proiect: **Settings -> API**. Copiaza **Project URL** si cheia
   **anon public**.
5. In `config.js` completeaza:

   ```js
   var SUPABASE_URL = "https://xxxx.supabase.co";
   var SUPABASE_ANON_KEY = "eyJ...";
   var ADMIN_EMAIL = "emailul-tau@exemplu.ro";
   ```

6. Commit + push. GitHub Pages reconstruieste site-ul.
7. Intra pe site, **Login -> Cont nou** cu emailul de admin. Contul ala
   primeste automat drepturi de admin (din trigger-ul SQL). Daca
   Supabase cere confirmare pe email, confirma din inbox, apoi
   logheaza-te. (Poti opri confirmarea din Authentication -> Providers
   -> Email -> Confirm email OFF, pentru inregistrare instant.)
8. Postezi din `admin.html`. Gata.

Cheia `anon` e publica prin design, nu e un secret: sta in codul
site-ului la toate site-urile Supabase. Protectia reala o dau regulile
RLS din `schema.sql`: postari doar adminul, mesaje doar participantii,
notificari doar proprietarul, comentarii anonime doar ca "anonymous".

## Ce poate face fiecare

- **Admin (KillSiS)**: posteaza si sterge postari din `admin.html`,
  primeste notificari la comentarii si mesaje, raspunde la comentarii,
  primeste mesaje private pe profil.
- **User logat**: comenteaza cu username-ul lui, are profil
  (`profil.html`), trimite/primeste mesaje private (`mesaje.html`),
  primeste notificari (`notificari.html`, badge in meniu).
- **Anonim**: citeste tot, comenteaza ca **anonymous**. Fara cont nu
  poate trimite mesaje private.

## Fisiere

- `index.html` - prima pagina, postari + comentarii cu reply
- `arhiva.html` - tabel cu toate postarile
- `despre.html` - despre KillSiS + proiecte
- `guestbook.html` - cartea de oaspeti (locala, de decor)
- `links.html` - linkuri / webring
- `login.html` - login, cont nou, continua anonim
- `admin.html` - postare noua + stergere (doar admin)
- `profil.html` - profil user + mesaj privat
- `mesaje.html` - inbox + conversatii
- `notificari.html` - notify box
- `config.js` - aici pui datele Supabase (gol = mod demo)
- `db.js` - tot stratul de date: demo local sau Supabase REST
- `app.js` - postari, comentarii, meniu, contor, ceas, stele
- `posts.js` - cele 3 postari de start (seed pentru demo)
- `schema.sql` - baza de date Supabase, de lipit in SQL Editor
- `style.css` - designul 2003

## Limite cinstite

- Mod demo = doar browserul tau. Fara Supabase, vizitatorii nu se vad
  intre ei.
- Supabase gratuit: proiectul se pauzeaza dupa ~1 saptamana fara
  activitate (il reactivezi cu un click din dashboard), limitele de
  spatiu/banda sunt generoase pentru un blog.
- Guestbook-ul si contorul de vizitatori raman locale, ca pe vremuri.
- Fara moderare automata: comentariile anonime pot fi spam. Adminul
  poate sterge comentarii din Supabase (Table Editor -> comments).
