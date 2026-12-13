# OverPlay Arena

A free practice platform with 33 games, a cricket scoring desk and two separate web services. PTS are simulated scores. They cannot be purchased, transferred, redeemed or withdrawn. There is no payment integration.

## Quick start

Use Node 22+, npm and a modern browser. Run `npm ci` then `npm run build`. Copy .env.example to .env and supply a new ADMIN_USERNAME and a private ADMIN_PASSWORD of 10–72 bytes. Keep .env outside version control. Optional TEST_USERNAME and TEST_PASSWORD seed a development player with 10,000 PTS on first startup. Do not configure test credentials in production.

Run `node --env-file=.env server.cjs` for both services on localhost ports 3000 and 3001. Without DATABASE_URL this uses development PGlite at LOCAL_DB. Only one process may open this directory. In production use PostgreSQL and one SURFACE per service. See [deployment and backups](DEPLOYMENT_REPORT.md).

## Play

Visitors can browse, search, select studios and see scripted previews. Use Try without an account or Demo login to start a 100 PTS practice session. Its temporary server token exists only in the page. Refresh clears access. Demo games are isolated from account games and expire after 30 minutes or a service restart. A signed-in account keeps progress across devices. Free registration and admin-created player accounts receive 1,000 starter PTS. Existing account balances remain unchanged. Below 100 PTS the player can refill to 1,000 from Points. Administrators cannot transfer points, deduct points or overwrite individual round results.

The server supplies random draws using Node crypto and validates moves. The timed simulator is at #game/aviator-spribe. The separate Flight Challenge retains step-by-step climbing. In the timed simulator, entry is 100–10,000 PTS. The server generates a 32-byte hex seed and sends its SHA-256 commitment. The three-second waiting interval precedes launch. Duration is 1800 + floor(first unsigned 32 seed bits × 16000 / 2^32) milliseconds. Collect is valid from launch inclusive to deadline exclusive using server processing time. The multiplier in hundredths is floor(100 × exp(elapsed_ms / 6000)). Network delay counts. Payout is truncated to whole points. The seed and duration are released after settlement. A sweep finalizes abandoned registered flights. This commitment lets a user check consistency, not the statistical independence of an operator. No admin API controls the draw.

Teen Patti uses a prerecorded host and simulated dealing. Source recorded in the existing project: [Pavel Danilyuk on Pexels](https://www.pexels.com/video/a-dealer-shuffling-cards-7608623/). The video is decorative and does not select outcomes. No live dealer or endorsement is implied. The new illustrated covers are an original 6×6 atlas in public/art/studio.webp. Custom uploaded covers take priority.

## Administration

The owner manages accounts, staff roles, lobby, activity and the catalogue. Operators manage only their assigned players. Game Change staff manage games and cricket. Resetting a password or suspending an account revokes its sessions. Players change their password in Profile. Lost password recovery is staff-assisted. No email provider has been configured.

The Cricket desk records a common fixture, toss and deliveries. Officials can correct the most recent delivery with a reason. Challenges settle from those shared records. Suspend or stop before replacing a target. Existing picks retain their target and multiplier. Revised in-progress entries lock on the next delivery. Rate changes affect new entries. Staff scoring is manual. No external sports feed is asserted.

## Testing

Run `npm test` without DATABASE_URL for disposable embedded tests. For PostgreSQL, set TEST_DATABASE_URL to an empty, disposable database named overplay_test_ followed by lowercase letters or digits. Never use a production connection. Set BROWSER_TEST=1, CHROMIUM_PATH to a Chromium executable, and PLAYWRIGHT_MODULE to the installed Playwright module directory. The test harness uses loopback ports 3135 and 3136, random credentials and separate services. For additional screenshots run `node test/visual.cjs` against separate disposable local services with PORT, ADMIN_PORT, ADMIN_USERNAME, ADMIN_PASSWORD and the browser variables set. This creates test accounts. See [verification](verification/REPORT.md).
