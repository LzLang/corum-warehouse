// lib/queryParser.js
// Parser for filter expressions such as ‘organism=Human’
// This is a simple parser that supports only a single comparison expression for now.
// It can be extended in the future to support more complex expressions with AND, OR, NOT, and parentheses.
// The parser tokenizes the input string, builds an abstract syntax tree (AST), and compiles it into SQL with parameters.

// The parser supports the following comparison operators: =, !=, >, <, >=, <=, and ~ (for LIKE).
const TOKEN_REGEX = /\s*(!=|>=|<=|~|=|>|<|\(|\)|"[^"]*"|'[^']*'|[^\s()=<>!~]+)/g;
const COMPARE_OPS = new Set(["=", "!=", ">", "<", ">=", "<="]);
// The parser supports the following keywords for logical operations: AND, OR, NOT
const KEYWORDS = new Set(["AND", "OR", "NOT"]);

// Error class for query parsing errors
class QueryParseError extends Error {}

// Parser class that implements a recursive descent parser for filter expressions
// It builds an abstract syntax tree (AST) from the tokenized input and compiles it into SQL with parameters
// The parser supports logical operations (AND, OR, NOT) and comparison expressions (field operator value)
class Parser {
  // Constructor for the Parser class
  // tokens: an array of tokens generated from the input string
  // Initializes the parser with the tokens and sets the current position to 0
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }
  // Returns the current token without advancing the position
  peek() { return this.tokens[this.pos]; }
  next() { return this.tokens[this.pos++]; }
  // Expects the next token to match the given token, otherwise throws a QueryParseError
  expect(token) {
    const t = this.next();
    if (t === undefined || t.toUpperCase() !== token) {
      throw new QueryParseError(`Expected "${token}", found "${t}"`);
    }
    return t;
  }

  // Parses the input tokens into an abstract syntax tree (AST)
  // Returns the root node of the AST or throws a QueryParseError if the input is invalid
  parse() {
    // If there are no tokens, throw an error for an empty filter expression
    if (this.tokens.length === 0) throw new QueryParseError("Empty filter expression");
    const node = this.parseOr();
    // If there are any remaining tokens after parsing, throw an error for unexpected tokens
    if (this.pos !== this.tokens.length) {
      throw new QueryParseError(`Unexpected token "${this.peek()}"`);
    }
    return node;
  }

  // Parses an OR expression from the input tokens
  // Returns an AST node representing the OR expression or a single comparison expression
  parseOr() {
    let left = this.parseAnd();
    // While the next token is "OR", parse the right-hand side and create an OR node in the AST
    while (this.peek() && this.peek().toUpperCase() === "OR") {
      this.next();
      left = { type: "or", left, right: this.parseAnd() };
    }
    return left;
  }

  // Parses an AND expression from the input tokens
  // Returns an AST node representing the AND expression or a single comparison expression
  parseAnd() {
    let left = this.parseNot();
    // While the next token is "AND", parse the right-hand side and create an AND node in the AST
    while (this.peek() && this.peek().toUpperCase() === "AND") {
      this.next();
      left = { type: "and", left, right: this.parseNot() };
    }
    return left;
  }

  // Parses a NOT expression from the input tokens
  // Returns an AST node representing the NOT expression or a single comparison expression
  parseNot() {
    // If the next token is "NOT", parse the right-hand side and create a NOT node in the AST
    if (this.peek() && this.peek().toUpperCase() === "NOT") {
      this.next();
      return { type: "not", expr: this.parseNot() };
    }
    return this.parsePrimary();
  }

  // Parses a primary expression from the input tokens
  // A primary expression can be a comparison expression or a parenthesized expression
  // Returns an AST node representing the primary expression
  parsePrimary() {
    // If the next token is "(", parse the expression inside the parentheses and expect a closing ")"
    if (this.peek() === "(") {
      this.next();
      const node = this.parseOr();
      this.expect(")");
      return node;
    }
    return this.parseComparison();
  }

  // Parses a comparison expression from the input tokens
  // Returns an AST node representing the comparison expression or throws a QueryParseError if the input is invalid
  parseComparison() {
    const field = this.next();
    // Validate that the field is defined and not a keyword or parenthesis
    if (field === undefined || KEYWORDS.has(field.toUpperCase()) || field === "(" || field === ")") {
      throw new QueryParseError(`Expected field name, found "${field}"`);
    }
    const op = this.next();
    // Validate that the operator is defined and is a valid comparison operator or "~" for LIKE
    if (op === undefined) throw new QueryParseError(`Operator for "${field}" missing`);
    if (!COMPARE_OPS.has(op) && op !== "~") {
      throw new QueryParseError(`Expected comparison operator, found "${op}"`);
    }
    const rawValue = this.next();
    // Validate that the value is defined, otherwise throw an error for a missing value
    if (rawValue === undefined) throw new QueryParseError(`Value for "${field} ${op}" missing`);
    return { type: "cmp", field, op, value: parseValue(rawValue) };
  }
}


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

// Compiles an abstract syntax tree (AST) into SQL and parameters for use in a prepared statement
// node: the root node of the AST to be compiled
// allowedFields: an array of allowed field names for validation
// Returns an object containing the SQL string and an array of parameters for the prepared statement
function compile(node, allowedFields) {
  // For logical operations (AND, OR, NOT), recursively compile the left and right subtrees and combine their SQL and parameters
  switch (node.type) {
    case "and": {
      const l = compile(node.left, allowedFields);
      const r = compile(node.right, allowedFields);
      return { sql: `(${l.sql} AND ${r.sql})`, params: [...l.params, ...r.params] };
    }
    case "or": {
      const l = compile(node.left, allowedFields);
      const r = compile(node.right, allowedFields);
      return { sql: `(${l.sql} OR ${r.sql})`, params: [...l.params, ...r.params] };
    }
    case "not": {
      const inner = compile(node.expr, allowedFields);
      return { sql: `(NOT ${inner.sql})`, params: inner.params };
    }
    case "cmp": {
      if (!allowedFields.includes(node.field)) {
        throw new QueryParseError(`Field "${node.field}" not allowed. Allowed: ${allowedFields.join(", ")}`);
      }
      // Substring search
      if (node.op === "~") {
        // escape % and _ in the user-provided value so that they cannot be misused as LIKE wildcards
        const escaped = String(node.value).replace(/[%_\\]/g, (c) => `\\${c}`);
        return { sql: `${node.field} LIKE ? ESCAPE '\\'`, params: [`%${escaped}%`] };
      }
      return { sql: `${node.field} ${node.op} ?`, params: [node.value] };
    }
    default:
      throw new QueryParseError(`Unknown expression type: ${node.type}`);
  }
}

// Parses a filter expression string into SQL and parameters for use in a prepared statement
// expression: the filter expression string to be parsed (e.g., "organism=Human")
// allowedFields: an array of allowed field names for validation
// Returns an object containing the SQL string and an array of parameters for the prepared statement
function parseFilter(expression, allowedFields) {
  const tokens = tokenize(expression);
  const ast = new Parser(tokens).parse();
  return compile(ast, allowedFields);
}

module.exports = { parseFilter, QueryParseError };