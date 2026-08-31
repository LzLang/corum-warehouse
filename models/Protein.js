// models/Protein.js
const { getDb } = require("../lib/db");
const { parseFilter } = require("../lib/queryParser");
const { compileSearchArg, fieldsToSearchArg, combineSearchArgs } = require("../lib/searchArgCompiler");
const { buildPagination, buildSort } = require("../lib/queryHelpers");
const { ValidationError, NotFoundError } = require("../lib/errors");

// Constants for filterable and sortable fields, and the default sort field
const FILTERABLE_FIELDS = ["uniprot_id", "entrez_id", "gene_name", "gene_syn", "protein_name", "organism"];
const SORTABLE_FIELDS = ["uniprot_id", "gene_name", "protein_name"];
const DEFAULT_SORT_FIELD = "gene_name";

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



  // Searches for proteins in the database with pagination and sorting support
  // searchArg: the search argument structure (object) to filter the results
  // simpleParams: an object containing simple field-value pairs to include in the search
  // filter: a filter expression string (e.g., "organism=Human")
  // page: the page number for pagination (default: 1)
  // limit: the number of results per page (default: 10)
  // sortBy: the field to sort by (default: "gene_name")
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

    // Query the database to get the total count of proteins matching the filter criteria
    const total = db.prepare(`SELECT COUNT(*) AS c FROM protein ${whereClause}`).get(...whereParams).c;
    // Build the sort SQL and parameters based on the provided sortBy and sortOrder
    const { orderSql, sortInfo } = buildSort({ sortBy, sortOrder }, SORTABLE_FIELDS, DEFAULT_SORT_FIELD);
    // Build the pagination SQL and parameters based on the provided page and limit
    const { limitSql, limitParams, pageInfo } = buildPagination({ page, limit });
    // Query the database to get the proteins matching the filter criteria, sorted and paginated
    const rows = db
      .prepare(`SELECT * FROM protein ${whereClause} ${orderSql} ${limitSql}`)
      .all(...whereParams, ...limitParams);

    // Return the retrieved proteins along with pagination and sorting information
    return { data: rows, pagination: { ...pageInfo, total }, sort: sortInfo };
  }

  // ============================================================
  // Optional CRUD extension, analogous to Complex.js.
  // ============================================================

  // uniprot_id is TEXT PRIMARY KEY (no auto-increment possible) - the
  // client MUST supply it explicitly, unlike Complex.createOne().
  static createOne(data) {
    const db = getDb();

    if (!data || typeof data.uniprot_id !== "string" || !data.uniprot_id.trim()) {
      throw new ValidationError("uniprot_id is required and must be a non-empty string");
    }
    const uniprotId = data.uniprot_id.trim();

    const existing = db.prepare("SELECT 1 FROM protein WHERE uniprot_id = ?").get(uniprotId);
    if (existing) throw new ValidationError(`Protein with UniProt ID ${uniprotId} already exists`);

    db.prepare(
      `INSERT INTO protein (uniprot_id, entrez_id, gene_name, gene_syn, protein_name, organism)
       VALUES (@uniprot_id, @entrez_id, @gene_name, @gene_syn, @protein_name, @organism)`
    ).run({
      uniprot_id: uniprotId,
      entrez_id: data.entrez_id ?? null,
      gene_name: data.gene_name ?? null,
      gene_syn: data.gene_syn ?? null,
      protein_name: data.protein_name ?? null,
      organism: data.organism ?? null,
    });

    return this.getById(uniprotId);
  }

  static updateOne(uniprotId, data) {
    const db = getDb();
    const existing = this.getById(uniprotId);
    if (!existing) throw new NotFoundError(`Protein with UniProt ID ${uniprotId} not found`);

    const allowedFields = ["entrez_id", "gene_name", "gene_syn", "protein_name", "organism"];
    const updates = Object.entries(data || {}).filter(([key]) => allowedFields.includes(key));
    if (updates.length === 0) {
      throw new ValidationError(`No valid fields provided to update. Allowed: ${allowedFields.join(", ")}`);
    }

    const setSql = updates.map(([key]) => `${key} = @${key}`).join(", ");
    const params = Object.fromEntries(updates);
    db.prepare(`UPDATE protein SET ${setSql} WHERE uniprot_id = @uniprot_id`).run({ ...params, uniprot_id: uniprotId });

    return this.getById(uniprotId);
  }

  // complex_subunit rows are cleaned up automatically via ON DELETE CASCADE -
  // a deleted protein disappears from all complex subunit lists too.
  static deleteOne(uniprotId) {
    const db = getDb();
    const existing = this.getById(uniprotId);
    if (!existing) throw new NotFoundError(`Protein with UniProt ID ${uniprotId} not found`);

    db.prepare("DELETE FROM protein WHERE uniprot_id = ?").run(uniprotId);
    return existing;
  }
}

module.exports = Protein;