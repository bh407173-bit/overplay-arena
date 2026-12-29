-- Game Hub tables. Overrides are stored per game id; the catalogue itself lives in hub-games.json.
CREATE TABLE IF NOT EXISTS hub_games(
 id text PRIMARY KEY,
 enabled boolean NOT NULL DEFAULT true,
 featured boolean NOT NULL DEFAULT false,
 position integer,
 title text,
 category text,
 plays integer NOT NULL DEFAULT 0,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hub_games_plays ON hub_games(plays DESC);

CREATE TABLE IF NOT EXISTS hub_settings(
 key text PRIMARY KEY,
 value jsonb NOT NULL
);
