// scripts/generate_seed_sql.js
//
// Reads the raw CORUM data (material/allComplexes.txt) and uses it to generate
// genuine SQL INSERT statements in sql/seed.sql
//
// To run: node scripts/generate_seed_sql.js


// ------------------------------------------------------------
// Setup
// ------------------------------------------------------------

// Note: This script is not yet complete
//   It currently only reads the header and counts the number of data lines
const fs = require("fs");
const path = require("path");

// Paths to the input data file and the output SQL file
const DATA_FILE = path.join(__dirname, "..", "material", "allComplexes.txt");
const OUTPUT_FILE = path.join(__dirname, "..", "sql", "seed.sql");


// ------------------------------------------------------------
// Utility functions to help with SQL generation
// ------------------------------------------------------------

// Normalizes a value for SQL insertion
//   If the value is undefined, "None", or an empty string, it returns null
//   Otherwise, it returns the original value.
function normalize(value) {
  if (value === undefined || value === "None" || value === "") return null;
  return value;
}


// Decodes Unicode escape sequences in a string (e.g., "\uXXXX" to the corresponding character)
//   Some CORUM data contains Unicode escape sequences (e.g., "\u2013" for an en dash)
//   e.g., "SWI\u2013SNF" should be decoded to "SWI–SNF"
function decodeUnicodeEscapes(str) {
  return str.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}


// Converts a value to a SQL literal for insertion into an SQL statement
//   If the value is null or undefined, it returns "NULL"
//   If the value is a number, it returns the number as a string (or "NULL" if it's not finite)
//   Otherwise, it decodes any Unicode escape sequences, escapes single quotes, and wraps the value in single quotes
function sqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  const decoded = decodeUnicodeEscapes(String(value));
  const escaped = decoded.replace(/'/g, "''");
  return `'${escaped}'`;
}


// Generates an SQL INSERT statement for a given table, columns, and values
//   If orIgnore is true, it generates an "INSERT OR IGNORE" statement instead of a regular "INSERT"
function insertStatement(table, columns, values, { orIgnore = false } = {}) {
  const verb = orIgnore ? "INSERT OR IGNORE" : "INSERT";
  const cols = columns.join(", ");
  const vals = values.map(sqlLiteral).join(", ");
  return `${verb} INTO ${table} (${cols}) VALUES (${vals});`;
}


// Splits a semicolon-separated list into an array
//   If the value is undefined, "None", or an empty string, it returns an empty array
//   Otherwise, it splits the value by semicolons and returns the resulting array
function splitList(value) {
  if (value === undefined || value === "None" || value === "") return [];
  return value.split(";");
}

// Splits a semicolon-separated list into an array and ensures that the resulting array has the expected length
//   If the value is "None", it returns an array of nulls with the expected length
//   Otherwise, it splits the value by semicolons, filters out any empty strings, and returns the resulting array
function alignedSplit(raw, expectedLength) {
  if (raw === "None") return new Array(expectedLength).fill(null);
  return raw.split(/;(?!\s)/).filter((p) => p !== "");
}

// ------------------------------------------------------------
// Main
// ------------------------------------------------------------

// The main function reads the raw CORUM data file, processes each line to generate SQL INSERT 
// statements for complexes, proteins, GO terms, and FunCat terms, and writes the generated SQL statements 
// to the output file.
function main() {
  // Read the raw data file
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  // Split the raw data into lines and filter out any empty lines
  const lines = raw.split("\n").filter((l) => l.trim().length > 0);
  // Split the first line (header) into columns using tab as the delimiter
  const header = lines[0].split("\t");

  // Log the number of columns in the header and the number of data lines found
  console.log(`Header has ${header.length} columns, ${lines.length - 1} data lines found.`);

  // Create a map to store protein statements
  //   key: uniprot_id 
  //   value: corresponding SQL statement
  const proteinStatements = new Map(); // uniprot_id -> statement
  const goTermStatements = new Map(); // go_id -> statement
  const funcatStatements = new Map(); // funcat_id -> statement
  let skippedMismatch = 0;

  // Prepare the output SQL file
  const out = [];
  out.push("-- sql/seed.sql");
  out.push("-- Automatically generated from data/allComplexes.txt by scripts/generate_seed_sql.js");
  out.push("");
  // Start a transaction to ensure that all inserts are treated as a single unit of work
  out.push("BEGIN TRANSACTION;");
  out.push("");

  // Process each data line and generate SQL INSERT statements
  for (let i = 1; i < lines.length; i++) {
    // Split the current line into columns using tab as the delimiter
    const cols = lines[i].split("\t");
    // Check if the number of columns matches the header length
    if (cols.length !== header.length) {
      // If the number of columns does not match, log a warning and skip this line
      console.warn(`Line ${i + 1} skipped: ${cols.length} instead of ${header.length} columns.`);
      continue;
    }

    // Destructure the columns into individual variables for easier access
    const [
      complexId, complexName, organism, synonyms, cellLine, uniprotIds, entrezIds, purification,
      goIds,goDescriptions, funcatIds, funcatDescriptions, pubmedId, complexComment,
      diseaseComment, subunitsComment, swissprotOrganism, proteinNames, geneNames, geneSyns,
      // Keep trailing comma for consistent formatting
    ] = cols;

    // Generate an SQL INSERT statement for the "complex" table using the extracted values
    out.push(
      insertStatement(
        // Table name
        "complex",
        // Columns to insert
        [
            "complex_id", "complex_name", "organism", "synonyms", "cell_line", "purification_method", 
            "pubmed_id", "complex_comment", "disease_comment", "subunits_comment"
        ],
        // Values to insert, normalized and converted as needed
        [
          Number(complexId), complexName, normalize(organism) || "Human", normalize(synonyms),
          normalize(cellLine), normalize(purification), pubmedId ? Number(pubmedId) : null,
          normalize(complexComment), normalize(diseaseComment), normalize(subunitsComment),
        ]
      )
    );

    // --- Proteins + complex_subunit ---
    // Split the semicolon-separated lists into arrays
    const uniprotList = splitList(uniprotIds); // Anchor list for alignment
    const n_subunits = uniprotList.length; // Number of subunits for this complex

    const entrezList = alignedSplit(entrezIds, n_subunits);
    const proteinNameList = alignedSplit(proteinNames, n_subunits);
    const geneNameList = alignedSplit(geneNames, n_subunits);
    const geneSynList = alignedSplit(geneSyns, n_subunits);
    const swissprotOrgList = alignedSplit(swissprotOrganism, n_subunits);
    // Check if the lengths of the other lists match the length of the UniProt list
    // The UniProt ID is the anchor -> we check against it
    const entrezAligned = entrezList.length === n_subunits;
    const namesAligned = proteinNameList.length === n_subunits;
    const geneAligned = geneNameList.length === n_subunits;
    const synAligned = geneSynList.length === n_subunits;
    const orgAligned = swissprotOrgList.length === n_subunits;

    // If any of the lists are not aligned with the UniProt list, increment the skippedMismatch counter
    if (!orgAligned) skippedMismatch++;
    // Debugging
    //!entrezAligned || !namesAligned || !geneAligned || !synAligned || !orgAligned
    // After bug fix -> 52
    // old -> 148
    // entrezAligned -> 0
    // namesAligned -> 0
    // geneAligned -> 0
    // synAligned -> 52
    // orgAligned -> 0

    // --- Proteins + complex_subunit ---
    // Iterate over each UniProt ID and generate SQL INSERT statements for the "protein" and "complex_subunit" tables
    uniprotList.forEach((uniprotId, idx) => {
      // Skip if the UniProt ID is empty
      if (!uniprotId) return; 
      // If the protein statement for this UniProt ID has not been generated yet, create it
      if (!proteinStatements.has(uniprotId)) {
        proteinStatements.set(
          uniprotId,
          insertStatement(
            // Table name
            "protein",
            // Columns to insert
            [
              "uniprot_id", "entrez_id", "gene_name", "gene_syn", "protein_name", "organism"
            ],
            // Values to insert, normalized and converted as needed
            [
              uniprotId,
              entrezAligned && entrezList[idx] ? Number(entrezList[idx]) || null : null,
              geneAligned ? normalize(geneNameList[idx]) : null,
              synAligned ? normalize(geneSynList[idx]) : null,
              namesAligned ? normalize(proteinNameList[idx]) : null,
              orgAligned ? normalize(swissprotOrgList[idx]) : null,
            ],
            { orIgnore: true }
          )
        );
      }

      // Add the protein INSERT statement to the output
      out.push(
        insertStatement("complex_subunit", ["complex_id", "uniprot_id"], [Number(complexId), uniprotId], { orIgnore: true })
      );
    });


    // --- GO Terms ---
    // Split the semicolon-separated lists of GO IDs and descriptions into arrays
    const goIdList = splitList(goIds);
    const goDescList = splitList(goDescriptions);
    // Check if the lengths of the GO ID list and GO description list are aligned
    const goAligned = goDescList.length === goIdList.length;
    // if (!goAligned) skippedMismatch++;
    // -> 0
    
    // Iterate over each GO ID and generate SQL INSERT statements for the "go_term" and "complex_go_term" tables
    goIdList.forEach((goId, idx) => {
      // Skip if the GO ID is empty
      if (!goId) return;
      // If the GO term statement for this GO ID has not been generated yet, create it
      if (!goTermStatements.has(goId)) {
        goTermStatements.set(
          goId,
          insertStatement("go_term", ["go_id", "description"], [goId, goAligned ? normalize(goDescList[idx]) : null], { orIgnore: true })
        );
      }

      // Add the complex_go_term INSERT statement to the output
      out.push(insertStatement("complex_go_term", ["complex_id", "go_id"], [Number(complexId), goId], { orIgnore: true }));
    });


    // --- FunCat Terms ---
    const funcatIdList = splitList(funcatIds);
    const funcatDescList = splitList(funcatDescriptions);
    const funcatAligned = funcatDescList.length === funcatIdList.length;
    // if (!funcatAligned) skippedMismatch++;
    // -> 0

    funcatIdList.forEach((funcatId, idx) => {
      if (!funcatId) return;
      if (!funcatStatements.has(funcatId)) {
        funcatStatements.set(
          funcatId,
          insertStatement("funcat_term", ["funcat_id", "description"], [funcatId, funcatAligned ? normalize(funcatDescList[idx]) : null], { orIgnore: true })
        );
      }
      out.push(insertStatement("complex_funcat_term", ["complex_id", "funcat_id"], [Number(complexId), funcatId], { orIgnore: true }));
    });
  }


  // Commit the transaction to finalize the inserts
  //   Deduplicate the collected protein/term statements before the lines that reference 
  //   them via foreign keys, so that the insertion order respects the foreign key constraints
  const finalOut = [
    ...out.slice(0, 4), // BEGIN TRANSACTION + blank line
    // Deduplicated protein statements
    "-- Proteins (deduplicated)",
    ...proteinStatements.values(),
    "",
    // Deduplicated GO term statements
    "-- GO Terms (deduplicated)",
    ...goTermStatements.values(),
    "",
    // Deduplicated FunCat term statements
    "-- FunCat Terms (deduplicated)",
    ...funcatStatements.values(),
    "",
    // Complex tables and join tables
    "-- Complex tables and all join tables",
    ...out.slice(4),
    "",
    "COMMIT;",
    "",
  ];

  // Write the generated SQL statements to the output file
  fs.writeFileSync(OUTPUT_FILE, finalOut.join("\n"), "utf-8");

  // Log the results of the SQL generation process
  console.log(`Generated SQL file: ${OUTPUT_FILE}`);
  console.log(`Proteins: ${proteinStatements.size}, GO-Terms: ${goTermStatements.size}, FunCat-Terms: ${funcatStatements.size}`);
  console.log(`Complexes with mismatched subunits: ${skippedMismatch}`);
}

main();