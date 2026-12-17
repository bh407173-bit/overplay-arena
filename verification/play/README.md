# Game library and play view

[All games](https://overplay-arena-player-onrw.onrender.com/#games) · [Flight Multiplier](https://overplay-arena-player-onrw.onrender.com/#game/aviator-spribe) · [Teen Patti](https://overplay-arena-player-onrw.onrender.com/#game/teen-patti) · [Admin guide](../admin/README.md)

## Navigation

Swipe the studio and category rows to filter games. On desktop, a mouse wheel over a long row scrolls it sideways until it reaches an end. Use the arrow beside the game title or browser Back to return to the same list, filters, search and position during that visit. A reload starts a fresh guest visit.

The loading screen shows the game artwork and name while its data is requested. The moving bar indicates work in progress. It has no artificial delay or estimated percentage. If the service is unavailable, use Retry or Back to lobby. Rules and History open separately. Use the switches for sound, motion and full screen beside the graphics selector. Standard, HD and Ultra HD remain available. Auto shows SD, HD or UHD according to the current graphics setting. This is a rendering preference. The dealer video tracks available in this build are 540, 720 and 1080 pixels wide.

| Library | Loading | Flight | Teen Patti |
|---|---|---|---|
| ![Games on a phone](grid-390.webp) | ![Opening K3 Dice](k3-loading.webp) | ![Flight preview](flight-guest.webp) | ![Practice round with simulated dealer](active-teen-patti-390.webp) |

![Landscape controls on a phone](active-roulette-844.webp)

![Desktop library](grid-1440.webp)

## Local browser verification

Captures use a disposable local service and Chromium. Screen dimensions are CSS pixels. All 40 game IDs come from games.cjs. No personal player or production accounts were used in these tests.

| Test | Observed result |
|---|---|
| test/compact.cjs | 280 preview checks passed at widths 360, 390, 430, 768, 1024, 1440 and 1920. Opened and closed Rules and History in all 40 games. |
| test/play-view.cjs | Search result opens on first click. Both return methods preserve the library. 80 additional preview layouts at 360 × 640 and 844 × 390 passed. |
| test/active-fit.cjs | 160 active layouts across 390 × 844, 360 × 640, 844 × 390 and 1440 × 945. No page overflow or horizontal overflow in the measured control groups. |
| test/screens.cjs | Started 80 local practice rounds at 390 and 1440 pixels and submitted a move in each. |
| test/play-through.cjs | A guest round reached a terminal result in each of the 40 games at 390 pixels. |
| test/performance.cjs | Delayed each game request, returned HTTP 503 and used Retry successfully for all 40 games. Observed about 56, 50 and 49 animation frames per second in short cricket, flight and dealer samples, respectively. This measures browser callbacks rather than decoded video frame rate. |
| test/motion.cjs | Verified dealer playback, progressive dealing, peek and reveal, fullscreen, flight sound, graph movement, countdown and collection. |
| test/visual.cjs | Checked account creation, cross-browser point and board updates, reload, reconnection, history, logout, game search, admin charts, ledger, game availability and game editor. |

Additional checks covered recovery from a failed initial session request, the library column count and seven fullscreen boards on a 390 × 844 viewport. The updated Flight Challenge artwork and the Flight Multiplier button height were checked again after the sizing pass.

Run these scripts using Node with PORT, ADMIN_PORT, PLAYWRIGHT_MODULE and CHROMIUM_PATH set as described in the root README. Use a disposable local server with the simulated league enabled. The visual test also requires the local owner credentials. Set CAPTURES to an existing directory for screenshots.

## Scope and release

The public reference lobby informed the compact provider row, category icons and landscape game tiles. Several game views required login. Their private screens, transitions and exact sizing could not be verified. The player keeps OverPlay branding, original controls, and the existing engines and results. These tests use Chromium viewport emulation. Other browsers, physical devices, text zoom and unusually short displays may behave differently. Scrolling remains available when controls cannot fit safely.

The player changes require no additional database migration. Deploy the same revision to both Render services using the root deployment instructions. The admin suspension migration and rollback considerations are documented in the admin guide.
