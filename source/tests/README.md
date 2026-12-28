# StackPulse tests

Build first: `python3 source/build.py`.

## Server (Node 22, no browser)
- `server.test.mjs`: updater install, loader routes (ETag/304, no framing), health, webhook signature, admin password + lockout + wrong-app refusal; players (rude/short names refused, locked avatar refused, wrong secret refused), runs (trophies earned once, duplicate run ignored, too-fast run kept off boards, streak counts and resets, +2 counted), unlocks allowed once earned, weekly and all-time boards with my rank, new-player rate limit; 6-6 and 1-10-1 bests, boards and trophies (also for a time from before the trophies existed); achievement ids unique and every unlock points to a real achievement.

## Browser (Playwright + Chromium)
Start the local site fresh before each browser suite (the new-player limit of 6 an hour per address applies to the local site too): `node source/tests/devserver.mjs` (http://127.0.0.1:8787, loader + SQLite stand-in for D1). Set `CHROME` to a Chromium binary if Playwright's own isn't installed.
- `browser/timer.py`: hand drawings (four fingers and a thumb, mirrored, inside the pad), two-hand pads (one hand idle, hold → ready → lift starts), tap anywhere stops, time accuracy, needs Reset, +2/DNF/delete, false start, taps in first 0.15 s ignored, too-fast flag, Space key, stop-with-both-pads + auto reset (must lift first), formats (6-6 and 1-10-1 timed and listed, picked chip always on screen), times list, reload keeps data, report email, tap sizes. 390, 1280 and 844x390 (sideways).
- `browser/welcome.py`: first-time welcome card: iPhone, Android and computer steps, Home Screen icon goes to the second card, nothing asked of the phone while it is open, reload, never comes back, Settings button, friend invite code (typed in from the icon), player link and saved data skip it, Space key. 390, 360, 844x390 and 1280.
- `browser/players.py`: guest nudge, avatar editor (locked items explain how to unlock), rude name refused, first player takes over guest times, runs sent, trophy pop-up, leaderboard (week/all time, my row, 6-6 and 1-10-1 boards), trophies screen (6-6 and 1-10-1 trophies earned), key backup nudge, move player by link and by pasted code, switch guest/back, rename, remove from this phone with warning. 390 and 1280.
- `browser/friends.py`: two phones: friend code, invite link opened before having a player (finishes after making one), add by code, two-way Friends board (fastest first, friend count), unknown code explained, remove (asks first) is two-way. 390 and 1280.

## Layout (Playwright for Node, `export NODE_PATH=$(npm root -g)`)
- `layout/layout-check.mjs`: the layout checker (from the layout-checker skill, plus three checks added here: squashed buttons, covered words, side notch inside a scrolling screen). `layout/selftest.mjs` proves it; run it after any change to the checker.
- `layout/stackpulse.mjs normal|hard|empty|welcome [picture folder]`: every screen and pop-up at 9 sizes, with and without a notch; also that both hand pads are wholly on screen. `U` = the local site, `PART=1/3` runs a third (run the parts side by side, each on its own dev server), `ONLY=regex` picks screens. Add new screens to its list. `layout/allow.mjs` holds the findings that are right on purpose.
