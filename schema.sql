CREATE TABLE IF NOT EXISTS players(id uuid PRIMARY KEY, username text NOT NULL UNIQUE, hash text NOT NULL, role text NOT NULL CHECK(role IN ('player','operator','admin')), pts integer NOT NULL DEFAULT 0 CHECK(pts>=0), suspended boolean NOT NULL DEFAULT false, avatar text NOT NULL DEFAULT '⚡');
CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY, player uuid REFERENCES players ON DELETE CASCADE, surface text NOT NULL, expires timestamptz NOT NULL DEFAULT now()+interval '7 days');
CREATE TABLE IF NOT EXISTS login_history(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, player uuid REFERENCES players, surface text, at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS ledger(id uuid PRIMARY KEY, player uuid REFERENCES players, delta integer NOT NULL, balance integer NOT NULL CHECK(balance>=0), reason text NOT NULL, at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS rounds(id uuid PRIMARY KEY, player uuid REFERENCES players, game text NOT NULL, template text NOT NULL, stake integer NOT NULL, state jsonb NOT NULL, events jsonb NOT NULL DEFAULT '[]', version integer NOT NULL DEFAULT 0, done boolean NOT NULL DEFAULT false, won boolean, reward integer NOT NULL DEFAULT 0, at timestamptz DEFAULT now());
CREATE UNIQUE INDEX IF NOT EXISTS active_round ON rounds(player, game) WHERE NOT done;
CREATE TABLE IF NOT EXISTS favorites(player uuid REFERENCES players, game text NOT NULL, PRIMARY KEY(player,game));
CREATE TABLE IF NOT EXISTS catalog(id text PRIMARY KEY, template text NOT NULL, name text NOT NULL, art text, enabled boolean NOT NULL DEFAULT true, position integer NOT NULL, starts timestamptz, ends timestamptz);
CREATE TABLE IF NOT EXISTS settings(key text PRIMARY KEY, value jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS activity(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor uuid REFERENCES players, action text NOT NULL, detail jsonb NOT NULL, at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS matches(id uuid PRIMARY KEY, home text NOT NULL, away text NOT NULL, home_logo text, away_logo text, format text NOT NULL, starts timestamptz NOT NULL, overs integer NOT NULL CHECK(overs BETWEEN 1 AND 50), status text NOT NULL DEFAULT 'scheduled', winner text);
CREATE TABLE IF NOT EXISTS balls(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, match uuid REFERENCES matches ON DELETE CASCADE, innings integer NOT NULL CHECK(innings IN (1,2)), runs integer NOT NULL CHECK(runs BETWEEN 0 AND 6), wicket boolean NOT NULL, commentary text NOT NULL, at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS predictions(id uuid PRIMARY KEY, match uuid REFERENCES matches, player uuid REFERENCES players, side text NOT NULL, stake integer NOT NULL, UNIQUE(match,player));
CREATE TABLE IF NOT EXISTS media(id uuid PRIMARY KEY, mime text NOT NULL, data bytea NOT NULL);

ALTER TABLE catalog ADD COLUMN IF NOT EXISTS duration_seconds integer CHECK(duration_seconds BETWEEN 10 AND 86400);
ALTER TABLE rounds ADD COLUMN IF NOT EXISTS expires_at timestamptz;
CREATE TABLE IF NOT EXISTS result_overrides(id uuid PRIMARY KEY, round uuid NOT NULL REFERENCES rounds ON DELETE CASCADE, actor uuid NOT NULL REFERENCES players, before_state jsonb NOT NULL, after_state jsonb NOT NULL, reason text NOT NULL, at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS game_templates(id text PRIMARY KEY, title text NOT NULL, version integer NOT NULL DEFAULT 1, config jsonb NOT NULL DEFAULT '{}', enabled boolean NOT NULL DEFAULT true, updated_at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS rounds_game_at ON rounds(game,at DESC);
CREATE INDEX IF NOT EXISTS activity_action_at ON activity(action,at DESC);
ALTER TABLE rounds ADD COLUMN IF NOT EXISTS corrected boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS override_round_at ON result_overrides(round,at DESC);
CREATE INDEX IF NOT EXISTS round_history ON rounds(player,at DESC);
CREATE INDEX IF NOT EXISTS ledger_history ON ledger(player,at DESC);

-- Cricket desk v2. Preserve all existing account IDs, ledger entries and match picks.
DO $roles$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='players'::regclass AND conname='arena_roles') THEN
  ALTER TABLE players DROP CONSTRAINT IF EXISTS players_role_check;
  ALTER TABLE players ADD CONSTRAINT arena_roles CHECK(role IN ('player','operator','admin','game_change'));
 END IF;
END $roles$;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS toss text CHECK(toss IN ('home','away'));
ALTER TABLE matches ADD COLUMN IF NOT EXISTS decision text CHECK(decision IN ('bat','field'));
ALTER TABLE matches ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0;
ALTER TABLE balls ADD COLUMN IF NOT EXISTS extra text NOT NULL DEFAULT 'legal' CHECK(extra IN ('legal','wide','no-ball'));
CREATE INDEX IF NOT EXISTS deliveries_order ON balls(match,id);
CREATE TABLE IF NOT EXISTS challenges(
 id uuid PRIMARY KEY, match uuid NOT NULL REFERENCES matches,
 kind text NOT NULL CHECK(kind IN ('winner','toss','tie','over','total','odd','boundaries','ball','fall')),
 innings integer NOT NULL DEFAULT 0, over_no integer NOT NULL DEFAULT 0,
 ball_no integer NOT NULL DEFAULT 0, target integer NOT NULL DEFAULT 0,
 cutoff timestamptz, paused boolean NOT NULL DEFAULT false, locked boolean NOT NULL DEFAULT false,
 result text CHECK(result IN ('yes','no','home','away','refund')),
 cancelled boolean NOT NULL DEFAULT false, note text, at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(match,kind,innings,over_no,ball_no,target)
);
CREATE TABLE IF NOT EXISTS cricket_picks(
 id uuid PRIMARY KEY, challenge uuid NOT NULL REFERENCES challenges, player uuid NOT NULL REFERENCES players,
 side text NOT NULL CHECK(side IN ('yes','no','home','away')), stake integer NOT NULL CHECK(stake>0),
 reward integer NOT NULL DEFAULT 0 CHECK(reward>=0), version integer NOT NULL DEFAULT 1, at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(challenge,player)
);
CREATE INDEX IF NOT EXISTS picks_history ON cricket_picks(player,at DESC);
INSERT INTO challenges(id,match,kind,cutoff,locked,result)
 SELECT id,id,'winner',starts,status<>'scheduled',CASE WHEN winner='tie' THEN 'refund' ELSE winner END FROM matches
 ON CONFLICT DO NOTHING;
INSERT INTO cricket_picks(id,challenge,player,side,stake,reward,at)
 SELECT p.id,p.match,p.player,p.side,p.stake,CASE WHEN m.winner='tie' THEN p.stake WHEN p.side=m.winner THEN p.stake*2 ELSE 0 END,coalesce(l.at,m.starts)
 FROM predictions p JOIN matches m ON m.id=p.match LEFT JOIN ledger l ON p.id=l.id ON CONFLICT DO NOTHING;

ALTER TABLE players ADD COLUMN IF NOT EXISTS creator uuid REFERENCES players;
ALTER TABLE players ADD COLUMN IF NOT EXISTS managed_pts boolean NOT NULL DEFAULT false;
ALTER TABLE players ADD COLUMN IF NOT EXISTS suspended_until timestamptz;
ALTER TABLE players ADD COLUMN IF NOT EXISTS suspended_by uuid REFERENCES players;
-- The database clock decides when a temporary restriction has expired, even after restart.
CREATE OR REPLACE FUNCTION arena_blocked(flag boolean, deadline timestamptz) RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT flag AND (deadline IS NULL OR deadline > now()) $$;
UPDATE players p SET creator=a.actor FROM activity a WHERE p.creator IS NULL AND p.role='player' AND a.action='account.create' AND a.detail->>'name'=p.username;
CREATE TABLE IF NOT EXISTS allocations(id uuid PRIMARY KEY REFERENCES ledger,sender uuid REFERENCES players,recipient uuid REFERENCES players,amount int CHECK(amount>0),at timestamptz DEFAULT now());

ALTER TABLE matches ADD COLUMN IF NOT EXISTS stopped boolean NOT NULL DEFAULT false;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS gate integer NOT NULL DEFAULT 0;
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS gate integer NOT NULL DEFAULT 0;

ALTER TABLE balls ADD COLUMN IF NOT EXISTS batter text NOT NULL DEFAULT '';
ALTER TABLE balls ADD COLUMN IF NOT EXISTS caught boolean NOT NULL DEFAULT false;
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS batter text NOT NULL DEFAULT '';
DO $markets$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='challenges'::regclass AND conname='arena_market_kind_v3') THEN
  ALTER TABLE challenges DROP CONSTRAINT IF EXISTS arena_market_kind_v2;
  ALTER TABLE challenges DROP CONSTRAINT IF EXISTS arena_market_kind;
  ALTER TABLE challenges DROP CONSTRAINT IF EXISTS challenges_kind_check;
  ALTER TABLE challenges ADD CONSTRAINT arena_market_kind_v3 CHECK(kind IN ('match_runs','match_bounds','winner','toss','tie','over','total','odd','boundaries','ball','fall','runs','fours','caught','pair','exact','ov_fours','ov_sixes','ov_wickets','ov_dots'));
  ALTER TABLE challenges DROP CONSTRAINT IF EXISTS challenges_match_kind_innings_over_no_ball_no_target_key;
 END IF;
END $markets$;
CREATE UNIQUE INDEX IF NOT EXISTS market_definition ON challenges(match,kind,innings,over_no,ball_no,target,lower(batter));

ALTER TABLE challenges ADD COLUMN IF NOT EXISTS rate10 integer NOT NULL DEFAULT 20 CHECK(rate10 BETWEEN 11 AND 100);
ALTER TABLE cricket_picks ADD COLUMN IF NOT EXISTS rate10 integer NOT NULL DEFAULT 20 CHECK(rate10 BETWEEN 11 AND 100);
CREATE TABLE IF NOT EXISTS deductions(id uuid PRIMARY KEY REFERENCES ledger,actor uuid NOT NULL REFERENCES players,recipient uuid NOT NULL REFERENCES players,amount integer NOT NULL CHECK(amount>0),reason text NOT NULL,at timestamptz NOT NULL DEFAULT now());
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS replaced_by uuid REFERENCES challenges(id);
ALTER TABLE challenges ADD COLUMN IF NOT EXISTS opening_balls integer NOT NULL DEFAULT 0;

-- 2026-12 studio release. Additive migration. Historical transfers are read-only.
CREATE TABLE IF NOT EXISTS categories(name text PRIMARY KEY CHECK(length(name) BETWEEN 1 AND 45));
ALTER TABLE catalog ADD COLUMN IF NOT EXISTS category text REFERENCES categories(name);
ALTER TABLE catalog ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS last_seen timestamptz;
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
CREATE INDEX IF NOT EXISTS session_player ON sessions(player);
CREATE INDEX IF NOT EXISTS login_by_player ON login_history(player,at DESC);
CREATE TABLE IF NOT EXISTS incidents(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,at timestamptz DEFAULT now(),surface text NOT NULL,event text NOT NULL,detail text NOT NULL);
CREATE INDEX IF NOT EXISTS incidents_at ON incidents(at DESC);
CREATE INDEX IF NOT EXISTS flight_due ON rounds(expires_at) WHERE NOT done;
CREATE INDEX IF NOT EXISTS rounds_time ON rounds(at DESC);
CREATE TABLE IF NOT EXISTS arena_migrations(version text PRIMARY KEY,applied_at timestamptz DEFAULT now());
INSERT INTO arena_migrations(version) VALUES('studio-1') ON CONFLICT DO NOTHING;

-- Independent, anonymous evidence of every Extreme entry, including guests.
CREATE TABLE IF NOT EXISTS extreme_draws(
 id uuid PRIMARY KEY,
 guest boolean NOT NULL,
 at timestamptz NOT NULL DEFAULT now(),
 seat integer NOT NULL CHECK(seat BETWEEN 1 AND 100),
 winners integer[] NOT NULL CHECK(cardinality(winners)=5 AND winners[1]>=1 AND winners[5]<=100
  AND winners[1]<winners[2] AND winners[2]<winners[3] AND winners[3]<winners[4] AND winners[4]<winners[5]),
 commitment text NOT NULL UNIQUE,
 nonce text NOT NULL
);
CREATE INDEX IF NOT EXISTS extreme_time ON extreme_draws(at DESC);

-- Match centre v2. Keep old score sheets and staff-managed fixtures intact.
ALTER TABLE matches ADD COLUMN IF NOT EXISTS venue text NOT NULL DEFAULT '';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS competition text NOT NULL DEFAULT '';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS home_xi jsonb NOT NULL DEFAULT '[]';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS away_xi jsonb NOT NULL DEFAULT '[]';
ALTER TABLE matches ADD COLUMN IF NOT EXISTS interrupted boolean NOT NULL DEFAULT false;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS simulation boolean NOT NULL DEFAULT false;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS auto_series boolean NOT NULL DEFAULT false;
ALTER TABLE matches ADD COLUMN IF NOT EXISTS next_tick timestamptz;
ALTER TABLE balls ADD COLUMN IF NOT EXISTS bowler text NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS feed_due ON matches(next_tick) WHERE simulation AND NOT interrupted AND winner IS NULL;
CREATE TABLE IF NOT EXISTS match_favorites(
 player uuid REFERENCES players ON DELETE CASCADE, match uuid REFERENCES matches ON DELETE CASCADE,
 PRIMARY KEY(player,match)
);
INSERT INTO arena_migrations(version) VALUES('arena-v5') ON CONFLICT DO NOTHING;

-- Single-use staff invitations and privately held recovery keys.
CREATE TABLE IF NOT EXISTS player_keys(
 player uuid REFERENCES players ON DELETE CASCADE,
 purpose text CHECK(purpose IN ('invite','recovery')),
 digest text NOT NULL UNIQUE, expires timestamptz NOT NULL,
 PRIMARY KEY(player,purpose)
);
CREATE TABLE IF NOT EXISTS backup_checks(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(),
 bytes bigint NOT NULL CHECK(bytes>0), checksum text NOT NULL, verified boolean NOT NULL
);
CREATE INDEX IF NOT EXISTS history_by_account ON login_history(player,at DESC);
CREATE INDEX IF NOT EXISTS ledger_by_account ON ledger(player,at DESC);
CREATE INDEX IF NOT EXISTS activity_by_player ON rounds(player,at DESC);
CREATE INDEX IF NOT EXISTS results_by_game ON rounds(game,at DESC) WHERE done;
CREATE INDEX IF NOT EXISTS deliveries_by_match ON balls(match,id);
CREATE INDEX IF NOT EXISTS sessions_by_player ON sessions(player,expires);

INSERT INTO arena_migrations(version) VALUES('arena-invitations-and-overs') ON CONFLICT DO NOTHING;

-- Economy v1. NULL terms preserve the original pricing of in-progress rounds and picks.
ALTER TABLE rounds ADD COLUMN IF NOT EXISTS economy jsonb;
ALTER TABLE cricket_picks ADD COLUMN IF NOT EXISTS economy jsonb;
ALTER TABLE ledger ADD COLUMN IF NOT EXISTS entry_ref uuid;
CREATE INDEX IF NOT EXISTS ledger_entry_ref ON ledger(entry_ref) WHERE entry_ref IS NOT NULL;
CREATE TABLE IF NOT EXISTS economy_policy(
 game text PRIMARY KEY, rev integer NOT NULL CHECK(rev>0),
 mode text NOT NULL CHECK(mode IN ('margin','target')),
 bps integer NOT NULL CHECK(bps BETWEEN 0 AND 2000),
 cap integer NOT NULL CHECK(cap BETWEEN 100 AND 1000000)
);
-- Guest balances expire. Keep only an unrelated anonymous reference for reconciliation.
CREATE TABLE IF NOT EXISTS practice_journal(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, session_ref uuid NOT NULL,
 entry_ref uuid, game text, kind text NOT NULL, delta integer NOT NULL,
 balance integer NOT NULL CHECK(balance>=0), detail jsonb NOT NULL,
 at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS practice_session_log ON practice_journal(session_ref,id);
CREATE INDEX IF NOT EXISTS practice_game_log ON practice_journal(game,kind);
