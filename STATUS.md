# StackPulse: status

Cup stacking timer for phones, built Dec 14 2026.

## Installed
| Site | Address | App build | Loader |
|---|---|---|---|
| Test | https://stackpulsetest.jeffscarcello.workers.dev | stk-20261214b (v0.2), pushed; installs once the repo is public | l2 (deployed Dec 14) |
| Live | not set up | — | — |
Check: D1 `stackpulsetest`: `SELECT k, v FROM appmeta WHERE k IN ('ghbuild','ghlast')`; `/api/health` on the site.

## Versions
- v0.1 (stk-20261214a): timer, formats, times, settings, updates, report a problem, backup.
- v0.2 (stk-20261214b, loader l2): players with Ding Squad avatars (server-kept, key on the phone, move by link/code/file), weekly + all-time leaderboards per format, 33 trophies, XP and levels, avatar items unlocked by trophies.
- Tested: server tests and browser tests (timer.py, players.py) all pass at 390, 1280 and sideways. Not tested: a real phone with real hands, iPhone Safari multi-touch.

## Waiting on Jeff
- Make the repo public and add the webhook (steps in the chat; secret is in the updater's HOOK_SECRET).
- Try it on his phone.
- Support address for problem reports is support@shotpulse.app (shared with his other apps): confirm that's fine.
- No ADMIN_PASSWORD on stackpulsetest yet (the /admin manual install is off until one is set).

## Resources (StackPulse owns only these)
- GitHub `jeffscarcello-tech/stackpulse-builds`.
- D1 `stackpulsetest` (d510179a-849a-44e7-ba78-d77e8e697ecc).
- Worker `stackpulsetest` (DB). Worker `stackpulse-updater` (TEST_DB, HOOK_SECRET, cron */5).

## Next version numbers
App: stk-20261214c (v0.3) or the next day's date letter a. Loader: l3.

## Ideas parked
- Head-to-head on one phone (two players, split screen), relay/doubles formats, practice drills.
- Admin page to hide a player from the boards (the `hidden` column exists).
- Live site with its own address, app name check.
