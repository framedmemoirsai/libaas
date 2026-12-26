export const SCHEMA = `
CREATE TABLE IF NOT EXISTS garments (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  category     TEXT NOT NULL CHECK (category IN ('top','bottom','layer','shoes','accessory')),
  color_name   TEXT NOT NULL DEFAULT '',
  color_hex    TEXT NOT NULL DEFAULT '#9CA3AF',
  fabric_class TEXT NOT NULL DEFAULT 'other',
  pattern      TEXT NOT NULL DEFAULT 'solid',
  formality    INTEGER NOT NULL DEFAULT 3 CHECK (formality BETWEEN 1 AND 5),
  season       TEXT NOT NULL DEFAULT 'all',
  notes        TEXT NOT NULL DEFAULT '',
  in_laundry   BOOLEAN NOT NULL DEFAULT FALSE,
  archived     BOOLEAN NOT NULL DEFAULT FALSE,
  photo        BYTEA,
  photo_type   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- cloth cut from a photo, so the mannequin wears the real garment
ALTER TABLE garments ADD COLUMN IF NOT EXISTS fit_cut TEXT;
ALTER TABLE garments ADD COLUMN IF NOT EXISTS fit_a BYTEA;
ALTER TABLE garments ADD COLUMN IF NOT EXISTS fit_b BYTEA;

CREATE INDEX IF NOT EXISTS garments_category_idx ON garments (category) WHERE NOT archived;

CREATE TABLE IF NOT EXISTS outfits (
  id          TEXT PRIMARY KEY,
  occasion    TEXT NOT NULL DEFAULT '',
  vibe        TEXT NOT NULL DEFAULT '',
  look        JSONB NOT NULL,
  pick        JSONB NOT NULL,
  saved       BOOLEAN NOT NULL DEFAULT FALSE,
  worn_on     DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS outfits_saved_idx ON outfits (saved, created_at DESC);
CREATE INDEX IF NOT EXISTS outfits_worn_idx ON outfits (worn_on DESC);
`;
