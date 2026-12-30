# Personal portfolio

**Kacper Pietrusiewicz · Cloud & Linux**

[Live portfolio](https://pietrusiewicz.github.io/) · [GitHub](https://github.com/pietrusiewicz)

A static portfolio for infrastructure, systems administration and personal projects. The illustrated landscapes are inspired by the Masurian lakes.

## Certification

- [Oracle Cloud Infrastructure Certified Architect Associate](https://catalog-education.oracle.com/ords/certview/sharebadge?id=022B78CFF8689E2927FAFB3B2254668ECF49269E22C8927D9BAE5F17809E0FC2) · Oracle · valid December 30, 2026 to December 30, 2028.

## Featured projects

Select a card to open each project.

| 3D platform | Virtual lab | Erasmus+ game |
| --- | --- | --- |
| [![Beginner3D](docs/nav/beginner3d.svg)](https://beginner3d.duckdns.org/) | [![Cloud Simulator](docs/nav/cloud.svg)](https://pietrusiewicz.github.io/cloud-simulator/) | [![Goal Atlas](docs/nav/virsliga.svg)](https://pietrusiewicz.github.io/arcade/goal-atlas/) |

### Android applications

A selection from the [app catalogue](https://pietrusiewicz.github.io/aplikacje/). Select an icon to open its own product page.

<table>
  <tr>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/kuchnia/"><img src="aplikacje/media/kuchnia.png" alt="Patelnia" width="72" height="72"><br><strong>Patelnia</strong></a><br><sub>Quick recipes</sub></td>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/bklasahero/"><img src="aplikacje/media/bklasahero.png" alt="B-Klasa Hero" width="72" height="72"><br><strong>B-Klasa Hero</strong></a><br><sub>Football career</sub></td>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/ascend/"><img src="aplikacje/media/ascend.png" alt="Ascend" width="72" height="72"><br><strong>Ascend</strong></a><br><sub>Meditation</sub></td>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/an98scope/"><img src="aplikacje/media/an98scope.png" alt="AN98 Scope" width="72" height="72"><br><strong>AN98 Scope</strong></a><br><sub>USB endoscope</sub></td>
  </tr>
  <tr>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/meczowka/"><img src="aplikacje/media/meczowka.png" alt="Meczówka" width="72" height="72"><br><strong>Meczówka</strong></a><br><sub>Matchday tools</sub></td>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/mergecup/"><img src="aplikacje/media/mergecup.png" alt="Merge Cup" width="72" height="72"><br><strong>Merge Cup</strong></a><br><sub>Merge puzzle</sub></td>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/pstrykscan/"><img src="aplikacje/media/pstrykscan-logo.png" alt="PstrykScan" width="72" height="72"><br><strong>PstrykScan</strong></a><br><sub>Offline 3D scanning</sub></td>
    <td align="center" width="25%"><a href="https://pietrusiewicz.github.io/aplikacje/pocketdisplay/"><img src="aplikacje/media/pocketdisplay.png" alt="PocketDisplay (alpha)" width="72" height="72"><br><strong>PocketDisplay (alpha)</strong></a><br><sub>Second display prototype</sub></td>
  </tr>
</table>

## Projects and pages

| Page | Purpose |
| --- | --- |
| [Home](https://pietrusiewicz.github.io/) | Interactive business card, technologies, certificates and project links |
| [Beginner3D](https://beginner3d.duckdns.org/) | Platform for discovering, editing and preparing 3D models |
| [Cloud Simulator](https://pietrusiewicz.github.io/cloud-simulator/) · [Repository](https://github.com/pietrusiewicz/cloud-simulator) | Local infrastructure and virtual-machine lab |
| [Goal Atlas](https://pietrusiewicz.github.io/arcade/goal-atlas/) · [Arcade](https://github.com/pietrusiewicz/beginner3d-arcade) | Football career game developed from an Erasmus+ BIP project in Liepāja |
| [App catalogue](https://pietrusiewicz.github.io/aplikacje/) | Android applications, screenshots and downloads |
| [Project write-ups](https://pietrusiewicz.github.io/projekty.html) | Longer technical notes and projects |
| [Knowledge base](https://pietrusiewicz.github.io/wiedza/) | Linux, monitoring and backup reference |
| [DSH Session Cost](https://pietrusiewicz.github.io/dsh-session-cost/) | Session-cost estimation tool |

The catalogue's application releases are maintained in [pietrusiewicz/apps](https://github.com/pietrusiewicz/apps/releases).

## Interactive landscape

![Portfolio overview: the lake scene, interactions and project catalogue](docs/portfolio-overview.svg)

The home page includes twelve illustrated lakes: Mamry, Śniardwy, Święcajty, Dobskie, Gołdap, Niegocin, Kisajno, Tałty, Mikołajskie, Bełdany, Roś and Nidzkie.

- Click the card to reveal projects; click the landscape to hide the card and reveal the lake controls.
- Explore the geographic map, select a lake and zoom or pan the landscape.
- The card opens at sunset. Exploration uses approximate solar elevation for the selected lake; no device location permission is required.
- Water responds to pointer motion and taps. Reeds react to nearby gestures; birds take flight when their perches are clicked.
- The technologies panel also contains Tech 2048. Reduced-motion preferences are respected.

Lighting can be previewed with `?pora=dzien`, `?pora=zachod`, `?pora=noc` or `?pora=auto`.

## Architecture

```text
index.html                    Portfolio entry point and lake credits
assets/
  css/portfolio.css           Layout and visual styles
  js/portfolio.js             Event routing and coordination
  js/lake-scene.mjs           Lake loading and scene lifecycle
  js/water-engine.js          Canvas-backed water simulation
  js/reflection-engine.mjs    Shore reflections
  js/reed-engine.mjs          Reed movement
  js/bird-engine.mjs          Bird interactions
  js/camera-controller.mjs    Zoom and pan
  js/daylight.js              Solar lighting
  js/lake-map.mjs             Geographic lake selector
  js/tech2048.js              Optional 2048 game
  lakes/                      Twelve SVG lake scenes and reference photos
  brand/                      Signature graphic
  illustrations/              Other SVG illustrations
docs/                         Documentation and project card graphics
tests/                        Regression tests
aplikacje/                    Published Android catalogue (generated)
cloud-simulator/              Published downloads and updates (legacy URL)
wiedza/                       Knowledge base
demo/ · dsh-session-cost/ · mapa-aplikacji/ · pobierz/  Published pages (unchanged)
```

SVG scene elements use semantic data attributes to describe water, shorelines, vegetation and reflection roles, rather than relying on their colours or path shapes.

The home page is static and needs no server-side application. Source Sans 3 is loaded from Google Fonts; the geographic map loads OpenStreetMap tiles when opened, with attribution displayed in the panel. Illustration and reference-photo credits are available through the source panel.

### File flow

The diagrams below show the actual browser-side dependencies of the portfolio home page. Each arrow describes a browser-side dependency, an event or an effect on the rendered page. Arrows do not represent writes to source files. Paths are relative to the repository root.

#### 1. Page loading and lake selection

```mermaid
flowchart TD
    H["index.html"] -->|"loads layout and visual styles"| C["assets/css/portfolio.css"]
    H -->|"loads interaction controller"| P["assets/js/portfolio.js"]
    H -->|"loads lighting controller"| D["assets/js/daylight.js"]
    H -->|"loads water surface API"| W["assets/js/water-engine.js"]
    H -->|"loads optional game"| T["assets/js/tech2048.js"]
    P -->|"imports and creates scene controller"| S["assets/js/lake-scene.mjs"]
    D -->|"imports geographic map on startup"| M["assets/js/lake-map.mjs"]
    M -->|"requests visible map tiles when opened"| O["OpenStreetMap"]
    M -->|"changes lake picker and dispatches change event"| S
    S -->|"fetches selected SVG and optional source photo"| L["assets/lakes/"]
    S -->|"replaces the landscape SVG in the page"| H
    D -->|"sets DOM variables used by the stylesheet"| C
    T -->|"updates game board and controls"| H
```

#### 2. Landscape engines and user input

```mermaid
flowchart LR
    U["Pointer, touch and keyboard"] -->|"input events"| P["assets/js/portfolio.js"]
    P -->|"creates scene, passes water factory and camera reset"| S["assets/js/lake-scene.mjs"]
    S -->|"generates shoreline reflections"| F["assets/js/reflection-engine.mjs"]
    S -->|"creates surface through factory and disposes old surface"| W["assets/js/water-engine.js"]
    S -->|"mounts SVG reeds and resets engines on change"| R["assets/js/reed-engine.mjs"]
    S -->|"resets perched birds on lake change"| B["assets/js/bird-engine.mjs"]
    P -->|"converts pointer movement to water impulses"| W
    P -->|"brushes or taps the reeds"| R
    P -->|"starts flight of selected perched bird"| B
    P -->|"forwards zoom, pan and reset"| K["assets/js/camera-controller.mjs"]
    S -->|"calls supplied reset callback on lake change"| K
    R -->|"updates reed motion"| V["Rendered landscape"]
    B -->|"animates bird flight"| V
    W -->|"renders waves to canvas"| V
    F -->|"adds reflections to SVG"| V
    K -->|"transforms landscape viewport"| V
```

Lake selection is handled by the scene controller. The map updates the existing HTML picker instead of loading the landscape directly. The portfolio controller passes initialized engines to the scene and routes gestures to them. The diagrams describe the home page, not the independent games and application catalogue.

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
