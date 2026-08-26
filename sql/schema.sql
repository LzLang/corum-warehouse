-- sql/schema.sql
-- based on CORUM data from ../material/allComplexes.txt
-- CORUM Scientific Data Warehouse - SQLite Schema

-- Enable foreign key constraints
PRAGMA foreign_keys = ON;


-- One protein complex (1 row in allComplexes.txt)
CREATE TABLE complex (
    complex_id              INTEGER PRIMARY KEY,            -- corresponds to ComplexID from CORUM
    complex_name            TEXT NOT NULL,
    organism                TEXT NOT NULL DEFAULT 'Human',  -- default organism is human
    --- Maybe 'Human' is not the best default, need to revisit this later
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


-- n:m association: which proteins are subunits of which complex
-- A complex contains many proteins, and a protein is part of many complexes
-- -> This is a many-to-many relationship, so we need a join table
CREATE TABLE complex_subunit (
    complex_id  INTEGER NOT NULL REFERENCES complex(complex_id) ON DELETE CASCADE,
    uniprot_id  TEXT    NOT NULL REFERENCES protein(uniprot_id) ON DELETE CASCADE,
    PRIMARY KEY (complex_id, uniprot_id)    -- composite primary key to ensure uniqueness of the pair
);


-- GO terms (Gene Ontology), extracted from columns 9 and 10
CREATE TABLE go_term (
    go_id           TEXT PRIMARY KEY,   -- e.g., 'GO:0006265'
    description     TEXT
);

CREATE TABLE complex_go_term (
    complex_id  INTEGER NOT NULL REFERENCES complex(complex_id) ON DELETE CASCADE,
    go_id       TEXT    NOT NULL REFERENCES go_term(go_id)      ON DELETE CASCADE,
    PRIMARY KEY (complex_id, go_id)         -- composite primary key to ensure uniqueness of the pair
);


-- FunCat Terms (Functional Catalogue), extracted from columns 11/12
CREATE TABLE funcat_term (
    funcat_id       TEXT PRIMARY KEY,   -- e.g., '70.10'
    description     TEXT
);

CREATE TABLE complex_funcat_term (
    complex_id  INTEGER NOT NULL REFERENCES complex(complex_id)     ON DELETE CASCADE,
    funcat_id   TEXT    NOT NULL REFERENCES funcat_term(funcat_id)  ON DELETE CASCADE,
    PRIMARY KEY (complex_id, funcat_id)     -- composite primary key to ensure uniqueness of the pair
);