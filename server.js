// server.js
const express = require("express");

// Create an Express application
const app = express();
// Define the port to listen on, defaulting to 3000 if not specified in the environment variables
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON and URL-encoded request bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Define a simple route for the root API endpoint
app.get("/api", (req, res) => {
  res.json({ name: "CORUM Scientific Data Warehouse API" });
});

// Start the server and listen on the specified port
app.listen(PORT, () => {
  console.log(`CORUM warehouse server running on http://localhost:${PORT}`);
});
