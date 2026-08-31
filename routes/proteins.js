// routes/proteins.js
const express = require("express");
const Protein = require("../models/Protein");

// Create a router for handling protein-related routes
const router = express.Router();

// GET /api/proteins
// Retrieves a list of proteins with optional filtering, pagination, and sorting
// Query Parameters:
// - filter: a filter expression string (e.g., "organism=Human")
// - page: the page number for pagination (default is 1)
// - limit: the number of results per page (default is 10)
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

router.post("/", (req, res, next) => {
  try {
    const created = Protein.createOne(req.body);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put("/:uniprotId", (req, res, next) => {
  try {
    const updated = Protein.updateOne(req.params.uniprotId, req.body);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/:uniprotId", (req, res, next) => {
  try {
    const deleted = Protein.deleteOne(req.params.uniprotId);
    res.json({ deleted: true, protein: deleted });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
