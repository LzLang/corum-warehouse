// routes/proteins.js
// This module defines the routes for handling requests related to proteins in the application.
// It uses the Express framework to create a router and defines various endpoints for retrieving, creating, updating, and deleting proteins.
// The routes support both JSON and HTML responses based on the Accept header of the request.
// The module imports the Protein model to interact with the underlying data storage and perform operations on protein entities.
// The router is exported for use in the main application, allowing it to be mounted at a specific path (e.g., /api/proteins) to handle protein-related requests.
// The routes include endpoints for searching proteins with optional filtering, pagination, and sorting, as well as retrieving a specific protein by its UniProt ID.
// The module also includes optional CRUD extension routes for creating, updating, and deleting proteins, which can be enabled based on the application's requirements.

const express = require("express");
const Protein = require("../models/Protein");

// Create a router for handling protein-related routes
const router = express.Router();

// GET /api/proteins
// Retrieves a list of proteins with optional filtering, pagination, and sorting
// Query Parameters:
// - filter: a filter expression string (e.g., "organism=Human")
// - page: the page number for pagination (default is 1)
// - limit: the number of results per page (default is 25, max 200)
// - sortBy: the field to sort by (default is "gene_name")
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

    const result = Protein.search({ searchArg, simpleParams, filter, page, limit, sortBy, sortOrder });
    // Check the Accept header to determine the response format (HTML or JSON)
    if (req.accepts(["json", "html"]) === "html") {
      res.render("proteins", {
        proteins: result.data,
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

// GET /api/proteins/:uniprotId
// Retrieves a protein by its UniProt ID, including its associated complexes
// Path Parameter:
// - uniprotId: the ID of the protein to retrieve
router.get("/:uniprotId", (req, res, next) => {
  try {
    const protein = Protein.getById(req.params.uniprotId);
    // Validate that the protein exists; if not, return a 400 Bad Request error
    if (!protein) {
      // Check the Accept header to determine the response format (HTML or JSON)
      if (req.accepts(["json", "html"]) === "html") {
        return res.status(404).send(`<p>Not found. <a href="/api/proteins">Back</a></p>`);
      }
      return res.status(404).json({ error: `Protein with UniProt ID ${req.params.uniprotId} not found` });
    }
    // Check the Accept header to determine the response format (HTML or JSON)
    if (req.accepts(["json", "html"]) === "html") {
      res.render("protein_detail", { protein });
    } else {
      res.json(protein);
    }
  } catch (err) {
    next(err);
  }
});

// ============================================================
// Optional CRUD extension (see README) - POST/PUT/DELETE
// ============================================================

// POST /api/proteins
router.post("/", (req, res, next) => {
  try {
    const created = Protein.createOne(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// PUT /api/proteins/:uniprotId
router.put("/:uniprotId", (req, res, next) => {
  try {
    const updated = Protein.updateOne(req.params.uniprotId, req.body);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/proteins/:uniprotId
router.delete("/:uniprotId", (req, res, next) => {
  try {
    const deleted = Protein.deleteOne(req.params.uniprotId);
    res.json({ deleted: true, protein: deleted });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
