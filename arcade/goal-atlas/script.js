/*
  script.js
  ---------
  This is the "brain" of the game — written in 100% pure JavaScript.
  No libraries, no internet needed. It does three big jobs:

    1) MENUS   – show/hide the menu screens when buttons are clicked.
    2) WORLD   – draw a 3D view of the maze using "raycasting" (see Part 9).
    3) PLAY    – first-person movement, mouse look, ghosts chasing you.

  HOW CAN PLAIN JAVASCRIPT DRAW 3D?
  We use a trick called RAYCASTING — the same trick the very first 3D games
  (like Wolfenstein 3D, 1992) used. Imagine standing in a dark maze with a
  flashlight: for every thin column of the screen we shine one "ray" forward
  and ask "how far away is the wall in this direction?". Close walls are drawn
  TALL, far walls are drawn SHORT. Do that for 640 columns and your brain
  sees a 3D corridor. It's all just 2D rectangles drawn very cleverly!

  Read it top to bottom like a story — every part has a comment that
  explains WHAT it does and WHY.
*/

/* =====================================================================
   PART 1 — MENU NAVIGATION
   Real-world idea: like tapping between screens in a phone app.
   We show ONE screen at a time by adding/removing the "active" class.
   ===================================================================== */

// Grab every screen element once, so we can switch between them.
const screens = {
  main: document.getElementById("main-menu"),
  instructions: document.getElementById("instructions-menu"),
  rules: document.getElementById("rules-menu"),
  about: document.getElementById("about-menu"),
  map: document.getElementById("season-map-screen"),
  game: document.getElementById("game-screen"),
};
const clubSelect = document.getElementById("club-select");

const DIFFICULTIES = {
  easy: { label: "Easy", speedMultiplier: 1 },
  medium: { label: "Medium", speedMultiplier: 1.55 },
  hard: { label: "Hard", speedMultiplier: 2.25 },
};

const DIFFICULTY_ORDER = ["easy", "medium", "hard"];
let selectedDifficulty = "easy";

// Show one screen and hide all the others.
function showScreen(name) {
  for (const key in screens) {
    screens[key].classList.toggle("active", key === name);
  }
}

// Every menu button carries a "data-action" telling us what it should do.
document.addEventListener("click", (event) => {
  const actionTarget = event.target.closest("[data-action]");
  const action = actionTarget?.dataset.action; // e.g. "start", "show-rules"
  if (!action) return;

  if (action === "start") {
    showScreen("game");
    startGame();
  } else if (action === "away-days") {
    seasonMap.show();
    showScreen("map");
  } else if (action === "new-season") {
    seasonMap.reset();
  } else if (action === "cycle-difficulty") {
    cycleDifficulty();
  } else if (action === "show-instructions") {
    showScreen("instructions");
  } else if (action === "show-about") {
    showScreen("about");
  } else if (action === "show-rules") {
    showScreen("rules");
  } else if (action === "back-to-main") {
    seasonMap.cancel();
    showScreen("main");
  }
});

function cycleDifficulty() {
  const currentIndex = DIFFICULTY_ORDER.indexOf(selectedDifficulty);
  selectedDifficulty = DIFFICULTY_ORDER[(currentIndex + 1) % DIFFICULTY_ORDER.length];
  applyDifficultyToGhosts();
  updateHud();
}

function applyDifficultyToGhosts() {
  const multiplier = DIFFICULTIES[selectedDifficulty].speedMultiplier;
  for (const g of ghosts) {
    g.speed = g.baseSpeed * multiplier;
  }
}

// The "Quit" button inside the game returns to the main menu.
document.getElementById("hud-quit").addEventListener("click", () => {
  returnToMenu();
});

clubSelect.addEventListener("change", () => {
  setPlayerClub(clubSelect.value);
});

/* =====================================================================
   PART 2 — LEVEL MAPS
   Each level is drawn as a grid of letters, like a picture made of text.
   This makes it super easy to design new levels: just draw them!

   Legend (what each letter means):
     #  = wall            (you cannot walk through it)
     S  = start           (where the player begins)
     E  = exit door       (walk into it after all coins are collected)
     C  = coin            (collect all of them to open the door)
     G  = ghost           (a spooky enemy that hunts you — don't get caught!)
     P  = low hurdle      (a visual training obstacle)
     B  = barrier         (a red block that slides back and forth)
     (space) = open floor (safe to walk on)

   Difficulty grows every level: bigger mazes, more coins,
   and more (and faster!) ghosts.
   ===================================================================== */

const LEVELS = [
  // ----- Level 1: small maze, 3 coins, 1 slow ghost. Learn the ropes. -----
  [
    "#########",
    "#S  C   #",
    "# ### # #",
    "#   # C #",
    "### # ###",
    "#C  # G #",
    "# ##### #",
    "#      E#",
    "#########",
  ],

  // ----- Level 2: bigger, 3 balls, 1 defender. -----
  [
    "###########",
    "#S  C #   #",
    "# ### # # #",
    "#   #   # #",
    "# # ### # #",
    "# #  G  # #",
    "# # ### # #",
    "#C#   #   #",
    "# ### # ###",
    "#    C#  E#",
    "###########",
  ],

  // ----- Level 3: adds hurdles (P), a barrier (B), 3 balls, and 1 defender. -----
  [
    "#############",
    "#S   C    P #",
    "# ####### # #",
    "# #  G  # C #",
    "# # ### ### #",
    "# # B     # #",
    "# # ##### # #",
    "#     P # C #",
    "# ##### # # #",
    "#         # #",
    "##### ##### #",
    "#         E #",
    "#############",
  ],

  // Fourth challenge, available in the Away Days route only.
  [
    "#############",
    "#S  #   C #E#",
    "### # ### # #",
    "# # #C  #   #",
    "# # # # #####",
    "#   # #     #",
    "# ######### #",
    "# #       # #",
    "# ### ### # #",
    "#C    # #C# #",
    "####### # # #",
    "#   G       #",
    "#############",
  ],
];

// How fast rival defenders move on each level (maze squares per 60 Hz simulation tick).
// The player moves at 0.04 and can sprint, so defenders stay beatable.
const CLASSIC_LEVEL_COUNT = 3;
const GHOST_SPEEDS = [0.006, 0.011, 0.016, 0.017];

// Fictional kit palettes inspired by the current 2026 Virsliga clubs.
// No official crests are copied; the game uses simple original colors.
const CLUBS = [
  { name: "Riga FC", primary: "#48a9ff", secondary: "#ffffff", wall: "#0b69b3" },
  { name: "RFS", primary: "#0b214a", secondary: "#f4d03f", wall: "#142f66" },
  { name: "FK Liepaja", primary: "#e9eef2", secondary: "#1b1b1b", wall: "#b9c2ca" },
  { name: "FK Auda", primary: "#111111", secondary: "#2ecc71", wall: "#143f2a" },
  { name: "BFC Daugavpils", primary: "#1b5edb", secondary: "#ffffff", wall: "#244fa8" },
  { name: "FS Jelgava", primary: "#6d3fbf", secondary: "#ffffff", wall: "#4c318a" },
  { name: "FK Tukums 2000", primary: "#c71f2d", secondary: "#ffffff", wall: "#92212a" },
  { name: "SK Super Nova", primary: "#ff7a1a", secondary: "#111111", wall: "#b85b1c" },
  { name: "FK Grobina", primary: "#1d7f3a", secondary: "#ffffff", wall: "#1c6335" },
  { name: "Ogre United", primary: "#8f1d2c", secondary: "#f7f0dc", wall: "#6d1d2a" },
];

const PLAYER_CLUB = {
  name: "FK Liepaja",
  primary: "#e9eef2",
  secondary: "#1b1b1b",
  accent: "#ffffff",
  number: "9",
};

function setPlayerClub(name) {
  const club = CLUBS.find((item) => item.name === name) || CLUBS.find((item) => item.name === "FK Liepaja");
  PLAYER_CLUB.name = club.name;
  PLAYER_CLUB.primary = club.primary;
  PLAYER_CLUB.secondary = club.secondary;
  PLAYER_CLUB.accent = "#ffffff";
  if (animationId) updateHud();
}

/* =====================================================================
   PART 3 — THE CANVAS AND THE SPRITE ART
   We draw everything ourselves onto a <canvas> (a blank drawing board).
   The coins, ghosts and barriers are small pictures ("sprites") that we
   paint ONCE onto hidden mini-canvases, then stamp into the 3D view.
   That's much faster than redrawing the shapes 60 times a second.
   ===================================================================== */

const W = 640; // how many columns (rays) we draw — the picture's width
let H = 400; // picture height; recalculated to match your window shape

let canvas, ctx; // the visible drawing board and its "pen"
let skyGradient, floorGradient; // pretty background colors, made once
const zBuffer = new Float64Array(W); // wall distance per column (see Part 9)

// Pre-drawn sprite pictures (filled in by makeSpriteArt below).
let coinArt, barrierArt;
const ghostArts = [];

// A helper: create a small hidden canvas and let a function draw on it.
function makeArt(drawFn) {
  const art = document.createElement("canvas");
  art.width = 64;
  art.height = 64;
  drawFn(art.getContext("2d"));
  return art;
}

function shadeColor(hex, amount) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

// Draw all the sprite pictures once, at startup.
function makeSpriteArt() {
  // --- Match ball collectible. ---
  coinArt = makeArt((a) => {
    a.fillStyle = "#f7f7f2";
    a.beginPath();
    a.arc(32, 32, 28, 0, Math.PI * 2);
    a.fill();
    a.strokeStyle = "#111111";
    a.lineWidth = 4;
    a.stroke();
    a.fillStyle = "#101010";
    a.beginPath();
    a.moveTo(32, 16);
    a.lineTo(43, 25);
    a.lineTo(39, 39);
    a.lineTo(25, 39);
    a.lineTo(21, 25);
    a.closePath();
    a.fill();
    a.strokeStyle = "#101010";
    a.lineWidth = 3;
    a.beginPath();
    a.moveTo(21, 25);
    a.lineTo(8, 22);
    a.moveTo(43, 25);
    a.lineTo(56, 22);
    a.moveTo(25, 39);
    a.lineTo(17, 54);
    a.moveTo(39, 39);
    a.lineTo(47, 54);
    a.stroke();
  });

  // --- Training barrier with pitch stripes. ---
  barrierArt = makeArt((a) => {
    a.fillStyle = "#0b7a44";
    a.fillRect(2, 2, 60, 60);
    a.strokeStyle = "#f7f0dc";
    a.lineWidth = 5;
    a.strokeRect(4, 4, 56, 56);
    a.fillStyle = "#f7f0dc";
    a.fillRect(12, 18, 40, 5);
    a.fillRect(12, 31, 40, 5);
    a.fillRect(12, 44, 40, 5);
  });

  // --- Rival defenders in simple club-colored kits. ---
  for (const club of CLUBS) {
    ghostArts.push(
      makeArt((a) => {
        a.fillStyle = club.secondary;
        a.beginPath();
        a.arc(32, 12, 8, 0, Math.PI * 2);
        a.fill();
        a.strokeStyle = "#171717";
        a.lineWidth = 3;
        a.stroke();

        a.fillStyle = club.primary;
        a.fillRect(17, 22, 30, 25);
        a.fillStyle = club.secondary;
        a.fillRect(29, 22, 6, 25);
        a.fillRect(14, 23, 7, 20);
        a.fillRect(43, 23, 7, 20);

        a.fillStyle = "#171717";
        a.fillRect(20, 47, 9, 13);
        a.fillRect(35, 47, 9, 13);
        a.fillStyle = "#f7f0dc";
        a.font = "bold 13px Arial";
        a.textAlign = "center";
        a.fillText("11", 32, 39);
      }),
    );
  }
}

// Prepare the canvas. Runs once at startup.
function setupCanvas() {
  canvas = document.getElementById("game-canvas");
  canvas.tabIndex = 0;
  ctx = canvas.getContext("2d");
  onWindowResize();
  window.addEventListener("resize", onWindowResize);
}

function onWindowResize() {
  // We always draw W columns wide; the height copies your window's shape
  // so the picture is never squashed. CSS then stretches it full-screen.
  H = Math.max(200, Math.round(W * (window.innerHeight / window.innerWidth)));
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false; // keep the retro look crisp, not blurry

  // Stadium evening sky and pitch floor.
  skyGradient = ctx.createLinearGradient(0, 0, 0, H / 2);
  skyGradient.addColorStop(0, "#09233f");
  skyGradient.addColorStop(1, "#6da8d8");
  floorGradient = ctx.createLinearGradient(0, H / 2, 0, H);
  floorGradient.addColorStop(0, "#0c703f");
  floorGradient.addColorStop(1, "#124b31");
}

/* =====================================================================
   PART 3.5 — SOUND EFFECTS
   Stadium effects use local WAV files. Web Audio adds small fallback tones
   and voice-style shouts without any external libraries.
   ===================================================================== */

let audioCtx = null;
const SOUND_FILES = {
  kickoff: "sounds/kickoff-whistle.wav",
  collect: "sounds/ball-collect.wav",
  tackle: "sounds/defender-tackle.wav",
  levelClear: "sounds/level-clear-fanfare.wav",
  finalWhistle: "sounds/final-whistle.wav",
};
const audioCache = {};

function playFileSound(key, volume = 0.65) {
  const src = SOUND_FILES[key];
  if (!src) return false;
  if (!audioCache[key]) {
    audioCache[key] = new Audio(src);
    audioCache[key].preload = "auto";
  }
  const audio = audioCache[key].cloneNode(true);
  audio.volume = volume;
  audio.play().catch(() => {});
  return true;
}

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) audioCtx = new AudioContextClass();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playTone(freq, duration, delay = 0, type = "sine", volume = 0.18) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  const end = start + duration;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

function playNoiseBurst(duration = 0.18, delay = 0, volume = 0.08) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }

  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;
  source.buffer = buffer;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
}

function speakShout(text, lang, rate, pitch, volume = 0.75) {
  if (!("speechSynthesis" in window)) return;
  const shout = new SpeechSynthesisUtterance(text);
  shout.lang = lang;
  shout.rate = rate;
  shout.pitch = pitch;
  shout.volume = volume;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(shout);
}

function playVartiemShout() {
  playTone(740, 0.09, 0.02, "triangle", 0.08);
  playTone(990, 0.16, 0.09, "sine", 0.11);
  playTone(1180, 0.28, 0.2, "sine", 0.1);
  speakShout("Vartiem!", "lv-LV", 0.86, 1.28);
}

function playLemonGymShout() {
  playTone(330, 0.08, 0, "square", 0.07);
  playTone(660, 0.1, 0.08, "triangle", 0.09);
  playTone(880, 0.16, 0.2, "sine", 0.08);
  speakShout("Lemon Gym!", "en-US", 0.92, 1.22);
}

function playRandomBallShout() {
  const shouts = [playVartiemShout, playLemonGymShout];
  shouts[Math.floor(Math.random() * shouts.length)]();
}

function playLatvianLevelShout() {
  playFileSound("levelClear", 0.6);
  speakShout("Oh, kas par vārtiem!", "lv-LV", 0.88, 1.18, 0.82);
}

function playKickoffSound() {
  if (playFileSound("kickoff", 0.55)) return;
  playTone(392, 0.12, 0, "triangle", 0.14);
  playTone(523, 0.13, 0.1, "triangle", 0.14);
}

function playBallSound() {
  playFileSound("collect", 0.52);
  playRandomBallShout();
}

function playTackleSound() {
  if (playFileSound("tackle", 0.7)) return;
  playTone(180, 0.18, 0, "sawtooth", 0.16);
}

function playFinalWhistleSound() {
  if (playFileSound("finalWhistle", 0.75)) return;
  playTone(1550, 0.22, 0, "sine", 0.16);
  playTone(1550, 0.22, 0.42, "sine", 0.16);
  playTone(1550, 0.28, 0.84, "sine", 0.16);
}

function stopSounds() {
  // Short synthesized effects stop themselves.
}

/* =====================================================================
   PART 4 — GAME STATE
   These variables remember everything about the CURRENT level.
   One maze square = 1 unit of space. Walls are 1 unit tall.
   ===================================================================== */

let currentLevel = 0;
let runMode = "classic";
const seasonMap = VirsligaSeason.createMap({
  svg: document.getElementById("latvia-map"),
  data: LATVIA_MAP,
  routeInfo: document.getElementById("route-info"),
  stopList: document.getElementById("season-stops"),
  travelButton: document.getElementById("travel-button"),
  summary: document.getElementById("season-summary"),
  onEnter(index){showScreen("game");startGame("away",index);}
});
const minimap = VirsligaMinimap.create(document.getElementById("svg-minimap"));
function activeClub() {
  const name=runMode==="away"?LATVIA_MAP.stops[currentLevel]?.club:null;
  return CLUBS.find(c=>c.name===name)||CLUBS[currentLevel % CLUBS.length];
}
function returnToMenu(){
  stopGame();
  if(runMode==="away"){seasonMap.show();showScreen("map");}
  else {currentLevel=0;showScreen("main");}
}
let mapGrid = null; // the current level's text map
let paused = false; // true while a message ("Level Complete!") shows
let animationId = null; // id of the game loop, so we can stop it
const clock = VirsligaClock.createClock();
let touchInput = null;
let transitionTimer = null, gateHintTimer = null;
function resetInput() {
  for (const key of Object.keys(keys)) keys[key] = false;
  touchInput?.reset();
  clock.reset();
}
function clearTimers() {
  clearTimeout(transitionTimer);
  clearTimeout(gateHintTimer);
  transitionTimer = gateHintTimer = null;
}

let coins = []; // coins still to collect: {x, z, phase}
let coinsTotal = 0;
let ghosts = []; // the enemies chasing the player
let barriers = []; // sliding blocks: {baseX, z, x, phase, ...}
let exitCell = null; // {col, row} of the door
let startCell = null; // {col, row} where the player begins
let safeFrames = 0; // short grace period after each kickoff

// The player. In first person you don't see yourself — you ARE the camera.
const player = {
  x: 0,
  z: 0, // position in the maze (in squares)
  angle: 0, // which way you face (radians) — the mouse turns this
  pitch: 0, // looking up/down — the mouse tilts this
};

// Which movement keys are currently held down.
const keys = {
  forward: false,
  back: false,
  left: false,
  right: false,
  sprint: false,
};

// Tuning numbers. Change these to make the game feel different.
const MOVE_SPEED = 0.04; // walking speed (squares per simulation tick)
const SPRINT_MULTIPLIER = 1.65; // hold Shift to run like a winger
const PLAYER_RADIUS = 0.22; // how "wide" the player is, for wall bumping
const CATCH_DISTANCE = 0.28; // smaller value makes tackles more forgiving
const SAFE_START_FRAMES = 180; // exactly 3 seconds of active simulation
const HURDLE_HEIGHT = 0.35; // visual height of low training obstacles
const MOUSE_SENSITIVITY = 0.0025; // how much the view turns per pixel of mouse
const FOV = 0.66; // field of view — how wide the camera sees

/* =====================================================================
   PART 5 — BUILDING A LEVEL
   We read the text map letter by letter and note where everything is.
   (No 3D objects to create — the raycaster reads the map directly!)
   ===================================================================== */

// What letter is on this maze square? Out-of-bounds counts as a wall,
// so the player and the ghosts can never escape the maze.
function cellAt(col, row) {
  if (row < 0 || row >= mapGrid.length) return "#";
  if (col < 0 || col >= mapGrid[row].length) return "#";
  return mapGrid[row][col];
}

function buildLevel(levelIndex) {
  mapGrid = LEVELS[levelIndex];

  // Start fresh: empty out all the lists from the previous level.
  coins = [];
  ghosts = [];
  barriers = [];
  coinsTotal = 0;
  safeFrames = SAFE_START_FRAMES;

  let ghostCount = 0; // used to give each ghost a different color

  for (let row = 0; row < mapGrid.length; row++) {
    for (let col = 0; col < mapGrid[row].length; col++) {
      const char = mapGrid[row][col];
      // "+ 0.5" puts things in the CENTER of their square, not the corner.
      const wx = col + 0.5;
      const wz = row + 0.5;

      if (char === "S") {
        startCell = { col, row };
      } else if (char === "E") {
        exitCell = { col, row };
      } else if (char === "C") {
        // "phase" gives each coin its own bobbing rhythm.
        coins.push({ x: wx, z: wz, phase: Math.random() * 6 });
        coinsTotal++;
      } else if (char === "G") {
        const baseSpeed = GHOST_SPEEDS[levelIndex];
        ghosts.push({
          col,
          row,
          targetCol: col,
          targetRow: row, // the square it's walking toward
          dirC: 0,
          dirR: 0, // current direction
          x: wx,
          z: wz,
          baseSpeed,
          speed: baseSpeed * DIFFICULTIES[selectedDifficulty].speedMultiplier,
          art: ghostArts[(levelIndex + ghostCount + 1) % ghostArts.length],
        });
        ghostCount++;
      } else if (char === "B") {
        barriers.push({
          baseX: wx,
          z: wz,
          x: wx,
          range: 1.2, // how far it slides (in squares)
          speed: 0.02, // how fast it slides
          phase: Math.random() * 6, // start at a random point in the motion
        });
      }
      // '#' walls and 'P' hurdles need no setup — the raycaster and the
      // collision check read them straight from the text map.
    }
  }

  respawnPlayer();
  minimap.mount(mapGrid,activeClub().wall,exitCell,coins,ghosts);
}

// Put the player at the start square, facing east (into the open maze).
function respawnPlayer() {
  player.x = startCell.col + 0.5;
  player.z = startCell.row + 0.5;
  player.angle = Math.PI / 2; // east — every level opens up to the right
  player.pitch = 0;
}

// The exit door is open once every coin has been collected.
function doorIsOpen() {
  return coins.length === 0;
}

/* =====================================================================
   PART 6 — GHOSTS 👻
   Ghost brain (very simple, like Pac-Man's):
     - A ghost always walks from one maze square to the next.
     - At each square it asks: "which direction gets me CLOSER to the player?"
     - It never turns around unless it hits a dead end.
     - Sometimes (25%) it picks a random direction, so it's not too cruel.
   ===================================================================== */

// Can a ghost walk on this square? Walls, hurdles, barriers and the door
// block it, so defenders do not camp directly on the exit.
function ghostCanWalk(col, row) {
  const ch = cellAt(col, row);
  return ch !== "#" && ch !== "P" && ch !== "B" && ch !== "E";
}

// The ghost reached a square: decide which neighboring square to walk to next.
function chooseNextCell(g) {
  // Where is the player, in maze squares?
  const pCol = Math.floor(player.x);
  const pRow = Math.floor(player.z);

  // The four possible directions: right, left, down, up.
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  // Keep only directions that lead to a walkable square.
  let options = dirs.filter(([dc, dr]) => ghostCanWalk(g.col + dc, g.row + dr));
  if (options.length === 0) return; // completely boxed in: stand still

  // Don't turn around unless it's the only way out (classic Pac-Man rule —
  // it stops ghosts from jittering back and forth in a corridor).
  const forward = options.filter(
    ([dc, dr]) => !(dc === -g.dirC && dr === -g.dirR),
  );
  if (forward.length > 0) options = forward;

  let choice;
  if (Math.random() < 0.65) {
    // Most of the time: wander randomly. This keeps the easy version fair.
    choice = options[Math.floor(Math.random() * options.length)];
  } else {
    // Otherwise: pick the direction that gets closest to the player.
    let bestDist = Infinity;
    for (const [dc, dr] of options) {
      const distC = g.col + dc - pCol;
      const distR = g.row + dr - pRow;
      const dist = distC * distC + distR * distR; // squared distance (no sqrt needed)
      if (dist < bestDist) {
        bestDist = dist;
        choice = [dc, dr];
      }
    }
  }

  g.dirC = choice[0];
  g.dirR = choice[1];
  g.targetCol = g.col + g.dirC;
  g.targetRow = g.row + g.dirR;
}

// Called every frame: slide each ghost toward its target square,
// pick a new target when it arrives, and check if it caught the player.
function updateGhosts() {
  if (safeFrames > 0) safeFrames--;
  for (const g of ghosts) {
    const tx = g.targetCol + 0.5; // center of the target square
    const tz = g.targetRow + 0.5;
    const dx = tx - g.x;
    const dz = tz - g.z;
    const dist = Math.sqrt(dx * dx + dz * dz);

    if (dist <= g.speed) {
      // Arrived: snap to the square and choose the next one.
      g.x = tx;
      g.z = tz;
      g.col = g.targetCol;
      g.row = g.targetRow;
      chooseNextCell(g);
    } else {
      // Still traveling: take one small step toward the target.
      g.x += (dx / dist) * g.speed;
      g.z += (dz / dist) * g.speed;
    }

    // --- Did the ghost catch the player? ---
    const px = player.x - g.x;
    const pz = player.z - g.z;
    if (safeFrames <= 0 && Math.sqrt(px * px + pz * pz) < CATCH_DISTANCE) {
      onPlayerCaught();
      return; // stop checking; the game is ending
    }
  }
}

// The player was caught: game over, back to the main menu.
function onPlayerCaught() {
  paused = true; // freeze the world
  document.exitPointerLock?.(); // give the mouse back
  resetInput();
  clearTimers();
  stopSounds();
  playTackleSound();
  showMessage("A rival defender won the ball. Game over!");
  transitionTimer = setTimeout(() => {
    hideMessage();
    returnToMenu();
  }, 2500);
}

/* =====================================================================
   PART 7 — CONTROLS (keyboard + mouse)
   Real-world idea: like turning your head (mouse) while walking (keys).
   The mouse only steers while "pointer lock" is on — the browser feature
   that hides the cursor and reports raw mouse movement, exactly like
   every first-person game you've played.
   ===================================================================== */

function onKeyDown(e) {
  updateKey(e.code, true);
  // Stop movement keys from scrolling the page.
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"].includes(
      e.code,
    )
  ) {
    e.preventDefault();
  }
}
function onKeyUp(e) {
  updateKey(e.code, false);
}

// Turn a physical key into one of our movement flags.
function updateKey(code, isDown) {
  if (code === "ArrowUp" || code === "KeyW") keys.forward = isDown;
  else if (code === "ArrowDown" || code === "KeyS") keys.back = isDown;
  else if (code === "ArrowLeft" || code === "KeyA") keys.left = isDown;
  else if (code === "ArrowRight" || code === "KeyD") keys.right = isDown;
  else if (code === "ShiftLeft" || code === "ShiftRight") keys.sprint = isDown;
  if (animationId) updateHud();
}

// Mouse look: runs whenever the mouse moves while pointer lock is active.
function onMouseLook(e) {
  if (document.pointerLockElement !== canvas) return; // mouse not captured

  // movementX/Y = how many pixels the mouse moved since the last event.
  player.angle += e.movementX * MOUSE_SENSITIVITY; // turn left/right
  player.pitch -= e.movementY * 0.0015; // look up/down

  // Clamp the pitch so you can't flip your head upside down.
  player.pitch = Math.max(-0.4, Math.min(0.4, player.pitch));
}

function requestMouseControl(event) {
  if (!animationId || !canvas || touchInput?.isTouch() || event?.pointerType === "touch") return;
  canvas.focus();
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
    try { canvas.requestPointerLock()?.catch?.(() => {}); } catch {}
  }
}

// Set up pointer lock: clicking the game captures the mouse; Esc releases it.
function setupPointerLock() {
  const hint = document.getElementById("lock-hint");
  const gameScreen = document.getElementById("game-screen");
  canvas.addEventListener("click", requestMouseControl);
  touchInput = VirsligaTouch.createTouchControls({
    canvas, screen: gameScreen,
    joystick: document.getElementById("touch-joystick"),
    knob: document.getElementById("touch-knob"),
    sprint: document.getElementById("touch-sprint"),
    active: () => animationId !== null && !paused,
    onLook: (dx,dy) => {
      player.angle += dx * 0.006;
      player.pitch = Math.max(-0.4, Math.min(0.4, player.pitch - dy * 0.003));
    },
    onChange: () => { if (animationId !== null) updateHud(); },
  });
  window.addEventListener("blur", resetInput);
  document.addEventListener("visibilitychange", resetInput);

  // Show the "click to look around" hint whenever the mouse is NOT captured.
  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    hint.classList.toggle("hidden", locked || touchInput?.isTouch());
    if (!locked && !touchInput?.isTouch()) resetInput();
  });

  document.addEventListener("pointerlockerror", () => {
    if (!touchInput?.isTouch()) hint.classList.remove("hidden");
  });

  document.addEventListener("mousemove", onMouseLook);
}

/* =====================================================================
   PART 8 — MOVEMENT, PHYSICS AND COLLISIONS
   ===================================================================== */

// Is the player allowed to stand at position (x, z)?
// We check the four corners of the player's little "bubble" against the map.
function isBlocked(x, z) {
  for (const cx of [
    Math.floor(x - PLAYER_RADIUS),
    Math.floor(x + PLAYER_RADIUS),
  ]) {
    for (const cz of [
      Math.floor(z - PLAYER_RADIUS),
      Math.floor(z + PLAYER_RADIUS),
    ]) {
      const ch = cellAt(cx, cz);
      if (ch === "#") return true; // solid wall
      if (ch === "E" && !doorIsOpen()) return true; // locked door
    }
  }
  // Barriers slide around, so they get their own check (a box, not a map square).
  for (const b of barriers) {
    if (
      Math.abs(x - b.x) < 0.45 + PLAYER_RADIUS &&
      Math.abs(z - b.z) < 0.45 + PLAYER_RADIUS
    ) {
      return true;
    }
  }
  return false;
}

// Handle walking relative to where you're looking.
function movePlayer() {
  // --- 1. Which way is the player trying to go? ---
  // f = forward/back (-1, 0, or 1), s = strafe right/left.
  const touch = touchInput?.read() || {forward: 0, strafe: 0, sprint: false};
  let f = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0) + touch.forward;
  let s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + touch.strafe;
  const length = Math.hypot(f,s);
  if (length > 1) { f /= length; s /= length; }

  // "Forward" means "the way you are facing". We turn the facing angle
  // into world steps with sin/cos (school trigonometry doing real work!).
  const dirX = Math.sin(player.angle);
  const dirZ = -Math.cos(player.angle);
  const rightX = Math.cos(player.angle);
  const rightZ = Math.sin(player.angle);

  const isMoving = f !== 0 || s !== 0;
  const speed = MOVE_SPEED * ((keys.sprint || touch.sprint) && isMoving ? SPRINT_MULTIPLIER : 1);
  let dx = (f * dirX + s * rightX) * speed;
  let dz = (f * dirZ + s * rightZ) * speed;

  // The keyboard and analog joystick vector is already clamped above.

  // Move one axis at a time and skip the move if it bumps a wall. Doing X
  // and Z separately lets the player slide smoothly along walls.
  if (!isBlocked(player.x + dx, player.z)) player.x += dx;
  if (!isBlocked(player.x, player.z + dz)) player.z += dz;

  // --- 2. Check if we touched coins or reached the open door. ---
  checkCoins();
  checkExit();
}

// Slide the moving barriers back and forth using a gentle sine wave.
function moveBarriers() {
  for (const b of barriers) {
    b.phase += b.speed;
    // Math.sin swings smoothly between -1 and 1, giving a nice back-and-forth.
    b.x = b.baseX + Math.sin(b.phase) * b.range;
  }
}

// If the player touches a coin, collect it.
function checkCoins() {
  for (let i = coins.length - 1; i >= 0; i--) {
    const dx = player.x - coins[i].x;
    const dz = player.z - coins[i].z;
    if (Math.sqrt(dx * dx + dz * dz) < 0.4) {
      coins.splice(i, 1); // remove the coin from the world
      playBallSound();
      updateHud();
      if (doorIsOpen()) {
        showMessage("Gate open! Sprint to the green exit.");
        clearTimeout(gateHintTimer);
        gateHintTimer = setTimeout(() => {
          if (!paused) hideMessage();
        }, 1200);
      }
      // (When the LAST coin goes, doorIsOpen() becomes true — the door
      //  turns green on screen and starts letting the player through.)
    }
  }
}

// If the door is open and the player steps into its square: next level!
function checkExit() {
  if (!doorIsOpen()) return;
  if (
    Math.floor(player.x) === exitCell.col &&
    Math.floor(player.z) === exitCell.row
  ) {
    nextLevel();
  }
}

/* =====================================================================
   PART 9 — DRAWING THE 3D VIEW (the raycaster)
   For each of the W columns of the screen we shoot one ray into the maze
   and measure the distance to the wall it hits. Near wall = tall column,
   far wall = short column. That's the whole 3D illusion!
   ===================================================================== */

function render() {
  const club = activeClub();
  // Where the ground meets the sky. Looking up/down moves this line.
  const horizon = H * (0.5 + player.pitch);
  // Eye height: half a wall up, like a steady first-person camera.
  const eye = 0.5;

  // --- Sky above the horizon, floor below it. ---
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, W, Math.max(0, horizon));
  ctx.fillStyle = floorGradient;
  ctx.fillRect(0, Math.max(0, horizon), W, H);

  // The camera's facing direction and its "plane" (how wide it sees).
  const dirX = Math.sin(player.angle);
  const dirZ = -Math.cos(player.angle);
  // Use the same focal length for horizontal rays, walls and sprites.
  // Limit portrait zoom so the player can still see the corridor.
  const focal = Math.min(W * 1.1, Math.max(H, W / (2 * FOV)));
  const planeScale = W / (2 * focal);
  const planeX = Math.cos(player.angle) * planeScale;
  const planeZ = Math.sin(player.angle) * planeScale;

  const shadedWall = shadeColor(club.wall, -24);
  // ---- Shoot one ray per screen column. ----
  for (let x = 0; x < W; x++) {
    // cameraX goes from -1 (left edge of the screen) to +1 (right edge).
    const cameraX = (2 * x) / W - 1;
    const rayX = dirX + planeX * cameraX;
    const rayZ = dirZ + planeZ * cameraX;

    // Which maze square are we standing in?
    let mapX = Math.floor(player.x);
    let mapZ = Math.floor(player.z);

    // DDA setup (DDA = a classic, fast way to visit every grid square a
    // line passes through — like tracing your finger across graph paper).
    const deltaX = Math.abs(1 / rayX); // Infinity is fine if rayX is 0
    const deltaZ = Math.abs(1 / rayZ);
    const stepX = rayX < 0 ? -1 : 1;
    const stepZ = rayZ < 0 ? -1 : 1;
    let sideDistX =
      rayX < 0 ? (player.x - mapX) * deltaX : (mapX + 1 - player.x) * deltaX;
    let sideDistZ =
      rayZ < 0 ? (player.z - mapZ) * deltaZ : (mapZ + 1 - player.z) * deltaZ;

    let side = 0; // 0 = the ray hit a north/south wall face, 1 = east/west
    let hitChar = "#"; // what the ray finally hit ('#' wall or 'E' door)
    const hurdleDists = []; // hurdles the ray passed THROUGH (we see over them)

    // Walk square by square until we hit something solid.
    for (;;) {
      if (sideDistX < sideDistZ) {
        sideDistX += deltaX;
        mapX += stepX;
        side = 0;
      } else {
        sideDistZ += deltaZ;
        mapZ += stepZ;
        side = 1;
      }
      const ch = cellAt(mapX, mapZ);
      if (ch === "#" || ch === "E") {
        hitChar = ch;
        break; // walls and the door stop the ray
      }
      if (ch === "P") {
        // A hurdle: remember how far away it is, but keep going —
        // it's low, so the maze is visible continuing behind it.
        const d =
          side === 0
            ? (mapX - player.x + (1 - stepX) / 2) / rayX
            : (mapZ - player.z + (1 - stepZ) / 2) / rayZ;
        hurdleDists.push(d);
      }
    }

    // Perpendicular distance (not straight-line!) — this classic trick
    // prevents the "fish-eye lens" bending you'd get otherwise.
    const dist =
      side === 0
        ? (mapX - player.x + (1 - stepX) / 2) / rayX
        : (mapZ - player.z + (1 - stepZ) / 2) / rayZ;
    zBuffer[x] = dist; // sprites behind this wall must not be drawn here

    // Project the wall slice onto the screen: divide by distance —
    // twice as far away = half as tall. That's perspective!
    const bottom = horizon + (eye * focal) / dist; // wall base (height 0)
    const top = horizon + ((eye - 1) * focal) / dist; // wall top (height 1)

    // Pick the wall color. Faces pointing different ways get different
    // shades — that's what makes corners visible and the world look solid.
    /*
      WALL IMAGES (for later):
      To show a picture on the walls instead of a flat color, load an image
      once at startup:   const wallImg = new Image(); wallImg.src = 'wall.png';
      Then here, instead of fillRect, work out where on the wall this ray
      landed (0..1 across the square) and stamp a 1-pixel-wide strip of it:

        const wallX = side === 0 ? player.z + dist * rayZ : player.x + dist * rayX;
        const texX = Math.floor((wallX - Math.floor(wallX)) * wallImg.width);
        ctx.drawImage(wallImg, texX, 0, 1, wallImg.height, x, top, 1, bottom - top);
    */
    if (hitChar === "E") {
      // The exit gate: red while locked, green once all balls are collected.
      ctx.fillStyle = doorIsOpen()
        ? side === 0
          ? "#51cf66"
          : "#3eb85a"
        : side === 0
          ? "#b3262d"
          : "#8f1f25";
    } else {
      ctx.fillStyle = side === 0 ? club.wall : shadedWall;
    }
    ctx.fillRect(x, top, 1, bottom - top);

    // Stadium boards with a club stripe and a dark base at pitch level.
    if (hitChar !== "E") {
      const height = bottom - top;
      ctx.fillStyle = club.secondary;
      ctx.fillRect(x, top + height * .21, 1, height * .035);
      ctx.fillStyle = "rgba(0,0,0,.24)";
      ctx.fillRect(x, bottom - height * .09, 1, height * .09);
    }

    // Draw the hurdles this ray passed through — farthest first, so the
    // nearer ones paint over them correctly.
    for (let i = hurdleDists.length - 1; i >= 0; i--) {
      const hd = hurdleDists[i];
      const hBottom = horizon + (eye * focal) / hd;
      const hTop = horizon + ((eye - HURDLE_HEIGHT) * focal) / hd;
      ctx.fillStyle = "#f0c24d"; // training hurdle
      ctx.fillRect(x, hTop, 1, hBottom - hTop);
      if (hd < zBuffer[x]) zBuffer[x] = hd; // hurdles hide sprites behind them too
    }
  }

  drawSprites(horizon, focal, eye, dirX, dirZ, planeX, planeZ);
  drawMinimap();
  drawPlayerViewOverlay();
}

function drawPlayerViewOverlay() {
  const touchMove = touchInput?.read();
  const bob = Math.sin(Date.now() / 130) * (keys.forward || keys.back || keys.left || keys.right || touchMove?.forward || touchMove?.strafe ? 5 : 1.5);
  const baseY = H - 74 + bob;
  const sleeveY = H - 92 + bob;

  ctx.save();

  // Soft shadow keeps the first-person kit separate from the pitch.
  const shadow = ctx.createRadialGradient(W / 2, H - 34, 20, W / 2, H - 30, 180);
  shadow.addColorStop(0, "rgba(0, 0, 0, 0.42)");
  shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(W / 2 - 190, H - 120, 380, 120);

  // Left and right sleeves use the club selected in the main menu.
  ctx.fillStyle = PLAYER_CLUB.primary;
  ctx.strokeStyle = PLAYER_CLUB.secondary;
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.moveTo(W / 2 - 160, H);
  ctx.quadraticCurveTo(W / 2 - 128, sleeveY, W / 2 - 72, baseY);
  ctx.lineTo(W / 2 - 32, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(W / 2 + 160, H);
  ctx.quadraticCurveTo(W / 2 + 128, sleeveY, W / 2 + 72, baseY);
  ctx.lineTo(W / 2 + 32, H);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark cuffs on the sleeves.
  ctx.fillStyle = PLAYER_CLUB.secondary;
  ctx.fillRect(W / 2 - 102, baseY + 10, 38, 9);
  ctx.fillRect(W / 2 + 64, baseY + 10, 38, 9);
  ctx.fillStyle = PLAYER_CLUB.accent;
  ctx.fillRect(W / 2 - 122, H - 28, 84, 6);
  ctx.fillRect(W / 2 + 38, H - 28, 84, 6);

  ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
  ctx.fillRect(W / 2 - 58, H - 42, 116, 24);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
  ctx.lineWidth = 1;
  ctx.strokeRect(W / 2 - 58, H - 42, 116, 24);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 10px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(PLAYER_CLUB.name.toUpperCase(), W / 2, H - 30);

  ctx.restore();
}

// Draw the coins, ghosts and barriers as "billboards": flat pictures that
// always face the camera, scaled by distance (far away = small).
function drawSprites(horizon, focal, eye, dirX, dirZ, planeX, planeZ) {
  // Gather everything into one list, each with its picture and size.
  const sprites = [];
  for (const c of coins) {
    sprites.push({
      x: c.x,
      z: c.z,
      w: 0.4,
      h: 0.4,
      art: coinArt,
      elevation: 0.3 + Math.sin(c.phase) * 0.08, // floats above the floor
    });
  }
  for (const g of ghosts) {
    sprites.push({ x: g.x, z: g.z, w: 0.7, h: 0.85, art: g.art, elevation: 0 });
  }
  for (const b of barriers) {
    sprites.push({
      x: b.x,
      z: b.z,
      w: 0.95,
      h: 1.0,
      art: barrierArt,
      elevation: 0,
    });
  }

  // This bit of math converts a world position into "camera space":
  // tY = how far IN FRONT of the camera, tX = how far to the SIDE.
  const invDet = 1 / (planeX * dirZ - dirX * planeZ);
  for (const s of sprites) {
    const relX = s.x - player.x;
    const relZ = s.z - player.z;
    s.tX = invDet * (dirZ * relX - dirX * relZ);
    s.tY = invDet * (-planeZ * relX + planeX * relZ);
  }

  // Sort far-to-near, so near sprites are painted over far ones.
  sprites.sort((a, b) => b.tY - a.tY);

  for (const s of sprites) {
    if (s.tY <= 0.05) continue; // behind the camera — invisible

    // Where on screen, and how big? Everything divides by tY (distance).
    const screenX = (W / 2) * (1 + s.tX / s.tY);
    const spriteH = (s.h * focal) / s.tY;
    const spriteW = (s.w * focal) / s.tY;
    const bottomY = horizon + ((eye - s.elevation) * focal) / s.tY;
    const topY = bottomY - spriteH;

    const startX = Math.floor(screenX - spriteW / 2);
    const endX = Math.ceil(screenX + spriteW / 2);

    // Draw the picture one 1-pixel column at a time, skipping columns
    // where a wall is CLOSER than the sprite (so walls hide sprites).
    for (let sx = Math.max(0, startX); sx < Math.min(W, endX); sx++) {
      if (s.tY >= zBuffer[sx]) continue; // a wall is in front here
      const texX = Math.floor(((sx - startX) / (endX - startX)) * 64);
      ctx.drawImage(s.art, texX, 0, 1, 64, sx, topY, 1, spriteH);
    }
  }
}

// A little map in the corner so young players don't get lost.
// It shows the walls, the coins, the door, the ghosts, and you.
function drawMinimap() {
  minimap.update(coins,ghosts,player,doorIsOpen());
}

/* =====================================================================
   PART 10 — THE GAME LOOP
   Runs about 60 times per second. Each run = one "frame":
   move everything, then draw the whole picture again.
   ===================================================================== */

function gameLoop(timestamp) {
  animationId = requestAnimationFrame(gameLoop);
  clock.advance(timestamp, () => {
    if (paused) return false;
    movePlayer();
    if (paused) return false;
    moveBarriers();
    updateGhosts();
    for (const c of coins) c.phase += 0.06;
    return !paused;
  });
  render();
}

/* =====================================================================
   PART 11 — LEVEL FLOW (start, next, win)
   Real-world idea: like unlocking new stages in a game.
   ===================================================================== */

// Load a level by number and refresh the on-screen info.
function loadLevel(index) {
  buildLevel(index);
  updateHud();
  playKickoffSound();
}

// Advance to the next level, or show the win screen if there are no more.
function nextLevel() {
  if (runMode === "away") {
    paused = true;
    resetInput();clearTimers();stopSounds();
    document.exitPointerLock?.();
    seasonMap.complete(currentLevel);
    updateLeagueTable();
    if(seasonMap.finished()) {
      playFinalWhistleSound();
      showMessage("Away Days complete! All four stadiums won.");
    } else {
      playLatvianLevelShout();
      showMessage(LATVIA_MAP.stops[currentLevel].city+" cleared! Next destination unlocked.");
    }
    transitionTimer=setTimeout(returnToMenu,1800);
    return;
  }
  paused = true; // freeze while the message shows
  resetInput();
  clearTimers();
  currentLevel++;

  if (currentLevel >= CLASSIC_LEVEL_COUNT) {
    // The player beat the final level. Congratulate and return to menu.
    document.exitPointerLock?.();
    stopSounds();
    playFinalWhistleSound();
    showMessage("You won the Virsliga Maze 3D season!");
    transitionTimer = setTimeout(() => {
      hideMessage();
      stopGame();
      showScreen("main");
      currentLevel = 0;
    }, 2500);
    return;
  }

  playLatvianLevelShout();
  showMessage(`${CLUBS[currentLevel - 1].name} cleared! Next stadium.`);
  transitionTimer = setTimeout(() => {
    hideMessage();
    loadLevel(currentLevel);
    clock.reset();
    paused = false;
  }, 1500);
}

/* =====================================================================
   PART 12 — HUD AND MESSAGES (the text on top of the game)
   ===================================================================== */

function updateHud() {
  const difficultyLabel = DIFFICULTIES[selectedDifficulty].label;
  document.getElementById("difficulty-cycle").textContent = `Difficulty: ${difficultyLabel}`;
  document.getElementById("hud-level").textContent = currentLevel + 1; // humans count from 1
  document.getElementById("hud-player-club").textContent = PLAYER_CLUB.name;
  document.getElementById("hud-club").textContent = activeClub().name;
  document.getElementById("hud-coins").textContent = coinsTotal - coins.length;
  document.getElementById("hud-total").textContent = coinsTotal;
  document.getElementById("hud-gate").textContent =
    mapGrid && doorIsOpen() ? "Open" : "Locked";
  document.getElementById("hud-difficulty").textContent = difficultyLabel;
  document.getElementById("hud-pace").textContent = (keys.sprint || touchInput?.read().sprint) ? "Sprint" : "Run";
  updateLeagueTable();
}

function updateLeagueTable() {
  const title=document.querySelector(".table-title");
  if(runMode==="away"){
    title.textContent="Away Days";
    const rows=[
      {rank:"⚑", club:PLAYER_CLUB.name, note:seasonMap.points()+" pts"},
      {rank:"✓", club:"Stadiums", note:seasonMap.progress()+"/"+LATVIA_MAP.stops.length},
      {rank:"→", club:LATVIA_MAP.stops[currentLevel]?.city||"Latvia",note:"Match"},
    ];
    rows.forEach((row,i)=>{
      document.getElementById("table-rank-"+i).textContent=row.rank;
      document.getElementById("table-club-"+i).textContent=row.club;
      document.getElementById("table-note-"+i).textContent=row.note;
      const element=document.getElementById("table-row-"+i);
      element.classList.toggle("leader",i===0);element.classList.toggle("player-club",i===0);
    });
    return;
  }
  title.textContent="Live Table";
  const playerProgress = [
    { rank: 6, note: "climbing" },
    { rank: 3, note: "up to 3rd" },
    { rank: 1, note: "new leader" },
  ][Math.min(currentLevel, 2)];
  const rivals = CLUBS.filter((club) => club.name !== PLAYER_CLUB.name);
  const rows = [
    { rank: playerProgress.rank, club: PLAYER_CLUB.name, note: playerProgress.note, player: true },
    {
      rank: playerProgress.rank === 1 ? 2 : 1,
      club: rivals[0].name,
      note: playerProgress.rank === 1 ? "chasing" : "leader",
      player: false,
    },
    {
      rank: playerProgress.rank <= 3 ? 4 : 2,
      club: rivals[1].name,
      note: playerProgress.rank <= 3 ? "dropping" : "chasing",
      player: false,
    },
  ].sort((a, b) => a.rank - b.rank);

  rows.forEach((row, index) => {
    document.getElementById(`table-rank-${index}`).textContent = row.rank;
    document.getElementById(`table-club-${index}`).textContent = row.club;
    document.getElementById(`table-note-${index}`).textContent = row.note;
    const rowElement = document.getElementById(`table-row-${index}`);
    rowElement.classList.toggle("leader", row.rank === 1);
    rowElement.classList.toggle("player-club", row.player);
  });
}

function showMessage(text) {
  document.getElementById("message-text").textContent = text;
  document.getElementById("game-message").classList.remove("hidden");
}
function hideMessage() {
  document.getElementById("game-message").classList.add("hidden");
}

/* =====================================================================
   PART 13 — START / STOP THE WHOLE GAME
   ===================================================================== */

function startGame(mode="classic",index=0) {
  runMode = mode;
  currentLevel = index;
  paused = false;
  clearTimers();
  resetInput();
  setPlayerClub(clubSelect.value);

  // Prepare the drawing board and the sprite art the first time only.
  if (!canvas) {
    setupCanvas();
    makeSpriteArt();
    setupPointerLock();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  loadLevel(currentLevel);

  // Show the "click to look around" hint until the player clicks.
  touchInput?.refreshMode();

  if (animationId === null) animationId = requestAnimationFrame(gameLoop);
}

function stopGame() {
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
  clearTimers();
  resetInput();
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("keyup", onKeyUp);
  document.exitPointerLock?.(); // give the mouse back to the menus
  hideMessage();
  stopSounds();
}
