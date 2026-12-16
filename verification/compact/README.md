# OverPlay cricket and account update

These Chromium screenshots use local fixtures, simulated games and disposable accounts. They contain no live scores or production balances.

| Cricket lobby | Match winner | Sessions and both innings |
| --- | --- | --- |
| ![Lobby](lobby.webp) | ![Practice](winner.webp) | ![Totals](sessions.webp) |

![Match with replay expanded](match.webp)
![Admin cricket desk](desk.webp)

## Original release controls

These are historical screenshots. See the [current admin guide](../admin/README.md) for the updated permissions and navigation.

1. As owner, open **Admins** and create an **Admin · Players aur PTS** account. Give it starting practice PTS or fund it later. Issuance does not debit the owner. The per-request limit is 1,000,000 whole PTS and balances after a grant cannot exceed 1,000,000,000. The separate Game Change role manages games, without access to player balances.
2. The admin opens **User management**. Creating a player with starting PTS or granting PTS later uses that admin's balance. New players given a starting balance through the form, including zero, cannot use self-service refill. Existing accounts keep their refill setting.
3. The owner can select **Players dekhein** below an admin or use **Player manager**. The owner and the admin who created a player can remove PTS with a reason. This retires PTS. It does not credit another user. Review the ledger and PTS history.
4. Under **Cricket**, create the match once. Choose the initial winner and toss multipliers separately. Each multiplier applies to both sides of that challenge. On a manual match the toss is optional. On an automated match it is included.
5. On the selected match, **Sirf ek over** counts a single over. **Over tak runs** counts from the start of the innings. Both include extras. **Kai overs** adds multiple challenges. Match runs and match boundaries cover both innings. Boundaries count fours and sixes off the bat. Set the target, change the multiplier with + or −, then publish. Tie is a separate Yes/No challenge. A tie refunds ordinary winner picks.
6. A 10+ target includes 10. A correct 100 PTS entry at 2× returns 200 PTS including the entry, an incorrect one returns zero. Stop blocks new entries. Resuming cannot reopen a closed interval. Changes only apply to new entries. Existing accepted terms are retained.

![Filtered player list](players.webp)

## Checks

- PostgreSQL and in-memory integration tests covered grants, opening balances, duplicate submissions, insufficient funds, two admins, incorrect passwords, session revocation, settlement and corrections. PostgreSQL also passed a service restart and ledger reconciliation.
- Chromium exercised admin creation with 700 PTS, creation of a player with 250, remaining balance of 450, filtered player lists, match creation, market publishing, pause and resume, price preview, history, playback, commentary and scoring.
- Each of 40 browser game previews was measured at 360, 390, 430, 768, 1024, 1440 and 1920 px. No document overflow in those 280 preview cases. Rules and History opened and closed in each title. Active rounds were checked at 390 and 1440, and all 40 reached results in separate mobile runs. Narrow landscape, zoomed text and long in-round content may still need scrolling.
- Local headless Chromium recorded 50 fps for cricket, 36 for flight and 36 for the dealer during short HD samples while other tests ran. These are observations, not device guarantees.
- The mobile public reference and supplied screenshots informed table density, stacked team names and blue/pink response cells. The desktop reference cricket navigation timed out and restricted game interiors could not be verified. The games retain OverPlay artwork and mechanics. No claim of visual parity.

## Mobile gameplay

![Games 1–10](games-0.webp)
![Games 11–20](games-10.webp)
![Games 21–30](games-20.webp)
![Games 31–40](games-30.webp)

## Release and migration

Render uses the same deployment branch for the admin and player services. Keep the shared PostgreSQL connection and existing secrets in the service configuration. Take a database backup before a manual rollout. Install with `npm ci` and run `npm run build`. On startup `npm start` serializes the existing schema migration using a PostgreSQL advisory lock. The updated constraint accepts match_runs and match_bounds. No account or history table is recreated. For a separate migration run `npm run migrate` once with the same environment. Check `/health` on both services before opening access. Do not downgrade to an older constraint while the new challenge types exist.

Run `npm test` in an isolated checkout. Use a disposable PostgreSQL database named overplay_test_cricket for TEST_DATABASE_URL, with BROWSER_TEST=1 to include the browser checks. Use a separate local server with SHOW_LEAGUE=1 and set PORT, ADMIN_PORT, PLAYWRIGHT_MODULE and CHROMIUM_PATH for the standalone compact, match-centre, screens, performance and play-through scripts under test/. Never run these tests against production.
