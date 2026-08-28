// routes/complexes.js
const express = require("express");
const Complex = require("../models/Complex");

// Create a router for handling complex-related routes
const router = express.Router();

// GET /api/complexes/:id
// Retrieves a complex by its ID, including its subunits, GO terms, and FunCat terms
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
      return res.status(404).json({ error: `Complex with ID ${id} not found` });
    }
    // Return the complex details as a JSON response
    res.json(complex);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
