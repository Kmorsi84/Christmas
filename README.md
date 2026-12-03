# NoelLingo – Karácsonyi Angol Szótanuló

Ünnepi angol szótanuló, kulturális szótár és közösségi alkalmazás magyar, angol és portugál karácsonyi ételekkel és szokásokkal.

## Főbb funkciók

- **Napi ünnepi angol kifejezés** – minden nap friss kifejezés IPA átírással, példamondattal és hangfájllal.
- **Kulturális szótárfejezetek** – Magyar, Angol, Portugál karácsonyi ételek és szokások + Napi angol idiómák, valósághű fotókkal.
- **Interaktív hangfájlok és kiejtés-ellenőrző** – Brit és amerikai hangzás normál és lassított (0.75×) tempóban, mikrofon alapú kiejtés-értékeléssel és XP jutalmakkal.
- **Karácsonyi kvízjátékok** – Szókincs, Hallás utáni és Kulturális kvízmódok fejezetenként.
- **Versenyképes ranglista és havi fejlődési statisztika** – Valós idejű ranglista és havi grafikonok Firebase Firestore szinkronizálással.
- **Közösségi fórum** – Receptek, tanulási tippek, válaszok és kedvelések.
- **Push értesítések és PWA** – Napi gyakorlási emlékeztető és telepíthető mobil/asztali webalkalmazás sötét móddal.
- **Admin tartalomkezelő** – Szerveroldalon ellenőrzött belépési kóddal (`ADMIN_ACCESS_CODE`).

## Feltöltés GitHub (`Christmas`) repository-ba

Az alkalmazás forráskódját az AI Studio beépített GitHub exportjával vagy helyi git paranccsal töltheted fel a saját `Christmas` repository-dba:

```bash
git init
git add .
git commit -m "Initial commit: NoelLingo karácsonyi szótanuló"
git branch -M main
git remote add origin https://github.com/<felhasznaloneved>/Christmas.git
git push -u origin main
```
