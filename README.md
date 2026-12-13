# OverPlay Arena

An arcade and cricket lobby for virtual points. Player and admin applications run on separate listeners and use separate session cookies. Production can run them as two standalone web services backed by one PostgreSQL database.

## Local run

Install Node.js 22 or newer. Run `npm ci`, then start both applications with environment variables:

```sh
ADMIN_USERNAME=your_admin ADMIN_PASSWORD='choose-a-unique-password' npm start
```

The player listens on port 3000 and the administration site on port 3001. Use the admin panel to create a player and grant virtual points. The default local database is a persistent PGlite directory at `.data`. Set `DATABASE_URL` to use a standalone PostgreSQL server. Set `LOCAL_DB` to choose a different local data directory.

Run `npm test` to start both surfaces on loopback with temporary accounts and an in-memory database. Set `TEST_DATABASE_URL` to an empty disposable PostgreSQL database named `overplay_test_<suffix>` for the separate-process and restart tests. Use a lowercase alphanumeric suffix. With Playwright and Chromium available, set `BROWSER_TEST=1` and `CHROMIUM_PATH` for mobile and desktop coverage. The tests create records and are intended for isolated databases only.

## Production configuration

The Render Blueprint uses the existing `overplay-arena-db` Postgres instance in Singapore. Deploy the `overplay-arena-deploy` branch, keeping the player and admin services in that region and workspace. Render supplies the internal connection string to both processes and generates an admin password only on the admin surface. See [the release notes](DEPLOYMENT_REPORT.md).

For individual deployment, set `NODE_ENV=production`, `SURFACE=player` or `SURFACE=admin`, and `DATABASE_URL`. Use the service-provided `PORT`. Set `PLAYER_ORIGIN` or `ADMIN_ORIGIN` to the exact external HTTPS origin if the host does not provide `RENDER_EXTERNAL_URL` or if you use a custom domain. HTTPS enables the production Secure cookies. Keep the database URL and bootstrap password in the hosting provider’s secret settings.

The idempotent SQL in `schema.sql` initializes the schema and adds optional round expiry columns. The PostgreSQL startup path uses an advisory lock to serialize schema initialization. Notifications travel via PostgreSQL LISTEN/NOTIFY between deployed processes and Socket.IO to connected browsers. Use a standard PostgreSQL connection with session support for LISTEN.

## Games and data

The guest lobby exposes game instructions and labelled demonstrations. Players start independent server-authoritative rounds. The server checks turns and uses system randomness for chance mechanics. Start requests have unique IDs, moves have version numbers, and point deductions and payouts are committed alongside their records. Public history displays completed outcomes. Round state and move events are saved for audit. Owners and Game Change staff score cricket. A player can switch sides before lock for free. Cricket entries cost 100–10,000 virtual PTS. Adjust either-side returns from 1.1× to 10.0× in 0.1 steps. Returns include stake and round down to whole PTS. Existing entries and switches retain their rate. Arcade starts cost 100 PTS. Demo login grants 100 isolated practice PTS until refresh.

The build uses five selected game thumbnails from the supplied ZIP. Gameplay and authentication are new implementations. Win Go and Big/Small are excluded. No payment, deposit or withdrawal routes exist. Virtual PTS have no monetary value.

The data model starts fresh. It contains no production user, point or history import.

## Cricket controls

Stop all predictions pauses entries and switches on the selected fixture. Resume invalidates older slips and preserves individual suspensions. Lock permanently closes a question while scoring and settlement continue. The scorer must stop entries before a delivery if live information arrives before manual scoring. Confirm team, innings and target before publishing. Use identical striker names on questions and deliveries. Wides do not count towards batter runs. Enter 4 or 6 only for boundaries in this simplified scoring model.

## Staff accounts

Use Staff to create sub-admins and Game Change accounts. Only the owner may deduct PTS with an audited reason. Grant virtual points to that username. Sub-admins can fund, suspend, reactivate and reset passwords for players they created. The server records both sides of each transfer in one transaction. The directory shows cumulative allocations since this update, and recent transfers lists the latest 200. Existing players are linked via account creation logs. Unattributed accounts remain owner-managed.

## Teen Patti dealer

The former studio URL redirects to Teen Patti. Recorded footage accompanies a twelve-card animation. The server deals and scores each hand. Reduced motion skips the sequence.

Source footage: https://www.pexels.com/video/a-dealer-shuffling-cards-7608623/ (Pavel Danilyuk); confirm license before publishing.

## Match and account shortcuts

In Cricket, select a fixture and open Publish multiple overs below the single-question form. Each over only measures runs in that over. Total by over includes all runs from the start of that innings. Fill creates editable rows, and Review & publish asks for confirmation. If any question conflicts or has closed, the database rolls back the full batch. Copy target preloads the next over without submitting. Stop all predictions is scoped to the selected match.

In Accounts, Find user searches usernames and creators. Select a player action to prefill its form. The CSV export includes visible rows among the latest 200 transfers. Sub-admins still see only their own players and transfers. In Games, search by title or ID, filter by enabled status, or duplicate a configuration. A duplicate starts disabled and must be saved explicitly.
