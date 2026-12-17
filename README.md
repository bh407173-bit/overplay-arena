# OverPlay Arena

A free practice platform with 40 games, a cricket scoring desk and two separate web services. PTS are simulated scores. They cannot be purchased, sent between players, redeemed or withdrawn. There is no payment integration.

## Quick start

Use Node 22+, npm and a modern browser. Run `npm ci` then `npm run build`. Copy .env.example to .env and supply a new ADMIN_USERNAME and a private ADMIN_PASSWORD of 10–72 bytes. Keep .env outside version control. Optional TEST_USERNAME and TEST_PASSWORD seed a development player with 10,000 PTS on first startup. Do not configure test credentials in production.

Run `node --env-file=.env server.cjs` for both services on localhost ports 3000 and 3001. Without DATABASE_URL this uses development PGlite at LOCAL_DB. Only one process may open this directory. In production use PostgreSQL and one SURFACE per service. See [deployment and backups](DEPLOYMENT_REPORT.md).

## Play

Visitors can browse, search, select studios and see scripted previews. Play or confirm a practice pick to begin a temporary 100 PTS session. No login is required. To save personal progress, use Profile → Use my player account with credentials issued by authorized staff. Its temporary server token exists only in the page. Refresh clears access. Demo games are isolated from account games and expire after 30 minutes or a service restart. A signed-in account keeps progress across devices. Public registration is disabled. Owner-created players receive 1,000 starter PTS and can refill below 100 PTS. Existing accounts keep their balances and refill rules. New players created by a sub-admin start at zero and need practice PTS from their creator or the owner.

[Game layouts, loading states and browser test results](verification/play/README.md)

## Admin practice points

[Admin interface, controls and verification screenshots](verification/admin/README.md) · [Cricket practice and gameplay](verification/compact/README.md)

1. The owner opens **Admins** to add an admin and issue free practice points. Issuing points does not debit the owner.
2. Open **Manage Users** to create a player, select a manager or search for a player. Admins see only the players they created. Use **Add** to grant points from the admin's available balance. **Remove** requires a reason and retires points without crediting the admin.
3. Open **Point history** to review the most recent 200 adjustments visible to your role. Game managers have no point-management access.
4. Use **Suspend** for a timed suspension or **Reactivate** for immediate access. The owner can also choose an indefinite suspension. Only the owner can change owner-imposed holds or reset passwords.

Startup migrations preserve existing accounts and add suspension timestamps and actor references. PostgreSQL decides when a timed suspension ends. A suspended user must sign in again after the hold ends. All balance changes use row locks, request IDs, the point ledger and the activity log.

The server supplies random draws using Node crypto and validates moves. The timed simulator is at #game/aviator-spribe. The separate Flight Challenge retains step-by-step climbing. In the timed simulator, entry is 100–10,000 PTS. The server generates a 32-byte hex seed and sends its SHA-256 commitment. The three-second waiting interval precedes launch. Duration is 1800 + floor(first unsigned 32 seed bits × 16000 / 2^32) milliseconds. Collect is valid from launch inclusive to deadline exclusive using server processing time. The multiplier in hundredths is floor(100 × exp(elapsed_ms / 6000)). Network delay counts. Payout is truncated to whole points. The seed and duration are released after settlement. A sweep finalizes abandoned registered flights. This commitment lets a user check consistency, not the statistical independence of an operator. No admin API controls the draw.

Teen Patti uses a prerecorded host and simulated dealing. Source recorded in the existing project: [Pavel Danilyuk on Pexels](https://www.pexels.com/video/a-dealer-shuffling-cards-7608623/). The video is decorative and does not select outcomes. No live dealer or endorsement is implied. The new illustrated covers are an original 6×6 atlas in public/art/studio.webp. Custom uploaded covers take priority.

## Administration

The owner manages accounts, staff roles, lobby, activity and the catalogue. Operators manage only their assigned players. Game Change staff manage games and cricket. Resetting a password or suspending an account revokes its sessions. Players change their password in Profile. Lost password recovery is staff-assisted. No email provider has been configured.

The Cricket desk records a common fixture, toss and deliveries. Officials can correct the most recent delivery with a reason. Challenges settle from those shared records. Suspend or stop before replacing a target. Existing picks retain their target and multiplier. Revised in-progress entries lock on the next delivery. Rate changes affect new entries. Staff scoring is manual. No external sports feed is asserted.

## Testing

Run `npm test` without DATABASE_URL for disposable embedded tests. For PostgreSQL, set TEST_DATABASE_URL to an empty, disposable database named overplay_test_ followed by lowercase letters or digits. Never use a production connection. Set BROWSER_TEST=1, CHROMIUM_PATH to a Chromium executable, and PLAYWRIGHT_MODULE to the installed Playwright module directory. The test harness uses loopback ports 3135 and 3136, random credentials and separate services. For additional screenshots run `node test/visual.cjs` against separate disposable local services with PORT, ADMIN_PORT, ADMIN_USERNAME, ADMIN_PASSWORD and the browser variables set. This creates test accounts. See [verification](verification/REPORT.md).

## Practice release

There are 40 built-in game templates. European Roulette has a single zero, 37 number choices and four outside choices. Spin Challenge retains its shorter red, black and gold wheel. Baccarat follows single-deck punto banco draw rules. Teen Patti, 20–20, Open Cards and Andar Bahar have independent tables.

Extreme 100 is an optional tournament under Arcade. The entry costs 100 virtual PTS. One of 100 simulated seats represents the player. A uniformly sampled set of exactly five different seats wins. The other 95 lose. A win returns 2,000 PTS including the entry. No other game's odds change. The draw is final when the entry is created. The reveal action only settles that draw.

To inspect a receipt, compare the SHA-256 hash of its UTF-8 verification text with the initial commitment. The text joins a randomly generated 32-byte hex nonce, the entrant's seat and the five sorted winning numbers with vertical bars. This proves consistency after entry. Statistical checks and code review are still needed to evaluate randomness. A rejection-free sample without replacement uses Node crypto.randomInt to select each remaining seat. The database logs all draws including guests. The admin Simulation page can pause or enable new tournament entries. Audit data, outcome calculations, and already-chosen winners are read-only for staff.

The first Play creates a guest practice session. To issue a saved account open Manage Users and use New player on the admin service. Players can then open Profile and choose Use my player account. Demo points, picks and progress never migrate to a player account.

## Reproduction

Run the integration suite described above. Run `node test/finish.cjs` to exercise a legal path to a terminal result in every engine. Additional local Chromium checks use PLAYWRIGHT_MODULE and CHROMIUM_PATH. With a separate disposable development service, set PORT, ADMIN_PORT and temporary owner credentials. Run `node test/visual.cjs` for viewport and admin checks, `node test/motion.cjs` for real media and flight animation checks, `node test/controls.cjs` for extra input combinations and `node test/screens.cjs` for mobile and desktop captures. These local scripts play practice rounds. The visual suite creates a test player and toggles tournament availability. Use only isolated services and run each browser suite separately to stay below request limits.

## V5 cricket and graphics

Open #cricket for the match centre. Search, expand or save a fixture. Open a match for innings, scorecard, commentary, practice challenges and a replay of the latest delivery. The automated practice league uses fictional scores. It is enabled in production by default and can be configured with SHOW_LEAGUE. The cricket desk can pause simulated fixtures. Only staff-created manual fixtures accept scoring changes. All formats are abbreviated practice including the Test category.

The flight simulator allows two independently collectible positions on a shared trajectory. The graphics menu offers automatic, Standard, HD and Ultra HD settings. The cricket renderer draws up to 3840 × 2160. Dealer profiles use 540 × 960, 720 × 1280 and 1080 × 1920 encodes of the same 24 fps vertical clip. Scripted Ten is a free, deterministic lesson with exactly two successes on steps 3 and 8. It is separate from the random Extreme 100 draw and normal games.

Additional disposable-service checks are in test/match-centre.cjs, test/play-through.cjs and test/performance.cjs. See [V5 test report](verification/REPORT.md) for coverage and limits.
