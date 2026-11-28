(function () {
  const searchInput = document.getElementById("catalog-search");
  const resultCount = document.getElementById("result-count");
  const emptyState = document.getElementById("empty-state");
  const filterButtons = Array.from(document.querySelectorAll(".filter-button"));
  const cards = Array.from(document.querySelectorAll(".resource-card"));
  const sections = Array.from(document.querySelectorAll(".catalog-section"));

  if (!searchInput || cards.length === 0) return;

  let activeFilter = "all";

  function applyFilters() {
    const query = searchInput.value.trim().toLowerCase();
    let visible = 0;

    for (const card of cards) {
      const matchesCategory = activeFilter === "all" || card.dataset.category === activeFilter;
      const matchesSearch = !query || (card.dataset.search || "").includes(query);
      const show = matchesCategory && matchesSearch;
      card.hidden = !show;
      if (show) visible += 1;
    }

    for (const section of sections) {
      section.hidden = !section.querySelector(".resource-card:not([hidden])");
    }

    if (resultCount) {
      resultCount.textContent = `Showing ${visible} of ${cards.length} resources.`;
    }
    if (emptyState) {
      emptyState.hidden = visible !== 0;
    }
  }

  searchInput.addEventListener("input", applyFilters);

  for (const button of filterButtons) {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter || "all";
      for (const other of filterButtons) {
        other.classList.toggle("is-active", other === button);
        other.setAttribute("aria-pressed", other === button ? "true" : "false");
      }
      applyFilters();
    });
  }

  applyFilters();
})();
