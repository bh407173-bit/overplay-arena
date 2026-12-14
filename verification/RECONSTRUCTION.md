# OverPlay Arena reconstruction plan

The starting revision is d1d9698. It contains 36 game templates, two Express surfaces, PostgreSQL with an embedded development fallback, Socket.IO refresh messages, server-issued game moves and role-checked administration. The existing database, public URLs, user records, template IDs, staff-only account creation and score ledger stay in place. Game assets are in public/art and public/card-studio. The supplied dealer archive has a 1440 × 2560 source. The previous delivered clip was 540 × 960.

Chromium measured the public reference at mobile and desktop widths. At 390px its header was 54px high, sport tabs were 28px tall with 12px text, and a cricket row used roughly 48px with 11px team type. The match link redirected visitors to sign-in. Its official demo provided a scorecard, run and wicket totals, partnership, over history and batter and bowler rows. The practice build keeps placement and density, uses original team crests and replaces monetary controls with PTS-only practice interactions. Third-party assets and code are excluded. The catalogue access log and screenshots are supplied separately.

1. Preserve timing commitments while adding two separately collectible positions and a new motion and audio system.
2. Re-encode the supplied studio recording, synchronize shuffling, deal and results, and verify actual playback.
3. Add an explicitly simulated cricket feed, fixtures, metadata, scorecards, statistics, favourites, an animated ball tracker, and a cricket quiz. Maintain the existing scored challenge and audit flow.
4. Build new card games and an isolated scripted mode. Add distinct sound and results across existing games.
5. Reorganize discovery, search and visuals around the most-used tasks on mobile.
6. Extend database support additively. Validate transactions and privilege boundaries.
7. Add cricket and dealer controls to the admin surface. Test with isolated accounts.
8. Check six viewport widths, real moves and end states, build evidence, and verify the deployment.

The previous broken or incomplete areas included no venue or team sheets, no credited bowler, no match favourites, no interrupted status, no animated delivery tracker, one flight position, no scripted mode, and no staff controls for the studio footage. Existing games use abbreviated practice rules. No live cricket API credential was found in the project configuration.
