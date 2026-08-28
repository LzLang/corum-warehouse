// lib/queryParser.js
// Parser for filter expressions such as ‘organism=Human’
// This is a simple parser that supports only a single comparison expression for now.
// It can be extended in the future to support more complex expressions with AND, OR, NOT, and parentheses.
// The parser tokenizes the input string, builds an abstract syntax tree (AST), and compiles it into SQL with parameters.

// The parser supports the following comparison operators: =, !=, >, <, >=, <=, and ~ (for LIKE).
const TOKEN_REGEX = /\s*(!=|>=|<=|~|=|>|<|\(|\)|"[^"]*"|'[^']*'|[^\s()=<>!~]+)/g;
const COMPARE_OPS = new Set(["=", "!=", ">", "<", ">=", "<="]);

// Error class for query parsing errors
class QueryParseError extends Error {}

// Tokenizes the input string into an array of tokens based on the defined TOKEN_REGEX
// input: the filter expression string to be tokenized
// Returns an array of tokens or throws a QueryParseError if the input cannot be fully tokenized
function tokenize(input) {
  const tokens = [];
  TOKEN_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match;
  // Loop through the input string and match tokens using the TOKEN_REGEX
  while ((match = TOKEN_REGEX.exec(input)) !== null) {
    // If there is a gap between the last matched index and the current match index
    // -> it indicates an invalid character in the input
    if (match.index !== lastIndex) {
      throw new QueryParseError(`Invalid character at position ${lastIndex}`);
    }
    tokens.push(match[1]);
    lastIndex = TOKEN_REGEX.lastIndex;
  }
  // If the last matched index does not equal the input length
  // -> it means there are unparsed characters left in the input
  if (lastIndex !== input.length) {
    throw new QueryParseError(`Could not parse from position ${lastIndex}`);
  }
  return tokens;
}

// Parses a raw value token into its appropriate JavaScript type (string or number)
// raw: the raw value token to be parsed
// Returns the parsed value as a string or number
function parseValue(raw) {
  // Remove surrounding quotes if present (single or double quotes)
  if ((raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"))) {
    return raw.slice(1, -1);
  }
  // If the raw value matches a number pattern (integer or decimal), convert it to a Number type
  if (/^-?\d+(\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}

// Parses a single comparison expression from the tokenized input
// tokens: an array of tokens representing the comparison expression (e.g., ["organism", "=", "Human"])
// Returns an AST node representing the comparison or throws a QueryParseError if the expression is invalid
function parseSingleComparison(tokens) {
  const [field, op, rawValue] = tokens;
  // Validate that the field, operator, and value are present and valid
  if (!field || !COMPARE_OPS.has(op) || rawValue === undefined) {
    throw new QueryParseError("Expected: Field Operator Value (e.g., organism=Human)");
  }
  return { type: "cmp", field, op, value: parseValue(rawValue) };
}

// Compiles an AST node into SQL and parameters for use in a prepared statement
// node: the AST node to be compiled (should be of type "cmp")
// allowedFields: an array of allowed field names for validation
// Returns an object containing the SQL string and an array of parameters for the prepared statement
function compile(node, allowedFields) {
  // Validate that the node is of type "cmp" and that the field is allowed
  if (node.type !== "cmp") throw new QueryParseError("Unknown expression type");
  // Check if the field is in the list of allowed fields
  if (!allowedFields.includes(node.field)) {
    throw new QueryParseError(`Field "${node.field}" not allowed. Allowed: ${allowedFields.join(", ")}`);
  }
  return { sql: `${node.field} ${node.op} ?`, params: [node.value] };
}

// Parses a filter expression string into SQL and parameters for use in a prepared statement
// expression: the filter expression string to be parsed (e.g., "organism=Human")
// allowedFields: an array of allowed field names for validation
// Returns an object containing the SQL string and an array of parameters for the prepared statement
function parseFilter(expression, allowedFields) {
  const tokens = tokenize(expression);
  const ast = parseSingleComparison(tokens);
  return compile(ast, allowedFields);
}

module.exports = { parseFilter, QueryParseError };