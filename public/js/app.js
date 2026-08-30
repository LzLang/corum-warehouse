// public/js/app.js
// This script handles the client-side logic for searching and displaying protein complexes
const state = {
  quickSearch: "",
  page: 1,
  limit: 12,
  sortBy: "complex_name",
  sortOrder: "asc",
};

// Select DOM elements for quick search input, search button, results grid, and results metadata
const el = {
  quickSearch: document.getElementById("quickSearch"),
  searchBtn: document.getElementById("searchBtn"),
  resultsGrid: document.getElementById("resultsGrid"),
  resultsMeta: document.getElementById("resultsMeta"),
  pagination: document.getElementById("pagination"),
  sortBy: document.getElementById("sortBy"),
  sortOrder: document.getElementById("sortOrder"),
};
// Select DOM elements for the detail overlay, backdrop, close button, and content area
const el2 = {
  overlay: document.getElementById("detailOverlay"),
  overlayBackdrop: document.getElementById("overlayBackdrop"),
  overlayClose: document.getElementById("overlayClose"),
  detailContent: document.getElementById("detailContent"),
};
const el3 = { 
    advancedToggle: document.getElementById("advancedToggle"),
    advancedInput: document.getElementById("advancedInput")
};
el3.advancedToggle.addEventListener("click", () => { el3.advancedInput.hidden = !el3.advancedInput.hidden; });

// Function to run a search for complexes based on the current state (quick search term, page, and limit)
async function runSearch() {
  const quickFilter = state.quickSearch?.trim();
  const advancedFilter = el3.advancedInput.value.trim();
  const clauses = [];

  if (quickFilter) {
    clauses.push(`complex_name~'${quickFilter.replace(/'/g, "\\'")}'`);
  }
  if (advancedFilter) {
    clauses.push(advancedFilter.replace(/'/g, "\\'"));
  }

  const result = await API.searchComplexes({
    simpleParams: undefined,
    filter: clauses.length ? clauses.join(" AND ") : undefined,
    page: state.page,
    limit: state.limit,
    sortBy: state.sortBy,
    sortOrder: state.sortOrder,
  });
  renderResults(result);
}

// Function to open the detail overlay for a specific complex by its ID
async function openComplexDetail(id) {
  el2.overlay.hidden = false;
  const c = await API.getComplex(id);
  el2.detailContent.innerHTML = `
    <h2>${c.complex_name}</h2>
    <p>${c.subunits.length} Subunits</p>
    <div id="diagramSlot"></div>
  `;
  // Render the complex diagram in the detail overlay using the subunits of the complex
  document.getElementById("diagramSlot").innerHTML = renderComplexDiagram(c.subunits);
  // Add click event listeners to each protein node in the diagram to open the protein detail overlay
  document.querySelectorAll(".diagram-node").forEach((node) => {
    node.addEventListener("click", () => openProteinDetail(node.dataset.uniprot));
  });
}
// Add event listeners to close the overlay when the close button or backdrop is clicked
el2.overlayClose.addEventListener("click", () => (el2.overlay.hidden = true));
el2.overlayBackdrop.addEventListener("click", () => (el2.overlay.hidden = true));


// Function to open the detail overlay for a specific protein by its UniProt ID
async function openProteinDetail(uniprotId) {
  const p = await API.getProtein(uniprotId);
  el2.detailContent.innerHTML = `
    <h2>${p.gene_name || p.uniprot_id}</h2>
    <p>Occurs in ${p.complexes.length} complex(s)</p>
    <ul>${p.complexes.map((c) => `<li data-complex="${c.complex_id}">${c.complex_name}</li>`).join("")}</ul>
  `;
  el2.detailContent.querySelectorAll("[data-complex]").forEach((li) => {
    li.addEventListener("click", () => openComplexDetail(li.dataset.complex));
  });
}

// Function to render the subunit distribution and top reused proteins charts using Chart.js
async function renderPlots() {
  const [dist, top] = await Promise.all([API.subunitDistribution(), API.topReusedProteins(10)]);
  new Chart(document.getElementById("sizeChart"), {
    type: "bar",
    data: { labels: dist.data.map((d) => d.subunit_count), datasets: [{ data: dist.data.map((d) => d.complex_count) }] },
  });
  new Chart(document.getElementById("reuseChart"), {
    type: "bar",
    data: { labels: top.data.map((d) => d.gene_name), datasets: [{ data: top.data.map((d) => d.complex_count) }] },
  });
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
    .map((c) => `<div class="card" data-id="${c.complex_id}">${c.complex_name}</div>`)
    .join("");
  el.resultsGrid.querySelectorAll("[data-id]").forEach((card) => {
    card.addEventListener("click", () => openComplexDetail(card.dataset.id));
  });
  renderPagination({ ...pagination, totalPages: Math.ceil(pagination.total / pagination.limit) });
}

// Add an event listener to the search button to trigger a new search when clicked, resetting the page to 1
el.searchBtn.addEventListener("click", () => {
  state.quickSearch = el.quickSearch.value;
  state.page = 1;
  runSearch();
});

el.sortBy.addEventListener("change", () => {
  state.sortBy = el.sortBy.value;
  state.page = 1;
  runSearch();
});

el.sortOrder.addEventListener("change", () => {
  state.sortOrder = el.sortOrder.value;
  state.page = 1;
  runSearch();
});

runSearch();
renderPlots();