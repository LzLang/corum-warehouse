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
const SEED_FILE = path.join(__dirname, "sql", "seed.sql");
const DB_FILE = path.join(__dirname, "corum.db");

function main() {
  // Check if the schema.sql and seed.sql file exists
  if (!fs.existsSync(SCHEMA_FILE) || !fs.existsSync(SEED_FILE)) {
    console.error(
      `Error: ${SCHEMA_FILE} or ${SEED_FILE} not found.\n` +
      'Please check that the files exist and are in the correct location.\n' +
      `Please run 'node scripts/generate_seed_sql.js' first.`
    );
    process.exit(1);
  }
  // Remove the existing database file if it exists
  if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
  // Create a new database
  const db = new Database(DB_FILE);
  // Enable foreign key constraints
  db.pragma("foreign_keys = ON");

  // Execute the schema SQL file to create the database schema
  console.log("Executing sql/schema.sql");
  db.exec(fs.readFileSync(SCHEMA_FILE, "utf-8"));

  // Execute the seed SQL file to populate the database with initial data
  console.log("Executing sql/seed.sql — this may take a while");
  const start = Date.now();
  db.exec(fs.readFileSync(SEED_FILE, "utf-8"));
  console.log(`Seed data inserted in ${(Date.now() - start) / 1000} seconds`);

  // Print the counts of records in each table
  const counts = {
    complex: db.prepare("SELECT COUNT(*) c FROM complex").get().c,
    protein: db.prepare("SELECT COUNT(*) c FROM protein").get().c,
    complex_subunit: db.prepare("SELECT COUNT(*) c FROM complex_subunit").get().c,
    go_term: db.prepare("SELECT COUNT(*) c FROM go_term").get().c,
    funcat_term: db.prepare("SELECT COUNT(*) c FROM funcat_term").get().c,
  };

  console.log("Table counts:");
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  ${table}: ${count}`);
  }

  db.close();
}

main();
