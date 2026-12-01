-- TripQuote initial cloud workspace schema.
-- Apply this only to the new Neon project created for TripQuote.
-- Keep the Vercel project protected before syncing client or quotation data.

CREATE TABLE IF NOT EXISTS tripquote_workspace_state (
  workspace_id text PRIMARY KEY,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tripquote_workspace_state_search
  ON tripquote_workspace_state USING gin (state jsonb_path_ops);

