// scripts/validate_seed_data.js
//
// Coming soon: Validate the seed data in corum.db against the original CORUM data file
//
// To run: node scripts/validate_seed_data.js
// Prerequisite: corum.db must already exist (node import.js).

const fs = require("fs");
const path = require("path");

const FORMATTED_FILE = path.join(__dirname, "..", "material", "corum_hs_data_formatted.txt");


function main() {
  // Check if the formatted CORUM data file exists
  if (!fs.existsSync(FORMATTED_FILE)) {
    console.error(
      `Error: ${FORMATTED_FILE} not found.\n` +
      'Please check that the file exists and is in the correct location.'
    );
    process.exit(1);
  }
  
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
    groups.get(id).genes.add(geneId);
  }

  console.log(`Complexes in corum_hs_data_formatted.txt: ${groups.size}`);
}

main();
