// public/js/app.js
// This module implements the frontend logic for the CORUM warehouse web application, providing functionality
// for searching and displaying complexes and proteins, as well as rendering various statistics and visualizations.
// It defines a set of functions that handle user interactions, manage application state, and update the 
// DOM with search results and detail views.
// The application state is maintained in a `state` object, which tracks the current search mode (complex or protein),
// search query, pagination, and sorting options. The application uses the API client defined in `api.js` to
// communicate with the backend server and retrieve data.
// The application also includes functionality for rendering charts using Chart.js, displaying detail overlays
// for complexes and proteins, and managing navigation history within the overlay.

const state = {
  mode: "complex", // "complex" | "protein"
  quickSearch: "",
  page: 1,
  limit: 12,
  sortBy: "complex_name",
  sortOrder: "asc",
};

// Sorting options vary depending on the mode (Complex and Protein have
// different SORTABLE_FIELDS in their respective models).
const SORT_OPTIONS = {
  complex: [
    { value: "complex_name", label: "Name" },
    { value: "complex_id", label: "ID" },
  ],
  protein: [
    { value: "gene_name", label: "Gene name" },
    { value: "uniprot_id", label: "UniProt ID" },
    { value: "protein_name", label: "Protein name" },
  ],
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
  modeComplex: document.getElementById("modeComplex"),
  modeProtein: document.getElementById("modeProtein"),
};
// Select DOM elements for the detail overlay, backdrop, close button, and content area
const el2 = {
  overlay: document.getElementById("detailOverlay"),
  overlayBackdrop: document.getElementById("overlayBackdrop"),
  overlayClose: document.getElementById("overlayClose"),
  overlayBack: document.getElementById("overlayBack"),
  detailContent: document.getElementById("detailContent"),
};
// Select DOM elements for the advanced search toggle and input field
const el3 = { 
    advancedToggle: document.getElementById("advancedToggle"),
    advancedInput: document.getElementById("advancedInput")
};
// Add an event listener to the advanced search toggle button to show/hide the advanced search input field
el3.advancedToggle.addEventListener("click", () => { el3.advancedInput.hidden = !el3.advancedInput.hidden; });

// Small In-Memory-Navigation history
const overlayHistory = [];
let currentView = null; // { type: "complex"|"protein", id }

// Function to run a search for complexes based on the current state (quick search term, page, and limit)
async function runSearch() {
  const quickFilter = state.quickSearch?.trim();
  const advancedFilter = el3.advancedInput.value.trim();
  const clauses = [];

  const quickField = state.mode === "complex" ? "complex_name" : "gene_name";
  // If a quick search term is provided, add a filter clause for the appropriate field (complex_name or gene_name)
  if (quickFilter) {
    clauses.push(`${quickField}~'${quickFilter.replace(/'/g, "\\'")}'`);
  }
  if (advancedFilter) {
    clauses.push(advancedFilter.replace(/'/g, "\\'"));
  }

  // Determine the appropriate search function based on the current mode (complex or protein)
  const searchFn = state.mode === "complex" ? API.searchComplexes : API.searchProteins;
  const result = await searchFn({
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
// id: the ID of the complex to display
// options: an object with optional parameters (pushHistory: boolean) to control history behavior
// If pushHistory is true, the current view is pushed onto the history stack before navigating to 
// the new complex detail view
// The function fetches the complex details from the API and updates the overlay content with the retrieved data
async function openComplexDetail(id, { pushHistory = true } = {}) {
  // If pushHistory is true, push the current view onto the history stack before navigating to the new complex detail view
  if (pushHistory && currentView) overlayHistory.push(currentView);
  currentView = { type: "complex", id };
  updateBackButton();

  // Show the overlay and display a loading message while fetching the complex details from the API
  el2.overlay.hidden = false;
  el2.detailContent.innerHTML = `<p style="color:var(--text-faint)">Loading…</p>`;

  const c = await API.getComplex(id);

  // Generate HTML for GO-Terms and FunCat-Terms associated with the complex, creating links to external resources for GO-Terms
  const goTags = c.goTerms.map(g =>
    `<li><a href="https://amigo.geneontology.org/amigo/term/${g.go_id}" target="_blank" rel="noopener" title="${g.go_id}">${g.description || g.go_id}</a></li>`
  ).join("");
  const funcatTags = c.funcatTerms.map(f => `<li title="${f.funcat_id}">${f.description || f.funcat_id}</li>`).join("");

  // Update the overlay content with the complex details, including key data, comments, associated terms, and subunits
  el2.detailContent.innerHTML = `
    <div class="detail-id">Complex ID ${c.complex_id}</div>
    <h2>${c.complex_name}</h2>

    <div id="diagramSlot"></div>

    <div class="detail-section">
      <h4>Key data</h4>
      <p><strong>Organism:</strong> ${c.organism}</p>
      ${c.cell_line ? `<p><strong>Cell line:</strong> ${c.cell_line}</p>` : ""}
      <p>
        <strong>Method:</strong>
        <ul class="method-list">
          ${c.purification_method.split(";").map(m => `<li>${m}</li>`).join("")}
        </ul>
      </p>
      ${c.synonyms ? `<p><strong>Synonyms:</strong> ${c.synonyms}</p>` : ""}
      <p><strong>Publication:</strong>
        <a class="publication-link" href="https://pubmed.ncbi.nlm.nih.gov/${c.pubmed_id}" target="_blank" rel="noopener">PMID ${c.pubmed_id}</a>
        · <a class="publication-link" href="https://mips.helmholtz-muenchen.de/corum/?complex_id=${c.complex_id}" target="_blank" rel="noopener">Original CORUM entry</a></p>
    </div>

    ${c.complex_comment ? `<div class="detail-section"><h4>Description</h4><p>${c.complex_comment}</p></div>` : ""}

    ${c.disease_comment ? `
      <div class="detail-section disease-highlight">
        <h4>⚕ Disease comment</h4>
        <p>${c.disease_comment}</p>
      </div>` : ""}

    ${c.subunits_comment ? `<div class="detail-section"><h4>Subunits comment</h4><p>${c.subunits_comment}</p></div>` : ""}

    ${goTags ? `<div class="detail-section"><h4>GO-Terms</h4><ul class="tag-list">${goTags}</ul></div>` : ""}
    ${funcatTags ? `<div class="detail-section"><h4>FunCat-Terms</h4><ul class="tag-list">${funcatTags}</ul></div>` : ""}

    <div class="detail-section">
      <h4>All subunits (${c.subunits.length})</h4>
      <ul class="tag-list">
        ${c.subunits.map(s => `<li data-protein="${s.uniprot_id}">${s.gene_name || s.uniprot_id}</li>`).join("")}
      </ul>
    </div>
  `;

  // Render the complex diagram in the overlay and add click event listeners to the diagram nodes and subunit list items
  document.getElementById("diagramSlot").innerHTML = renderComplexDiagram(c.subunits);
  document.querySelectorAll(".diagram-node").forEach((node) => {
    node.addEventListener("click", () => openProteinDetail(node.dataset.uniprot));
  });
  document.querySelectorAll("#detailContent [data-protein]").forEach(li => {
    li.addEventListener("click", () => openProteinDetail(li.dataset.protein));
  });
}
// Add event listeners to close the overlay when the close button or backdrop is clicked
el2.overlayClose.addEventListener("click", () => {
  el2.overlay.hidden = true;
  overlayHistory.length = 0;
  currentView = null;
});
// Add an event listener to the overlay backdrop to close the overlay when clicked, clearing the history and current view
el2.overlayBackdrop.addEventListener("click", () => {
  el2.overlay.hidden = true;
  overlayHistory.length = 0;
  currentView = null;
});


// Function to open the detail overlay for a specific protein by its UniProt ID
// uniprotId: the UniProt ID of the protein to display
// options: an object with optional parameters (pushHistory: boolean) to control history behavior
// If pushHistory is true, the current view is pushed onto the history stack before navigating to the new protein detail view
// The function fetches the protein details from the API and updates the overlay content with the retrieved data
async function openProteinDetail(uniprotId, { pushHistory = true } = {}) {
  // If pushHistory is true, push the current view onto the history stack before navigating to the new protein detail view
  if (pushHistory && currentView) overlayHistory.push(currentView);
  currentView = { type: "protein", id: uniprotId };
  updateBackButton();

  // Show the overlay and display a loading message while fetching the protein details from the API
  el2.overlay.hidden = false;
  el2.detailContent.innerHTML = `<p style="color:var(--text-faint)">Loading…</p>`;

  // Fetch the protein details from the API using the provided UniProt ID and 
  // update the overlay content with the retrieved data
  const p = await API.getProtein(uniprotId);
  el2.detailContent.innerHTML = `
    <div class="detail-id">${p.uniprot_id}</div>
    <h2>${p.gene_name || p.uniprot_id}</h2>

    <div class="detail-section">
      <h4>Details</h4>
      <p><strong>Protein:</strong> ${p.protein_name || "—"}</p>
      ${p.organism ? `<p><strong>Organism:</strong> ${p.organism}</p>` : ""}
      ${p.gene_syn ? `<p><strong>Synonyms:</strong> ${p.gene_syn}</p>` : ""}
      <p><strong>References:</strong>
        <a class="publication-link" href="https://www.uniprot.org/uniprotkb/${p.uniprot_id}" target="_blank" rel="noopener">UniProt entry</a>
        ${p.entrez_id ? ` · <a class="publication-link" href="https://www.ncbi.nlm.nih.gov/gene/${p.entrez_id}" target="_blank" rel="noopener">NCBI entry</a>` : ""}
      </p>
    </div>

    <div class="detail-section">
      <h4>Occurs in ${p.complexes.length} complex(es)</h4>
      <ul class="tag-list">${p.complexes.map(c => `<li data-complex="${c.complex_id}">${c.complex_name}</li>`).join("")}</ul>
    </div>
  `;

  // Add click event listeners to the list items representing complexes in which the protein occurs
  document.querySelectorAll("#detailContent [data-complex]").forEach(li => {
    li.addEventListener("click", () => openComplexDetail(li.dataset.complex));
  });
}

// Function to render the subunit distribution and top reused proteins charts using Chart.js
async function renderPlots() {
  // Fetch the necessary statistics from the API in parallel using Promise.all
  const [dist, top, orgs, goFreq, funcatFreq] = await Promise.all([
    API.subunitDistribution(),
    API.topReusedProteins(10),
    API.organismDistribution(),
    API.goTermFrequency(10),
    API.funcatTermFrequency(10)
  ]);
  // Render the subunit distribution chart, top reused proteins chart, organism distribution chart, 
  // GO-Term frequency chart, and FunCat-Term frequency chart using Chart.js
  new Chart(document.getElementById("sizeChart"), {
    type: "bar",
    data: {
      labels: dist.data.map((d) => d.subunit_count),
      datasets: [{ data: dist.data.map((d) => d.complex_count) }]
    },
    options: { plugins: { legend: { display: false } } },
  });
  new Chart(document.getElementById("reuseChart"), {
    type: "bar",
    data: {
      labels: top.data.map((d) => d.gene_name),
      datasets: [{ data: top.data.map((d) => d.complex_count) }]
    },
    options: { plugins: { legend: { display: false } } },
  });
  new Chart(document.getElementById("organismChart"), {
    type: "bar",
    data: {
      labels: orgs.data.map(d => d.organism),
      datasets: [{ data: orgs.data.map(d => d.complex_count), backgroundColor: "#e8a548" }],
    },
    options: { plugins: { legend: { display: false } }, scales: { y: { type: "logarithmic" } } },
  });
  new Chart(document.getElementById("goChart"), {
    type: "bar",
    data: {
      labels: goFreq.data.map(d => truncateLabel(d.description)),
      datasets: [{ data: goFreq.data.map(d => d.complex_count), backgroundColor: "#d15fb0" }],
    },
    options: {
      indexAxis: "y",
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { title: (items) => goFreq.data[items[0].dataIndex].description } },
      },
      scales: { x: { title: { display: true, text: "Number of complexes" } } },
    },
  });
  new Chart(document.getElementById("funcatChart"), {
    type: "bar",
    data: {
      labels: funcatFreq.data.map(d => truncateLabel(d.description)),
      datasets: [{ data: funcatFreq.data.map(d => d.complex_count), backgroundColor: "#45e0c5" }],
    },
    options: {
      indexAxis: "y",
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { title: (items) => funcatFreq.data[items[0].dataIndex].description } },
      },
      scales: { x: { title: { display: true, text: "Number of complexes" } } },
    },
  });
}

// Function to set the current search mode (complex or protein) and update the UI accordingly
// mode: the search mode to set ("complex" or "protein")
// The function updates the state, resets the page and search inputs, updates the active mode button, 
// and updates the placeholders for the quick search and advanced search input fields based on the selected mode
// It also updates the sorting options in the sortBy dropdown based on the selected mode and triggers a new search
function setMode(mode) {
  // Update the application state with the selected mode, reset the page to 1, and clear 
  // the quick search and advanced search inputs
  state.mode = mode;
  state.page = 1;
  state.quickSearch = "";
  el.quickSearch.value = "";
  el3.advancedInput.value = "";

  // Update the active state of the mode buttons and set the placeholders 
  // for the quick search and advanced search input fields
  el.modeComplex.classList.toggle("active", mode === "complex");
  el.modeProtein.classList.toggle("active", mode === "protein");
  el.quickSearch.placeholder = mode === "complex" ? "Search complex names…" : "Search gene names…";
  el3.advancedInput.placeholder = mode === "complex" ? "organism=Human AND cell_line~HeLa" : "gene_syn~MRE11A";

  // Update the sorting options in the sortBy dropdown based on the selected modeh
  const opts = SORT_OPTIONS[mode];
  el.sortBy.innerHTML = opts.map(o => `<option value="${o.value}">${o.label}</option>`).join("");
  state.sortBy = opts[0].value;
  // Trigger a new search with the updated mode and reset state
  runSearch();
}
// Add event listeners to the mode buttons to switch between complex and protein search modes when clicked
el.modeComplex.addEventListener("click", () => setMode("complex"));
el.modeProtein.addEventListener("click", () => setMode("protein"));

// Function to update the visibility of the "Back" button in the overlay based on the navigation history
function updateBackButton() {
  el2.overlayBack.hidden = overlayHistory.length === 0;
}

// Function to handle the "Back" button click in the overlay, navigating to the previous view in the history
function goBack() {
  const prev = overlayHistory.pop();
  if (!prev) return;
  if (prev.type === "complex") openComplexDetail(prev.id, { pushHistory: false });
  else openProteinDetail(prev.id, { pushHistory: false });
  updateBackButton();
}
el2.overlayBack.addEventListener("click", goBack);


// Function to truncate a label to a maximum length, adding an ellipsis if it exceeds that length
// text: the label text to truncate
// max: the maximum length of the label (default: 28 characters)
// Returns the truncated label with an ellipsis if it exceeds the maximum length
function truncateLabel(text, max = 28) {
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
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

  if (state.mode === "complex") {
    el.resultsGrid.innerHTML = data
      .map((c) => `<div class="card" data-id="${c.complex_id}">${c.complex_name}</div>`)
      .join("");
    el.resultsGrid.querySelectorAll("[data-id]").forEach((card) => {
      card.addEventListener("click", () => openComplexDetail(card.dataset.id));
    });
  } else {
    el.resultsGrid.innerHTML = data
      .map((p) => `
        <div class="card" data-id="${p.uniprot_id}">
          ${p.gene_name || p.uniprot_id}
          ${p.protein_name ? `<div class="card__subtitle">${p.protein_name}</div>` : ""}
        </div>
      `)
      .join("");
    el.resultsGrid.querySelectorAll("[data-id]").forEach((card) => {
      card.addEventListener("click", () => openProteinDetail(card.dataset.id));
    });
  }

  renderPagination({ ...pagination, totalPages: Math.ceil(pagination.total / pagination.limit) });
}

// Add an event listener to the search button to trigger a new search when clicked, resetting the page to 1
el.searchBtn.addEventListener("click", () => {
  state.quickSearch = el.quickSearch.value;
  state.page = 1;
  runSearch();
});

// Add event listeners to the sortBy and sortOrder dropdowns to update the sorting options in the 
// state and trigger a new search when changed
el.sortBy.addEventListener("change", () => {
  state.sortBy = el.sortBy.value;
  state.page = 1;
  runSearch();
});

// Add an event listener to the sortOrder dropdown to update the sorting order in the state 
// and trigger a new search when changed
el.sortOrder.addEventListener("change", () => {
  state.sortOrder = el.sortOrder.value;
  state.page = 1;
  runSearch();
});

runSearch();
renderPlots();