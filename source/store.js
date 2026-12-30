/* ---------- StackPulse Store: gold earned by playing buys looks, bots, cups, gear and shelf trophies ----------
   What there is and what it costs is SHOP in workers/meta.js. The server keeps the gold and does the buying. Gold never costs real money. */
const COIN = '<i class="coin" role="img" aria-label="gold"></i>';
const goldNow = () => { const p = activeP(), me = p && meCache(p.id); return me && me.gold || 0; };
const SHOP_PARTS = [['look', 'Hats, glasses and tops'], ['bot', 'New bots to race'], ['cup', 'New cups to win'], ['gear', 'Cups, tables and win dances'], ['shelf', 'Trophies for your shelf']];
const shelfSVG = (x, px) => '<svg viewBox="0 0 80 90" width="' + Math.round(px * 80 / 90) + '" height="' + px + '" role="img" aria-label="' + esc(x.name) + '">' +
  PN('M17,20 C0,18 2,44 22,46 M63,20 C80,18 78,44 58,46', 'none', ' stroke="' + INK + '" stroke-width="9" stroke-linecap="round"') + PN('M17,20 C0,18 2,44 22,46 M63,20 C80,18 78,44 58,46', 'none', ' stroke="' + x.col + '" stroke-width="4.6" stroke-linecap="round"') +
  P('M14,8 H66 C67,40 58,58 40,60 C22,58 13,40 14,8 Z', x.col, 2.6) + R(35, 59, 10, 12, 2, x.col, 2.4) + R(20, 70, 40, 15, 4, '#4a2b1c', 2.4) + '<text x="40" y="43" text-anchor="middle" font-size="27">' + x.icon + '</text></svg>';
function shopPic(x, px) {
  if (x.kind === 'look') return avatarHtml(Object.assign({}, myLook(), { [x.key]: x.value }), px);
  if (x.kind === 'bot') return botFace(botById(x.bot), px);
  if (x.kind === 'cup') return '<span style="font-size:' + Math.round(px * 0.7) + 'px;line-height:1.1">' + cupById(x.cup).icon + '</span>';
  if (x.kind === 'shelf') return shelfSVG(x, px);
  const g = gearItem(x.gear, x.value);
  return x.gear === 'dance' ? danceHtml(g.id) : x.gear === 'cups' ? '<span class="gc">' + g.c.map(cupIcon).join('') + '</span>' : '<span class="gt" style="background:' + g.c[0] + ';border-color:' + g.c[1] + '"></span>';
}
const shopText = x => x.kind === 'look' ? 'For your avatar. Change it any time under ✏️ Edit.' : x.kind === 'bot' ? botById(x.bot).title + ', skill ' + botLevel(botById(x.bot)) + '. ' + botById(x.bot).blurb + ' First win: +' + botXp(botById(x.bot), true) + ' XP and +' + botGold(botById(x.bot), true) + ' gold.' :
  x.kind === 'cup' ? 'Beat ' + cupById(x.cup).bots.map(i => botById(i).name).join(', ') + ' in a row. Every win gives ' + cupById(x.cup).gold + ' gold, and the first one a trophy.' : x.kind === 'gear' ? 'You see it in every race, and friends see it in your challenges.' : 'It goes on your shelf, on the Trophies screen.';

function storeSheet(back) {
  const p = activeP(), own = myOwn(), gold = goldNow();
  openSheet('<h2>Store</h2><div class="purse" id="stGold">' + COIN + gold.toLocaleString() + '</div><p class="muted" style="margin-top:6px;text-align:center">' + (p ? 'Earn gold by beating bots (harder ones pay more), finishing challenges, winning cups, setting new bests, earning trophies and levelling up.' : 'Make a player to earn gold and buy things here.') + '</p>' +
    (p ? '' : '<div class="sheetbtns"><button class="btn main" id="stNew">+ New player</button></div>') +
    SHOP_PARTS.map(k => '<h3>' + k[1] + '</h3><div class="shop">' + SHOP.filter(x => x.kind === k[0]).map(x => '<button class="good' + (own[x.id] ? ' own' : x.cost > gold ? ' far' : '') + '" data-buy="' + x.id + '"><span class="pic">' + shopPic(x, 62) + '</span><span>' + esc(x.name) + '</span><span class="cost">' + (own[x.id] ? '✓ Yours' : x.cost + ' ' + COIN) + '</span></button>').join('') + '</div>').join('') +
    '<div class="sheetbtns"><button class="btn" id="stClose">Close</button></div>',
    box => {
      box.scrollTop = typeof back === 'number' ? back : 0; $('stClose').onclick = closeSheet; if ($('stNew')) $('stNew').onclick = () => editPlayer(null);
      box.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const at = box.scrollTop; itemSheet(b.dataset.buy, () => storeSheet(at)); });
    });
}
/* one item: what it is, buy it, or use it once it is yours */
function itemSheet(id, back) {
  const x = shopById(id), p = activeP(), has = myOwn()[id], short = x.cost - goldNow();
  const use = { look: 'Wear it', bot: 'Race it now', cup: 'Play it now', gear: 'Use it', shelf: 'See my shelf' }[x.kind];
  openSheet('<h2 style="text-align:center">' + esc(x.name) + '</h2><div class="bigpic">' + shopPic(x, 130) + '</div><p class="muted" style="text-align:center">' + esc(shopText(x)) + '</p><p style="text-align:center;font-weight:800;margin-top:10px">' +
    (has ? '✓ It’s yours' : x.cost + ' ' + COIN + (!p ? '' : short > 0 ? ' · ' + short.toLocaleString() + ' more to go' : ' · you have ' + goldNow().toLocaleString())) + '</p>' +
    '<div class="sheetbtns"><button class="btn" id="itBack">‹ Back</button>' + (has ? '<button class="btn main" id="itUse">' + use + '</button>' : p ? '<button class="btn main" id="itBuy"' + (short > 0 ? ' disabled style="opacity:.5"' : '') + '>Buy</button>' : '<button class="btn main" id="itNew">+ New player</button>') + '</div>',
    box => {
      box.scrollTop = 0; $('itBack').onclick = back;
      if ($('itNew')) $('itNew').onclick = () => editPlayer(null);
      if ($('itUse')) $('itUse').onclick = () => useItem(x);
      if ($('itBuy')) $('itBuy').onclick = async () => {
        const b = $('itBuy'); b.disabled = true;
        try { const j = await api('store/buy', { id }, p.key); setMe(j.player); if (activeP() !== p) return; beep(988, 0.12, 0.2); setTimeout(() => beep(1319, 0.2, 0.2), 130); renderWho(); if ($('itBuy') === b) itemSheet(id, back); toast(x.name + ' is yours!'); if ($('scr-trophies').classList.contains('on')) renderTrophies(); }
        catch (e) { b.disabled = false; toast(ERR[e.code] || (navigator.onLine ? 'That didn’t work. Try again.' : 'You need to be online to buy things')); }
      };
    });
}
async function useItem(x) {
  const p = activeP(); if (!p || T.state === 'running') return;
  if (x.kind === 'bot') { leaving(() => { S.bot = x.bot; play(null, raceFmt()); }); return; }
  if (x.kind === 'cup') { startGame('cup', x.cup); return; }
  if (x.kind === 'shelf') { closeSheet(); go('trophies'); $('scr-trophies').scrollTop = Math.max(0, $('myShelf') ? $('myShelf').offsetTop - 90 : 0); return; }
  const body = { name: p.name, avatar: p.avatar };
  if (x.kind === 'look') body.avatar = Object.assign({}, fixedLook(p.avatar), { [x.key]: x.value }); else body.gear = Object.assign({}, myGear(), { [x.gear]: x.value });
  try { const j = await api('player/update', body, p.key); setMe(j.player); renderWho(); closeSheet(); toast(x.kind === 'look' ? 'Looking good!' : 'Ready for your next race'); if ($('scr-trophies').classList.contains('on')) renderTrophies(); }
  catch (e) { toast(ERR[e.code] || (navigator.onLine ? 'Could not save. Try again.' : 'You need to be online for this')); }
}
function shelfCard(st) {
  const mineS = SHOP.filter(x => x.kind === 'shelf' && (st.own || {})[x.id]);
  return mineS.length ? '<h3 id="myShelf">My shelf</h3><div class="card"><div class="shelfrow">' + mineS.map(x => shelfSVG(x, 72)).join('') + '</div></div>' : '';
}
