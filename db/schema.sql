-- TripQuote initial cloud data schema.
-- Apply this only to the new Neon project created for TripQuote.
-- API routes and access control must be in place before storing customer data.

CREATE TABLE IF NOT EXISTS tripquote_records (
  workspace_id text NOT NULL DEFAULT 'prime-holidays',
  record_type text NOT NULL CHECK (
    record_type IN ('quote', 'quote_version', 'client', 'bank', 'image', 'voucher', 'settings')
  ),
  record_key text NOT NULL,
  country_norm text NOT NULL DEFAULT '',
  city_norm text NOT NULL DEFAULT '',
  name_norm text NOT NULL DEFAULT '',
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, record_type, record_key)
);

CREATE INDEX IF NOT EXISTS tripquote_records_country_search
  ON tripquote_records (workspace_id, record_type, country_norm, city_norm);

CREATE INDEX IF NOT EXISTS tripquote_records_payload_search
  ON tripquote_records USING gin (payload jsonb_path_ops);

-- Data Bank duplicate guard: one normalized name per city and country.
CREATE UNIQUE INDEX IF NOT EXISTS tripquote_bank_no_duplicate
  ON tripquote_records (workspace_id, country_norm, city_norm, name_norm)
  WHERE record_type = 'bank';

