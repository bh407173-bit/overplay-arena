# OverPlay V5 design inventory

Reviewed the baseline at d1d9698, the in-progress reconstruction, the desktop and mobile captures of the deployed application, the four match screenshots, and the supplied 41.13-second phone recording. SHA-256 manifests of the project are in the evidence archive. The recording shows a different service from Lotus. It demonstrates switching between the home strip and a match, compact sport tabs, horizontal sections, two-column answers, and suspended panels. No provider branding or reference artwork ships in OverPlay.

|Surface|Observation|OverPlay decision|
|---|---|---|
|Cricket lobby at 390px|54px top bar, 28px sport tabs, 12px navigation, fixture clock in 9px, two team names in 11px / 17px, roughly 48px rows. Mobile site uses horizontal strips and light score cells under teal section bands.|Use two lines per fixture, local time, crests, runs, overs, saved status and a separate expansion control. Keep readable contrast with the charcoal theme.|
|Cricket desktop|Logo 180 × 50 at 1440px, tournament rail beside a central fixture table. The match adds a secondary panel.|Give competitions a rail and show practice controls next to the tracker.|
|Individual match|Guest click redirected to login. The normal Demo login opened match pages. The header, run rates, score, partnership, recent overs, batter rows and bowling data precede compact sections. Content varies by event.|Use a small score strip, player rows, innings tabs, practice predictions, timeline, venue and animated replay. No bookmaker entries, financial values or imported scores.|
|Casino|The guest catalogue listed 212 games. Every guest launch asked for access. Eight demo launches showed a splash, blank frame or loader. Their gameplay, dimensions and animations could not be verified.|Retain original game engines and art. No claim of matching unseen screens.|
|Previous player site|Large match carousel repeated data in the list. Single position flight, lower resolution video and no quality control on the deployed revision.|Use compact tables, selectable rendering quality, dual flight positions and adaptive dealer media.|

The existing paired Node services share SQL data and use server-side roles, Socket.IO and additive startup migrations. No authorized live cricket credentials are available. Fixtures must say simulated or staff practice, with quiz and prediction progress isolated from scoring. The admin remains the account issuer. Browser captures and selector measurements stay in the separate QA package.

The V5 browser pass opened 33 listed fixtures at mobile and desktop sizes. 26 entries displayed the Scorecard label. Seven had different or incomplete content. Captures are indexed by listing order. The reference and the old OverPlay build are kept separate in the comparison report.
