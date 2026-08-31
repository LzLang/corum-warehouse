// routes/stats.js
const express = require("express");
const { getDb } = require("../lib/db");

const router = express.Router();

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

module.exports = router;
