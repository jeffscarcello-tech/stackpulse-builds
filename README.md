# stackpulse-builds

StackPulse is a phone timer for sport (cup) stacking: rest both hands on the two pads, lift to start, tap anywhere to stop. Players with Ding Squad-style avatars, weekly and all-time leaderboards per format (3-3-3, 3-6-3, 6-6, 1-10-1, Cycle), trophies, XP and levels. Single-page web app served by a Cloudflare Worker and updated automatically from this repo.

## How updates work
Push `test/app.json` + `test/build.txt` → GitHub webhook pings `stackpulse-updater` (5-minute check as backup) → it installs the build into D1 `stackpulsetest` → the site Worker (loader) serves it. Phones show "Update now" when a new version is ready. The version shows in Settings.

## Layout
- `source/index.html`: timer, times, settings, updates, report a problem. `source/welcome.js`: first-time welcome card. `source/players.js`: players, sync, leaderboard, trophies, avatar editor. `source/avatar.js`: avatars copied from Ding Squad. `source/workers/meta.js`: formats, trophies, XP, levels and avatar unlocks, shared by the app and the Worker.
- `source/workers/loader.js` (site Worker, modules worker.js + meta.js), `source/workers/updater.js`.
- `source/build.py` → `dist/app.json`, `dist/build.txt`, `dist/index.html`. Needs `rsvg-convert`.
- `source/tests/`: see tests/README.md.

## Data
- Phone (localStorage): `stk_times` (runs: id, f, ms, at, pen, dnf, p = player id or '' for guest, up = sent), `stk_players` (keys id.secret), `stk_active`, `stk_set`, `stk_me_<id>` (cached profile), `stk_welcome` (welcome card finished).
- Server (D1): `players` (secret stored hashed; st = stats JSON, ach = trophies JSON, hidden flag keeps a player off boards), `runs` (ok = counts on boards), `bests`, `ratelimit`, plus `appmeta`/`apppart` for the app itself.
- Timer rules: hands must rest for the hold time (default 0.55 s) before green; lifting either hand starts; tap anywhere (or both pads, in Settings) stops; times under the format's minimum (3-3-3 1.0 s, 3-6-3 1.4 s, 6-6 and 1-10-1 1.0 s, Cycle 4.0 s) are flagged and never count on boards.
