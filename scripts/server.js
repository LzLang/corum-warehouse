// server.js
// This script sets up and starts the CORUM warehouse server using the Express framework.
// It imports necessary modules, including routers for handling complex, protein, and statistics-related routes.
// The script checks for the existence of the database file and runs the import process if the database is not found.
// It configures middleware for parsing request bodies, serving static files, and handling errors.
// The server listens on a specified port (defaulting to 3000) and logs a message indicating that it is running.

const express = require("express");
const path = require("path");
const fs = require("fs");
// Import the routers for handling complex-related routes
const complexesRouter = require("../routes/complexes");
// Import the routers for handling protein-related routes
const proteinsRouter = require("../routes/proteins");
// Import the stats router for handling statistics-related routes
const statsRouter = require("../routes/stats");
// Import the admin router for handling admin-related routes
const adminRouter = require("../routes/admin");
// Import custom error classes for handling specific error scenarios
const { QueryParseError } = require("../lib/queryParser");
const { SearchArgError } = require("../lib/searchArgCompiler");
const { ValidationError, NotFoundError } = require("../lib/errors");
const { DB_PATH } = require("../lib/db");

// db/corum.db is a generated artifact (see .gitignore) - doesn't exist yet
// after a fresh git clone. Instead of forcing the user to manually run
// 'node import.js' first, the server does it automatically on startup.
// Runs synchronously (blocks briefly before the actual server start) so
// the first request is guaranteed to hit a ready database.
if (!fs.existsSync(DB_PATH)) {
  console.log("db/corum.db not found - running import automatically ...");
  require("./import").main();
  console.log("Import complete, starting server ...");
}

// Create an Express application
const app = express();
// Define the port to listen on, defaulting to 3000 if not specified in the environment variables
const PORT = process.env.PORT || 3000;



// Set up the view engine and views directory for rendering templates
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "..", "views"));

// Middleware to parse JSON and URL-encoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Serve static files from the "public" directory
app.use(express.static(path.join(__dirname, "..", "public")));
// Use the complexes router for handling requests to /api/complexes
app.use("/api/complexes", complexesRouter);
// Use the proteins router for handling requests to /api/proteins
app.use("/api/proteins", proteinsRouter);
// Use the stats router for handling requests to /api/stats
app.use("/api/stats", statsRouter);
// Use the admin router for handling requests to /api/admin
app.use("/admin", adminRouter);

// Error handling middleware to catch and respond to errors
app.use((err, req, res, next) => {
  // Handle specific error types and respond with appropriate status codes and messages
  if (err instanceof QueryParseError || err instanceof SearchArgError) {
    return res.status(400).json({ error: "Invalid search query", detail: err.message });
  }
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: "Invalid input", detail: err.message });
  }
  if (err instanceof NotFoundError) {
    return res.status(404).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Internal Server Error" });
});

// Define a simple route for the root API endpoint
app.get("/api", (req, res) => {
  res.json({ name: "CORUM Scientific Data Warehouse API" });
});

// Start the server and listen on the specified port
app.listen(PORT, () => {
  console.log(`CORUM warehouse server running on http://localhost:${PORT}`);
});
