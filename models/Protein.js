// models/Protein.js
// This module defines the Protein class, which provides methods for interacting with the protein data in the database.
// It includes methods for retrieving a protein by its UniProt ID, searching for proteins with various filters and pagination, and optional CRUD operations (create, update, delete) for proteins.
// The Protein class interacts with the database using SQL queries and provides a structured interface for accessing protein data.
// The Protein class is designed to work with a SQLite database and uses prepared statements for secure and efficient data retrieval and manipulation.
// The class also includes error handling for validation and not found scenarios, ensuring that the application can gracefully handle unexpected situations.

// Import necessary modules and functions for database access, query parsing, search argument compilation, pagination, sorting, and error handling
const { getDb } = require("../lib/db");
const { parseFilter } = require("../lib/queryParser");
const { compileSearchArg, fieldsToSearchArg, combineSearchArgs } = require("../lib/searchArgCompiler");
const { buildPagination, buildSort } = require("../lib/queryHelpers");
const { ValidationError, NotFoundError } = require("../lib/errors");

// Constants for filterable and sortable fields, and the default sort field
const FILTERABLE_FIELDS = ["uniprot_id", "entrez_id", "gene_name", "gene_syn", "protein_name", "organism"];
const SORTABLE_FIELDS = ["uniprot_id", "gene_name", "protein_name"];
const DEFAULT_SORT_FIELD = "gene_name";

// The Protein class provides methods for interacting with the "protein" table in the database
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

  // Creates a new protein in the database with the provided data
  // data: an object containing the protein details (uniprot_id, entrez_id, gene_name, gene_syn, protein_name, organism)
  // Returns the newly created protein object
  // Throws a ValidationError if the uniprot_id is missing or invalid, or if a protein with the same uniprot_id already exists
  // Throws a NotFoundError if the protein could not be created for any other reason
  // Note: This method does not create any associated complexes; it only creates the protein entry in the database.
  //      If you want to associate the protein with complexes, you can use the addSubunit method in the Complex class after creating the protein.
  //      The protein will be added to the complex as a subunit.
  static createOne(data) {
    const db = getDb();
    // Validate the input data to ensure that uniprot_id is provided and is a non-empty string
    if (!data || typeof data.uniprot_id !== "string" || !data.uniprot_id.trim()) {
      throw new ValidationError("uniprot_id is required and must be a non-empty string");
    }
    const uniprotId = data.uniprot_id.trim();

    const existing = db.prepare("SELECT 1 FROM protein WHERE uniprot_id = ?").get(uniprotId);
    // Check if a protein with the same uniprot_id already exists in the database; if so, throw a ValidationError
    if (existing) throw new ValidationError(`Protein with UniProt ID ${uniprotId} already exists`);

    // Insert the new protein into the database using a prepared statement to prevent SQL injection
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

  // Updates an existing protein in the database with the provided data
  // uniprotId: the UniProt ID of the protein to update
  // data: an object containing the fields to update (entrez_id, gene_name, gene_syn, protein_name, organism)
  // Returns the updated protein object
  // Throws a NotFoundError if the protein with the specified uniprotId does not exist
  // Throws a ValidationError if no valid fields are provided for update
  // Note: This method does not update the uniprot_id itself; it only updates the other fields of the protein.
  //     If you want to change the uniprot_id, you would need to delete the existing protein and create a new one with the desired uniprot_id.
  //     The uniprot_id is considered a unique identifier for the protein and should not be changed.
  //     The method ensures that only allowed fields are updated, and any attempt to update uniprot_id will be ignored.
  //     The allowed fields for update are: entrez_id, gene_name, gene_syn, protein_name, and organism.
  //     If no valid fields are provided in the data object, a ValidationError will be thrown.
  static updateOne(uniprotId, data) {
    const db = getDb();
    const existing = this.getById(uniprotId);
    // Check if the protein with the specified uniprotId exists; if not, throw a NotFoundError
    if (!existing) throw new NotFoundError(`Protein with UniProt ID ${uniprotId} not found`);

    const allowedFields = ["entrez_id", "gene_name", "gene_syn", "protein_name", "organism"];
    const updates = Object.entries(data || {}).filter(([key]) => allowedFields.includes(key));
    // If no valid fields are provided for update, throw a ValidationError
    if (updates.length === 0) {
      throw new ValidationError(`No valid fields provided to update. Allowed: ${allowedFields.join(", ")}`);
    }

    // Build the SQL SET clause and parameters for the update query
    const setSql = updates.map(([key]) => `${key} = @${key}`).join(", ");
    const params = Object.fromEntries(updates);
    db.prepare(`UPDATE protein SET ${setSql} WHERE uniprot_id = @uniprot_id`).run({ ...params, uniprot_id: uniprotId });

    return this.getById(uniprotId);
  }

  // Deletes an existing protein from the database by its UniProt ID
  // uniprotId: the UniProt ID of the protein to delete
  // Returns the deleted protein object
  // Throws a NotFoundError if the protein with the specified uniprotId does not exist
  // Note: Deleting a protein will also remove its associated subunit links in the complex_subunit table due to ON DELETE CASCADE.
  //     The method ensures that the protein is removed from any complexes it was associated with, maintaining referential integrity in the database.
  static deleteOne(uniprotId) {
    const db = getDb();
    const existing = this.getById(uniprotId);
    // Check if the protein with the specified uniprotId exists; if not, throw a NotFoundError
    if (!existing) throw new NotFoundError(`Protein with UniProt ID ${uniprotId} not found`);

    // Delete the protein from the database using a prepared statement to prevent SQL injection
    db.prepare("DELETE FROM protein WHERE uniprot_id = ?").run(uniprotId);
    return existing;
  }
}

module.exports = Protein;