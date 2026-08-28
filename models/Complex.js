// models/Complex.js
const { getDb } = require("../lib/db");
const { buildPagination, buildSort } = require("../lib/queryHelpers");
const { parseFilter } = require("../lib/queryParser");
const { compileSearchArg, fieldsToSearchArg, combineSearchArgs } = require("../lib/searchArgCompiler");

// Constants for sortable fields and default sort field
const SORTABLE_FIELDS = ["complex_id", "complex_name", "organism", "cell_line"];
const DEFAULT_SORT_FIELD = "complex_id";
// Constants for filterable fields
const FILTERABLE_FIELDS = ["complex_id", "complex_name", "organism", "cell_line", "purification_method", "pubmed_id"];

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

    // Compile the search argument and filter expression into SQL and parameters for the prepared statement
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
}

module.exports = Complex;