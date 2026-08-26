// scripts/generate_seed_sql.js
//
// Reads the raw CORUM data (material/allComplexes.txt) and uses it to generate
// genuine SQL INSERT statements in sql/seed.sql
//
// To run: node scripts/generate_seed_sql.js


// ------------------------------------------------------------
// Setup
// ------------------------------------------------------------

// Note: This script is not yet complete
//   It currently only reads the header and counts the number of data lines
const fs = require("fs");
const path = require("path");

// Paths to the input data file and the output SQL file
const DATA_FILE = path.join(__dirname, "..", "material", "allComplexes.txt");
const OUTPUT_FILE = path.join(__dirname, "..", "sql", "seed.sql");


// ------------------------------------------------------------
// Utility functions to help with SQL generation
// ------------------------------------------------------------

// Normalizes a value for SQL insertion
//   If the value is undefined, "None", or an empty string, it returns null
//   Otherwise, it returns the original value.
function normalize(value) {
  if (value === undefined || value === "None" || value === "") return null;
  return value;
}


// Decodes Unicode escape sequences in a string (e.g., "\uXXXX" to the corresponding character)
//   Some CORUM data contains Unicode escape sequences (e.g., "\u2013" for an en dash)
//   e.g., "SWI\u2013SNF" should be decoded to "SWI–SNF"
function decodeUnicodeEscapes(str) {
  return str.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}


// Converts a value to a SQL literal for insertion into an SQL statement
//   If the value is null or undefined, it returns "NULL"
//   If the value is a number, it returns the number as a string (or "NULL" if it's not finite)
//   Otherwise, it decodes any Unicode escape sequences, escapes single quotes, and wraps the value in single quotes
function sqlLiteral(value) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  const decoded = decodeUnicodeEscapes(String(value));
  const escaped = decoded.replace(/'/g, "''");
  return `'${escaped}'`;
}


// Generates an SQL INSERT statement for a given table, columns, and values
//   If orIgnore is true, it generates an "INSERT OR IGNORE" statement instead of a regular "INSERT"
function insertStatement(table, columns, values, { orIgnore = false } = {}) {
  const verb = orIgnore ? "INSERT OR IGNORE" : "INSERT";
  const cols = columns.join(", ");
  const vals = values.map(sqlLiteral).join(", ");
  return `${verb} INTO ${table} (${cols}) VALUES (${vals});`;
}


// ------------------------------------------------------------
// Main
// ------------------------------------------------------------

function main() {
  // Read the raw data file
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  // Split the raw data into lines and filter out any empty lines
  const lines = raw.split("\n").filter((l) => l.trim().length > 0);
  // Split the first line (header) into columns using tab as the delimiter
  const header = lines[0].split("\t");

  // Log the number of columns in the header and the number of data lines found
  console.log(`Header has ${header.length} columns, ${lines.length - 1} data lines found.`);
}

main();