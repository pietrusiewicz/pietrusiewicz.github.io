(() => {
  const search = document.querySelector("#game-search");
  const cards = [...document.querySelectorAll(".card[data-category]")];
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const count = document.querySelector("#game-count");
  const empty = document.querySelector("#no-games");
  const feature = document.querySelector("#featured");
  let category = "all";
  function refresh() {
    const query = search.value.trim().toLocaleLowerCase("pl");
    let visible = 0;
    for (const card of cards) {
      card.hidden = !((category === "all" || card.dataset.category === category) && card.dataset.title.toLocaleLowerCase("pl").includes(query));
      if (!card.hidden) visible++;
    }
    count.textContent = visible === 1 ? "1 gra" : visible + (visible >= 2 && visible <= 4 ? " gry" : " gier");
    empty.hidden = visible !== 0;
    feature.hidden = category !== "all" || query.length > 0;
  }
  for (const button of buttons) button.addEventListener("click", () => {
    category = button.dataset.filter;
    for (const item of buttons) {
      const active = item === button;
      item.classList.toggle("selected", active);
      item.setAttribute("aria-pressed", String(active));
    }
    refresh();
  });
  search.addEventListener("input", refresh);
  refresh();
})();