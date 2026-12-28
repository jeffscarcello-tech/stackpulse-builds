/* StackPulse shared rules: formats, achievements, XP, levels and avatar unlocks.
   Read by BOTH the site Worker (which decides what is earned) and the app (which shows progress).
   Ids are permanent: never rename or reuse one, add new ones at the end. */

export const FORMATS = [
  { id: '333', name: '3-3-3', cups: '9 cups', min: 1000 },
  { id: '363', name: '3-6-3', cups: '12 cups', min: 1400 },
  { id: '66', name: '6-6', cups: '12 cups', min: 1000 },
  { id: '1101', name: '1-10-1', cups: '12 cups', min: 1000 },
  { id: 'cyc', name: 'Cycle', cups: '12 cups', min: 4000 },
  { id: 'free', name: 'Practice', cups: 'any', min: 0 }
];
export const BOARD_FORMATS = ['333', '363', '66', '1101', 'cyc'];
export const MAX_RUN_MS = 10 * 60 * 1000;

/* st (player stats the server keeps): runs, days, streak, bestStreak, pbs, best{f:ms}, fmts{f:n}, today (runs today), hr (local hour of this run),
   ao5{f:ms}, rank{f:n} (best all-time rank), clean (runs in a row with no +2/DNF) */
const sub = (f, s) => st => st.best && st.best[f] != null && st.best[f] < s * 1000;
const subP = (f, s) => st => st.best && st.best[f] != null ? [st.best[f] < s * 1000 ? 1 : 0, 1] : [0, 1];
const cnt = (k, n) => ({ test: st => (st[k] || 0) >= n, prog: st => [Math.min(st[k] || 0, n), n] });
const fmtTry = f => ({ test: st => (st.fmts && st.fmts[f] || 0) > 0, prog: st => [Math.min(st.fmts && st.fmts[f] || 0, 1), 1] });
const rankAny = n => ({ test: st => Object.values(st.rank || {}).some(r => r > 0 && r <= n), prog: st => [Object.values(st.rank || {}).some(r => r > 0 && r <= n) ? 1 : 0, 1] });

export const ACH = [
  Object.assign({ id: 'first_run', icon: '🥤', name: 'First stack', desc: 'Finish your first timed run', xp: 25 }, cnt('runs', 1)),
  Object.assign({ id: 'runs_10', icon: '🔟', name: 'Warming up', desc: 'Finish 10 runs', xp: 50 }, cnt('runs', 10)),
  Object.assign({ id: 'runs_50', icon: '💪', name: 'Stacker', desc: 'Finish 50 runs', xp: 100 }, cnt('runs', 50)),
  Object.assign({ id: 'runs_100', icon: '💯', name: 'Century', desc: 'Finish 100 runs', xp: 150 }, cnt('runs', 100)),
  Object.assign({ id: 'runs_500', icon: '🏗', name: 'Cup machine', desc: 'Finish 500 runs', xp: 300 }, cnt('runs', 500)),
  Object.assign({ id: 'runs_1000', icon: '🏛', name: 'Legend', desc: 'Finish 1,000 runs', xp: 500 }, cnt('runs', 1000)),
  Object.assign({ id: 'fmt_333', icon: '🔺', name: '3-3-3', desc: 'Log a 3-3-3 time', xp: 25 }, fmtTry('333')),
  Object.assign({ id: 'fmt_363', icon: '🔶', name: '3-6-3', desc: 'Log a 3-6-3 time', xp: 25 }, fmtTry('363')),
  Object.assign({ id: 'fmt_cyc', icon: '🔄', name: 'Full cycle', desc: 'Log a Cycle time', xp: 50 }, fmtTry('cyc')),
  { id: 'all3', icon: '🎯', name: 'All-rounder', desc: 'Log a time in 3-3-3, 3-6-3 and Cycle', xp: 75,
    test: st => ['333', '363', 'cyc'].every(f => (st.fmts && st.fmts[f] || 0) > 0), prog: st => [['333', '363', 'cyc'].filter(f => (st.fmts && st.fmts[f] || 0) > 0).length, 3] },
  { id: 's333_5', icon: '⚡', name: '3-3-3 under 5', desc: '3-3-3 in under 5 seconds', xp: 50, test: sub('333', 5), prog: subP('333', 5) },
  { id: 's333_3', icon: '⚡', name: '3-3-3 under 3', desc: '3-3-3 in under 3 seconds', xp: 100, test: sub('333', 3), prog: subP('333', 3) },
  { id: 's333_2', icon: '🔥', name: '3-3-3 under 2', desc: '3-3-3 in under 2 seconds', xp: 250, test: sub('333', 2), prog: subP('333', 2) },
  { id: 's363_6', icon: '⚡', name: '3-6-3 under 6', desc: '3-6-3 in under 6 seconds', xp: 50, test: sub('363', 6), prog: subP('363', 6) },
  { id: 's363_4', icon: '⚡', name: '3-6-3 under 4', desc: '3-6-3 in under 4 seconds', xp: 100, test: sub('363', 4), prog: subP('363', 4) },
  { id: 's363_3', icon: '🔥', name: '3-6-3 under 3', desc: '3-6-3 in under 3 seconds', xp: 250, test: sub('363', 3), prog: subP('363', 3) },
  { id: 'scyc_20', icon: '⚡', name: 'Cycle under 20', desc: 'Cycle in under 20 seconds', xp: 50, test: sub('cyc', 20), prog: subP('cyc', 20) },
  { id: 'scyc_12', icon: '⚡', name: 'Cycle under 12', desc: 'Cycle in under 12 seconds', xp: 100, test: sub('cyc', 12), prog: subP('cyc', 12) },
  { id: 'scyc_8', icon: '🔥', name: 'Cycle under 8', desc: 'Cycle in under 8 seconds', xp: 250, test: sub('cyc', 8), prog: subP('cyc', 8) },
  Object.assign({ id: 'pb_5', icon: '📈', name: 'Getting faster', desc: 'Beat your best time 5 times', xp: 75 }, cnt('pbs', 5)),
  Object.assign({ id: 'pb_25', icon: '🚀', name: 'Always improving', desc: 'Beat your best time 25 times', xp: 200 }, cnt('pbs', 25)),
  Object.assign({ id: 'streak_3', icon: '📅', name: '3-day streak', desc: 'Stack 3 days in a row', xp: 50 }, { test: st => (st.bestStreak || 0) >= 3, prog: st => [Math.min(st.bestStreak || 0, 3), 3] }),
  Object.assign({ id: 'streak_7', icon: '🗓', name: 'Week streak', desc: 'Stack 7 days in a row', xp: 150 }, { test: st => (st.bestStreak || 0) >= 7, prog: st => [Math.min(st.bestStreak || 0, 7), 7] }),
  Object.assign({ id: 'streak_30', icon: '🏆', name: 'Month streak', desc: 'Stack 30 days in a row', xp: 500 }, { test: st => (st.bestStreak || 0) >= 30, prog: st => [Math.min(st.bestStreak || 0, 30), 30] }),
  Object.assign({ id: 'days_10', icon: '☀️', name: 'Regular', desc: 'Stack on 10 different days', xp: 100 }, cnt('days', 10)),
  Object.assign({ id: 'day_25', icon: '🌀', name: 'Big session', desc: 'Finish 25 runs in one day', xp: 75 }, { test: st => (st.today || 0) >= 25, prog: st => [Math.min(st.today || 0, 25), 25] }),
  { id: 'early', icon: '🌅', name: 'Early bird', desc: 'Finish a run before 7 AM', xp: 25, test: st => st.hr != null && st.hr < 7, prog: st => [st.hr != null && st.hr < 7 ? 1 : 0, 1] },
  { id: 'night', icon: '🌙', name: 'Night owl', desc: 'Finish a run after 9 PM', xp: 25, test: st => st.hr != null && st.hr >= 21, prog: st => [st.hr != null && st.hr >= 21 ? 1 : 0, 1] },
  Object.assign({ id: 'clean_20', icon: '✨', name: 'Clean stacker', desc: '20 runs in a row with no +2 or DNF', xp: 75 }, { test: st => (st.bestClean || 0) >= 20, prog: st => [Math.min(st.bestClean || 0, 20), 20] }),
  { id: 'ao5_333_4', icon: '🎚', name: 'Steady 3-3-3', desc: 'Average of 5 under 4 seconds in 3-3-3', xp: 100, test: st => st.ao5 && st.ao5['333'] != null && st.ao5['333'] < 4000, prog: st => [st.ao5 && st.ao5['333'] != null && st.ao5['333'] < 4000 ? 1 : 0, 1] },
  Object.assign({ id: 'top10', icon: '🥉', name: 'Top 10', desc: 'Reach the top 10 on an all-time board', xp: 150 }, rankAny(10)),
  Object.assign({ id: 'top3', icon: '🥈', name: 'Podium', desc: 'Reach the top 3 on an all-time board', xp: 300 }, rankAny(3)),
  Object.assign({ id: 'rank1', icon: '👑', name: 'Number one', desc: 'Hold first place on an all-time board', xp: 500 }, rankAny(1)),
  Object.assign({ id: 'fmt_66', icon: '🔷', name: '6-6', desc: 'Log a 6-6 time', xp: 25 }, fmtTry('66')),
  Object.assign({ id: 'fmt_1101', icon: '🗼', name: '1-10-1', desc: 'Log a 1-10-1 time', xp: 25 }, fmtTry('1101'))
];

/* XP: every run counts, clean runs and new bests count more. Level 2 needs 200 XP, and each level after needs 100 more than the one before. */
export const XP_RUN = 10, XP_CLEAN = 5, XP_PB = 25, XP_DAY = 10;
export function levelFor(xp) { let lv = 1, need = 200, left = xp || 0; while (left >= need) { left -= need; lv++; need += 100; } return { level: lv, into: left, need }; }
export const LEVEL_NAMES = ['Rookie', 'Stacker', 'Speedster', 'Cup Captain', 'Pyramid Pro', 'Cycle Star', 'Stack Master', 'Grand Stacker', 'Legend'];
export const levelName = lv => LEVEL_NAMES[Math.min(LEVEL_NAMES.length - 1, Math.floor((lv - 1) / 3))];

/* Avatar unlocks (cosmetic only). key/value match the avatar look; ach is what earns it. The server refuses a locked look. */
export const UNLOCKS = [
  { key: 'hairColor', value: 9, ach: 'runs_10' },    // Pink hair
  { key: 'hairColor', value: 10, ach: 'all3' },      // Purple hair
  { key: 'hairColor', value: 11, ach: 'streak_3' },  // Blue hair
  { key: 'hairColor', value: 12, ach: 'pb_5' },      // Teal hair
  { key: 'hairColor', value: 13, ach: 'runs_50' },   // Green hair
  { key: 'hairColor', value: 14, ach: 's333_3' },    // Red hair
  { key: 'glasses', value: 'sun', ach: 's333_5' },   // Shades
  { key: 'glasses', value: 'heart', ach: 'days_10' },// Heart glasses
  { key: 'acc', value: 'phones', ach: 'fmt_cyc' },   // Headphones
  { key: 'acc', value: 'cap', ach: 'runs_100' },     // Cap
  { key: 'top', value: 'jersey', ach: 'streak_7' }   // Jersey
];
export const lockFor = (key, value) => UNLOCKS.find(u => u.key === key && u.value === value) || null;
export const lookLockedBy = (look, earned) => { for (const u of UNLOCKS) if (look && look[u.key] === u.value && !(earned && earned[u.ach])) return u.ach; return null; };
