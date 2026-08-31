// routes/stats.js
// This module defines the routes for handling requests related to statistical data in the application.
// It uses the Express framework to create a router and defines various endpoints for retrieving statistical information about complexes and proteins.
// The routes support JSON responses and provide data such as subunit distribution, top reused proteins, organism distribution, GO term frequency, and FunCat term frequency.
// The module imports the getDb function to interact with the underlying database and perform queries to retrieve the required statistical data.
// The router is exported for use in the main application, allowing it to be mounted at a specific path (e.g., /api/stats) to handle statistics-related requests.

const express = require("express");
const { getDb } = require("../lib/db");

const router = express.Router();

// GET /api/stats/subunit-distribution
// Retrieves the distribution of subunit counts across all complexes
router.get("/subunit-distribution", (req, res, next) => {
  try {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT subunit_count, COUNT(*) AS complex_count FROM (
           SELECT complex_id, COUNT(*) AS subunit_count
           FROM complex_subunit GROUP BY complex_id
         ) GROUP BY subunit_count ORDER BY subunit_count`
      )
      .all();
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/stats/top-reused-proteins
// Retrieves the top reused proteins based on the number of complexes they are part of
// Query Parameter:
// - limit: the maximum number of top reused proteins to return (default is 10, maximum is 50)
router.get("/top-reused-proteins", (req, res, next) => {
  try {
    const db = getDb();
    const limit = Math.min(parseInt(req.query.limit, 10) || 10, 50);
    const rows = db
      .prepare(
        `SELECT p.gene_name, p.uniprot_id, COUNT(*) AS complex_count
         FROM complex_subunit cs
         JOIN protein p ON p.uniprot_id = cs.uniprot_id
         WHERE p.gene_name IS NOT NULL
         GROUP BY cs.uniprot_id ORDER BY complex_count DESC LIMIT ?`
      )
      .all(limit);
    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/stats/organism-distribution
// Retrieves the distribution of complexes across different organisms
router.get("/organism-distribution", (req, res, next) => {
  try {
    const db = getDb();

    const rows = db
      .prepare(
        `SELECT organism, COUNT(*) AS complex_count
         FROM complex
         WHERE organism IS NOT NULL
         GROUP BY organism
         ORDER BY complex_count DESC`
      )
      .all();

    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/stats/go-term-frequency
// Retrieves the frequency of GO terms associated with complexes
// Query Parameter:
// - limit: the maximum number of GO terms to return (default is 10, maximum is 50)
router.get("/go-term-frequency", (req, res, next) => {
  try {
    const db = getDb();
    const limit = Math.min(parseInt(req.query.limit, 10) || 10, 50);

    const rows = db
      .prepare(
        `SELECT
           gt.go_id,
           gt.description,
           COUNT(DISTINCT cgt.complex_id) AS complex_count
         FROM complex_go_term cgt
         JOIN go_term gt ON gt.go_id = cgt.go_id
         WHERE gt.description IS NOT NULL
         GROUP BY gt.go_id
         ORDER BY complex_count DESC
         LIMIT ?`
      )
      .all(limit);

    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/stats/funcat-term-frequency
// Retrieves the frequency of FunCat terms associated with complexes
// Query Parameter:
// - limit: the maximum number of FunCat terms to return (default is 10, maximum is 50)
router.get("/funcat-term-frequency", (req, res, next) => {
  try {
    const db = getDb();
    const limit = Math.min(parseInt(req.query.limit, 10) || 10, 50);

    const rows = db
      .prepare(
        `SELECT
           ft.funcat_id,
           ft.description,
           COUNT(DISTINCT cft.complex_id) AS complex_count
         FROM complex_funcat_term cft
         JOIN funcat_term ft ON ft.funcat_id = cft.funcat_id
         WHERE ft.description IS NOT NULL
         GROUP BY ft.funcat_id
         ORDER BY complex_count DESC
         LIMIT ?`
      )
      .all(limit);

    res.json({ data: rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
