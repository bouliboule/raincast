# Raincast

> Données : Météo-France. Projet personnel, non affilié à Météo-France.

Installable PWA showing Météo-France's "pluie dans l'heure" (rain in the next hour) nowcast.

- Data: unofficial `webservice.meteofrance.com` endpoints (`/rain`, `/places`), the same ones the open-source `meteofrance-api` client uses. CORS is open, so no proxy is needed. Undocumented: may break without notice. See `api.js`.
- Static files only, no build step.

## Run locally

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

## Install on a phone

Service workers and geolocation require HTTPS, so host the folder on any static host (GitHub Pages, Cloudflare Pages, Netlify), open it on the phone, then "Add to Home Screen".

## iPhone widget

`widget/` holds a Home and Lock Screen widget for the Claude iOS app (iOS 26.4+), built with Claude's iPhone widget builder and kept as a Claude artifact.

- Same data as the PWA: Météo-France's `/rain` nowcast (5-min then 10-min steps, France only; elsewhere it answers 400 and the widget shows "No rain radar here"), plus the Open-Meteo morning/afternoon/evening outlook. Fixed place: Paris center (`PLACE` in `widget.js`), so it needs no location access.
- Shows the nowcast's time ("as of 10:00"), since iOS reloads widgets every 15 to 60 minutes.
- `widget.js` and `widget.json` are the sources, `look.json` the art direction, `replies.json` sample API replies for the checker. Generated files are ignored.
