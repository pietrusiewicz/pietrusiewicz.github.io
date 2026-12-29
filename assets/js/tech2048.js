/* Tech 2048 — independent, local game using the portfolio's icons. */
(function () {
  "use strict";
  const directions = {
    left: (row, step) => row * 4 + step,
    right: (row, step) => row * 4 + 3 - step,
    up: (row, step) => step * 4 + row,
    down: (row, step) => (3 - step) * 4 + row
  };

  function slide(board, direction) {
    const index = directions[direction];
    if (!index) throw new Error("Unknown direction");
    const result = Array(16).fill(0);
    let points = 0;
    for (let row = 0; row < 4; row++) {
      const tiles = Array.from({length: 4}, (_, step) => board[index(row, step)]).filter(Boolean);
      const packed = [];
      for (let n = 0; n < tiles.length; n++) {
        if (tiles[n] === tiles[n + 1]) {
          const merged = tiles[n] * 2;
          packed.push(merged);
          points += merged;
          n++;
        } else packed.push(tiles[n]);
      }
      packed.forEach((value, step) => { result[index(row, step)] = value; });
    }
    return {board: result, points, changed: result.some((value, i) => value !== board[i])};
  }

  function canMove(board) {
    if (board.includes(0)) return true;
    return Object.keys(directions).some(direction => slide(board, direction).changed);
  }

  function addTile(board, rng = Math.random) {
    const empty = board.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    if (!empty.length) return [...board];
    const next = [...board];
    next[empty[Math.floor(rng() * empty.length)]] = rng() < .9 ? 2 : 4;
    return next;
  }

  if (typeof module !== "undefined" && module.exports) module.exports = {slide, canMove, addTile};
  if (typeof document === "undefined") return;
  const panel = document.querySelector("#tech2048");
  const icons = document.querySelector(".techs");
  const technologyName = document.querySelector(".tech-heading output");
  const opener = document.querySelector("[data-game-open]");
  if (!panel || !opener || !icons) return;
  const $ = selector => panel.querySelector(selector);
  const grid = $("[data-game-board]");
  const scoreLabel = $("[data-game-score]");
  const bestLabel = $("[data-game-best]");
  const statusLabel = $("[data-game-status]");
  const iconSources = new Map(Array.from(document.querySelectorAll(".tech button")).map(button => [
    button.querySelector(".name")?.textContent.trim(), button.querySelector("svg")
  ]));
  const names = ["Linux","Bash","Git","Python","nginx","Zabbix","systemd","Ansible","SELinux","Podman","Oracle Cloud","Oracle Linux","Windows","Django","Node.js","TLS / Let's Encrypt"];
  let board = null, score = 0, best = 0, won = false, touchStart = null;
  try { best = Math.max(0, Number(localStorage.getItem("kp-tech2048-best")) || 0); } catch {}

  function nameFor(value) {
    return names[Math.min(names.length - 1, Math.max(0, Math.log2(value) - 1))];
  }

  function render(previous = []) {
    const fragment = document.createDocumentFragment();
    board.forEach((value, i) => {
      const tile = document.createElement("div");
      tile.className = "game-tile";
      tile.dataset.value = String(value);
      tile.setAttribute("role", "img");
      tile.setAttribute("aria-label", value ? value + " " + nameFor(value) : "Puste pole");
      if (value) {
        const level = Math.log2(value);
        tile.dataset.level = Math.min(12, level);
        if (value !== previous[i]) tile.classList.add("pop");
        const label = nameFor(value);
        const source = iconSources.get(label);
        if (source) {
          const icon = source.cloneNode(true);
          icon.setAttribute("aria-hidden", "true");
          icon.setAttribute("focusable", "false");
          tile.append(icon);
        }
        const number = document.createElement("strong");
        number.textContent = value;
        const name = document.createElement("small");
        name.textContent = label;
        tile.append(number, name);
      }
      fragment.append(tile);
    });
    grid.replaceChildren(fragment);
    scoreLabel.textContent = score;
    if (score > best) {
      best = score;
      try { localStorage.setItem("kp-tech2048-best", String(best)); } catch {}
    }
    bestLabel.textContent = best;
  }

  function reset() {
    board = addTile(addTile(Array(16).fill(0)));
    score = 0;
    won = false;
    statusLabel.textContent = "Rozpocznij od dowolnego ruchu.";
    render();
  }

  function move(direction) {
    if (!board || !canMove(board)) return;
    const previous = board;
    const outcome = slide(previous, direction);
    if (!outcome.changed) return;
    score += outcome.points;
    board = addTile(outcome.board);
    render(previous);
    if (!won && board.some(v => v >= 2048)) {
      won = true;
      statusLabel.textContent = "2048! Brawo. Możesz grać dalej.";
    } else if (!canMove(board)) {
      statusLabel.textContent = "Koniec gry. Wynik: " + score + ".";
    } else {
      statusLabel.textContent = outcome.points ? "+" + outcome.points + " punktów" : "Połącz jednakowe kafelki.";
    }
  }

  function toggleGame(active) {
    panel.hidden = !active;
    icons.hidden = active;
    if (technologyName) technologyName.hidden = active;
    opener.setAttribute("aria-expanded", String(active));
    opener.setAttribute("aria-label", active ? "Wróć do technologii" : "Zagraj w Tech 2048");
    opener.textContent = active ? "← Technologie" : "2048 ▦";
    if (active) {
      if (!board) reset();
      grid.focus({preventScroll: true});
    } else {
      touchStart = null;
      opener.focus({preventScroll: true});
    }
  }
  opener.addEventListener("click", () => toggleGame(panel.hidden));
  $("[data-game-reset]").addEventListener("click", () => {
    reset(); grid.focus({preventScroll: true});
  });
  panel.querySelectorAll("[data-game-direction]").forEach(button => {
    button.addEventListener("click", () => move(button.dataset.gameDirection));
  });
  const keys = {ArrowLeft:"left", ArrowRight:"right", ArrowUp:"up", ArrowDown:"down", a:"left", d:"right", w:"up", s:"down"};
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); toggleGame(false); return; }
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const direction = keys[event.key] || keys[event.key.toLowerCase()];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    move(direction);
  });
  grid.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    touchStart = {x:event.clientX,y:event.clientY,id:event.pointerId};
    grid.setPointerCapture(event.pointerId);
  });
  grid.addEventListener("pointerup", event => {
    if (!touchStart || touchStart.id !== event.pointerId) return;
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  });
  grid.addEventListener("pointercancel", () => { touchStart = null; });
})();
