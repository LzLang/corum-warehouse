// lib/db.js
// Centralised, reusable SQLite connection (singleton). Read-only, because
// the server only accesses the database, which is populated by the import script, in read-only mode.

const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "..", "db", "corum.db");

let instance = null;

// Returns a singleton instance of the SQLite database connection
// If the instance does not exist, it creates a new one in read-only mode with foreign key constraints enabled
function getDb() {
  if (!instance) {
    // Create a new database connection, ensuring the database file exists
    // readonly removed: write access is needed for the optional CRUD
    // extension (createOne/updateOne/deleteOne). Core read functionality
    // (getById/search) is unaffected.
    instance = new Database(DB_PATH, { fileMustExist: true });
    instance.pragma("foreign_keys = ON");
  }
  return instance;
}

module.exports = { getDb, DB_PATH };