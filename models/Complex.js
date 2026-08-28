// models/Complex.js
const { getDb } = require("../lib/db");
const { buildPagination } = require("../lib/queryHelpers");

class Complex {
  // Retrieves a complex by its ID from the database, including its subunits, GO terms, and FunCat terms
  static getById(id) {
    const db = getDb();

    // Query the database to get the complex details
    const complex = db.prepare("SELECT * FROM complex WHERE complex_id = ?").get(id);
    if (!complex) return null;

    // Query the database to get the subunitsassociated with the complex
    const subunits = db
      .prepare(
        `SELECT p.uniprot_id, p.gene_name, p.protein_name, p.entrez_id
         FROM complex_subunit cs
         JOIN protein p ON p.uniprot_id = cs.uniprot_id
         WHERE cs.complex_id = ?
         ORDER BY p.gene_name`
      )
      .all(id);

    // Query the database to get the GO terms associated with the complex
    const goTerms = db
      .prepare(
        `SELECT g.go_id, g.description
         FROM complex_go_term cg JOIN go_term g ON g.go_id = cg.go_id
         WHERE cg.complex_id = ? ORDER BY g.go_id`
      )
      .all(id);

    // Query the database to get the FunCat terms associated with the complex
    const funcatTerms = db
      .prepare(
        `SELECT f.funcat_id, f.description
         FROM complex_funcat_term cf JOIN funcat_term f ON f.funcat_id = cf.funcat_id
         WHERE cf.complex_id = ? ORDER BY f.funcat_id`
      )
      .all(id);

    // Return the complex details along with its subunits, GO terms, and FunCat terms
    return { ...complex, subunits, goTerms, funcatTerms };
  }

  // Searches for complexes in the database with pagination support
  static search({ page, limit } = {}) {
    const db = getDb();

    // Get the total count of complexes in the database
    const total = db.prepare("SELECT COUNT(*) AS c FROM complex").get().c;
    // Build the pagination SQL and parameters based on the provided page and limit
    const { limitSql, limitParams, pageInfo } = buildPagination({ page, limit });
    // Query the database to get the complexes with pagination applied
    const rows = db.prepare(`SELECT * FROM complex ${limitSql}`).all(...limitParams);

    // Return the complexes along with pagination information
    return { data: rows, pagination: { ...pageInfo, total } };
  }
}

module.exports = Complex;