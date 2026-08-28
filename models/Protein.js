// models/Protein.js
const { getDb } = require("../lib/db");

class Protein {
  // Retrieves a protein by its UniProt ID from the database, including its associated complexes
  // uniprotId: the UniProt ID of the protein to retrieve
  // Returns an object containing the protein details and its associated complexes, or null if not found
  static getById(uniprotId) {
    const db = getDb();
    // Query the database to get the protein details by UniProt ID
    const protein = db.prepare("SELECT * FROM protein WHERE uniprot_id = ?").get(uniprotId);
    // If the protein is not found, return null
    if (!protein) return null;

    // Query the database to get the complexes associated with the protein
    const complexes = db
      .prepare(
        `SELECT c.complex_id, c.complex_name, c.organism
         FROM complex_subunit cs
         JOIN complex c ON c.complex_id = cs.complex_id
         WHERE cs.uniprot_id = ?
         ORDER BY c.complex_name`
      )
      .all(uniprotId);

    // Return the protein details along with its associated complexes
    return { ...protein, complexes };
  }
}

module.exports = Protein;