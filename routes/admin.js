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

module.exports = router;
