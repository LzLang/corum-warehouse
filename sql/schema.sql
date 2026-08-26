-- sql/schema.sql
-- based on CORUM data from ../material/allComplexes.txt
-- CORUM Scientific Data Warehouse - SQLite Schema

-- Enable foreign key constraints
PRAGMA foreign_keys = ON;


-- One protein complex (1 row in allComplexes.txt)
CREATE TABLE complex (
    complex_id              INTEGER PRIMARY KEY,    -- corresponds to ComplexID from CORUM
    complex_name            TEXT NOT NULL,
    organism                TEXT NOT NULL DEFAULT 'Human',  -- default organism is human
    synonyms                TEXT,
    cell_line               TEXT,
    purification_method     TEXT,
    pubmed_id               INTEGER,
    complex_comment         TEXT,
    disease_comment         TEXT,
    subunits_comment        TEXT
);


-- A single protein/gene (extracted from the subunit columns, deduplicated)
CREATE TABLE protein (
    uniprot_id      TEXT PRIMARY KEY,   -- e.g., 'P41182'
    entrez_id       INTEGER,
    gene_name       TEXT,
    gene_syn        TEXT,
    protein_name    TEXT,
    organism        TEXT
);