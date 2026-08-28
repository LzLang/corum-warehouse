// server.js
const express = require("express");
const complexesRouter = require("./routes/complexes");
const { QueryParseError } = require("./lib/queryParser");
const { SearchArgError } = require("./lib/searchArgCompiler");

// Create an Express application
const app = express();
// Define the port to listen on, defaulting to 3000 if not specified in the environment variables
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON and URL-encoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Use the complexes router for handling requests to /api/complexes
app.use("/api/complexes", complexesRouter);

// Error handling middleware to catch and respond to errors
app.use((err, req, res, next) => {
  // Handle specific error types and respond with appropriate status codes and messages
  if (err instanceof QueryParseError || err instanceof SearchArgError) {
    return res.status(400).json({ error: "Invalid search query", detail: err.message });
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
