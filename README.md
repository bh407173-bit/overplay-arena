# OverPlay Arena

A free practice platform with 40 games, a cricket scoring desk and two separate web services. PTS are simulated scores. They cannot be purchased, sent between players, redeemed or withdrawn. There is no payment integration.

[Release audit and screenshots](verification/upgrade/README.md)

## Current release

- Use **Manage Users → New player** in the separate admin service. Choose a direct password or enable invitation mode. An invitation reserves the username and starting balance. Share the code privately. The player uses **Profile → Activate account** within 24 hours. Public self-signup is disabled to preserve the staff-issued account model.
- Players can inspect recent sign-ins and close other sessions under **Profile**. Generate a private recovery code there while signed in. Use it once within 90 days via **Use my player account → Reset password**. Changing a password invalidates existing sessions and codes. An owner can reset access if the player lost the code.
- **History → Round record** exports the signed-in player's completed round with accepted events, stake and returns. Hash the downloaded file with SHA-256 and compare the digest displayed in the dialog. This checks export integrity. It does not certify the randomness of a draw. Public game previews and temporary guest practice have no saved account receipt.
- Use **Rules → Effects volume** on a game screen to set the audio level. The tab stores display and audio preferences only. Account progress and points come from the server.
- Use **Cricket desk** to select a match and innings and publish single overs, sessions or multiple overs. Review the threshold, exact runs, dot balls, boundaries, sixes or wickets and the practice return before publishing. The first relevant delivery closes entry. Changing published terms requires stopping and issuing a new version. Existing entries retain their original terms. A pick confirmation shows the total return including the entry and the net PTS on success. There is no cash equivalent.
- The desktop and mobile client share CSS and JavaScript assembled and gzip-compressed once per player server process. Restart the local process after editing source assets. Browser caching revalidates application files and keeps image assets for one day.

## Player account views

The account pages and cricket carousel use original sports illustrations in `public/art/arena-*.webp`. Manrope is bundled locally under the SIL Open Font License in `public/fonts/manrope-OFL.txt`. The Android download banner is available in the lobby. Account pages keep the download in the footer.

- **Profile** shows the available PTS balance, avatar, player ID, game performance, favourites and account security. Tap the avatar to choose a badge or the player ID to copy it. The game win rate divides wins by wins plus losses. Cricket picks appear separately in History.
- **Points** shows the latest 100 transactions and their resulting balances. Credits and debits total the displayed account window before filtering. The chart plots up to 20 recent balances. Guest activity lasts for the current demo session.
- **History** combines the latest 100 rounds and 100 cricket picks. Search names or pick titles and filter by date, game, cricket or pending status. Times and calendar days use the browser's time zone. Net PTS equal the return minus the entry for a completed result. Pending entries have no final net result.
- No database migration or Android reinstall is required. Restart the player service for changes to the bundled assets. Run `node test/club.cjs` with the same disposable local services and test environment as the mobile test below. Set `CAPTURES` to an existing directory for guest and account screenshots.

## Android and mobile cricket

- The **Download APK** strip on the player site starts a download from [the player service](https://overplay-arena-player-onrw.onrender.com/download/OverPlay-Arena.apk). Android confirms installation separately. Version 1.0 is an online Android WebView client for Android 8+ with an up-to-date system WebView. It asks for Internet access only. iPhone users can open the player in Safari and choose **Share → Add to Home Screen**.
- The app shows a native animated launch screen with WebView loading progress. A browser gets a separate animated launch screen until the first view renders. If startup stalls, try **Retry connection**. The app suppresses the browser promo. Closing the promo in a browser lasts for the tab session.
- In the cricket admin, choose a fixture, innings and **Over runs**. Select an over or use **Next free**, choose a minimum runs preset or adjust it with the plus and minus buttons, then review the return and publish. **By over** uses the cumulative total. For example, 10+ in over 5 counts that over alone. 80+ by over 10 counts the first ten overs.
- The Android project lives in `android/`. For future releases increment the manifest version code. Keep an encrypted private backup of the original signing key and store its password separately. Use JDK 21, zip, Android SDK platform 35 and build tools 35. Set `ANDROID_JAR` to the platform jar, `BUILD_TOOLS` to the tools directory, `SIGN_STORE` to the private PKCS12 keystore with alias `overplay`, and supply `SIGN_PASSWORD` via a secret manager. Run `bash android/build.sh` to compile, sign, verify and replace `downloads/OverPlay-Arena.apk`. Preserve the original package ID and signing key for updates. Check the HTTPS origin in ArenaActivity.java when moving hosts.
- Redeploy the player and admin services together. No schema change is required for the Android release. Run `node test/mobile-app.cjs` against **disposable local services** with PORT, ADMIN_PORT, ADMIN_USERNAME, ADMIN_PASSWORD and Playwright configured. This test creates practice fixtures. Browser simulation does not establish physical Android compatibility.

[Launch](verification/mobile/launch.webp) · [Match](verification/mobile/markets.webp) · [Over controls](verification/mobile/quick-runs.webp)

## Quick start

Use Node 22+, npm and a modern browser. Run `npm ci` then `npm run build`. Copy .env.example to .env and supply a new ADMIN_USERNAME and a private ADMIN_PASSWORD of 10–72 bytes. Keep .env outside version control. Optional TEST_USERNAME and TEST_PASSWORD seed a development player with 10,000 PTS on first startup. Do not configure test credentials in production.

Run `node --env-file=.env server.cjs` for both services on localhost ports 3000 and 3001. Without DATABASE_URL this uses development PGlite at LOCAL_DB. Only one process may open this directory. In production use PostgreSQL and one SURFACE per service. See [deployment and backups](DEPLOYMENT_REPORT.md).

## Game economy

Open **Economy** in the owner console. Search by name, category, template or ID. Review the return preview, give a reason and publish. Both API routes require the owner role. Refresh the report for a new snapshot.

- The library reads the catalogue on every request, including disabled entries. New copies automatically receive the template distribution and an independent revision. Cricket match picks share one policy. Scripted Ten is free and has no adjustable rewards.
- Defaults are the existing base payouts, no deduction and a gross cap of 1,000,000 virtual PTS per entry. Total entry cannot exceed the cap. The two flight positions share one cap. A limit can reduce a winning draw to a break-even return.
- **Profit deduction** takes 0–20% of positive profit only. For entry S, gross base award B above S and deduction d, return min(cap, S + floor((B − S) × (1 − d))). Other awards stay unchanged. This mode is also available on skill games and match picks where choices or external events determine the outcome. A deduction does not guarantee a positive edge.
- **Target house edge** is available on 25 templates with modeled probabilities. For target edge h, push probability p and expected non-push base award W, scale each winning award B to B × S × (1 − h − p) / W. Pushes return the original entry. Round down and apply the cap. For timed Flight the gross return on successful collection is S × (1 − h) divided by survival probability at server receipt. Early collection may return less than the entry. The animated multiplier is the base flight curve. The Collect button estimates the priced award. The server sets the final amount.
- **RTP** in the preview is 100 × expected gross return / entry, using a 100 PTS example after rounding and caps. Each stopping time or level assumes the indicated strategy. Hit means the successful draw before pricing. Observed RTP uses the sum of settled gross returns divided by the sum of settled entry PTS. Edge is 100% minus RTP. Open entries and guest activity are separate. A dash indicates no settled entry volume. A negative observed edge means more PTS were returned than spent.
- Open **Rules** to review probabilities and payouts. Custom policies are shown before entry. A changed revision requires a fresh quote. The snapshot on each round or pick is immutable through settlement, retries and switches. Terms are independent of the random draw. This service has no forced losses, player quotas or participant-sensitive flight schedule.

### Operations and extension

Back up PostgreSQL per the recovery section before deployment. Run `npm run migrate` once against the shared database or allow the normal idempotent startup migration on Render. This adds `economy_policy`, `practice_journal`, indices, nullable policy snapshots on rounds and picks and an entry reference on ledger rows. Existing balances stay untouched. Null snapshots use legacy payout math. Deploy both surfaces from the same revision and wait for both health checks before changing terms.

The owner report is at `GET /api/economy`. To publish, `POST /api/economy` accepts game, rev, mode (margin or target), bps (integer 0–2000), cap (100–1000000) and note. The current revision and the required reason are recorded in the activity log together with both policies. The browser displays the latest 60 changes. Account ledger rows reference the round or pick. Anonymous entries use separate random journal identifiers, never the session credential. Only settled guest picks visited during the session are credited. Expired sessions are not recoverable.

New engines use the same `compute` path. Supply a disclosure in `economy.cjs` and add normalized distributions only when exact weights and action keys are known. Unmodeled engines default to the profit deduction. No new settlement engine is needed. Retain any versioned model needed for in-flight entries when modifying draw probabilities in future releases.

Run `npm test` locally with an empty disposable database or the embedded test database. `test/economy.cjs` checks deterministic payout tables and the integration runner exercises policy revisions, caps, permissions, duplicate actions and audit reconciliation. The optional browser runner `node test/economy-web.cjs` requires a local disposable server, admin environment variables, Chromium and Playwright. It creates a test catalogue clone and disables it afterward.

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

The server supplies random draws using Node crypto and validates moves. The timed simulator is at #game/aviator-spribe. The separate Flight Challenge retains step-by-step climbing. In the timed simulator, entry is 100–10,000 PTS. The server generates a 32-byte hex seed and sends its SHA-256 commitment. The three-second waiting interval precedes launch. Draw v2 reads two unsigned big-endian 32-bit words A and B from the first 16 hex digits. Draw a fresh seed if A ≥ 4,294,967,000 or B ≥ 4,294,960,000. If A mod 1,000 is zero, duration is 24,000 + (B mod 1,000) ms. Otherwise duration is 1,800 + (B mod 16,000) ms. Exactly one in 1,000 new flights in expectation can reach a base 50× when left running. This is independent of player count and entry size. For legacy draw v1, duration is 1800 + floor(A × 16000 / 2^32) ms. Collect is valid from launch inclusive to deadline exclusive using server processing time. The multiplier in hundredths is floor(100 × exp(elapsed_ms / 6000)). Network delay counts. Payout is truncated to whole points. The seed and duration are released after settlement. A sweep finalizes abandoned registered flights. This commitment lets a user check consistency, not the statistical independence of an operator. No admin API controls the draw.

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

## Production and recovery

1. Back up the existing database first. Use a private host with PostgreSQL client tools matching or newer than the database server. Set DATABASE_URL in the secret store and BACKUP_DIR to an absolute private directory outside the project with mode 0700. After the current schema exists run `npm run backup`. It exports a custom archive, verifies archive readability, writes a SHA-256 sidecar and records a successful check in backup_checks. The dashboard reports only checks recorded by this script. Configure retention, encryption and scheduling separately. For the first upgrade of an older database take a provider snapshot or standalone pg_dump before migration.
2. To test recovery use an empty **separate** database. From the private archive directory run `sha256sum -c filename.dump.sha256` and `pg_restore --no-owner --no-acl --exit-on-error --dbname=restore_target filename.dump` using a local libpq service or environment for connection settings. Reconcile balances and count players, ledger entries and rounds before switching services. Never import a test database into the active service.
3. On Render keep both existing services in the same region and attach the same internal PostgreSQL URL. Use Node 22+, NODE_ENV=production, SURFACE=player and SURFACE=admin respectively. Set ADMIN_USERNAME and ADMIN_PASSWORD only on the admin service to bootstrap an owner. Existing credentials are preserved. Do not enable test users in production. The public origins default to RENDER_EXTERNAL_URL. For custom domains set PLAYER_ORIGIN and ADMIN_ORIGIN to the exact HTTPS origins without trailing slashes.
4. Use `npm ci && npm run build`, then `npm run migrate` with the target environment, then `npm start`. Startup also acquires a PostgreSQL advisory lock and runs before-v5.sql and schema.sql idempotently. The release adds player_keys, backup_checks, indexes, a wider cricket challenge constraint and an arena_migrations marker. No database reset is required. Both services use /health. Check player access, restricted admin endpoints and score updates before enabling traffic. Roll back application code to the prior revision while keeping the additive schema.
5. The supplied render.yaml describes separate services on overplay-arena-deploy. Avoid provisioning a second database when using the existing services. Free services may sleep. Always-on compute is required to guarantee background simulation timing. Run one player instance for temporary in-memory guest sessions and local rate limits. Use centralized limits and an external session cache before horizontal scaling.

## Optional authorized cricket data

By default only the labelled simulation and staff practice fixtures are enabled. For real-world information connect an authorized HTTPS JSON adapter via CRICKET_FEED_URL on the player service and optionally set CRICKET_FEED_TOKEN for server-side Bearer authentication. Set the same URL on admin to report configured status. The feed must be licensed for the intended use. It is read only, has no PTS integration, and is kept separate from the practice scorer. No streaming subscription or broadcast is included.

The adapter must return application/json within 4.5 seconds and 1 MiB. The root contains source and matches (up to 100). Each fixture has a unique alphanumeric, hyphen or underscore id, competition, venue, starts and updated with explicit ISO time zones, status (live, scheduled, completed or interrupted), and exactly two teams with name and optional score strings. Optional summary, scorecard (up to 90 text lines) and commentary (up to 240 text lines) support detailed pages. The client checks every 15 seconds while the view is visible. Live labels are removed for disconnected, significantly future-dated or older-than-90-second updates. Cached results are dropped after two minutes without a successful fetch. The provider's upstream schedule and authorization must be verified before advertising live coverage.

## Release QA

Run `npm run build` and `npm test`. Use BROWSER_TEST=1 and TEST_DATABASE_URL pointing to a fresh isolated overplay_test_* PostgreSQL database for the full suite. Browser tests use Playwright and accept PLAYWRIGHT_MODULE, CHROMIUM_PATH and CAPTURES. Against a separate local instance with PORT, ADMIN_PORT, ADMIN_USERNAME, ADMIN_PASSWORD and SHOW_LEAGUE=1 run `node test/upgrade-web.cjs`, `node test/overs.cjs`, `node test/picks.cjs`, `node test/release-view.cjs` and `node test/play-through.cjs`. These scripts create test users and fixtures. Never point them at production.
