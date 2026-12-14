# Deployment and recovery

The existing Render Blueprint keeps two web services in Singapore with one shared PostgreSQL database. Use the existing services and deployment branch overplay-arena-deploy. The player surface serves / and the admin surface serves /#dashboard. Do not create a replacement database for an upgrade.

1. Take a managed snapshot or a pg_dump before applying migrations. Use a trusted backup machine, restricted backup storage, a service account, TLS and a pg_service.conf entry or equivalent secret injection. Do not include exports in the repository. Check free disk space and database retention policy.
2. Validate changes on a restored copy with the same PostgreSQL major version. One example, with PGSERVICE profiles configured externally and a fresh empty test database:

```sh
umask 077
PGSERVICE=arena_backup pg_dump --format=custom --no-owner --no-acl --file=arena.dump
pg_restore --list arena.dump > arena.contents
PGSERVICE=arena_restore pg_restore --exit-on-error --single-transaction --no-owner --no-acl --dbname=arena_restore arena.dump
PGSERVICE=arena_restore psql --dbname=arena_restore -c 'SELECT count(*) FROM players p WHERE pts<>(SELECT coalesce(sum(delta),0) FROM ledger WHERE player=p.id)'
```

Encrypt the dump at rest. Keep off-site copies with restricted access. Restore drills must compare accounts, ledger totals, active rounds and picks. Investigate discrepancies before cutover.

3. Set NODE_ENV=production, DATABASE_URL and SURFACE=player or SURFACE=admin. The admin service alone needs the unique bootstrap ADMIN_USERNAME and generated ADMIN_PASSWORD. Those initialize a missing owner and never overwrite an existing password. Set exact HTTPS PLAYER_ORIGIN or ADMIN_ORIGIN if using a custom domain. Render supplies PORT and RENDER_EXTERNAL_URL. Do not set LOCAL_DB or test credentials on Render. No payment credentials are needed.
4. Build via npm ci && npm run build. Run npm run migrate with the deployment environment or allow startup to run schema.sql and seed missing catalogue rows automatically. Startup serializes PostgreSQL DDL with a transaction advisory lock. Keep a session-capable connection for LISTEN/NOTIFY. Existing allocations, deductions and overrides remain for historical review only.
5. Launch npm start. Verify /health on both services and check the player lobby, sign-in, admin roles and a disposable QA round. Use maintenance mode during a coordinated cutover. Reload previously opened clients when upgrading the flight protocol. Ephemeral demos are single-instance and reset on redeploy.
6. If validation fails, stop writes, retain a forensic backup and roll back service code to a compatible revision. Avoid running earlier account transfer and outcome editing APIs. For a database incident restore into a separate database, validate, then switch both services together. Never restore over a running database.

## Storage model

players stores the profile, bcrypt digest, role, creator, suspension flag and a nonnegative integer balance. sessions stores SHA-256 token digests, site scope, expiry and activity timestamps. login_history records successful sign-ins. ledger uses unique request identifiers for deltas and post-transaction balances. rounds stores independent player/game sessions, stage data, event history, version and final result. A partial unique index prevents concurrent open rounds for the same player and game. Player row locks serialize debits and credits. A version check and terminal flag prevent replay payouts.

categories, catalog and game_templates describe games. favorites links accounts and games. settings and media hold site configuration and images. activity and incidents retain staff actions and selected security or internal error events. matches, balls, challenges and cricket_picks hold common fixture data. The idempotent schema also retains legacy records. Roles, results, balances and profiles are fields on their owning records rather than duplicate tables. Game state JSON differs by template. Lifetime, seed and deadline never enter a public unfinished flight response.

A production backup or restoration is an infrastructure operation and is not performed by the repository tests.

## 36-game update

The services still share PostgreSQL. Startup creates the extreme_draws evidence table, an index and previously absent template and catalogue entries. Each draw contains an independent ID matching the account round or guest demo round, whether it was a guest, an entrant seat, five sorted winners, a nonce and a unique SHA-256 commitment. The audit table contains no usernames or passwords. It covers guest draws too, so it does not require an account round foreign key. Account draws are written inside the original ledger transaction. Guest play uses an ephemeral in-memory wallet.

No new credentials or new services are required. After deployment verify that both health probes return OK, the public registration route returns 403, the staff dashboard rejects unauthenticated requests, and the lobby shows the new enabled templates. Check the original login from Profile with an existing player. Do not run the destructive test database setup on production.

## V5 upgrade

Use the same two services, existing credentials and shared database. No external cricket feed is required. Set SHOW_LEAGUE=1 to enable the fictional practice league or 0 to prevent automatic seeding and new league cycles. Existing fixtures continue until interrupted or completed. The player service runs the scheduler. The catalogue migration adds missing games while keeping saved accounts. The match_favorites table stores match links. The shared fixture records also store league state and practice results. Inspect schema.sql for constraints and indexes.

On PostgreSQL, startup runs before-v5.sql within the serialized migration before applying schema.sql. For an existing public.players table without public.match_favorites it locks the listed source tables for a consistent, one-time row copy under overplay_before_v5. Allow space and a quiet deployment window. The database owner must be able to create a schema. New installs and completed migrations skip this step. A failed copy rolls back the transaction. Sessions are excluded. The copy contains sensitive account and activity data. Restrict it to the owner and apply your normal retention controls.

This copy shares the same failure domain as production and contains data only. Keep an independent backup including DDL. Verify the copy with a privileged connection using SELECT count(*) FROM overplay_before_v5.players and check sample balances, ledger totals and rounds against the restoration environment. Reconcile writes made after migration before considering any recovery. Never replace live tables directly. For a disposable upgrade rehearsal, load the schema from d1d9698 into an empty overplay_test_ database, set DATABASE_URL privately for that test database and run node test/upgrade.cjs.
