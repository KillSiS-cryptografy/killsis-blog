var POSTS = [
  {
    titlu: "Motor de cautare pe darkweb, facut de mine, fara Ahmia",
    data: "2026-12-26",
    taguri: ["tor", "onion", "python"],
    text: [
      "Toata lumea cauta pe darkweb prin Ahmia sau alte motoare facute de altii. Eu am vrut altceva: un motor care se bazeaza doar pe el insusi.",
      "Asa a iesit killsis-onion. Are crawler propriu prin Tor, scris de la zero, inclusiv clientul SOCKS5. Isi face singur indexul local, in SQLite, si cauta in el cu ranking. Porneste din cateva seed-uri legitime si descopera singur adrese .onion noi din linkurile paginilor pe care le viziteaza.",
      "E tool de terminal, cu meniu interactiv. Fara exe, fara API-uri, fara nimic extern. Doar GET, fara login, fara formulare, cu filtru de siguranta pornit implicit.",
      "Indexul porneste mic si creste cat il lasi sa crawl-eze. Asta e pretul independentei totale. Codul e public pe GitHub: github.com/KillSiS-cryptografy/killsis-onion"
    ]
  },
  {
    titlu: "Am clonat semnalul. Flipper pe PC, cu CC1101",
    data: "2026-12-26",
    taguri: ["flipper", "sub-ghz", "hardware"],
    text: [
      "Flipper Zero costa cat nu merita. Asa ca am facut unul pe PC: killsis-flipper. Sub-GHz, NFC, RFID 125kHz, infrarosu, GPIO, BadUSB, tot intr-un singur program.",
      "Regula de baza: modulele care au nevoie de antena sau adaptor scriu clar NEEDS ANTENNA / NEEDS ADAPTER, cu piesa exacta si pretul aproximativ. Fara vrajeala, fara simulare vanduta ca realitate.",
      "Partea serioasa: clonare si retransmisie reala de semnal. Cablazi un modul CC1101 la un ESP32 sau Arduino, incarci firmware-ul din repo, si apoi: sub capture, sub send, sub clone. Capturezi semnalul, il salvezi ca fisier .sub, il retransmiti.",
      "Kitul minim de clonare costa cam 70-100 de lei in Romania. Un Flipper adevarat e 800-1000. Matematica e simpla.",
      "Precizare cinstita: rolling-code (chei auto, porti moderne) se captureaza, dar replay-ul nu deschide nimic. Asa e facut rolling code-ul, nu e bug. Si evident: doar pe dispozitivele tale.",
      "Repo: github.com/KillSiS-cryptografy/killsis-flipper"
    ]
  },
  {
    titlu: "Am lansat suita KillSiS pe GitHub. 9 repo-uri intr-o noapte",
    data: "2026-12-26",
    taguri: ["github", "lansare", "killsis"],
    text: [
      "Intr-o singura noapte am pus pe GitHub toata suita: firewall pentru Linux, antivirus pentru Windows, seif criptat, chat end-to-end, manager de parole, steganografie, flipper pe PC, motor de cautare onion si un repo unde explic toata criptografia ca pentru un copil de 5 ani.",
      "Reguli de cod, aceleasi peste tot: zero comentarii in scripturi, nimic hardcodat in logica, totul din config. Cod care arata scris de om, pentru ca e scris ca sa fie citit de oameni.",
      "Fiecare proiect are teste reale, nu de fatada. Antivirusul prinde EICAR si pune in carantina singur. Chatul are relay orb care nu poate citi nimic. Seiful are volum ascuns cu a doua parola.",
      "Toate sunt publice aici: github.com/KillSiS-cryptografy",
      "Nu iertam. Nu uitam."
    ]
  }
];
