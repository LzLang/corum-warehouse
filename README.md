<p align="center">
  <img src="misc/TH_Logo.png" alt="TH-Logo" width="400"/>
</p>

---

# CORUM Explorer — Scientific Data Warehouse

A small RESTful data warehouse and web interface for exploring human and animal protein complexes from the [CORUM database](https://mips.helmholtz-muenchen.de/corum/) (Comprehensive Resource of Mammalian protein complexes).

The project combines a normalized SQLite database with a Node.js/Express REST API and two web interfaces: an interactive JavaScript frontend and a server-rendered HTML interface. Complexes can be searched, filtered, sorted and explored down to their individual protein subunits, GO terms and functional annotations.

The dataset contains 5,280 protein complexes from 10 organisms, including 3,694 human complexes. The project also includes data validation, scientific visualizations and an optional CRUD layer.

**Built for**: Scientific Data Management (SDAM), M-BT program, TH Bingen <br>
**Semester**: Summer Term 2026 <br>
**Stack**: Node.js · Express · SQLite · EJS · Chart.js

| **At a glance:** | |
|---|---|
| **5,280** | protein complexes |
| **10** | organisms: Human, Mouse, Rat, Mammalia, Bovine, Dog, Rabbit, Hamster, Pig, Mink |
| **3,694** | human complexes |
| **7** | normalized database tables |
| **5** | scientific visualizations |
| **2** | primary REST resources — complexes and protein |

<br>

> **AI assistance:** This project was developed with assistance from Claude (Anthropic; Model: Sonnet 5), both during architectural planning and implementation. All generated or suggested code was run and tested individually. The [AI Assistance](#ai-assistance) describes how AI was used in the project.

---

## Contents

1. [Setup & Running](#setup--running)
2. [Data Source](#data-source)
3. [Data Model](#data-model)
4. [Architecture](#architecture)
5. [Project Structure](#project-structure)
6. [REST API](#rest-api)
7. [Web Interface](#web-interface)
8. [Scientific Visualizations](#scientific-visualizations)
9. [CRUD Extension (Optional)](#crud-extension-optional)
10. [Data Quality & Validation](#data-quality--validation)
11. [Testing](#testing)
12. [Design Decisions vs. the Course Reference](#design-decisions-vs-the-course-reference)
13. [Known Limitations](#known-limitations)
14. [AI Assistance](#ai-assistance)
15. [License & Data Usage](#license--data-usage)
16. [References](#references)

---

## Setup & Running

Requires Node.js 22 or newer (tested with v22).

```bash
git clone https://github.com/LzLang/corum-warehouse.git
cd corum-warehouse
npm install
npm start
```

`npm start` automatically checks whether `db/corum.db` exists — if not (e.g. right after `git clone`), the database is built automatically from `sql/schema.sql` + `sql/seed.sql` before the server starts. No manual intermediate step required.

Then open **http://localhost:3000** in your browser.

> **Note on `npm install`:** this project depends on `better-sqlite3`, which compiles a small native binary during installation. Depending on the Node.js/npm version and platform, installation may require an install-time build step. Recent npm versions have also introduced stricter controls around dependency install scripts. `package.json` therefore explicitly allows the `allowScripts` entry (`"better-sqlite3@13.0.3": true`), so a plain `npm install` should work without any extra step. If npm nevertheless reports that the package's install script was skipped or blocked, run `npm approve-scripts better-sqlite3` and then reinstall/rebuild the dependency as needed.

**Running the tests** The test suite requires the server to be running. Start it in a separate terminal with npm start, then run npm test:
```bash
# Terminal 1
npm start

# Terminal 2
npm test
```
or
```bash
npm start &
npm test
```

**Rebuilding the database manually** (e.g. after CRUD testing, to reset to
the original state):
```bash
npm run import
```

**Only needed if the raw data changes** (`material/allComplexes.txt` is
replaced):
```bash
node scripts/generate_seed_sql.js   # regenerates sql/seed.sql
npm run import
```

---

## Data Source

Of the provided CORUM files (`material/`; `misc/` for PDF-files), only **`allComplexes.txt`** is used as the primary source for the database:

| File | Used for | Why (not) |
|---|---|---|
| `allComplexes.txt` | **Primary source** for `sql/seed.sql` | Contains all 3,694 human complexes (3,684 from `humanComplexes.txt` **plus** 10 additional human complexes), **and** 1,586 complexes from nine further organisms (mouse, rat, bovine, dog, rabbit, hamster, pig, mink, mammalia) — 5,280 complexes in total instead of 3,684. Verified by direct ID comparison. |
| `corum_hs_data_formatted.txt` | **Independent validation source** (`scripts/validate_seed_data.js`) | Pre-processed long format, redundant with `allComplexes.txt` as a primary source — instead actively used as a cross-check for the generated data (see [Data Quality & Validation](#data-quality--validation)). |
| `humanComplexes.txt` | not used | A true subset of `allComplexes.txt` (see above) — fully redundant. |
| CORUM paper (Tsitsiridis et al., 2023) | Cited, figures used for plausibility checks | Scientific context, not raw data. |
| `corum_documentation.txt` | Cited as the CORUM homepage URL | Contains only a single URL, no actual data. |

The provided files correspond to a CORUM release in the CORUM 4.x timeframe; the project uses the supplied files rather than attempting to reconstruct or update the dataset from a newer online release.

**Organisms represented in the dataset**: Human, Mouse, Rat, Mammalia, Bovine, Dog, Rabbit, Hamster, Pig and Mink.

**On the choice of dataset:** the assignment offered several options (CORUM, GenomeCRISPR, L1000, SangerCRISPR, PRISM, SangerDrug). CORUM was kept over switching to L1000 (a much larger gene-expression dataset a project partner used) after weighing the trade-off explicitly: L1000's data volume and format (GCTX matrices, requiring `cmapPy`/HDF5 handling) would have added considerable risk for the available time, whereas CORUM's relational structure (complexes, subunits, functional annotations) maps cleanly onto a normalised schema and was already progressing well.

### Reproducibility & Data Provenance

The database is generated from the committed raw CORUM input rather than being distributed as a pre-built database file.

The reproducible data flow is:

`material/allComplexes.txt` → `scripts/generate_seed_sql.js` → `sql/seed.sql` → `npm run import` → `db/corum.db`

`db/corum.db` is generated locally and is therefore git-ignored. `sql/seed.sql` is committed so that the exact imported dataset used by the project is also preserved.

After cloning the repository, `npm start` automatically creates the database if `db/corum.db` does not exist. If the raw input is replaced, `npm run import` can be used to rebuild the database.

---

## Data Model

Seven tables with three normalized many-to-many relationships: complexes–proteins, complexes–GO terms and complexes–FunCat terms.

```
complex ──┬── complex_subunit ──┬── protein
          ├── complex_go_term ──── go_term
          └── complex_funcat_term ── funcat_term
```

- **`complex`** — a protein complex (name, organism, cell line, purification method, PubMed reference, comment fields, disease relevance)
- **`protein`** — a single protein (UniProt ID as primary key, Entrez ID, gene name, gene synonyms, protein name, organism)
- **`complex_subunit`** — many-to-many link: which proteins are subunits of which complex (composite primary key)
- **`go_term`** / **`complex_go_term`** — Gene Ontology classification of complexes, also many-to-many
- **`funcat_term`** / **`complex_funcat_term`** — Functional Catalogue classification, structurally identical to GO terms

**Why many-to-many instead of text lists:** A protein can be a subunit of many complexes (e.g. HDAC1 in 79 complexes), and a complex has many subunits — that is, by definition, a many-to-many relationship, which requires its own junction table rather than, say, a semicolon-separated list directly in `complex`.

Full schema with all constraints and indexes: [`sql/schema.sql`](sql/schema.sql).

**Constraints:** `PRIMARY KEY` on all main tables, `FOREIGN KEY ... ON DELETE CASCADE` on all junction tables (deleting a complex automatically cleans up `complex_subunit`/`complex_go_term`/`complex_funcat_term`), `NOT NULL` on required fields.

**Indexes:** on every field used for searching/sorting (`complex_name`, `organism`, `gene_name`, plus both foreign-key sides of the junction tables — the composite primary key already covers the left-hand column, the right-hand side needs its own index for queries in the opposite direction).

---

## Architecture

The application is organized into two main layers: the data-model layer and the server/API layer:

- **Data-Models** (`models/Complex.js`, `models/Protein.js`) — encapsulate   all database access. Each model exposes the two required read functions   (`getById`, `search`) plus, optionally, `createOne`/`updateOne`/`deleteOne` (see [CRUD Extension](#crud-extension-optional)). Models never talk to Express directly and know nothing about HTTP.
- **Server** (`scripts/server.js` + `routes/*.js`) — a RESTful Express server that turns the models' methods into HTTP endpoints, handles content negotiation, pagination/sorting parameters, and error responses. Routes never touch SQL directly; they only call model methods.

---

## Project Structure

```
corum-warehouse/
├── package.json
├── material/                     # CORUM raw data (committed, see above)
│   ├── allComplexes.txt
│   ├── corum_hs_data_formatted.txt
│   ├── humanComplexes.txt
├── misc/                         # Miscellaneous (original / provided CORUM paper)
│   └── CORUM_paper.pdf
├── sql/
│   ├── schema.sql                # tables, constraints, indexes
│   └── seed.sql                  # generated INSERT statements (real SQL)
├── db/
│   └── corum.db                  # generated, git-ignored
├── scripts/
│   ├── server.js                 # Express server (entry point)
│   ├── import.js                 # runs schema.sql + seed.sql
│   ├── generate_seed_sql.js      # generates seed.sql from material/allComplexes.txt
│   ├── validate_seed_data.js     # cross-check against corum_hs_data_formatted.txt
│   └── test.sh                   # shell test script for all REST routes
├── lib/
│   ├── db.js                     # central SQLite connection (singleton)
│   ├── errors.js                 # ValidationError/NotFoundError
│   ├── queryHelpers.js           # pagination & sorting
│   ├── queryParser.js            # our own filter string syntax
│   └── searchArgCompiler.js      # search_arg (course format) + simple field params
├── models/
│   ├── Complex.js                # Model for complexes
│   └── Protein.js                # Model for proteins
├── routes/
│   ├── complexes.js              # /api/complexes  (GET/POST/PUT/DELETE)
│   ├── proteins.js               # /api/proteins   (GET/POST/PUT/DELETE)
│   ├── stats.js                  # /api/stats/*    (feeds the plots)
│   └── admin.js                  # /admin/*        (CRUD forms, unlinked)
├── views/                        # EJS templates (server-rendered HTML)
│   ├── complexes.ejs / complex_detail.ejs
│   ├── proteins.ejs / protein_detail.ejs
│   └── admin_complex_form.ejs / admin_protein_form.ejs
└── public/                       # static frontend (SPA)
    ├── index.html
    ├── css/style.css
    └── js/api.js, app.js, diagram.js
```

---

## REST API

All endpoints under `/api/complexes` and `/api/proteins` support **content negotiation**: `Accept: application/json` returns JSON, while `Accept: text/html` returns HTML rendered server-side with EJS — mirroring the course example ([SDAM_06_and_07_Data_Model_and_Server_Programming/server.js](https://github.com/asishallab-group/SDAM_06_and_07_Data_Model_and_Server_Programming)). **If no `Accept: text/html` is explicitly requested, JSON is returned by default**. This is also the format used by the SPA.

### Read functions (core requirement)

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/complexes/:id` | Read a single complex (incl. subunits, GO/FunCat terms) |
| `GET` | `/api/complexes` | Search complexes (pagination, sorting, logical expression) |
| `GET` | `/api/proteins/:uniprotId` | Read a single protein (incl. associated complexes) |
| `GET` | `/api/proteins` | Search proteins |
| `GET` | `/api/stats/*` | Aggregated statistics for the plots |

**Pagination:** `?page=1&limit=25` (default 25, max 200)
**Sorting:** `?sortBy=complex_name&sortOrder=asc`

**Four equivalent ways to express the "logical search expression"** (all compiled internally into parameterized prepared statements — user-supplied values are passed through parameterized prepared statements, preventing SQL injection through filter values.):

1. **Our own filter syntax** (`?filter=...`), used by the SPA:
   ```
   GET /api/complexes?filter=organism=Human AND cell_line~HeLa
   ```
   Operators: `=` `!=` `>` `<` `>=` `<=` `~` (substring), logic: `AND` `OR` `NOT` `()`

2. **`search_arg` in the request body**, exactly matching the course
   reference (`calls.sh`/`server.js`):
   ```bash
   curl -XGET --header "Content-Type: application/json" \
     --data '{"search_arg": {"descendants":[
       {"field":"organism","op":"=","val":"Human"},
       {"field":"cell_line","op":"like","val":"%HeLa%"}
     ],"op":"AND"}}' \
     http://localhost:3000/api/complexes
   ```

3. **`search_arg` as a query parameter** (URL-encoded JSON) — useful for browser-based GET requests, where the search expression cannot be sent as a request body.
   ```
   GET /api/complexes?search_arg=%7B%22field%22%3A%22organism%22...%7D
   ```

4. **Simple field parameters**, for classic HTML `<form method="get">` without JavaScript (server-rendered views):
   ```
   GET /api/complexes?organism=Human&cell_line=HeLa
   ```
   (multiple fields are combined with an implicit `AND`, exact match)

Searchable fields: `models/Complex.js`/`models/Protein.js`, `FILTERABLE_FIELDS` — covers **every** column from the raw data, including free-text fields such as `disease_comment` and `gene_syn` (gene synonyms, e.g. searching for the outdated symbol `MRE11A` instead of the current `MRE11`).

### Examples without the GUI

All of the following were run against the actual running server; the output shown is real, not illustrative.

```bash
# Get a single complex by ID
curl http://localhost:3000/api/complexes/1
# → {"complex_id":1,"complex_name":"BCL6-HDAC4 complex","organism":"Human", ...}

# Search: Human complexes studied in HeLa cells (541 matches)
curl -G http://localhost:3000/api/complexes \
--data-urlencode "filter=organism=Human AND cell_line~HeLa"
# → {"data":[{"complex_id":10,"complex_name":"Condensin I complex","organism":"Human", ...,"cell_line":"HeLa cells", ...}],"pagination":{"page":1,"limit":25,"total":541},"sort":{"sortBy":"complex_id","sortOrder":"ASC"}}

# Find a protein by an outdated gene symbol (via gene_syn)
curl -G http://localhost:3000/api/proteins \
--data-urlencode "filter=gene_syn~MRE11A"
# → returns gene_name "MRE11", uniprot_id "P49959"

# Pagination + sorting
curl -G http://localhost:3000/api/complexes \
--data-urlencode "sortBy=complex_name" --data-urlencode "sortOrder=asc" \
--data-urlencode "page=1" --data-urlencode "limit=3"
# → {"data":[{"complex_id":1743,"complex_name":"(E.F.G) complex","organism":"Human", ...}],"pagination":{"page":1,"limit":3,"total":5280},"sort":{"sortBy":"complex_name","sortOrder":"ASC"}}

# Same complex, rendered as HTML instead of JSON
curl -H "Accept: text/html" http://localhost:3000/api/complexes/1

# Aggregated stats (organism distribution, used by the "Distribution by organism" chart)
curl http://localhost:3000/api/stats/organism-distribution
# → {"data": [{"organism":"Human","complex_count":3694}, {"organism":"Mouse","complex_count":856}, ...]}

# search_arg exactly as taught in the course (calls.sh)
curl -XGET --header "Content-Type: application/json" \
--data '{"search_arg": {"field":"organism","op":"=","val":"Human"}}' http://localhost:3000/api/complexes
# → {"data":[{"complex_id":1,"complex_name":"BCL6-HDAC4 complex","organism":"Human","synonyms":null, ...}], "pagination":{"page":1,"limit":25,"total":3694},"sort":{"sortBy":"complex_id","sortOrder":"ASC"}}
```

**Creating, updating, deleting a complex** (optional CRUD, see [CRUD Extension](#crud-extension-optional)):
```bash
# Create — complex_id is assigned automatically
curl -XPOST http://localhost:3000/api/complexes \
  -H "Content-Type: application/json" \
  -d '{"complex_name": "My test complex", "organism": "Human"}'
# → {"complex_id": 8846, "complex_name": "My test complex", "organism": "Human", ..., "cell_line": null, ...}

# Update (replace 8846 with the ID from the create response)
curl -XPUT http://localhost:3000/api/complexes/8846 \
  -H "Content-Type: application/json" -d '{"cell_line": "HeLa"}'
# → {"complex_id": 8846, "complex_name": "My test complex", "organism": "Human", ..., "cell_line":"HeLa", ...}

# Delete
curl -XDELETE http://localhost:3000/api/complexes/8846
# {"deleted":true,"complex":{"complex_id":8846,"complex_name":"My test complex","organism":"Human", ...,"cell_line":"HeLa", ...}}
```

---

## Web Interface

Two simultaneously functional web interfaces are provided:

### 1) Interactive SPA (`public/`, JavaScript/`fetch()`)

Available at `/`. Features:
- **Complexes / Proteins** toggle — searches `/api/complexes` or `/api/proteins` depending on mode, with matching sort fields 
- Quick search + "Advanced filter" (our own string syntax, see above) — accepts any field from `FILTERABLE_FIELDS`, including ones without a dedicated form input (e.g. `purification_method~immunoprecipitation`)
- Hub-and-spoke diagram per complex: central node = complex, satellite nodes = subunits, clickable → protein detail. For complexes with more   than 16 subunits, a complete, scrollable text list is also shown (the diagram alone would be unreadable for, e.g., 129 subunits — the largest complex in the data)
- Detail overlay with an in-memory navigation history (back button between complex and protein views)
- External links: PubMed, original CORUM entry, UniProt, NCBI Gene, AmiGO (GO terms)
- Pagination, sorting

**Filter Options:**
| Complex fields | Protein fields |
|---|---|
| `complex_id`, `complex_name`, `organism`, `cell_line`, `purification_method`, `pubmed_id`, `synonyms`, `complex_comment`, `disease_comment`, `subunits_comment` | `uniprot_id`, `entrez_id`, `gene_name`, `gene_syn`, `protein_name`, `organism` |

### 2) Server-rendered views (`views/*.ejs`, no JavaScript)

Reached directly via the API routes with `Accept: text/html` (as typically sent by browsers), e.g. `http://localhost:3000/api/complexes`. Includes a classic `<form method="get">` without JavaScript — a direct implementation of the course's `example_form.html`, applied to our search fields instead of file upload. Form values persist after searching ("sticky form"), pagination links preserve active filters.

---

## Scientific Visualizations

Five Chart.js charts, fed by dedicated aggregation endpoints (`/api/stats/*`):

1. **Distribution of complex sizes** — how many complexes have how many subunits
2. **Most reused proteins** — top 10 proteins occurring in the most distinct complexes (matches the protein-reuse analysis in the CORUM paper, Figure 2)
3. **Distribution by organism** — shows the effect of using `allComplexes.txt` over `humanComplexes.txt` (10 organisms instead of just human)
4. **Most frequent GO terms**
5. **Most frequent FunCat categories**

---

## CRUD Extension (Optional)

**Not part of the core requirement.** The exam specification explicitly asks only for read access ("The data warehouse shall ... offer read access to well-modelled data", "two standard read functions"). Implemented because the module's stated learning objective explicitly names CRUD as a full-stack competency — as additional evidence of skill, not as a replacement for the actual requirement.

### Via the JSON API

```
POST   /api/complexes          Create a new complex
PUT    /api/complexes/:id      Update a complex
DELETE /api/complexes/:id      Delete a complex
POST   /api/proteins           Create a new protein
PUT    /api/proteins/:uniprotId  Update a protein
DELETE /api/proteins/:uniprotId  Delete a protein
```

`complex_id` is **not** supplied by the client on `POST /api/complexes` — SQLite assigns it automatically as one more than the current maximum `complex_id` (default behavior of `INTEGER PRIMARY KEY` without `AUTOINCREMENT`, not custom logic we wrote or explicitly tested). As long as the highest-ID row in the table isn't deleted in between, this avoids reusing any ID from the imported CORUM dataset; note, however, that IDs *can* be reused after deleting the current highest-ID complex (verified: creating, deleting, then creating again reassigned the exact same ID). `uniprot_id` for proteins, by contrast, is the primary key and must be provided by the client.

### Via simple HTML forms (`/admin/*`)

**Deliberately not linked from the main app** (neither `index.html` nor the `views/*.ejs` navigation point there) — a small barrier against accidental creation/deletion by regular users of the curated CORUM data. Only reachable via a direct URL:

```
http://localhost:3000/admin/complexes/new
http://localhost:3000/admin/complexes/:id/edit
http://localhost:3000/admin/proteins/new
http://localhost:3000/admin/proteins/:uniprotId/edit
```

Classic `<form>` POST submissions, no JavaScript. Server-side validation still applies even if the `required` attribute is bypassed in the browser.

**Subunit linking:** Neither `Complex.createOne` nor `Protein.createOne` automatically creates an entry in `complex_subunit` — a freshly created protein initially belongs to no complex. The complex edit form lets you manage this explicitly (add/remove a subunit by UniProt ID), since this link is its own factual claim that cannot be inferred automatically.

---

## Data Quality & Validation

**Validation summary:** The validation deliberately favors conservative matching over maximizing the number of recovered records. No regressions were introduced by synonym resolution.

`scripts/validate_seed_data.js` cross-checks the data generated from `allComplexes.txt` against `corum_hs_data_formatted.txt` as an independent second CORUM source. The current results are:

```
Complexes in corum_hs_data_formatted.txt: 2,357
  Exact match without synonym resolution: 1,952
  Exact match with synonym resolution:    2,056  (+104 newly resolved)
  Still differing (no evidence in the data): 82
  Renumbered (found again via name + gene set): 88
  Truly not found: 131
  Regressions: 0
```

The categories account for all 2,357 validation records: 1,952 exact matches + 104 additional synonym-resolved matches + 82 remaining differences + 88 renumbered records + 131 records not found.

**Key methodological findings along the way** (the process is documented in the commit history, not just the final result):

- **Subunit list misalignment in the primary import itself** (not just validation): a naive split on `;` misaligned 156 of the per-subunit fields (Entrez IDs, gene names, synonyms) against the anchor UniProt-ID list — not random noise, but three distinct, identifiable causes found by inspecting the raw data directly: (1) a field that's entirely `None` needs *n* empty slots, not zero; (2) `;` followed by a space separates multiple synonyms *within* one subunit's entry (e.g. `"AML1; CBFA2"` for RUNX1 — both are real gene aliases, verified independently) and must not be treated as a subunit boundary; (3) leftover empty strings from doubled `;;` in the source are formatting artifacts, not real slots. `scripts/generate_seed_sql.js`'s `alignedSplit()` resolves all three cases explicitly rather than silently dropping affected fields to `NULL`.
- The `id` column in `corum_hs_data_formatted.txt` is **not** a separate numbering scheme — it matches the real CORUM `ComplexID` in 90.7% of cases. The remaining cases were renumbered between CORUM versions (e.g. "Prefoldin", old ID 33 → current ID 112), not removed. Verified through direct ID comparison, not just assumed.

  **How the renumbering fallback actually works:** for every complex, `validate_seed_data.js` first tries a direct `ComplexID` match. Only if that ID no longer exists in the current data does it fall back to searching for the *same* complex under a new ID — normalising the complex name (lowercase, strip a trailing "complex", collapse whitespace) to find name-matching candidates, then picking whichever candidate has the highest gene-set overlap (Jaccard similarity) with the formatted file's gene list. Only counted as "renumbered" if that similarity exceeds 0.5; below that, the complex is reported as "truly not found" rather than guessed.

  **Where we deliberately stopped:** we did *not* extend this to a name-independent, pure gene-set search across *all* current complexes to recover more of the 131 "not found" cases. Several complex families in the data (e.g. proteasome subunits PSMA/PSMB, or the MRE11–RAD50–NBN family) share large, overlapping gene sets across genuinely *different* complex definitions — a looser search would risk confidently matching two distinct complexes as if they were the same renumbered entity. Given the choice between recovering a few more matches and risking a wrong match presented as certain, we chose the safer, more conservative option.

- **Whitespace in the source itself:** found while testing the ID/name matching above — 24 lines in `corum_hs_data_formatted.txt` have a leading space before the gene name (e.g. `" RPL9"` instead of `"RPL9"`), which made the exact-match comparison report false mismatches. A `.trim()` on read fixed it (`exactMatch` went from 1950 to 1952). Small in isolation, but the kind of thing only caught by testing against real data rather than assuming clean input.

- Differing gene sets are mostly **documented** HGNC renamings (e.g. `MRE11A`→`MRE11`, `TCEB1`/`TCEB2`→`ELOC`/`ELOB` as part of the histone nomenclature reform) — evidenced via the `gene_syn` field in the raw data itself, not assumed from outside knowledge.
- An initial version of the synonym resolution used a **global** synonym map and made the result worse (212 collisions — e.g. "ARC34" means ARPC2 in one complex's context and MED7 in another). Fix: synonyms are only resolved **within the same complex**, and a gene that's already correct is never overwritten — verified via a checksum (`1,952 + 104 = 2,056`) and 0 regressions.
- **Final fallback: case-insensitive comparison.** A handful of remaining mismatches turned out to be pure capitalisation differences (e.g. `"Sap25"` in the formatted file vs. `"SAP25"` in our data, otherwise identical gene sets) — applied only *after* the exact and synonym-based comparisons already failed, never as the first check. Before enabling this, we explicitly verified it couldn't introduce a *new* kind of false match: within the Human subset actually used for validation, no complex contains two genuinely different genes whose names differ only by case (checked across all 3,694 Human complexes — the one such case in the full dataset is a Mouse complex with mixed human/mouse orthologue labels, outside the Human subset we compare against, so it never applies here).
- A genuine data-formatting issue in the provided CORUM export was found and fixed: 251 occurrences of literal `\uXXXX` escape sequences (e.g. `SWI\u2013SNF` instead of the real `SWI–SNF`) instead of actual Unicode characters — likely an artifact of CORUM's export pipeline.

---

## Testing

The REST API is covered by an automated shell-based test suite (`scripts/test.sh`), executed with `npm test`. The test script assumes that the application server is already running on `http://localhost:3000`; it does not start or stop the server itself.

```bash
# Terminal 1
npm start

# Terminal 2
npm test
```
or
```bash
npm start &
npm test
```
The test suite checks the main API functionality, error handling, filtering, pagination, sorting, content negotiation and server-rendered views. The automated test suite focuses on the read/search functionality and server-rendered views. CRUD operations are not part of the automated test suite and were tested manually.

The current test run contains **29 automated checks, all passing (29/29)**:

| Area | Tested functionality |
|---|---|
| API availability | `GET /api` returns HTTP 200 |
| Complex retrieval | Retrieve a complex by ID and verify expected content |
| Complex error handling | Non-existing IDs return 404; invalid IDs return 400 |
| Complex search | Unfiltered search, simple filters and AND/OR filters |
| Filter validation | Invalid filter fields return HTTP 400 and identify the invalid field |
| Pagination & sorting | Pagination and custom sorting parameters |
| Protein retrieval | Retrieve proteins by UniProt ID and verify associated complex information |
| Protein search | Substring filtering |
| Content negotiation | JSON and server-rendered HTML responses |
| `search_arg` | Course-compatible logical search expressions, including `AND` and `like` |
| HTML forms | GET parameters, multiple fields with implicit `AND`, and sticky form values |
| Server-rendered views | HTML document and search form are present |

The latest test run resulted in:

```text
==========================================
Result: 29 passed, 0 failed
```

The tests therefore cover both the required read functionality and additional behaviour such as input validation, logical filtering, content negotiation and the server-rendered interface.


---

## Design Decisions vs. the Course Reference

Based on the course example [`SDAM_06_and_07_Data_Model_and_Server_Programming`](https://github.com/asishallab-group/SDAM_06_and_07_Data_Model_and_Server_Programming). Deliberate deviations, with justification:

| Aspect | Course reference | This project | Reason |
|---|---|---|---|
| SQL values in search argument | direct string interpolation (`searchArg.js`) | exclusively prepared-statement parameters | The reference is classically SQL-injection-prone; we adopt the `search_arg` structure 1:1 but compile values safely |
| DB connection | reopened per request (`sqlite.open()`, async) | one reused singleton connection | `better-sqlite3` is synchronous, making per-request open/close unnecessary |
| Update method | instance method (`city.update(data)`) | static method (`Complex.updateOne(id, data)`) | Consistency with the rest of our code (consistently static model methods) |
| Route organisation | everything in one `server.js` | dedicated router modules (`routes/*.js`) | Standard Express modularisation as the project grows |

---

## Known Limitations

- Simple field parameters (`?organism=Human`, used by the classic `<form>`) are **exact** matches, not substring search — consistent across all form fields, but potentially surprising for users expecting substrings. Our own filter syntax (`~` operator) offers that as an alternative.
- CORUM's "Functional Complex Groups" (FCGs, see paper Figure 3) are **not** included — that would have required a separate download file that was never provided.
- CRUD operations are implemented for `Complex` (automatic ID assignment); for `Protein` the `uniprot_id` must be supplied manually when creating one (primary key, no auto-increment possible for `TEXT` columns).
- Pagination links in the server-rendered views do not forward `limit` (only the fields set via the form) — this only affects manual URL manipulation, not normal form usage.

---

## AI Assistance

Claude (Anthropic; Model: Sonnet 5) was used throughout the project as a development assistant, mainly for architectural discussion, implementation guidance, debugging and reviewing alternative approaches.

AI-generated suggestions were not treated as automatically correct: code was run and tested before being incorporated, and several issues were identified and resolved during independent testing. Examples include an encoding problem in the source data, CSS specificity conflicts, and a synonym-resolution bug that produced ambiguous gene matches.

The use of AI was therefore primarily a development aid; the resulting architecture, data model, validation strategy and design decisions were reviewed and tested as part of the project itself.

---

## License & Data Usage

The source code of this project is provided under the license specified in the repository.

The biological data are derived from the CORUM database and are therefore subject to the terms and conditions of the original CORUM resource. The CORUM data are not original data produced by this project.

**Important:** The project repository contains the provided CORUM source files used for the assignment. Users who redistribute or reuse the data should consult the current CORUM terms of use and the original CORUM publication.

**Citation:**  
Tsitsiridis, G. et al. (2023). *CORUM: the comprehensive resource of mammalian protein complexes–2022*. Nucleic Acids Research, 51(D1), D539–D545.

---

## References

- Tsitsiridis, G. et al. (2023). *CORUM: the comprehensive resource of mammalian protein complexes–2022*. Nucleic Acids Research, 51(D1), D539–D545.
- CORUM database: https://mips.helmholtz-muenchen.de/corum/
- Course reference: https://github.com/asishallab-group/SDAM_06_and_07_Data_Model_and_Server_Programming