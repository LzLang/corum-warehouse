// scripts/validate_seed_data.js
//
// Uses material/corum_hs_data_formatted.txt as an INDEPENDENT verification source to
// cross-check the data generated from allComplexes.txt in corum.db.
//
// Why not import it as a primary source as well? corum_hs_data_formatted.txt
// is already in a pre-processed long format (only id, complex_name, GeneID)
// for 2,357 human complexes – a mere subset of what we derive more comprehensively from
// allComplexes.txt (including UniProt IDs, GO-/
// FunCat terms, publications, etc.). Importing it separately into the schema
// would duplicate exactly the same facts. Instead,
// we are actively using it here as a second, independent CORUM source for
// data quality assurance.
//
// IMPORTANT: the ‘id’ column in corum_hs_data_formatted.txt is NOT a genuine
// CORUM ComplexID (we only realised this during validation: id=33 is labelled
// as ‘Prefoldin’ there, whilst the genuine CORUM ComplexID for ‘Prefoldin
// complex’ is 112). The file presumably originates from a different
// CORUM version with its own, filtered numbering scheme (only complexes
// with complete Entrez gene assignments; hence only 2,357 instead of the
// 3,684+ complexes in our main source). We therefore match using the
// complex name (with or without the “complex” suffix) and then check for
// gene set overlap, rather than relying on the ID.
//
// Command: node scripts/validate_seed_data.js
// Prerequisite: corum.db must already exist (node import.js).



// ------------------------------------------------------------
// Setup
// ------------------------------------------------------------
const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

// Path to the formatted CORUM data file (corum_hs_data_formatted.txt)
const FORMATTED_FILE = path.join(__dirname, "..", "material", "corum_hs_data_formatted.txt");
// Path to the SQLite database file (corum.db)
const DB_FILE = path.join(__dirname, "..", "db", "corum.db");


// ------------------------------------------------------------
// Utility functions
// ------------------------------------------------------------

// Normalize a complex name by converting it to lowercase, trimming whitespace,
// removing the word "complex" at the end, and replacing multiple spaces with a single space
function normalizeName(name) {
  return name.toLowerCase().trim().replace(/\s+complex$/, "").replace(/\s+/g, " ");
}

// Calculate the Jaccard similarity between two sets
function jaccard(setA, setB) {
  const intersection = [...setA].filter((x) => setB.has(x)).length;
  const union = new Set([...setA, ...setB]).size;
  return union === 0 ? 0 : intersection / union;
}


// ------------------------------------------------------------
// Main
// ------------------------------------------------------------
function main() {
  // Check if the formatted CORUM data file exists
  if (!fs.existsSync(FORMATTED_FILE)) {
    console.error(
      `Error: ${FORMATTED_FILE} not found.\n` +
      'Please check that the file exists and is in the correct location.'
    );
    process.exit(1);
  }

  // Check if the SQLite database file exists
  if (!fs.existsSync(DB_FILE)) {
    console.error(
      `Error: ${DB_FILE} not found.\n` +
      'Please check that the file exists and is in the correct location.\n' +
      `Please run 'node import.js' first.`
    );
    process.exit(1);
  }

  // Open the SQLite database in read-only mode
  const db = new Database(DB_FILE, { readonly: true, fileMustExist: true });

  // --- Index the database by complex_id ---
  // Query the database to get all human complexes and their associated gene names
  const ourComplexes = db.prepare(
    `SELECT c.complex_id, c.complex_name,
      GROUP_CONCAT(p.gene_name) AS genes,
      GROUP_CONCAT(p.gene_name || ':' || COALESCE(p.gene_syn, '')) AS gene_syn_pairs
    FROM complex c
    LEFT JOIN complex_subunit cs ON cs.complex_id = c.complex_id
    LEFT JOIN protein p ON p.uniprot_id = cs.uniprot_id
    WHERE c.organism = 'Human'
    GROUP BY c.complex_id`
  ).all();

  const byId = new Map(); // complex_id (String) -> Set<gene_name>
  const byName = new Map(); // normalisierter Name -> [{complex_id, genes}]

  for (const row of ourComplexes) {
    const genes = new Set((row.genes || "").split(",").filter(Boolean));
    byId.set(String(row.complex_id), genes);

    const key = normalizeName(row.complex_name);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push({ complex_id: row.complex_id, genes });
  }

  console.log(`Human complexes (by ID): ${byId.size}`);
  console.log(`Human complexes (by Name): ${byName.size}`);

  // --- Read Formatted CORUM Data and group by id ---
  // Read the formatted CORUM data file and split it into lines
  const raw = fs.readFileSync(FORMATTED_FILE, "utf-8");
  const lines = raw.split("\n").filter((l) => l.trim().length > 0);

  // Group the formatted file by id (id, complex_name, GeneID per line)
  const groups = new Map(); // id -> {name, genes:Set}
  for (let i = 1; i < lines.length; i++) {
    // Skip the header line (i=0)
    const [id, complexName, geneId] = lines[i].split("\t");
    // Skip lines with missing id or geneId
    if (!id || !geneId) continue;
    // Create a new group for the id if it doesn't exist, and add the geneId to the group's genes set
    if (!groups.has(id)) groups.set(id, { name: complexName, genes: new Set() });
    // Add the geneId to the group's genes set, trimming whitespace
    groups.get(id).genes.add(geneId.trim());
  }

  // --- Matching: direct ID + name-fallback for unnumbered complexes ---
  let exactMatch = 0;
  let partialMatch = 0;
  let renumbered = 0;
  let notFound = 0;

  for (const [id, group] of groups) {
    const direct = byId.get(id);

    if (direct) {
      jaccard(group.genes, direct) === 1 ? exactMatch++ : partialMatch++;
      continue;
    }

    // Invalid ID -> search for renumbered version by name and gene set
    const key = normalizeName(group.name);
    const candidates = byName.get(key) || [];
    const best = candidates.reduce(
      (a, b) => (jaccard(group.genes, a?.genes ?? new Set()) >= jaccard(group.genes, b.genes) ? a : b),
      null
    );
    const similarity = best ? jaccard(group.genes, best.genes) : 0;
    similarity > 0.5 ? renumbered++ : notFound++;
  }

  console.log(`Complexes in corum_hs_data_formatted.txt: ${groups.size}`);
  console.log(`Exact matches: ${exactMatch}`);
  console.log(`Partial matches: ${partialMatch}`);
  console.log(`Renumbered: ${renumbered}`);
  console.log(`Not found: ${notFound}`);

  // --- Matching with global synonym resolution ---
  const byIdWithSyn = new Map(); // complex_id -> { genes, localSynonyms }
  // Build a map of synonyms to current gene names from the database
  for (const row of ourComplexes) {
    const genes = new Set((row.genes || "").split(",").filter(Boolean));
    const localSynonyms = new Map();
    if (row.gene_syn_pairs) {
    // Each row contains gene_syn_pairs in the format "currentName:syn1 syn2,syn3 syn4,..."
      for (const pair of row.gene_syn_pairs.split(",")) {
        const idx = pair.indexOf(":");
        const currentName = pair.slice(0, idx);
        const synField = pair.slice(idx + 1);
        if (!synField) continue;
        // Split the synField by spaces, filter out empty strings, and map each synonym to the current gene name
        synField.split(/[;\s]+/).filter(Boolean).forEach((syn) => localSynonyms.set(syn, currentName));
      }
    }
    byIdWithSyn.set(String(row.complex_id), { genes, localSynonyms });
  }

  // Count exact matches with global synonym resolution and regressions
  let exactWithSyn = 0, resolvedBySyn = 0, stillPartial = 0, regressions = 0;
  exactMatch = 0; // Reset exactMatch for comparison with synonym resolution
  // For each group in the formatted CORUM data, check if it matches the database after resolving synonyms
  for (const [id, group] of groups) {
    const entry = byIdWithSyn.get(id);
    if (!entry) continue;
    // Calculate the Jaccard similarity between the original gene set and the database gene set
    const simRaw = jaccard(group.genes, entry.genes);
    if (simRaw === 1) exactMatch++;
    // Translate the gene names in the group using the synonymToCurrentName map
    const translated = new Set(
      [...group.genes].map((g) => (entry.genes.has(g) ? g :entry.localSynonyms.get(g) || g))
    );
    // Calculate the Jaccard similarity between the translated gene set and the database gene set
    const simT = jaccard(translated, entry.genes);
    let simFinal = simT;
    // If the similarity with synonyms is not 1, calculate the Jaccard similarity using lowercase gene names
    if (simT !== 1) {
      const lowerTranslated = new Set([...translated].map((g) => g.toLowerCase()));
      const lowerOurs = new Set([...entry.genes].map((g) => g.toLowerCase()));
      simFinal = jaccard(lowerTranslated, lowerOurs);
    }
    // Count exact matches with global synonym resolution and regressions
    if (simFinal === 1) {
      exactWithSyn++;
      if (simRaw !== 1) resolvedBySyn++;
    } else stillPartial++;
    if (simRaw === 1 && simT !== 1) regressions++;
  }

  console.log("\n--- Final Results: without vs. with synonym resolution ---");
  console.log(`Exact WITHOUT synonym resolution: ${exactMatch}`);
  console.log(`Exact WITH synonym resolution:  ${exactWithSyn}`);
  console.log(`  of which newly resolved by gene_syn: ${resolvedBySyn}`);
  console.log(`Still different (no evidence): ${stillPartial}`);
  console.log(`Regressions: ${regressions}`);

  db.close();
}

main();
