# OverPlay Arena verification

Tests ran against disposable accounts in an isolated PostgreSQL 18.7 instance. The admin and player servers ran in separate Node processes. The tests also restarted the player server and reconciled persisted point balances with all ledger entries.

## Checks passed

- For all 30 games, checked the guest API, correct template, authenticated start, first move, request replay and resumption for unfinished rounds.
- For the 18 games below, opened the game screen and played a move at a 390 by 844 CSS pixel viewport in Chromium. Checked page width before and after the move. Also tested a guest login from Memory, a card flip, state after refresh, three mobile columns, five desktop columns, admin sign-in and the Results form.
- Tested parallel players, access to another player's round, operator restrictions, duplicate grants, account suspension, session revocation, cricket scoring, favourites and avatars.
- Tested an owner refund, rejection of an empty reason and an active round, an operator denial, simultaneous correction retries, a stale update, player history, the ledger difference and the audit entry.

## Tested routes

Open these fragments on the player origin.

| Pack title | Route | Pack title | Route |
| --- | --- | --- | --- |
| Aviator | `#game/flight` | Spribe variant | `#game/aviator-spribe` |
| Cricket | `#game/cricket` | Teen Patti | `#game/teen-patti` |
| K3 | `#game/k3` | 5D | `#game/5d` |
| Mines | `#game/mines` | Plinko | `#game/plinko` |
| Limbo | `#game/limbo` | Chicken Road 2 | `#game/chicken-road-2` |
| Vortex | `#game/vortex` | Dragon Tiger | `#game/dragon-tiger` |
| Blackjack | `#game/blackjack` | Roulette variant | `#game/spin` |
| Slots | `#game/slots` | Fishing | `#game/fishing` |
| Coin Flip | `#game/coinflip` | Tower | `#game/tower` |

Additional API coverage included TRX, Rummy, Ludo, Snakes and Ladders, Chess, Rock Paper Scissors, Super Over, Penalty Shootout, Fruit Matching, Memory, Number Puzzle and Wheel Challenge.

## December 12, 2026 deployment

Both Render services went live with PostgreSQL. On the initial release both health queries returned HTTP 200. At 390 × 844 in Chromium all 30 public demo pages opened with instructions, the guest Memory Play button opened the login dialog, and Socket.IO connected. The admin sign-in page loaded. An anonymous admin dashboard request returned 401. The player service returned 404 for the admin dashboard and admin script, and the admin service returned 404 for the player script and lobby.

The guest motion update was tested on an isolated database using Chromium. Eleven scripted demos were checked for changing board contents. Password confirmation, password change, session invalidation and signing in with the new admin password passed locally. These checks use disposable accounts. No production password or user data is included.

Tests do not cover every outcome, complete rounds for every multi-turn game, physical iOS or Android devices, or authenticated actions on the production services. No accounts from the previous host were migrated.
