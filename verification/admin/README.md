# OverPlay admin panel

Open [Manage Users](https://overplay-arena-admin-onrw.onrender.com/#accounts) or [Admins](https://overplay-arena-admin-onrw.onrender.com/#staff) with your staff account.

## Managing accounts

- Choose **New player** to create an account. For an admin, starting points come from the admin’s own balance. An owner can issue practice points directly.
- Select **Add** or **Remove** beside a player. Check the new balance before confirming. Removing points requires a reason. It does not add points to the admin's balance. Review **Point history** to see the signed amounts and reasons.
- Select **Suspend** and choose 1, 5, 15 or 30 minutes, or 1, 6 or 24 hours. The owner can also select **Until manually reactivated**. The server signs the account out immediately. A new sign-in is required when the suspension ends.
- Select **Reactivate** to restore access earlier. Admins can manage only players they created. They cannot change an owner's suspension or reset passwords. The owner can open the three-dot account menu to see activity and reset a password.
- In **Admins**, choose **Players** to see that admin's roster. The owner can also filter **Manage Users** by manager. The game manager role has no access to these screens.

## Browser captures

Screenshots show disposable test accounts on a local server. No production account was edited for testing.

| Player directory | Remove points | Temporary suspension |
|---|---|---|
| ![Users](accounts-390.webp) | ![Adjustment](remove.webp) | ![Suspension](suspend.webp) |

![Users on desktop](accounts-1440.webp)

| Sign in | Overview | Admins | Cricket desk |
|---|---|---|---|
| ![Login](login.webp) | ![Overview](dashboard-390.webp) | ![Admins](staff-390.webp) | ![Cricket](cricket-390.webp) |

![Dashboard on desktop](dashboard-1440.webp)

## Verification and deployment

- The 11 owner pages were opened in Chromium at widths 360, 390, 430, 768, 1024, 1440 and 1920. There was no document-level horizontal overflow. Navigation and wide record tables support horizontal scrolling on phones.
- A separate 61-second local test checked immediate session revocation, rejection of login during a one-minute hold, continued rejection of the old session and successful new login after expiry.
- PostgreSQL tests cover overdraft rejection, duplicate removals, admin isolation, owner restrictions, timestamps, reactivation and ledger reconciliation. Browser tests cover account creation, grants and removals, duration selection, suspension and reactivation. Run the integration tests with BROWSER_TEST=1 and TEST_DATABASE_URL pointing to a disposable overplay_test_cricket database.
- Deploy admin and player from the same revision. Startup applies schema.sql under the existing database migration lock. The added suspended_until and suspended_by columns are nullable. Existing indefinite suspensions stay blocked. The arena_blocked function uses the database clock at query time, so a restart or delayed client refresh does not extend a suspension.
- The original boolean flag may remain true after a timed suspension expires. Any custom reports should evaluate arena_blocked(suspended, suspended_until) for effective status. An older server that only reads the boolean flag will not honor timed expiry.
