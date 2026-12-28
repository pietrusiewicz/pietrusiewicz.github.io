# pietrusiewicz.github.io

Personal site of Kacper Pietrusiewicz — portfolio, project write-ups, a Linux
knowledge base, and a catalogue of small Android apps. It is plain static HTML
served by GitHub Pages: no framework, no bundler, no server-side code.

Live site: <https://pietrusiewicz.github.io/>

## App catalogue at a glance

[![Seven Android apps — mind map of the catalogue](mapa-aplikacji/mapa-aplikacji.png)](https://pietrusiewicz.github.io/mapa-aplikacji/)

The map gathers the seven Android apps with their category, version, size and a
one-line description. The [SVG](mapa-aplikacji/mapa-aplikacji.svg) is the
editable master — text stays text, groups are named — and the rendered page
lives at [/mapa-aplikacji/](https://pietrusiewicz.github.io/mapa-aplikacji/).

## Pages

| Path | Content |
| --- | --- |
| `/` (`index.html`) | Landing page: flip card with technologies, certificates and contact details; the back showcases Beginner3D, the app catalogue and Cloud Simulator |
| `/aplikacje/` | App catalogue (`index.html` plus one page per app; screenshots in `aplikacje/media/`) — **generated**, see below |
| `/pobierz/` | Direct APK download for Ascend, with install steps and a SHA-256 checksum |
| `/mapa-aplikacji/` | Mind-map poster of the app catalogue (static SVG, text stays editable) |
| `/projekty.html` | Longer write-ups: Oracle Cloud server, Zabbix deployment, Ansible integration, zabbix-vim, Android apps |
| `/wiedza/` | Searchable encyclopedia of Linux, monitoring and backup terms |
| `/demo/zabbix/` | Browser demo of the zabbix-vim extension running against a mock Zabbix UI |
| `/dsh-session-cost/` | DeepSeek Harness plugin and desktop installer — documented in its [own README](dsh-session-cost/README.md) |

## Stack

- Hand-written HTML, CSS and vanilla JavaScript; every page carries its own
  styles in a `<style>` block. There is nothing to compile or bundle.
- `.nojekyll` turns off Jekyll processing so GitHub Pages serves the files
  byte for byte.
- Shared visual language: near-black background (`#0b0f14`), Lato, green accent
  (`#6ee7a0`), and PL/EN variants where it matters.
- Fonts come from Google Fonts. No trackers, cookies or analytics scripts.

## Local preview

```bash
cd pages-repo
python3 -m http.server 8000
# then open http://localhost:8000/
```

Run the interaction checks below and verify affected pages at narrow and wide
viewports.

## Generated pages — do not edit by hand

Everything under `aplikacje/` is written by the Django management command
`eksportuj_aplikacje_pages` from the Beginner3D project. The directory carries a
`.wygenerowane` marker; the command refuses to clean a directory without it, and
any manual change will be overwritten on the next export.

When a new app version is released, the order is:

1. publish the release assets to GitHub Releases (repo `pietrusiewicz/apps`),
2. regenerate the catalogue:

   ```bash
   cd /opt/beginner3d
   .venv/bin/python manage.py eksportuj_aplikacje_pages \
     --katalog /opt/strony/cv/pages-repo/aplikacje
   ```

3. review `git diff` in this repository, commit, push.

Download links on the generated pages point at GitHub Releases, so a release
that was not published first renders as a 404.

## Deployment

The site is a GitHub Pages **user site**: Pages builds `main` at the repository
root and publishes it to <https://pietrusiewicz.github.io/>. There is no CI
workflow and no build step — a push is the deployment, and Pages needs roughly
one to three minutes to pick it up.

### Pushing from the build host

Pushing over HTTPS would need a token, so the build host holds a write-enabled
**deploy key** scoped to this repository and pushes over SSH. The key is
configured on the host, not in the repository; nothing about it belongs in the
committed files.

## Conventions

- Commits follow [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `docs:`), in the imperative mood, one topic per commit.
- Keep pages self-contained: no dependency goes in unless it buys something the
  page cannot do in plain HTML/CSS/JS.
- Never commit secrets or generated build output that contains them.

### Portfolio interactions

The home page uses `portfolio.css`, `portfolio.js` and the KP mark in `kp.svg`.
Serve the directory over HTTP so that the lake SVGs can be loaded inline.
Each illustration has a water group for ripples and a foreground group for the shoreline.
The lake selector and photo credits use the same entries in `index.html`.

Run the browser checks from the repository root in an environment with Playwright and its Chromium browser installed.

```sh
python3 tests/portfolio.py
```

Tech 2048 is optional: switch the technologies panel into game mode in place. It uses the
existing icons, supports keyboard and touch, and stores the best score locally.
The lake animation affects water, reflections and boats only; manual pan and
zoom are unchanged. Motion is disabled for reduced-motion preferences.

```sh
node tests/tech2048.test.js
python3 tests/portfolio.py
```

The landscape follows approximate solar elevation for the selected lake in
Masuria, without asking for location access. It changes gradually from day to
warm twilight and night. Preview overrides: `?pora=dzien`, `?pora=zachod`,
`?pora=noc`, or `?pora=auto` for automatic solar time. The unmodified URL shows sunset while the card is visible and follows local solar time in landscape exploration mode. Click the background outside the card to hide the card and reveal the current local lighting; use the view toggle to restore the card at sunset. Hover displays current brightness. Water still ripples, and boats and bird habitats retain their own actions.

```sh
node tests/daylight.test.js
```
