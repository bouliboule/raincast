# Raincast

Installable PWA, plain ES modules, no build step. README.md says what it does and where the data comes from.

- **Releases.** Bump `VERSION` in `sw.js`, and list new files in `SHELL`.
- **Texts** exist in French and English (`i18n.js`).
- **Widget.** `widget/widget.js` has its own copy of the headline logic in `app.js`: change both.

## Checks

```bash
node --test test/*.test.mjs
for f in *.js; do node --check "$f" || exit 1; done
```

- **Kind:** web
- **Look:** `python3 -m http.server 8765`. Headline, slots and outlook, in French and English, in the light, dark and e-ink themes. Phone width first. It is often dry: feed the page a made-up rain forecast.
- **Setup:** nothing
- **Deploy:** merging to `main` on GitHub publishes https://bouliboule.github.io/raincast/ within a few minutes. The widget is updated by hand in the Claude app.
- **Not covered:** the page itself (tests cover the outlook, the texts and the offline file list); the widget (runs in the Claude app); offline use; Météo-France changing its undocumented API
