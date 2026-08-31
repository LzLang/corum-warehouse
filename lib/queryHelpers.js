// lib/queryHelpers.js
// Helper functions for building SQL queries with pagination and sorting.
// These functions are used in the Protein and Complex models to construct SQL queries based on user input.

// Constants for default and maximum limits for pagination
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 200;

// Builds the SQL LIMIT and OFFSET clause based on the provided page and limit parameters
// page: the page number (1-based index)
// limit: the number of records per page
// Returns an object containing the SQL LIMIT and OFFSET clause, the limit parameters, and the page information
function buildPagination({ page, limit } = {}) {
  // Parse the limit parameter and ensure it is a valid number within the allowed range
  let parsedLimit = parseInt(limit, 10);
  if (!Number.isFinite(parsedLimit) || parsedLimit < 1) parsedLimit = DEFAULT_LIMIT;
  parsedLimit = Math.min(parsedLimit, MAX_LIMIT);

  // Parse the page parameter and ensure it is a valid number greater than or equal to 1
  let parsedPage = parseInt(page, 10);
  if (!Number.isFinite(parsedPage) || parsedPage < 1) parsedPage = 1;
  // Calculate the offset based on the parsed page and limit values
  const offset = (parsedPage - 1) * parsedLimit;
  // Return the SQL LIMIT and OFFSET clause along with the limit parameters and page information
  return {
    limitSql: "LIMIT ? OFFSET ?",
    limitParams: [parsedLimit, offset],
    pageInfo: { page: parsedPage, limit: parsedLimit },
  };
}

// Builds the SQL ORDER BY clause based on the provided sortBy and sortOrder parameters
// sortBy: the field to sort by (must be in allowedFields)
// sortOrder: the order of sorting (ASC or DESC)
// allowedFields: an array of allowed fields for sorting
// defaultField: the default field to sort by if sortBy is not in allowedFields
function buildSort({ sortBy, sortOrder } = {}, allowedFields, defaultField) {
  // Validate the sortBy parameter against the allowedFields array and set the default field if necessary
  const field = allowedFields.includes(sortBy) ? sortBy : defaultField;
  // Validate the sortOrder parameter and set it to ASC or DESC (default is ASC)
  const order = String(sortOrder || "").toUpperCase() === "DESC" ? "DESC" : "ASC";
  // Return the SQL ORDER BY clause along with the sort information
  return { orderSql: `ORDER BY ${field} ${order}`, sortInfo: { sortBy: field, sortOrder: order } };
}

module.exports = { buildPagination, buildSort };