# Onlogist Auftragsrechner (PWA)

Reads screenshots of the Onlogist order board or order detail view and shows, per order, what is left after
commission (15 %) and insurance (basic tariff, per leg, plus 19 % insurance tax). Driving time comes from
OpenStreetMap (Nominatim + OSRM), with Claude's estimate as fallback.

- Screenshot extraction: Claude API, model `claude-haiku-5-5`, called directly from the browser with the user's own key.
- Everything else (orders, API key, usage counter, geocache) stays in the phone's `localStorage`.
- Android share target: share a screenshot → "Auftragsrechner" → it is read immediately.

## Structure

```
src/index.html            page skeleton (CSS is inlined at build time)
src/app.css.tpl           styles incl. Manrope font placeholders
src/js/*.js               ES modules (see docs/diagrams/index.html)
src/sw.js                 service worker: offline app shell + share target
src/manifest.webmanifest  install metadata + share_target
tools/build.js            builds dist/ (inlines CSS + font, stamps SW version)
tools/diagrams.py         generates diagrams 07/08 and renders all diagrams
tools/make_icons.py       app icons
.github/workflows/pages.yml  deploys dist/ to GitHub Pages on every push to main
```

## Build

```
npm ci
npm run build      # dist/ + docs/diagrams
npm run serve      # http://localhost:8765
```

All fees and service URLs are constants in `src/js/config.js`.

## Kurzanleitung (Deutsch)

1. Repository auf GitHub anlegen, Inhalt hochladen, unter *Settings → Pages → Source* „GitHub Actions“ wählen.
2. Nach dem ersten Durchlauf die Seite `https://<name>.github.io/<repo>/` in Chrome öffnen → ⋮ → „App installieren“.
3. In der App ⚙ antippen und den Claude-API-Schlüssel eintragen (console.anthropic.com, Ausgabenlimit setzen).
4. Screenshot in Onlogist → Teilen → „Auftragsrechner“.
