// public/js/app.js
// This script handles the client-side logic for searching and displaying protein complexes
const state = { quickSearch: "", page: 1, limit: 12 };

// Select DOM elements for quick search input, search button, results grid, and results metadata
const el = {
  quickSearch: document.getElementById("quickSearch"),
  searchBtn: document.getElementById("searchBtn"),
  resultsGrid: document.getElementById("resultsGrid"),
  resultsMeta: document.getElementById("resultsMeta"),
};

// Function to run a search for complexes based on the current state (quick search term, page, and limit)
async function runSearch() {
  const result = await API.searchComplexes({
    simpleParams: undefined,
    filter: state.quickSearch ? `complex_name~'${state.quickSearch.replace(/'/g, "\\'")}'` : undefined,
    page: state.page,
    limit: state.limit,
  });
  renderResults(result);
}

// Function to render the search results in the results grid and update the results metadata
function renderResults({ data, pagination }) {
  el.resultsMeta.textContent = `${pagination.total} Treffer`;
  el.resultsGrid.innerHTML = data
    .map((c) => `<div class="card">${c.complex_name}</div>`)
    .join("");
}

// Add an event listener to the search button to trigger a new search when clicked, resetting the page to 1
el.searchBtn.addEventListener("click", () => {
  state.quickSearch = el.quickSearch.value;
  state.page = 1;
  runSearch();
});

runSearch();
