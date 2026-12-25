/* ---------- first-time welcome card ----------
   Card 1 (only in a browser): how to put StackPulse on the Home Screen. Card 2: the first run, step by step.
   An iPhone's Home Screen app has its own storage, so nothing saved in Safari (times, players, this flag, a friend's invite) carries over to the icon. */
const WL_KEY = 'stk_welcome';
const INVITE = ((/#f=([A-Za-z0-9]{6})/.exec(location.hash) || [])[1] || LS.get('stk_pending_friend', '') || '').toUpperCase();   // read before the boot code clears the address
const MOVE_LINK = /#p=[a-f0-9]{32}\./i.test(location.hash);   // "move my player" link: go straight in
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // an iPad says it is a Mac
const isAndroid = /Android/.test(navigator.userAgent);
const onHomeScreen = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
/* anything already saved means they have used StackPulse before */
const hasData = () => TIMES.length > 0 || PLAYERS.length > 0 || ['stk_set', 'stk_nudge_off', 'stk_backup_at'].some(k => LS.get(k, null) !== null);
const needsWelcome = () => !LS.get(WL_KEY, 0) && !MOVE_LINK && !hasData();
let wlAfter = null;
function showWelcome(after, start) {
  if (T.state === 'running') return;
  if (after) wlAfter = after;
  welcomeOn = true; document.querySelector('.app').inert = true; wake();
  const w = $('welcome'), pc = !isIOS && !isAndroid, first = !start && !onHomeScreen(), sideways = matchMedia('(orientation:landscape) and (max-height:600px)').matches;   // sideways hides the header with the Guest button
  const head = '<div class="wl-box"><div class="wl-head"><img src="/apple-touch-icon.png?v=' + APP_BUILD + '" alt=""><div class="logo">Stack<b>Pulse</b></div><p class="muted">Cup stacking timer</p></div><div class="card">';
  const title = t => '<h2 class="wl-title" id="wlTitle" tabindex="-1">' + t + '</h2>';
  const ios = '<li>Tap <b>Share</b> (the square with an arrow). Can’t see it? Tap <b>•••</b> first.</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>';
  const and = '<li>Tap the browser menu (<b>⋮</b>).</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>';
  const comp = '<li>On your phone, open <b class="wl-addr">' + esc(location.host) + '</b>. On an iPhone, use Safari.</li><li><b>iPhone:</b> tap <b>Share</b> (the square with an arrow), then <b>Add to Home Screen</b>. Can’t see Share? Tap <b>•••</b> first.</li><li><b>Android:</b> tap the browser menu (<b>⋮</b>), then <b>Add to Home screen</b> or <b>Install app</b>.</li>';
  if (first) {
    w.innerHTML = head + title('First, put it on your ' + (pc ? 'phone' : 'Home Screen')) + '<ol>' + (pc ? comp : isIOS ? ios : and) + '<li>Open StackPulse from its new icon' + (pc ? ' on your phone' : '') + '.</li></ol>' +
      (INVITE ? '<p class="wl-note" id="wlInvite">Your friend’s code is <b class="wl-code">' + esc(INVITE) + '</b>. Write it down. In the app, make a player, then tap <b>Board</b>, <b>👋 Friends</b> and <b>👋 Add a friend</b> to type it in.</p>' : '') +
      (isIOS ? '<p class="wl-note">No “Add to Home Screen”? Open this page in Safari.</p>' : '') +
      '</div><button class="btn" id="wlHere">' + (pc ? 'Use it on this computer' : 'Use it here instead') + '</button></div>';
    $('wlHere').onclick = () => showWelcome(null, true);
  } else {
    w.innerHTML = head + title('Your first run') + '<ol><li>Pick your stack at the top: <b class="wl-nw">3-3-3</b>, <b class="wl-nw">3-6-3</b>, <b class="wl-nw">6-6</b>, <b class="wl-nw">1-10-1</b> or <b>Cycle</b>.</li>' +
      '<li>Put <b>both hands</b> on the pads and wait for <b class="wl-green">green</b>.</li>' +
      '<li>Lift your hands to start. ' + (S.stop === 'pads' ? 'Put <b>both hands</b> back on the pads to stop.' : '<b>Tap anywhere</b> to stop.') + '</li>' +
      '<li>For the leaderboard and trophies, ' + (sideways ? 'go to <b>Settings</b>, <b>Players</b>' : 'tap <b>Guest</b> at the top') + ', then <b class="wl-nw">+ New player</b>.</li></ol>' +
      (pc ? '<p class="wl-note">On a keyboard: hold <b>Space</b>, let go to start, press any key to stop.</p>' : '') +
      '</div><button class="btn main" id="wlGo">Get started</button><button class="btn" id="wlCode">I have a player code</button></div>';
    $('wlGo').onclick = () => closeWelcome();
    $('wlCode').onclick = () => { closeWelcome(); addFromCode(); };
  }
  w.classList.add('on'); w.scrollTop = 0; $('wlTitle').focus({ preventScroll: true });
}
function closeWelcome() {
  LS.set(WL_KEY, 1);
  welcomeOn = false; document.querySelector('.app').inert = false;
  $('welcome').classList.remove('on'); $('welcome').innerHTML = '';
  wake(); const f = wlAfter; wlAfter = null; if (f) f();
}
$('wlBtn').onclick = () => showWelcome();
