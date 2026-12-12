# OverPlay Arena release

The player and admin apps are separate Node services. The deployment uses PostgreSQL in Singapore. The source contains no player data or production credentials.

## Hosting

Use `render.yaml` on branch `overplay-arena-deploy`. Both services reference the existing `overplay-arena-db` by name through Render's internal connection string. This Blueprint creates no additional database. The free instance is scheduled to expire on January 11, 2027. Arrange a database export or a longer-lived plan before expiry if data must be retained.

Render must have read access to the source branch. Confirm that the sync plan targets two new free web services in Singapore. The admin username is `arena_admin`. Retrieve the generated initial password only in the admin service's Render environment settings. The application stores a bcrypt hash at first startup. To rotate a password after provisioning, sign into the admin service, open Dashboard, and use Change my password. Changing it signs out all sessions for that account. Changing the environment value alone does not reset an existing account.

The [player website](https://overplay-arena-player-onrw.onrender.com/) and [admin website](https://overplay-arena-admin-onrw.onrender.com/) were launched on December 12, 2026. Check both `/health` URLs after each deployment. Each probes the PostgreSQL catalog. Confirm a guest can open a demo, then use a dedicated player to verify a grant and a completed round. Do not run the automated integration suite on production.

## Games and records

The 30 catalog entries include ten added titles and eight existing entries adapted to the supplied pack. Original routes are retained for favourites and history. The two flight variants use the supplied aircraft drawings. These are OverPlay adaptations. The flight and vortex games use turn-based decisions, fishing uses lane selection, cricket uses a six-ball chase, and the stake is five virtual PTS in the player interface. There is no separate browser wallet.

Every round uses server-side moves and a transaction ledger. Results in the owner panel lets an admin record a win, loss or refund on a recent completed round. Each change requires a reason, preserves the previous settlement and move history, and records any balance difference. A correction that would make the balance negative is rejected. Operators cannot change settlements.

This is a fresh database configuration. No older service or account data is imported. Read [the verification report](verification/REPORT.md) for test coverage and limits.
