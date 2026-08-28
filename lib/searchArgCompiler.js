// lib/searchArgCompiler.js
// Compiles the search argument structure defined in the module
// (see SDAM_06_and_07_Data_Model_and_Server_Programming: searchArg.js) into SQL.
// Unlike the reference implementation (which inserts the value directly into the SQL using 
// string interpolation), we use prepared statement parameters exclusively.

// Error class for search argument compilation errors
class SearchArgError extends Error {}

// Allowed operators and their aliases for comparison
const OP_ALIASES = { "==": "=" };
const ALLOWED_OPS = new Set(["=", "!=", ">", "<", ">=", "<=", "like"]);
const ALLOWED_LOGIC = new Set(["AND", "OR"]);

// Compiles a search argument structure into SQL and parameters for a prepared statement
// searchArg: the search argument structure (object) to compile
// allowedFields: an array of allowed field names for comparison
// Returns an object containing the SQL string and an array of parameters for the prepared statement
function compileSearchArg(searchArg, allowedFields) {
  if (searchArg === undefined || searchArg === null) return { sql: "", params: [] };
  return compileNode(searchArg, allowedFields);
}

// Recursively compiles a search argument node into SQL and parameters for a prepared statement
// node: the search argument node (object) to compile
// allowedFields: an array of allowed field names for comparison
// Returns an object containing the SQL string and an array of parameters for the prepared statement
function compileNode(node, allowedFields) {
  if (node === null || typeof node !== "object") {
    throw new SearchArgError("Invalid search_arg: expected an object, got " + typeof node);
  }

  // If the node has descendants, it represents a logical operation (AND, OR, NOT)
  if (node.descendants !== undefined) {
    // Validate that descendants is a non-empty array
    if (!Array.isArray(node.descendants) || node.descendants.length === 0) {
      throw new SearchArgError("'descendants' must be a non-empty array");
    }
    const logicOp = String(node.op || "").toUpperCase();
    // Validate that the logical operator is allowed (AND, OR)
    if (!ALLOWED_LOGIC.has(logicOp)) {
      throw new SearchArgError(`Invalid logical operator "${node.op}"`);
    }
    const compiled = node.descendants.map((d) => compileNode(d, allowedFields));
    // Return the combined SQL and parameters for the logical operation
    return {
      sql: "(" + compiled.map((c) => c.sql).join(` ${logicOp} `) + ")",
      params: compiled.flatMap((c) => c.params),
    };
  }

  const { field, op, val } = node;
  // Validate that the field is a string and is allowed
  if (typeof field !== "string" || !allowedFields.includes(field)) {
    throw new SearchArgError(`Field "${field}" not allowed. Allowed: ${allowedFields.join(", ")}`);
  }
  const normalizedOp = OP_ALIASES[op] || op;
  // Validate that the operator is allowed and that a value is provided
  if (!ALLOWED_OPS.has(normalizedOp)) {
    throw new SearchArgError(`Invalid operator "${op}"`);
  }
  if (val === undefined) throw new SearchArgError(`Missing value for field "${field}"`);

  const sqlOp = normalizedOp === "like" ? "LIKE" : normalizedOp;
  return { sql: `${field} ${sqlOp} ?`, params: [val] };
}

module.exports = { compileSearchArg, SearchArgError };