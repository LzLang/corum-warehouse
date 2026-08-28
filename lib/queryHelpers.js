// lib/queryHelpers.js
const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 200;

// Builds the SQL LIMIT and OFFSET clause based on the provided page and limit parameters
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

module.exports = { buildPagination };
