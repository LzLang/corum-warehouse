// models/Complex.js
const { getDb } = require("../lib/db");
const { buildPagination, buildSort } = require("../lib/queryHelpers");
const { parseFilter } = require("../lib/queryParser");
const { compileSearchArg, fieldsToSearchArg, combineSearchArgs } = require("../lib/searchArgCompiler");
const { ValidationError, NotFoundError } = require("../lib/errors");

// Constants for sortable fields and default sort field
const SORTABLE_FIELDS = ["complex_id", "complex_name", "organism", "cell_line"];
const DEFAULT_SORT_FIELD = "complex_id";
// Constants for filterable fields
const FILTERABLE_FIELDS = [
  "complex_id",
  "complex_name",
  "organism",
  "cell_line",
  "purification_method",
  "pubmed_id",
  "synonyms",
  "complex_comment",
  "disease_comment",
  "subunits_comment",
];

class Complex {
  // Retrieves a complex by its ID from the database, including its subunits, GO terms, and FunCat terms
  // id: the ID of the complex to retrieve
  // Returns an object containing the complex details and its associated subunits, GO terms, and FunCat terms, or null if not found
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

  // Searches for complexes in the database with pagination and sorting support
  // searchArg: the search argument structure (object) to filter the results
  // simpleParams: an object containing simple field-value pairs to include in the search
  // filter: a filter expression string (e.g., "organism=Human")
  // page: the page number for pagination (default: 1)
  // limit: the number of results per page (default: 10)
  // sortBy: the field to sort by (default: "complex_id")
  // sortOrder: the sort order (default: "ASC")
  // Returns an object containing the search results, pagination info, and sorting info
  static search({ searchArg, simpleParams, filter, page, limit, sortBy, sortOrder } = {}) {
    const db = getDb();

    // Prepare an array to hold SQL fragments and parameters for the WHERE clause
    const fragments = [];
    // Convert simple field-value pairs into a search argument structure
    const implicitArg = fieldsToSearchArg(simpleParams, FILTERABLE_FIELDS);
    // Combine the implicit search argument with the provided search argument, if any
    const combinedArg = combineSearchArgs(searchArg, implicitArg);
    // If a combined search argument is available, compile it into SQL and parameters
    if (combinedArg) fragments.push(compileSearchArg(combinedArg, FILTERABLE_FIELDS));
    // If a filter expression is provided, parse it into SQL and parameters
    if (filter) fragments.push(parseFilter(filter, FILTERABLE_FIELDS));

    // Build the WHERE clause and parameters for the SQL query based on the compiled search argument and filter expression
    const whereSql = fragments.map((f) => `(${f.sql})`).join(" AND ");
    const whereParams = fragments.flatMap((f) => f.params);
    const whereClause = whereSql ? `WHERE ${whereSql}` : "";

    // Query the database to get the total count of complexes matching the filter criteria
    const total = db.prepare(`SELECT COUNT(*) AS c FROM complex ${whereClause}`).get(...whereParams).c;
    // Build the sort SQL and parameters based on the provided sortBy and sortOrder
    const { orderSql, sortInfo } = buildSort({ sortBy, sortOrder }, SORTABLE_FIELDS, DEFAULT_SORT_FIELD);
    // Build the pagination SQL and parameters based on the provided page and limit
    const { limitSql, limitParams, pageInfo } = buildPagination({ page, limit });
    // Query the database to get the complexes matching the filter criteria, sorted and paginated
    const rows = db
      .prepare(`SELECT * FROM complex ${whereClause} ${orderSql} ${limitSql}`)
      .all(...whereParams, ...limitParams);

    // Return the retrieved complexes along with pagination and sorting information
    return { data: rows, pagination: { ...pageInfo, total }, sort: sortInfo };
  }

  // ============================================================
  // Optional CRUD extension (not part of the core read-only requirement,
  // see README) - demonstrates create/update/delete.
  // ============================================================

  // complex_id is NOT supplied by the client: SQLite assigns it
  // automatically (INTEGER PRIMARY KEY without an explicit value -> next
  // free rowid), avoiding any collision with imported CORUM IDs.
  static createOne(data) {
    const db = getDb();

    if (!data || typeof data.complex_name !== "string" || !data.complex_name.trim()) {
      throw new ValidationError("complex_name is required and must be a non-empty string");
    }

    const result = db
      .prepare(
        `INSERT INTO complex
          (complex_name, organism, synonyms, cell_line, purification_method, pubmed_id, complex_comment, disease_comment, subunits_comment)
         VALUES
          (@complex_name, @organism, @synonyms, @cell_line, @purification_method, @pubmed_id, @complex_comment, @disease_comment, @subunits_comment)`
      )
      .run({
        complex_name: data.complex_name.trim(),
        organism: data.organism || "Human",
        synonyms: data.synonyms ?? null,
        cell_line: data.cell_line ?? null,
        purification_method: data.purification_method ?? null,
        pubmed_id: data.pubmed_id ?? null,
        complex_comment: data.complex_comment ?? null,
        disease_comment: data.disease_comment ?? null,
        subunits_comment: data.subunits_comment ?? null,
      });

    return this.getById(result.lastInsertRowid);
  }

  // Updates individual fields of an existing complex. Only the columns
  // listed in allowedFields may be changed (complex_id itself is
  // intentionally not updatable).
  static updateOne(id, data) {
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) throw new NotFoundError(`Complex with ID ${id} not found`);

    const allowedFields = [
      "complex_name", "organism", "synonyms", "cell_line",
      "purification_method", "pubmed_id", "complex_comment",
      "disease_comment", "subunits_comment",
    ];
    const updates = Object.entries(data || {}).filter(([key]) => allowedFields.includes(key));
    if (updates.length === 0) {
      throw new ValidationError(`No valid fields provided to update. Allowed: ${allowedFields.join(", ")}`);
    }

    const setSql = updates.map(([key]) => `${key} = @${key}`).join(", ");
    const params = Object.fromEntries(updates);
    db.prepare(`UPDATE complex SET ${setSql} WHERE complex_id = @complex_id`).run({ ...params, complex_id: id });

    return this.getById(id);
  }

  // complex_subunit/complex_go_term/complex_funcat_term rows are cleaned up
  // automatically via the ON DELETE CASCADE constraints in schema.sql.
  static deleteOne(id) {
    const db = getDb();
    const existing = this.getById(id);
    if (!existing) throw new NotFoundError(`Complex with ID ${id} not found`);

    db.prepare("DELETE FROM complex WHERE complex_id = ?").run(id);
    return existing;
  }

  // Links an existing protein as a subunit to this complex (complex_subunit
  // is the many-to-many junction table, see schema.sql). Neither
  // Complex.createOne nor Protein.createOne creates this link automatically
  // - a freshly created complex has 0 subunits, a freshly created protein
  // belongs to 0 complexes, until this method (or removeSubunit) is called
  // explicitly.
  static addSubunit(complexId, uniprotId) {
    const db = getDb();
    const complex = this.getById(complexId);
    if (!complex) throw new NotFoundError(`Complex with ID ${complexId} not found`);

    const protein = db.prepare("SELECT 1 FROM protein WHERE uniprot_id = ?").get(uniprotId);
    if (!protein) throw new ValidationError(`Protein with UniProt ID ${uniprotId} does not exist`);

    db.prepare("INSERT OR IGNORE INTO complex_subunit (complex_id, uniprot_id) VALUES (?, ?)").run(complexId, uniprotId);
    return this.getById(complexId);
  }

  // Removes a subunit link again (does NOT delete the protein itself, only
  // the entry in complex_subunit).
  static removeSubunit(complexId, uniprotId) {
    const db = getDb();
    db.prepare("DELETE FROM complex_subunit WHERE complex_id = ? AND uniprot_id = ?").run(complexId, uniprotId);
    return this.getById(complexId);
  }
}

module.exports = Complex;