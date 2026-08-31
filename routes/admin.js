// routes/admin.js
//
// Simple, UNLINKED HTML forms for the optional CRUD demonstration (see
// README). These routes are deliberately NOT reachable via any link inside
// public/index.html or the server-rendered views - a casual user browsing
// the app will never see a "delete" button. They only exist here, exact
// URLs documented in the README.
//
// Uses classic <form method="post"> submissions (no JavaScript) instead of
// hitting the JSON REST API directly with fetch(), since plain HTML forms
// can only submit GET/POST natively (no PUT/DELETE) - hence the dedicated
// /edit and /delete POST sub-routes below.

const express = require("express");
const Complex = require("../models/Complex");
const Protein = require("../models/Protein");

const router = express.Router();

router.get("/complexes/new", (req, res) => {
  res.render("admin_complex_form", { complex: null, error: null });
});

router.post("/complexes", (req, res) => {
  try {
    const created = Complex.createOne(req.body);
    res.redirect(`/api/complexes/${created.complex_id}`);
  } catch (err) {
    res.status(400).render("admin_complex_form", { complex: req.body, error: err.message });
  }
});

router.get("/complexes/:id/edit", (req, res) => {
  const complex = Complex.getById(Number(req.params.id));
  if (!complex) return res.status(404).send(`<p>Not found. <a href="/admin/complexes/new">New complex</a></p>`);
  res.render("admin_complex_form", { complex, error: null });
});

router.post("/complexes/:id/edit", (req, res) => {
  try {
    const updated = Complex.updateOne(Number(req.params.id), req.body);
    res.redirect(`/api/complexes/${updated.complex_id}`);
  } catch (err) {
    res.status(400).render("admin_complex_form", { complex: { ...req.body, complex_id: req.params.id }, error: err.message });
  }
});

router.post("/complexes/:id/delete", (req, res, next) => {
  try {
    Complex.deleteOne(Number(req.params.id));
    res.redirect("/admin/complexes/new");
  } catch (err) {
    next(err);
  }
});

// Subunit-Verknüpfung verwalten (complex_subunit n:m). Weder das Anlegen
// eines Complex noch eines Protein erzeugt automatisch eine Verknüpfung -
// dafür sind diese beiden Routen da, aufrufbar direkt aus dem
// Edit-Formular des jeweiligen Complex.
router.post("/complexes/:id/subunits", (req, res) => {
  try {
    Complex.addSubunit(Number(req.params.id), req.body.uniprot_id);
    res.redirect(`/admin/complexes/${req.params.id}/edit`);
  } catch (err) {
    const complex = Complex.getById(Number(req.params.id));
    res.status(400).render("admin_complex_form", { complex, error: err.message });
  }
});

router.post("/complexes/:id/subunits/:uniprotId/delete", (req, res) => {
  Complex.removeSubunit(Number(req.params.id), req.params.uniprotId);
  res.redirect(`/admin/complexes/${req.params.id}/edit`);
});

// ============================================================
// Same pattern as above, for Protein. uniprot_id is the primary key and
// user-supplied (not auto-generated like complex_id) - editable on create,
// read-only on edit (the model doesn't allow changing it anyway).
// ============================================================

router.get("/proteins/new", (req, res) => {
  res.render("admin_protein_form", { protein: null, error: null });
});

router.post("/proteins", (req, res) => {
  try {
    const created = Protein.createOne(req.body);
    res.redirect(`/api/proteins/${created.uniprot_id}`);
  } catch (err) {
    res.status(400).render("admin_protein_form", { protein: req.body, error: err.message });
  }
});

router.get("/proteins/:uniprotId/edit", (req, res) => {
  const protein = Protein.getById(req.params.uniprotId);
  if (!protein) return res.status(404).send(`<p>Not found. <a href="/admin/proteins/new">New protein</a></p>`);
  res.render("admin_protein_form", { protein, error: null });
});

router.post("/proteins/:uniprotId/edit", (req, res) => {
  try {
    const updated = Protein.updateOne(req.params.uniprotId, req.body);
    res.redirect(`/api/proteins/${updated.uniprot_id}`);
  } catch (err) {
    res.status(400).render("admin_protein_form", { protein: { ...req.body, uniprot_id: req.params.uniprotId }, error: err.message });
  }
});

router.post("/proteins/:uniprotId/delete", (req, res, next) => {
  try {
    Protein.deleteOne(req.params.uniprotId);
    res.redirect("/admin/proteins/new");
  } catch (err) {
    next(err);
  }
});

module.exports = router;
