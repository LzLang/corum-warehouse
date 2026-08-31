// routes/complexes.js
// This module defines the routes for handling requests related to complexes in the application.
// It uses the Express framework to create a router and defines various endpoints for retrieving, creating, updating, and deleting complexes.
// The routes support both JSON and HTML responses based on the Accept header of the request.
// The module imports the Complex model to interact with the underlying data storage and perform operations on complex entities.
// The router is exported for use in the main application, allowing it to be mounted at a specific path (e.g., /api/complexes) to handle complex-related requests.
// The routes include endpoints for searching complexes with optional filtering, pagination, and sorting, as well as retrieving a specific complex by its ID.
// The module also includes optional CRUD extension routes for creating, updating, and deleting complexes, which can be enabled based on the application's requirements.

const express = require("express");
const Complex = require("../models/Complex");

// Create a router for handling complex-related routes
const router = express.Router();

// GET /api/complexes
// Retrieves a list of complexes with optional filtering, pagination, and sorting
// Query Parameters:
// - filter: a filter expression string (e.g., "organism=Human")
// - page: the page number for pagination (default is 1)
// - limit: the number of results per page (default is 25, max 200)
// - sortBy: the field to sort by (default is "complex_id")
// - sortOrder: the order of sorting, either "asc" or "desc" (default is "asc")
// - search_arg: a JSON string representing the search argument structure
router.get("/", (req, res, next) => {
  try {
    // Extract query parameters and provide default values
    const { filter, page, limit, sortBy, sortOrder, search_arg: searchArgQuery, ...simpleParams } = req.query;

    // Parse the search_arg query parameter if provided, otherwise use the request body
    let searchArg = req.body ? req.body.search_arg : undefined;
    // If search_arg is not provided in the body, try to parse it from the query parameter
    if (!searchArg && searchArgQuery) {
      try {
        searchArg = JSON.parse(searchArgQuery);
      } catch {
        return res.status(400).json({ error: "search_arg in the query is not valid JSON" });
      }
    }
    // Perform the search for complexes using the provided parameters
    const result = Complex.search({ searchArg, simpleParams, filter, page, limit, sortBy, sortOrder });
    // Check the Accept header to determine the response format (HTML or JSON)
    if (req.accepts(["json", "html"]) === "html") {
      res.render("complexes", {
        complexes: result.data,
        pagination: { ...result.pagination, totalPages: Math.ceil(result.pagination.total / result.pagination.limit) },
        query: simpleParams,
      });
    } else {
      res.json(result);
    }
  } catch (err) {
    next(err);
  }
});

// GET /api/complexes/:id
// Retrieves a complex by its ID, including its subunits, GO terms, and FunCat terms
// Path Parameter:
// - id: the ID of the complex to retrieve
router.get("/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    // Validate that the ID is an integer; if not, return a 400 Bad Request error
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "ID must be an integer" });
    }
    const complex = Complex.getById(id);
    // If the complex is not found, return a 404 Not Found error
    if (!complex) {
      // Check the Accept header to determine the response format (HTML or JSON)
      if (req.accepts(["json", "html"]) === "html") {
        return res.status(404).send(`<p>Not found. <a href="/api/complexes">Back</a></p>`);
      }
      return res.status(404).json({ error: `Complex with ID ${id} not found` });
    }
    // Check the Accept header to determine the response format (HTML or JSON)
    if (req.accepts(["json", "html"]) === "html") {
      res.render("complex_detail", { complex });
    } else {
      res.json(complex);
    }
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Optional CRUD extension (see README) - POST/PUT/DELETE
// ============================================================

// POST /api/complexes - create a new complex
router.post("/", (req, res, next) => {
  try {
    const created = Complex.createOne(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PUT /api/complexes/:id - update an existing complex
router.put("/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "ID must be an integer" });
    }
    const updated = Complex.updateOne(id, req.body);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/complexes/:id - delete a complex
router.delete("/:id", (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: "ID must be an integer" });
    }
    const deleted = Complex.deleteOne(id);
    res.json({ deleted: true, complex: deleted });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
