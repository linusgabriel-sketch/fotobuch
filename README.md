# Window Seat

Web-App fürs iPad: aus Urlaubsfotos werden Fotobuch-Bände im gleichen Design, als fertige Doppelseiten für das dm-Fotobuch. Alle Fotos bleiben auf dem Gerät, es gibt keinen Server und kein Konto.

## Wo ändere ich was?

| Was | Datei |
| --- | --- |
| Widmung beim ersten Start | `src/konfig/widmung.ts` |
| Druckmaße (A4 Hoch), Rückenbreite, Preise | `src/konfig/formate.ts` |
| Faustregeln (Fotos je Seite, dpi-Grenzen, Gruppen) | `src/konfig/regeln.ts` |
| Aussehen der App | `src/oberflaeche/thema.css` |
| Aussehen des Buchs (alle Maße) | `src/buch/design/v1.ts` |
| Druckanbieter und Bestellhilfe | `src/druck/dm.ts` |

**Buchdesign ändern:** Sobald ein Band gedruckt ist, `v1.ts` nicht mehr anfassen. Stattdessen `v2.ts` anlegen, in `index.ts` eintragen und `AKTUELLES_DESIGN` hochsetzen. Alte Bände behalten ihre Version. Ein Test schlägt an, wenn sich Version 1 verändert.

Die Seite ist öffentlich erreichbar: keine Fotos und keine vollen Namen ins Repository.

## Veröffentlichen (GitHub Pages)

1. Im Repository unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ wählen.
2. Jeder Push auf `main` testet, baut und veröffentlicht die App (`.github/workflows/veroeffentlichen.yml`).

Bei Cloudflare Pages: Build-Befehl `npm run build`, Ausgabeordner `dist`.

## Entwickeln

```
npm install
npm run dev
npm test
npm run build && npm run preview
```

Browser-Durchläufe gegen `npm run preview` (Port 4173, braucht Playwright): `npx tsx tools/testbilder.ts`, dann `node tools/durchlauf.mjs`, `durchlauf-buch.mjs`, `durchlauf-export.mjs` `pruefe-robustheit.mjs` und `pruefe-bearbeiten.mjs`.

Probeband mit allen Vorlagen: `python3 -I tools/probebilder.py testdaten/probe`, dann `node tools/probeband.mjs`.

Fotos zuschneiden und drehen ändert nie das Original: `Foto.bearbeitung` beschreibt die Schritte, `src/import/bild.ts` wendet sie an. Von Hand verschobene Fotos haben einen `rang`.

Die App hieß zuerst „Fotobuch“. Datenbank, Repository und Adresse behalten den Namen: Eine Umbenennung würde die Fotos auf dem iPad unerreichbar machen.

Schriften: Unbounded und Inter Tight, beide SIL Open Font License 1.1, Lizenzen in `src/buch/schriften/v1/`.
