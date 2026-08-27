// import.js
//
// Creates the SQLite database by executing real SQL scripts against it:
// sql/schema.sql (tables/constraints/indexes)
//
// To run: node import.js

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

const SCHEMA_FILE = path.join(__dirname, "sql", "schema.sql");
const DB_FILE = path.join(__dirname, "corum.db");

function main() {
  // Remove the existing database file if it exists
  if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
  // Create a new database
  const db = new Database(DB_FILE);
  // Enable foreign key constraints
  db.pragma("foreign_keys = ON");

  // Execute the schema SQL file to create the database schema
  console.log("Executing sql/schema.sql");
  db.exec(fs.readFileSync(SCHEMA_FILE, "utf-8"));

  db.close();
}

main();
