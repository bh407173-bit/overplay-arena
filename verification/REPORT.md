# OverPlay Arena V5 verification

## Reference and visual review

The cricket lobby and match pages were reviewed at 390 and 1440 CSS pixels with the four supplied mobile screens and a 41-second recording. The walkthrough opened 33 fixtures using the public demo flow. 26 offered scorecards. The other seven had different or partial content. See [measurements and decisions](V5-INVENTORY.md). The guest Jili catalogue required sign-in on 212 launches. Eight demo launches stopped at splash screens, loaders or blank frames. The internals of those games could not be compared.

The old player repeated match information above the list. V5 uses compact fixture rows with visible scores and separate expand controls. A dark competition rail, innings tabs, player lines and replay sit alongside practice controls on large screens. Phone screens stack them. The reference uses light tables and compact financial controls. OverPlay uses charcoal panels, two-line fixtures, clearly identified simulation and non-cash practice actions. No third-party game artwork was imported. Game comparisons use the preceding OverPlay build wherever available. Differences under review included control spacing, board positioning on narrow screens, result wording, loading and retry feedback. No pixel parity is asserted.

## Local results

- The PostgreSQL suite recorded 102 PASS lines. It covered account isolation, wrong passwords, administrative roles, concurrent submissions, ledger persistence after restart, cricket scoring, browser actions and game mechanics. A separate migration rehearsal started with the previous schema. It preserved a 420 PTS fixture, its ledger and history through two migrations, verified the private data copy and exercised the PostgreSQL league scheduler.
- Chromium previews covered 40 titles at 360, 390, 430, 768, 1024, 1440 and 1920 px. Active input captures covered all 40 at 390 and 1440 px. Each title also reached a terminal result through browser controls at 390 px and a legal path in the engine suite. The supplementary control run logged 115 actions with no reported errors. All 40 recovered from a deliberately injected 503 response. Loading and error screenshots are controlled tests.
- Two-browser checks covered memory moves, points, sign-in, history, session reload, network recovery, simulated match pause and resume, blocked predictions, scoring permissions and admin controls. Cricket coverage includes fixture search and saving, scorecard, both innings, lineups, commentary, replay, fullscreen, quality and offline recovery. Dashboard, charts, ledger search, dealer profiles and game settings were exercised.
- Flight checks covered movement, graph, audio, collection, early and duplicate requests, partial expiry and paired positions. Dealer checks covered video time, progressive deal, reveal and wide mode. 10,000 Extreme draws produced 50,000 total winning seats with 515 entrant wins. The separate scripted lesson had two successes in ten steps.

- A second cricket pass after refining the bowling action and catch animation passed both multi-browser match checks. The isolated test/replay.cjs supplied eight synthetic inputs to the renderer. It captured the release and drive, checked six outcome labels and verified that the bails stayed on for a catch and moved on a bowled wicket. These tests do not post game scores.

## Performance samples

Headless Chromium 156 on Linux, local service, 390 px viewport. Before the final player animation pass, one first-view sample took 944 ms with DOMContentLoaded at 358 ms, 27 resources and 1,197,495 transferred bytes. HD cricket changed in 100 sampled frames over 1,653 ms, flight in 99 over 1,659 ms. Both measured about 60 animation callbacks per second with 16.8 ms p95 frame intervals. These short measurements describe the test machine only. The 60 Hz dealer interface plays 24 fps video. Browser checks confirmed 540, 720 and 1080 pixel source widths. Only the procedural stadium has a 3840 × 2160 drawing mode. Device speed, network and background throttling vary.

After the animation changes another sample on the shared test host took 1,262 ms for the lobby (27 resources, 1,223,985 bytes). HD cricket measured 53 callbacks per second, flight 48 and the dealer interface 57. The respective p95 intervals were 16.7, 49.9 and 16.8 ms. Frame pacing can drop under load. These are short samples and do not guarantee sustained 60 fps.

## Coverage limits

No authorized live sports API was supplied. Scores are fictional or staff practice. The Test preset is a shortened practice format. Games share shell, controls and some engine components. Several use stylized 2D boards and abbreviated practice rules. Existing working games were retained. The prerecorded dealer clip loops and is paired with state-based presentation and procedural card movement. It is not motion capture of each possible hand. Accounts are staff-issued with staff-assisted recovery. No payments, cash-equivalent exchange or public signup.

Evidence covers representative paths, not every button permutation, physical Android or iOS hardware, every browser or long-running production load. The local SQL upgrade rehearsal does not verify an independent production backup. Keep source, local captures and live verification distinct.
