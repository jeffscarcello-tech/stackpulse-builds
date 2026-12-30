# stackpulse-builds

StackPulse is a phone timer for sport (cup) stacking: rest both hands on the two pads, lift to start, tap anywhere to stop. Players with Ding Squad-style avatars, weekly and all-time leaderboards per format (3-3-3, 3-6-3, 6-6, 1-10-1, Cycle), trophies, XP and levels, and 21 bots to race. Single-page web app served by a Cloudflare Worker and updated automatically from this repo.

## How updates work
Push `test/app.json` + `test/build.txt` → GitHub webhook pings `stackpulse-updater` (5-minute check as backup) → it installs the build into D1 `stackpulsetest` → the site Worker (loader) serves it. Phones show "Update now" when a new version is ready. The version shows in Settings.

## Layout
- `source/index.html`: timer, times, settings, updates, report a problem. `source/welcome.js`: first-time welcome card. `source/players.js`: players, sync, leaderboard, trophies, avatar editor. `source/bots.js`: opponent list, race bar and results. `source/botscene.js`: the bot drawn stacking its cups during a race. `source/avatar.js`: avatars copied from Ding Squad. `source/workers/meta.js`: formats, trophies, XP, levels, avatar unlocks and bots (skill, usual times, what unlocks each), shared by the app and the Worker.
- `source/workers/loader.js` (site Worker, modules worker.js + meta.js), `source/workers/updater.js`.
- `source/build.py` → `dist/app.json`, `dist/build.txt`, `dist/index.html`. Needs `rsvg-convert`.
- `source/tests/`: see tests/README.md.

## Data
- Phone (localStorage): `stk_times` (runs: id, f, ms, at, pen, dnf, p = player id or '' for guest, up = sent, b = bot raced), `stk_players` (keys id.secret), `stk_active`, `stk_set`, `stk_me_<id>` (cached profile), `stk_welcome` (welcome card finished).
- Server (D1): `players` (secret stored hashed; st = stats JSON, ach = trophies JSON, hidden flag keeps a player off boards), `runs` (ok = counts on boards), `bests`, `ratelimit`, plus `appmeta`/`apppart` for the app itself.
- Friends (D1): `fcodes` (one code per player), `friends` (two rows per pair), `fasks` (a asked b; st 0 waiting, 1 b said no, 2 b said no and a took it back), `fhide` (a keeps their scores from b; stays after a removal), `offboard` (players not on the Everyone board). What a friend gets is only what `progressOf` returns: totals and bests, never dates or times of day. A friend who hides gives the same answer as a friend with no runs; keep it that way.
- Bot races: the run's id is made before the run (`nextRid` in bots.js: one per bot and pattern, used up by a run, new when the bot list opens, always at least 2% from the last time; the time to beat can so be shown first), and `botRace(bot, pattern, id)` in meta.js turns it into the bot's time. The phone (even offline) and the server get the same time, so the server checks every win itself and ignores wins against bots the player hasn't unlocked. `botUnlocked` in meta.js decides which bots are open (`also` = an older unlock that still counts). Bot ids are permanent; wins are kept per id in the player's stats (`bots`). Changing a bot's skill or times needs the loader and app updated together.
- Timer rules: hands must rest for the hold time (default 0.55 s) before green; lifting either hand starts; tap anywhere (or both pads, in Settings) stops; times under the format's minimum (3-3-3 1.0 s, 3-6-3 1.4 s, 6-6 and 1-10-1 1.0 s, Cycle 4.0 s) are flagged and never count on boards.
