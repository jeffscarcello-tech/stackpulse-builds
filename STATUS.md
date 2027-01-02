# StackPulse: status

Cup stacking timer for phones, built Dec 14 2026.


## Live site (added Dec 22 2026, Jeff's yes)
https://stackpulse.shotpulse.app: Worker `stackpulse`, D1 `stackpulse` (35930b27-1c56-4b7e-8e98-0a5ac3b02978), updater u2 installs test/ and live/.
Changes go live only after Jeff's yes. Older lines below saying there is no live site are out of date.

## Installed
| Site | Address | App build | Loader |
|---|---|---|---|
| Test | https://stackpulsetest.jeffscarcello.workers.dev | stk-20270102a (v0.22: Frost Peaks) | l13 (deployed Dec 31) |
| Live | https://stackpulse.shotpulse.app | stk-20270102a (v0.22, same file as test) | l13 (deployed Dec 31) |
Check: D1 `stackpulsetest`: `SELECT k, v FROM appmeta WHERE k IN ('ghbuild','ghlast')`; `/api/health` on the site.

## Versions
- v0.1 (stk-20261214a): timer, formats, times, settings, updates, report a problem, backup.
- v0.2 (stk-20261214b, loader l2): players with Ding Squad avatars (server-kept, key on the phone, move by link/code/file), weekly + all-time leaderboards per format, 33 trophies, XP and levels, avatar items unlocked by trophies.
- v0.3 (stk-20261214c): fix from Jeff's phone: the guest tip squashed and covered the format buttons in iPhone Safari; timer screen items no longer shrink, pads fit above the tab bar, and the tip has an ✕ (guest tip hidden for good, key tip for 3 days).
- v0.4 (stk-20261214d): Jeff's ask: the avatar preview stays pinned at the top of the avatar editor while the options scroll.
- v0.5 (stk-20261214e, loader l3): friends. Each player has a 6-letter friend code (table fcodes); adding is two-way (table friends); Board has 🌎 Everyone / 👋 Friends; invite link /#f=CODE (waits until the person has a player).
- v0.6 (stk-20261222a, live Dec 23 with Jeff's yes): first-time welcome card (source/welcome.js): Home Screen steps for iPhone, Android and computer, then "Your first run". Skipped for anyone with saved data and on player links. Settings, Help has "Show the welcome card". A friend's invite code shows on the card. Also hides an empty trophy pop-up whose edge peeked in at the top of the screen.
- v0.7 (stk-20261225a, loader l4, live Dec 25 with Jeff's yes): new patterns 6-6 (id `66`) and 1-10-1 (id `1101`), 12 cups each, with their own times, bests and weekly/all-time/friends boards; times under 1.0 s are flagged. The format row scrolls to keep the picked one on screen, and on a sideways phone the first formats are no longer cut off. No new trophies; All-rounder still needs 3-3-3, 3-6-3 and Cycle.
- v0.8 (stk-20261225b, same loader l4, live Dec 25 with Jeff's yes): layout fixes from the layout checker. The pattern row on Board and Times no longer gets squashed to a strip by a long list; the timer screen fits short phones (both pads above the tabs) and nothing overlaps after a run; pop-up titles, long names and long times fit; sideways screens keep clear of the notch; settings buttons are 44 px and easier to read; 9:59.999 no longer shows as 9:60.00. The tip hides while a finished run is showing.
- v0.9 (stk-20261225c, same loader l4, live Dec 25 with Jeff's yes): Jeff's ask: the hands on the two timer pads look like real hands (four fingers, thumb, nails, knuckle lines) and are bigger. The drawing is once in index.html (`#hand`, a left hand seen from above); the right pad mirrors it.
- v0.10 (stk-20261228a, loader l5, live Dec 28 with Jeff's yes): two trophies Jeff said yes to on Dec 28: `fmt_66` (log a 6-6 time) and `fmt_1101` (log a 1-10-1 time), 25 XP each, so 35 in all. Anyone who already has such a time gets the trophy with their next run. All-rounder is unchanged. No speed trophies for these two patterns yet.
- v0.11 (stk-20261228b, loader l6, test site only): 14 bots to race (Jeff's ask, like Whizbang's). "Race a bot" on the timer, a bar shows the bot during the run, win or lose after it. 3 bots are free, 11 are unlocked by trophies, the last is Alpha Rizzler (beat the other 13). 8 new trophies (43 in all), first-win XP, and a crown for the avatar from beating Alpha.
- v0.12 (stk-20261228c, loader l7, live Dec 28 with Jeff's yes): Alpha Rizzler slowed to 3 seconds in 3-3-3 (was 2), the other bots slowed so he stays the fastest, and ZAP-9000 now unlocks with a 3-6-3 under 6 seconds (was 4).
- v0.13 (stk-20261228d, loader l8, live Dec 28 as part of v0.14): friends, second round (Jeff's ask). A typed code now only ASKS; the other player says yes (number on the Board tab, tip on the timer), so a passed-on code or a removed friend can't get in. "Who sees me" on the Friends board: an On/Off per friend for "Can see my scores", and one for the Everyone board. Friends can race on runs, XP, trophies and bots beaten as well as times, and tapping a friend compares the two side by side. A refusal or a hidden friend is never announced to the other child. Friends made before v0.13 stay friends with scores showing. Going live: loader l8 on `stackpulse` FIRST, then live/ files (with an older loader the new screens get errors).
- v0.14 (stk-20261228e, same loader l8 as v0.13, live Dec 28 with Jeff's yes): Jeff's ask: the bot is drawn stacking its cups live during a race (source/botscene.js), and the exact time to beat shows on the opponent list, before the start and during the race.
- v0.15 (stk-20261228f, loader l9, live Dec 28 with Jeff's yes): Turbo Tess unlocks with 5 bot wins in a row (Hot streak trophy) instead of a 3-day streak; anyone who has the 3-day streak trophy keeps her. Every race's time to beat is at least 2% different from the last one, and opening the bot list gives new times.
- v0.16 (stk-20261229a, loader l10, live Dec 29 with Jeff's yes): Jeff's ask: 7 more medium to medium-hard bots (21 in all, ids 15 to 21) with slower or harder unlocks: 50 runs, 100 runs, 25 race wins, 10 wins in a row, a win in all 5 patterns, 3 wins by under half a second, 12 different bots beaten. 4 new trophies (47 in all). Alpha Rizzler now needs the other 20 beaten; anyone who already unlocked him keeps him. Wins per pattern and close wins count from this version on.
- v0.17 (stk-20261230a, loader l11, live Dec 30 UTC; Jeff said on Dec 29 to go straight to live when ready): seven games from Jeff's "Add all those", all behind the 🎮 Play button on the timer: daily challenge, race your ghost, 4 tournament cups, boss battles, Survival (with its own board), challenge a friend, and cup colours, tables and win dances opened by level. 15 new trophies (62 in all). How it works: README, Games.
- v0.18 (stk-20261230b, loader l12, live Dec 30; Jeff said "go live when ready"): Jeff's four asks. (1) Any saved time can be deleted later on the Times tab, on any phone. (2) Beating the daily challenge brings the next one at once, as many as they like (+75 XP and 15 gold for the first, +40 and 8 for each one after). (3) XP for beating a bot is 10 for each point of its skill (1 to 10), double the first time. (4) Gold and a Store: hats, glasses, tops, 5 new bots (26 in all, ids 22 to 26), 2 new cups, gear and shelf trophies, 29 items from 40 to 600 gold. 2 new trophies for the new cups (64 in all). How it works: README, Gold and Deleting a time. Offered to Jeff, not built: trophies for 3 challenges in a day and for 50 in all (`spree` and `dailyAll` are already counted).
- v0.19 (stk-20261231a, loader l13, live Dec 31 with Jeff's yes): the storyline, part 1 (Jeff's ask: an RPG where the bots are bosses). Play, then Storyline: walk around Sippy Meadow, fight monsters with real stacks, gold, XP, skills, gear, a shop, 5 chests, 2 cup trials, Stackjaw on the bridge and the boss Wobbly Wes. Difficulty (Jeff's ask) is set from the player's own best times, or picked: Beginner, Easy, Medium, Hard, Expert; it can be changed any time in the story's Options. About 35 stacks to beat Wes. The other six lands are drawn on the map as "Coming later" and are NOT built. The table `stories` makes itself. How it works: README, Storyline.
- v0.20 (stk-20261231b, same loader l13, live Dec 31 with Jeff's yes): up to three plain lines on what is new above Update now, and once after updating; never during a solve or in the storyline.
- v0.21 (stk-20270101a, same loader l13, live Jan 1 2027; Jeff said "Just go live"): storyline part 2, Pyramid Dunes. His kids had finished Sippy Meadow and didn't know how to go on (nothing was built past it). Now a gate past Wes opens when he is beaten; the quest box and yellow arrow point to it, opening a finished game offers "Go now", and the Map travels between open lands. In the dunes: Steady Eddie's quests (4 Cupcrabs, 3 Sun Cups), Penny Saver's shop, Captain Cupbeard's tips, Mummugs, the Cuphinx (a riddle every turn, the answer is an attack) and the boss Pyramid Pete. New: weak spots (that attack hits 1.5 times), 10 pieces of gear, fizzy pop, 3 skills, 5 chests, 2 cup trials, quicksand. About 35 stacks. Saves from v0.19 carry on with everything. The gate to Frost Peaks says it is still being built; the other five lands are NOT built.
- v0.22 (stk-20270102a, same loader l13, live Jan 1 2027 Winnipeg time; Jeff said "Build the next world and go live"): storyline part 3, Frost Peaks. Turbo Tess's quests (4 Icicups, light 3 beacons with a stack each), Cam's Cocoa Cabin, Iron Ivy's tips, Yettles, slippery ice, falling snow, the Mugmoth (frozen: Power Slam cracks the ice) and the boss Speedy Skye (out of breath every third turn, weak to Cyclone). New: 10 pieces of gear, hot cocoa, 3 skills, 5 chests, 2 cup trials. About 35 stacks, about 50 for a weak player. Players who finished the dunes are told when they open the story. The gate to Ember Canyon says it is still being built; the other four lands are NOT built.
- When adding a format: deploy the loader (worker.js + meta.js) to a site BEFORE its app. An older loader refuses the new format's runs, and the app would mark them as sent.
- Tested: server tests and browser tests (timer.py, players.py, friends.py, welcome.py, bots.py, games.py, store.py, story.py) all pass at 320, 390, 1280 and sideways. Not tested: a real phone with real hands, iPhone Safari multi-touch.

## Waiting on Jeff
- How Pyramid Dunes and Frost Peaks go for his kids: are Pete and Skye too easy or too hard, is the ice fun or annoying? Then whether to build Ember Canyon (next on the map; its boss is Titan Tia).
- Try friends with two real phones and a bot race on a real phone (both live since Dec 28, v0.14).
- Try the seven games on a real phone (v0.17), and a friend challenge with two phones. Say if Survival drops too fast (12% a round) or a daily goal is too hard.
- Try deleting a time, the Store and the next-challenge button on a real phone (v0.18), and say if gold comes too fast or too slowly.
- Race the bots on a real phone and say if any feel too easy or too hard.
- (Done Dec 14) Repo public, webhook added by Jeff.
- Follow the welcome card's Share steps once on his iPhone (not confirmed on a real phone yet).
- Try it on his phone.
- (Done) Jeff confirmed problem reports go to support@shotpulse.app (Dec 14).
- No ADMIN_PASSWORD on stackpulsetest yet (the /admin manual install is off until one is set).

## Resources (StackPulse owns only these)
- GitHub `jeffscarcello-tech/stackpulse-builds`.
- D1 `stackpulsetest` (d510179a-849a-44e7-ba78-d77e8e697ecc).
- Worker `stackpulsetest` (DB). Worker `stackpulse-updater` (TEST_DB, HOOK_SECRET, cron */5).

## Next version numbers
App: v0.23, build name = the day's date + letter a (stk-YYYYMMDDa). Loader: l14.

## Ideas parked
- Head-to-head on one phone (two players, split screen), relay/doubles formats, practice drills.
- Admin page to hide a player from the boards (the `hidden` column exists).
- Live site with its own address, app name check.
