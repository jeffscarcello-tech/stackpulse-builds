/* ---------- the bot stacking its cups, drawn live during a race ----------
   sceneSteps() turns a pattern into a list of moves (one cup at a time, up then down); sceneDraw(p) shows the bot p of the way through (0 to 1). */
const SC = { w: 360, h: 168, table: 150, cw: 21, ch: 18, plan: {} };
const SC_PHASES = { '333': [[3, 3, 3]], '363': [[3, 6, 3]], '66': [[6, 6]], '1101': [[1, 10, 1]], 'cyc': [[3, 6, 3], [6, 6], [1, 10, 1]] };
function sceneSteps(f) {
  if (SC.plan[f]) return SC.plan[f];
  const layout = groups => {   // where every cup sits nested, and in its pyramid
    const xs = groups.length === 2 ? [118, 242] : groups[1] === 10 ? [62, 180, 298] : [84, 180, 276], nest = [], up = [], grp = [];
    groups.forEach((n, g) => {
      const rows = { 1: 1, 3: 2, 6: 3, 10: 4 }[n], cells = [];
      for (let r = 0; r < rows; r++) for (let k = 0; k < rows - r; k++) cells.push({ x: xs[g] + (k - (rows - r - 1) / 2) * (SC.cw + 1), y: SC.table - r * SC.ch });
      for (let i = 0; i < n; i++) { nest.push({ x: xs[g], y: SC.table - i * 5 }); up.push(cells[n - 1 - i]); grp.push(g); }   // the top cup of the pile goes down first
    });
    return { nest, up, grp };
  };
  const phases = SC_PHASES[f].map(layout), states = [phases[0].nest], moved = [];
  const add = (s, cup, up) => { states.push(s); moved.push({ cup, up }); };
  phases.forEach((ph, k) => {
    if (k) add(ph.nest, -1, true);   // the Cycle: slide the piles across to the next shape
    for (const up of [true, false]) {
      const groups = [...new Set(ph.grp)].map(g => ph.grp.map((x, i) => x === g ? i : -1).filter(i => i >= 0));
      for (const ids of groups) for (const c of up ? ids.slice().reverse() : ids) {
        const last = states[states.length - 1], to = (up ? ph.up : ph.nest)[c]; if (last[c].x === to.x && last[c].y === to.y) continue;
        const s = last.slice(); s[c] = to; add(s, c, up);
      }
    }
  });
  return SC.plan[f] = { states, moved, grp: phases[0].grp };
}
const scCup = col => '<path d="M-10.5,0 L-7,-18 L7,-18 L10.5,0 Z" fill="' + col + '" stroke="' + INK + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M-9.6,-3.6 H9.6" stroke="' + INK + '" stroke-opacity=".35" stroke-width="1.4"/><path d="M-4.6,-15 L-6,-6" stroke="#fff" stroke-opacity=".6" stroke-width="1.6" stroke-linecap="round"/>';
const scKey = (b, f) => b.key + f + JSON.stringify([b.gear || myGear(), b.look || 0]);
function sceneBuild(b, f) {
  if (b.mon) { sceneMon(b); SC.key = scKey(b, f); SC.f = f; return; }
  SC.mon = null;
  const plan = sceneSteps(f), body = b.robot ? '#7d84a0' : TOPC[b.look.topColor][1], skin = b.robot ? '#d8dbe8' : SKIN[b.look.skin][1];
  const mineOr = b.gear || myGear(), cols = gearItem('cups', mineOr.cups).c, tab = gearItem('table', mineOr.table).c;
  const hud = b.hud ? b.hud.map((t, i) => '<text x="6" y="' + (b.small ? [20, 42] : [18, 46])[i] + '" font-size="' + (b.small ? 13 : [13, 26][i]) + '" font-weight="900" fill="' + (i && !b.small ? '#ffd23f' : '#fff') + '">' + esc(t) + '</text>').join('') : '';
  const face = (b.robot ? robotSVG(b.robot, 104) : bustSVG(fixedLook(b.look), 104)).replace('<svg ', '<svg x="128" y="0" ');
  const arm = s => '<path id="scArm' + s + '" fill="none" stroke="' + INK + '" stroke-width="15" stroke-linecap="round"/><path id="scArn' + s + '" fill="none" stroke="' + body + '" stroke-width="11" stroke-linecap="round"/>';
  const hand = s => '<circle id="scHand' + s + '" r="7.5" fill="' + skin + '" stroke="' + INK + '" stroke-width="2"/>';
  $('scene').innerHTML = '<svg viewBox="0 0 ' + SC.w + ' ' + SC.h + '" aria-hidden="true">' + hud + '<g' + (b.ghost ? ' opacity=".6"' : '') + '><g id="scBody"><path d="M140,152 C138,112 148,98 180,98 C212,98 222,112 220,152 Z" fill="' + body + '" stroke="' + INK + '" stroke-width="2.4"/>' + face + '</g>' +
    '<rect x="8" y="' + SC.table + '" width="344" height="13" rx="6" fill="' + tab[0] + '" stroke="' + tab[1] + '" stroke-width="2"/>' + arm('L') + arm('R') +
    plan.grp.map((g, i) => '<g class="scCup" id="scCup' + i + '">' + scCup(cols[g]) + '</g>').join('') + '<g id="scDrop" visibility="hidden">' + scCup(cols[0]) + '</g>' + hand('L') + hand('R') + '</g>' +
    '<g id="scSay" visibility="hidden"><rect x="238" y="8" width="112" height="32" rx="16" fill="#fff"/><path d="M246,34 L232,46 L258,39 Z" fill="#fff"/><text id="scTxt" x="294" y="30" text-anchor="middle" font-size="17" font-weight="800" fill="#140e35"></text></g></svg>';
  SC.key = scKey(b, f); SC.f = f;
}
const scMix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/* p: how far through; drop: 0 to 1 while a dropped cup is being fetched; ended: the bot has finished */
function sceneDraw(p, drop, ended, el) {
  if (SC.mon) { sceneMonDraw(p, ended, el); return; }
  if (!$('scBody')) return;
  const { states, moved, grp } = sceneSteps(SC.f), N = moved.length, s = Math.min(N, p * N), i = Math.min(N - 1, Math.floor(s)), fr = s - i, t = fr * fr * (3 - 2 * fr);
  const at = c => { const q = scMix(states[i][c], states[i + 1][c], t); if (moved[i].cup === c) q.y -= Math.sin(Math.PI * t) * 9; return q; };
  for (let c = 0; c < grp.length; c++) { const q = at(c); $('scCup' + c).setAttribute('transform', 'translate(' + q.x.toFixed(1) + ',' + q.y.toFixed(1) + ')'); }
  /* hands take turns: one carries this cup while the other reaches for the next */
  const spot = (k, end) => { k = Math.max(0, Math.min(N - 1, k)); const c = moved[k].cup, q = states[k + (end ? 1 : 0)][c < 0 ? 5 : c]; return { x: q.x, y: q.y - 11 }; };
  const busy = i % 2 ? 'R' : 'L', pos = {};
  if (ended) { const w = Math.sin((el || 0) / 130) * 5; pos.L = { x: 104 + w, y: 34 - w }; pos.R = { x: 256 + w, y: 34 + w }; }
  else if (p <= 0) { pos.L = { x: 140, y: SC.table - 2 }; pos.R = { x: 220, y: SC.table - 2 }; }
  else {
    const c = moved[i].cup, q = c < 0 ? scMix(spot(i), spot(i, true), t) : at(c); pos[busy] = c < 0 ? q : { x: q.x, y: q.y - 11 };
    pos[busy === 'L' ? 'R' : 'L'] = i + 1 < N ? scMix(i ? spot(i - 1, true) : { x: 220, y: SC.table - 2 }, spot(i + 1), t) : { x: 220, y: SC.table - 2 };
    if (pos.L.x > pos.R.x) { const k = pos.L; pos.L = pos.R; pos.R = k; }   // arms never cross
  }
  const D = $('scDrop'); D.setAttribute('visibility', drop > 0 ? 'visible' : 'hidden');
  if (drop > 0) { const x = 215 + 105 * drop, y = SC.table - 60 * Math.abs(Math.cos(drop * Math.PI * 1.5)) * (1 - drop); D.setAttribute('transform', 'translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') rotate(' + (drop * 460).toFixed(0) + ' 0 -9)'); pos.R = { x: Math.min(x, 318), y: 118 }; }
  for (const k of ['L', 'R']) {
    const sh = k === 'L' ? { x: 149, y: 116 } : { x: 211, y: 116 }, h = pos[k], d = 'M' + sh.x + ',' + sh.y + ' Q' + ((sh.x + h.x) / 2 + (k === 'L' ? -14 : 14)).toFixed(1) + ',' + ((sh.y + h.y) / 2 + (ended ? 0 : 10)).toFixed(1) + ' ' + h.x.toFixed(1) + ',' + h.y.toFixed(1);
    $('scArm' + k).setAttribute('d', d); $('scArn' + k).setAttribute('d', d); $('scHand' + k).setAttribute('cx', h.x.toFixed(1)); $('scHand' + k).setAttribute('cy', h.y.toFixed(1));
  }
  $('scBody').setAttribute('transform', 'translate(0,' + (p > 0 && !ended && !drop ? Math.sin(s * Math.PI) * 1.6 : 0).toFixed(1) + ')');
  const say = drop > 0 ? 'Oops!' : ended ? 'Done!' : ''; $('scSay').setAttribute('visibility', say ? 'visible' : 'hidden'); if (say) $('scTxt').textContent = say;
}
/* the storyline's monsters and cup trials: the monster comes closer as its time runs out */
const storyMon = (id, px) => id === 'trial' ? '<svg viewBox="-42 -66 84 76" width="' + px + '" height="' + px + '" aria-hidden="true">' + SA.pyramid(0, 0, 3, 24, 20, ['#ff3d84', '#ffd23f', '#2f7bff']) + '</svg>' : id === 'beacon' ? '<svg viewBox="-66 -122 132 132" width="' + px + '" height="' + px + '" aria-hidden="true">' + SA.beacon(0) + '</svg>' : SA.face(id, px);
function sceneMon(b) {
  SC.mon = b.mon; const bar = (x, y, w, v, c, t, n) => '<text x="' + x + '" y="' + (y - 5) + '" font-size="13" font-weight="900" fill="#fff">' + esc(n) + '</text><rect x="' + x + '" y="' + y + '" width="' + w + '" height="15" rx="7.5" fill="#0b0820" stroke="#2e2668" stroke-width="2"/><rect x="' + x + '" y="' + y + '" width="' + Math.max(0, w * v).toFixed(1) + '" height="15" rx="7.5" fill="' + c + '"/><text x="' + (x + w / 2) + '" y="' + (y + 11.5) + '" font-size="11.5" font-weight="800" fill="#fff" stroke="#0b0820" stroke-width="3" paint-order="stroke" text-anchor="middle">' + t + '</text>', B = b.bars;
  $('scene').innerHTML = '<svg viewBox="0 0 360 168" aria-hidden="true">' + SA.plat(180, 146, 84, LAND.plat) + '<g id="scBoom" visibility="hidden">' + SA.spikes(180, 100, 50, 86, 14, '#ffd23f') + '</g><g id="scMon">' + (b.mon === 'trial' ? SA.pyramid(0, 0, 3, 40, 33, ['#ff3d84', '#ffd23f', '#2f7bff']) : b.mon === 'beacon' ? '<g id="scCold">' + SA.beacon(0) + '</g><g id="scLit" visibility="hidden">' + SA.beacon(1) + '</g>' : SA.G(0, 0, SA.MB[b.mon].t, SA.M[b.mon]() + SA.shell(b.ice))) + '</g>' + (B ? '<g class="hp">' + bar(4, 24, 100, B[1], '#ff6a4d', B[2], B[0]) + bar(256, 24, 100, B[3], '#1fb862', B[4], 'You') + '</g>' : '') + '</svg>';
}
function sceneMonDraw(p, ended, el) {
  const g = $('scMon'); if (!g) return; $('scBoom').setAttribute('visibility', 'hidden'); const w = p > 0 ? Math.sin((el || 0) / (ended ? 60 : 260 - 150 * p)) : 0, still = SC.mon === 'trial' || SC.mon === 'beacon', k = still ? 1 : 1 + .16 * p;
  g.setAttribute('transform', 'translate(180,' + (150 + 6 * p * (still ? 0 : 1)) + ') rotate(' + (still ? 0 : w * (2 + 4 * p)).toFixed(2) + ') scale(' + k.toFixed(3) + ')');
}
/* the run is over: hit, or the monster gets its hit in (a boss that is a bot just finishes or stops) */
function sceneEnd(b, won) {
  if (!b.mon) { sceneDraw(won ? .72 : 1, 0, !won, 0); return; }
  sceneMonDraw(won ? 0 : 1, false, 0); if (b.mon === 'beacon') { $('scLit').setAttribute('visibility', won ? 'visible' : 'hidden'); $('scCold').setAttribute('visibility', won ? 'hidden' : 'visible'); } else if (won && b.mon !== 'trial') { $('scBoom').setAttribute('visibility', 'visible'); $('scMon').setAttribute('transform', 'translate(184,152) rotate(14) scale(.96)'); }
}
const sceneUp = f => { const m = sceneSteps(f).moved; return p => m[Math.min(m.length - 1, Math.floor(p * m.length))].up; };
/* the drawing fills the space above the words and the time (the logo and patterns are hidden during a race), so nothing else moves */
function scenePlace() {
  const el = $('scene'); if (el.hidden) return;
  const top = parseFloat(getComputedStyle(document.querySelector('.app')).paddingTop) + 6, end = $('status').getBoundingClientRect().top - 4, box = $('status').parentElement.getBoundingClientRect(), h = Math.min(300, end - top);
  el.style.left = box.left + 'px'; el.style.width = box.width + 'px'; el.style.height = Math.max(0, h) + 'px'; el.style.top = end - h - Math.max(0, (end - top - h) / 3) + 'px';
}
addEventListener('resize', scenePlace);
function sceneShow(b) {
  const on = !!b; document.body.classList.toggle('racing', on); $('scene').hidden = !on;
  if (!on) return;
  if (SC.key !== scKey(b, S.fmt) || !$(b.mon ? 'scMon' : 'scBody')) sceneBuild(b, S.fmt);
  scenePlace();
}
