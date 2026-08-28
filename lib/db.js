// lib/db.js
// Centralised, reusable SQLite connection (singleton). Read-only, because
// the server only accesses the database, which is populated by the import script, in read-only mode.

const path = require("path");
const Database = require("better-sqlite3");

const DB_PATH = path.join(__dirname, "..", "corum.db");

let instance = null;

// Returns a singleton instance of the SQLite database connection
// If the instance does not exist, it creates a new one in read-only mode with foreign key constraints enabled
function getDb() {
  if (!instance) {
    instance = new Database(DB_PATH, { readonly: true, fileMustExist: true });
    instance.pragma("foreign_keys = ON");
  }
  return instance;
}

module.exports = { getDb };