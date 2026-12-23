# StackPulse: status

Cup stacking timer for phones, built Dec 14 2026.


## Live site (added Dec 22 2026, Jeff's yes)
https://stackpulse.shotpulse.app: Worker `stackpulse`, D1 `stackpulse` (35930b27-1c56-4b7e-8e98-0a5ac3b02978), updater u2 installs test/ and live/.
Changes go live only after Jeff's yes. Older lines below saying there is no live site are out of date.

## Installed
| Site | Address | App build | Loader |
|---|---|---|---|
| Test | https://stackpulsetest.jeffscarcello.workers.dev | stk-20261222a (v0.6) | l3 (deployed Dec 14) |
| Live | https://stackpulse.shotpulse.app | stk-20261214e (v0.5) | l3 |
Check: D1 `stackpulsetest`: `SELECT k, v FROM appmeta WHERE k IN ('ghbuild','ghlast')`; `/api/health` on the site.

## Versions
- v0.1 (stk-20261214a): timer, formats, times, settings, updates, report a problem, backup.
- v0.2 (stk-20261214b, loader l2): players with Ding Squad avatars (server-kept, key on the phone, move by link/code/file), weekly + all-time leaderboards per format, 33 trophies, XP and levels, avatar items unlocked by trophies.
- v0.3 (stk-20261214c): fix from Jeff's phone: the guest tip squashed and covered the format buttons in iPhone Safari; timer screen items no longer shrink, pads fit above the tab bar, and the tip has an ✕ (guest tip hidden for good, key tip for 3 days).
- v0.4 (stk-20261214d): Jeff's ask: the avatar preview stays pinned at the top of the avatar editor while the options scroll.
- v0.5 (stk-20261214e, loader l3): friends. Each player has a 6-letter friend code (table fcodes); adding is two-way (table friends); Board has 🌎 Everyone / 👋 Friends; invite link /#f=CODE (waits until the person has a player).
- v0.6 (stk-20261222a, TEST SITE ONLY): first-time welcome card (source/welcome.js): Home Screen steps for iPhone, Android and computer, then "Your first run". Skipped for anyone with saved data and on player links. Settings, Help has "Show the welcome card". A friend's invite code shows on the card. Also hides an empty trophy pop-up whose edge peeked in at the top of the screen.
- Tested: server tests and browser tests (timer.py, players.py, friends.py, welcome.py) all pass at 390, 1280 and sideways. Not tested: a real phone with real hands, iPhone Safari multi-touch.

## Waiting on Jeff
- (Done Dec 14) Repo public, webhook added by Jeff.
- Follow the welcome card's Share steps once on his iPhone (test site), then a yes to put v0.6 live (copy test/ to live/).
- Try it on his phone.
- (Done) Jeff confirmed problem reports go to support@shotpulse.app (Dec 14).
- No ADMIN_PASSWORD on stackpulsetest yet (the /admin manual install is off until one is set).

## Resources (StackPulse owns only these)
- GitHub `jeffscarcello-tech/stackpulse-builds`.
- D1 `stackpulsetest` (d510179a-849a-44e7-ba78-d77e8e697ecc).
- Worker `stackpulsetest` (DB). Worker `stackpulse-updater` (TEST_DB, HOOK_SECRET, cron */5).

## Next version numbers
App: v0.7, build name = the day's date + letter a (stk-YYYYMMDDa). Loader: l4.

## Ideas parked
- Head-to-head on one phone (two players, split screen), relay/doubles formats, practice drills.
- Admin page to hide a player from the boards (the `hidden` column exists).
- Live site with its own address, app name check.
