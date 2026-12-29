# Personal portfolio

**Kacper Pietrusiewicz · Cloud & Linux**

[Live portfolio](https://pietrusiewicz.github.io/) · [GitHub](https://github.com/pietrusiewicz)

A static portfolio for infrastructure, systems administration and personal projects. The illustrated landscapes are inspired by the Masurian lakes.

![Portfolio overview: the lake scene, interactions and project catalogue](docs/portfolio-overview.svg)

|   |   |
| --- | --- |
| [![Masurian landscape](docs/nav/landscape.svg)](https://pietrusiewicz.github.io/) | [![Beginner3D](docs/nav/beginner3d.svg)](https://beginner3d.duckdns.org/) |
| [![Cloud Simulator](docs/nav/cloud.svg)](https://pietrusiewicz.github.io/cloud-simulator/) | [![Virsliga Maze 3D](docs/nav/virsliga.svg)](https://github.com/pietrusiewicz/virsliga-maze-3d) |

## Projects and pages

| Page | Purpose |
| --- | --- |
| [Home](https://pietrusiewicz.github.io/) | Interactive business card, technologies, certificates and project links |
| [Beginner3D](https://beginner3d.duckdns.org/) | Platform for discovering, editing and preparing 3D models |
| [Cloud Simulator](https://pietrusiewicz.github.io/cloud-simulator/) · [Repository](https://github.com/pietrusiewicz/cloud-simulator) | Local infrastructure and virtual-machine lab |
| [Virsliga Maze 3D](https://github.com/pietrusiewicz/virsliga-maze-3d) | Browser game developed from an Erasmus+ BIP project in Liepāja |
| [App catalogue](https://pietrusiewicz.github.io/aplikacje/) | Android applications, screenshots and downloads |
| [Project write-ups](https://pietrusiewicz.github.io/projekty.html) | Longer technical notes and projects |
| [Knowledge base](https://pietrusiewicz.github.io/wiedza/) | Linux, monitoring and backup reference |
| [DSH Session Cost](https://pietrusiewicz.github.io/dsh-session-cost/) | Session-cost estimation tool |

The catalogue's application releases are maintained in [pietrusiewicz/apps](https://github.com/pietrusiewicz/apps/releases).

## Interactive landscape

The home page includes twelve illustrated lakes: Mamry, Śniardwy, Święcajty, Dobskie, Gołdap, Niegocin, Kisajno, Tałty, Mikołajskie, Bełdany, Roś and Nidzkie.

- Click the card to reveal projects; click the landscape to hide the card and reveal the lake controls.
- Explore the geographic map, select a lake and zoom or pan the landscape.
- The card opens at sunset. Exploration uses approximate solar elevation for the selected lake; no device location permission is required.
- Water responds to pointer motion and taps. Reeds react to nearby gestures; birds take flight when their perches are clicked.
- The technologies panel also contains Tech 2048. Reduced-motion preferences are respected.

Lighting can be previewed with `?pora=dzien`, `?pora=zachod`, `?pora=noc` or `?pora=auto`.

## Architecture

```text
index.html             Page markup, card, lake catalogue and photo credits
portfolio.css          Layout and visual styles
portfolio.js           Event routing and coordination
lake-scene.mjs         Lake loading and scene lifecycle
water-engine.js        Canvas-backed water simulation
reflection-engine.mjs  Shore reflections
reed-engine.mjs        Reed movement
bird-engine.mjs        Bird interactions
camera-controller.mjs  Zoom and pan
daylight.js            Solar lighting
lake-map.mjs           Geographic lake selector
tech2048.js            Optional 2048 game
*.svg                  Lake illustrations and graphic assets
tests/                 Regression tests
```

SVG scene elements use semantic data attributes to describe water, shorelines, vegetation and reflection roles, rather than relying on their colours or path shapes.

The home page is static and needs no server-side application. Source Sans 3 is loaded from Google Fonts; the geographic map loads OpenStreetMap tiles when opened, with attribution displayed in the panel. Illustration and reference-photo credits are available through the source panel.

## Local development

Serve the repository root over HTTP so that the landscape SVGs and modules load correctly:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`.

Run the Node.js regression tests:

```sh
node --test tests/*.test.js tests/*.test.mjs
```

With Playwright and Chromium installed, run the browser checks:

```sh
python3 tests/portfolio.py
python3 tests/lake_map.py
```

Check affected interactions at both desktop and mobile viewport sizes. Automated checks complement, rather than replace, a visual review and a performance check on actual hardware.

## Publishing and generated content

The production portfolio is currently served from `main` by GitHub Pages. The `.nojekyll` file keeps static assets available without Jekyll processing.

A minified production build and automated CI checks are available on the separate [build/minified-portfolio](https://github.com/pietrusiewicz/pietrusiewicz.github.io/tree/build/minified-portfolio) branch; they are not yet the production publishing method.

The `aplikacje/` directory is generated by the Beginner3D app-catalogue export. Publish app releases before regenerating the catalogue, then review the changes before committing. Do not edit generated pages manually.

Keep credentials, tokens and host-specific configuration outside the repository. Review changes in a branch before deploying them.
