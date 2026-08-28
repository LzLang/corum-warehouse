// public/js/app.js
// This script handles the client-side logic for searching and displaying protein complexes
const state = { quickSearch: "", page: 1, limit: 12 };

// Select DOM elements for quick search input, search button, results grid, and results metadata
const el = {
  quickSearch: document.getElementById("quickSearch"),
  searchBtn: document.getElementById("searchBtn"),
  resultsGrid: document.getElementById("resultsGrid"),
  resultsMeta: document.getElementById("resultsMeta"),
  pagination: document.getElementById("pagination"),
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

// Function to render pagination controls based on the current page and total pages
// page: the current page number
// totalPages: the total number of pages available
function renderPagination({ page, totalPages }) {
  el.pagination.innerHTML = `
    <button id="prevPage" ${page <= 1 ? "disabled" : ""}>&larr;</button>
    <span>Page ${page} / ${totalPages}</span>
    <button id="nextPage" ${page >= totalPages ? "disabled" : ""}>&rarr;</button>
  `;
  document.getElementById("prevPage")?.addEventListener("click", () => { state.page--; runSearch(); });
  document.getElementById("nextPage")?.addEventListener("click", () => { state.page++; runSearch(); });
}

// Function to render the search results in the results grid and update the results metadata
// data: an array of complex objects to display
// pagination: an object containing pagination information (current page, total pages, total results)
// result: an object containing the search results and pagination information
function renderResults({ data, pagination }) {
  el.resultsMeta.textContent = `${pagination.total} results`;
  el.resultsGrid.innerHTML = data
    .map((c) => `<div class="card">${c.complex_name}</div>`)
    .join("");
  renderPagination({ ...pagination, totalPages: Math.ceil(pagination.total / pagination.limit) });
}

// Add an event listener to the search button to trigger a new search when clicked, resetting the page to 1
el.searchBtn.addEventListener("click", () => {
  state.quickSearch = el.quickSearch.value;
  state.page = 1;
  runSearch();
});

runSearch();
