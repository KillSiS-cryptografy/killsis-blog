# killsis-blog

Blogul KillSiS, stil 2003. HTML, CSS si JavaScript vanilla, fara framework-uri,
fara CDN. Merge deschis direct din fisier (`index.html`) si pe GitHub Pages.

## Cum adaugi o postare noua

Postarile stau in `posts.js`, in lista `POSTS`. Cea mai noua postare se pune
PRIMA in lista.

1. Deschide `posts.js`.
2. Copiaza un bloc intreg de postare (de la `{` pana la `},`).
3. Lipeste-l la inceputul listei, dupa `var POSTS = [`.
4. Schimba `titlu`, `data` (format `AAAA-LL-ZZ`), `taguri` si `text`.
5. Fiecare paragraf e un rand separat in lista `text`, intre ghilimele,
   cu virgula la final (mai putin ultimul).
6. Salveaza, fa commit si push. GitHub Pages reconstruieste singur site-ul
   in cateva minute.

Atentie la ghilimele: daca in text folosesti ghilimele duble, scrie-le `\"`
sau foloseste ghilimele simple. O virgula uitata strica toata lista, deci
daca pagina nu mai afiseaza postari, verifica ultima postare adaugata.

## Cum publici (GitHub Pages)

1. Repo privat pe GitHub, cu toate fisierele din folderul asta.
2. Settings -> Pages -> Source: branch `main`, folder `/ (root)`.
3. Site-ul apare la `https://KillSiS-cryptografy.github.io/<nume-repo>/`.

Nota: GitHub Pages din repo privat merge pe planurile platite (Pro/Team).
Pe plan gratuit, Pages cere repo public. Daca repo-ul ramane privat pe
gratuit, site-ul nu va fi accesibil public pana nu schimbi vizibilitatea
sau planul.

## Guestbook si contor - limite cinstite

- Guestbook-ul salveaza semnaturile doar in browserul vizitatorului
  (`localStorage`). Nu exista server, deci semnaturile nu ajung la tine
  si nu le vad alti vizitatori. E de decor, ca pe vremuri.
- Contorul de vizitatori porneste de la 13337 si creste cu 1 la fiecare
  vizita, tot in `localStorage`. Ca sa schimbi numarul de pornire, cauta
  `13337` in `app.js`.

## Fisiere

- `index.html` - prima pagina, ultimele postari (click pe titlu = postarea intreaga)
- `arhiva.html` - tabel cu toate postarile
- `despre.html` - despre KillSiS + lista de proiecte
- `guestbook.html` - cartea de oaspeti (locala)
- `links.html` - linkuri / webring
- `posts.js` - postarile, aici editezi
- `app.js` - logica: postari, contor, ceas, stele, guestbook
- `style.css` - tot designul
