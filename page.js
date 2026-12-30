// The page: screens, turns, drawing the board, and mouse and touch controls. Rules live in game.js.
const $ = id => document.getElementById(id), board = $('board'), pen = board.getContext('2d');
const NAMES = ['Blue', 'Orange', 'Pink', 'Green'];
// Click math uses these units. Pictures are drawn in art pixels, 3 units each.
const CELL = 48, GAP = 12, PITCH = CELL + GAP, UNIT = 3;
// How slow computer and dragon turns are, in milliseconds.
const THINK = 1300, STEP = 280;
let g, seats = ['you', 'casual', 'casual', 'casual'], hover = null, busy = false, message = '', gameId = 0, screenName = '';

// Touch controls: pick a move or wall spot first, then confirm it.
const small = matchMedia('(max-width: 700px), (pointer: coarse)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 'move', pick = -1, wide = false, view = { x: 0, y: 0, w: 1 };
const touch = () => small.matches;
const store = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } };

const px = i => GAP + i * PITCH;
const xy = cell => [px(cell % g.n), px(Math.floor(cell / g.n))];
const mid = cell => xy(cell).map(v => v + CELL / 2);
const art = cell => xy(cell).map(v => v / UNIT);
// Your placed wall, or -1 if you still have it.
const myWall = () => g.walls.findIndex(w => w.owner === Game.current(g));
const yours = () => !!g && g.winner < 0 && !busy && Game.current(g) !== 'dragon' && seats[g.owner[Game.current(g)]] === 'you';
const two = () => g.cfg.piecesEach === 2;
// Tags: a number for each player, or A and B when one player has two pieces.
const tag = i => two() ? 'AB'[g.owner.indexOf(g.owner[i]) === i ? 0 : 1] : String(i + 1);
const name = i => NAMES[g.owner[i]] + (two() ? ' ' + tag(i) : '');
const face = who => Art.sprite(Art.HEROES[who]).toDataURL();

// ---- screens -------------------------------------------------------------
// Waiting also pauses the game while the menu is open.
const wait = ms => new Promise(r => setTimeout(r, ms));
async function sleep(ms) { await wait(ms); while (screenName !== 'game') await wait(100); }

function show(to) {
  screenName = document.body.dataset.screen = to;
  scrollTo(0, 0);
  if (to === 'menu') {
    const going = !!g && g.winner < 0;
    $('resume').hidden = !going;
    $('play').textContent = going ? 'New game' : 'Play';
    $('play').classList.toggle('main', !going);
  }
  if (to === 'settings') drawWho();
  if (to === 'game') draw();
}

const BEATS = [
  [3400, 'Deep in the mountain, a dragon sleeps on its gold.', () => ({ near: 0 })],
  [3600, 'Four treasure hunters want that gold.', k => ({ near: Math.min(1, k * 1.3) })],
  [2600, 'Shhh...', () => ({ near: 1 })],
  [2600, 'Uh oh.', () => ({ wake: true, alarm: true, hop: !calm.matches })],
  [3600, "Get to the gold first. Don't get caught!", () => ({ wake: true })],
];
let beat = 0, beatStart = 0;
function playIntro() { show('intro'); setBeat(0); }
function setBeat(to) {
  if (to >= BEATS.length) { store('dragon-intro', 'seen'); return show('menu'); }
  beat = to; beatStart = performance.now();
  $('caption').textContent = BEATS[beat][1];
}
$('intro').addEventListener('click', e => { if (e.target !== $('skip')) setBeat(beat + 1); });
$('skip').addEventListener('click', () => setBeat(BEATS.length));
$('replay').addEventListener('click', playIntro);
$('play').addEventListener('click', () => { start(); show('game'); });
$('resume').addEventListener('click', () => show('game'));
$('tomenu').addEventListener('click', () => show('menu'));
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => show(b.dataset.go)));

// ---- settings ------------------------------------------------------------
const OPTIONS = ['count', 'pace', 'fence'];
function drawWho() {
  const people = parseInt($('count').value, 10);
  $('who').innerHTML = NAMES.slice(0, people).map((n, i) => `<label><img src="${face(i)}" alt="">${n} ${Art.HEROES[i]} <select data-seat="${i}">${[['you', 'Person'], ['casual', 'Computer'], ['smart', 'Hard computer']].map(([v, t]) => `<option value="${v}" ${seats[i] === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`).join('');
}
function save() { store('dragon-settings', JSON.stringify({ seats, dice: $('dice').checked, ...Object.fromEntries(OPTIONS.map(k => [k, $(k).value])) })); }
function load() {
  try {
    const was = JSON.parse(store('dragon-settings'));
    if (!was) return;
    if (Array.isArray(was.seats) && was.seats.length === 4 && was.seats.every(s => ['you', 'casual', 'smart'].includes(s))) seats = was.seats;
    $('dice').checked = was.dice !== false;
    for (const k of OPTIONS) if ([...$(k).options].some(o => o.value === was[k])) $(k).value = was[k];
  } catch { /* start with the usual settings */ }
}
$('settings').addEventListener('change', e => {
  if (e.target.dataset.seat) { seats[+e.target.dataset.seat] = e.target.value; if (g && !busy) next(); }
  if (e.target.id === 'count') drawWho();
  save();
});

// ---- turns ---------------------------------------------------------------
function start() {
  gameId++;
  const [people, piecesEach = 1, sameCorner = 0] = $('count').value.split('x').map(Number);
  g = Game.newGame(people, {
    piecesEach,
    sameCorner: !!sameCorner,
    pace: +$('pace').value,
    goesHome: false,
    fence: $('fence').value,
    ...($('dice').checked ? {} : { playerRolls: [3], dragonRolls: [2] }),
  });
  hover = null; busy = false; message = '';
  actors = []; puffs = []; bang = 0; shown = null;
  log('');
  next();
}

function log(text) { $('log').textContent = text; }

function report(from) {
  for (const e of g.events.slice(from)) {
    if (e.type === 'kick') log(`${name(e.p)} landed on ${name(e.hit)}. Back to start!`);
    if (e.type === 'catch') log(`The dragon caught ${name(e.hit)}. Back to start!`);
    if (e.type === 'win') log(`${name(e.p)} got the gold!`);
  }
}

// Shows a piece walking. The rules make the real move afterward.
async function walk(p, to) {
  const id = gameId, me = g.players[p], from = me.cell;
  for (const cell of Game.walkPath(g, p, to)) { me.cell = cell; draw(); await sleep(STEP); if (id !== gameId) return false; }
  me.cell = from;
  return true;
}

// Runs computer and dragon turns until it's a person's turn.
async function next() {
  const id = gameId;
  while (g.winner < 0) {
    const p = Game.current(g);
    if (p !== 'dragon' && seats[g.owner[p]] === 'you') break;
    busy = true; draw();
    await sleep(THINK);
    if (id !== gameId) return;
    const from = g.events.length;
    if (p === 'dragon') {
      for (const _ of Game.dragonWalk(g)) { draw(); await sleep(STEP); if (id !== gameId) return; }
    } else {
      const action = Bots.choose(g, seats[g.owner[p]]);
      if (action.type === 'move' && !await walk(p, action.to)) return;
      Game.play(g, action);
    }
    report(from);
  }
  busy = false; mode = 'move'; pick = -1; wide = false; hover = null;
  draw();
}

async function act(action) {
  const p = Game.current(g), from = g.events.length;
  if (action.type === 'move') {
    if (!Game.moveTargets(g, p).includes(action.to)) { message = "You can't move there."; return draw(); }
    if (touch()) log('');
    hover = null; message = ''; busy = true;
    if (!await walk(p, action.to)) return;
  }
  message = Game.play(g, action);
  if (message) return draw();
  if (touch() && action.type === 'wall') log('');
  hover = null;
  report(from);
  next();
}

// ---- what to draw ---------------------------------------------------------
// The whole board, or on a phone about to move, the 9x9 squares around your piece.
function setView(p, can) {
  const across = touch() && can && mode === 'move' && !wide ? 9 : g.n;
  const from = v => Math.max(0, Math.min(g.n - across, v - 4)) * PITCH;
  const cell = can ? g.players[p].cell : 0;
  view = { x: from(cell % g.n), y: from(Math.floor(cell / g.n)), w: across * PITCH + GAP };
}

function drawControls(p, can) {
  $('controls').className = g.winner >= 0 ? 'over' : can ? '' : 'off';
  board.classList.toggle('wall', can && mode === 'wall');
  $('move').setAttribute('aria-pressed', mode === 'move');
  $('wall').setAttribute('aria-pressed', mode === 'wall');
  $('aux').textContent = mode === 'wall' ? 'Turn wall' : wide ? 'Zoom in' : 'Whole board';
  $('ok').disabled = !can || (mode === 'wall' ? !hover || !!hover.bad || hover.same : pick < 0);
  if (!can) return $('log').textContent;
  if (message) return message;
  if (mode === 'wall') return hover.bad || (hover.same ? 'Drag your wall to a new spot.' : 'Drag your wall, then confirm.');
  const hit = g.players.findIndex((q, i) => i !== p && q.cell === pick);
  if (hit >= 0) return `Land on ${name(hit)} and send them to start?`;
  return pick >= 0 ? 'Move here?' : `${$('log').textContent} Tap a dot to move.`.trim();
}

// Where every piece is on screen. One step slides, a longer jump is a puff of smoke.
let actors = [], puffs = [], bang = 0, scene = null, shown = null, lastPaint = 0;
function place(key, cell) {
  const now = performance.now(), a = actors[key], [x, y] = art(cell);
  if (!a) { actors[key] = { cell, x, y, fromX: x, fromY: y, t: 0 }; return; }
  if (a.cell === cell) return;
  const near = Math.abs(a.cell % g.n - cell % g.n) + Math.abs(Math.floor(a.cell / g.n) - Math.floor(cell / g.n)) === 1;
  if (!near) puffs.push({ x: a.x + 8, y: a.y + 6, t: now }, { x: x + 8, y: y + 6, t: now });
  Object.assign(a, { cell, fromX: near ? a.x : x, fromY: near ? a.y : y, x, y, t: near && !calm.matches ? now : 0 });
}

// Call this whenever the game changes. It updates the words and buttons, and paint() does the pictures.
function draw() {
  if (!g) return;
  const p = Game.current(g), can = yours();
  setView(p, can);
  const awake = g.target >= 0 || g.lastSeen >= 0;
  if (g.target >= 0 && scene && scene.id === gameId && !scene.spotted) bang = performance.now() + 1000;
  g.players.forEach((q, i) => place(i, q.cell));
  place('dragon', g.dragon);
  scene = {
    id: gameId, p, can, spotted: g.target >= 0, watched: new Set(Game.sight(g)),
    targets: can && (!touch() || mode === 'move') ? Game.moveTargets(g, p) : [],
    asleep: g.winner < 0 && (!awake || (p === 'dragon' && !g.roll)),
    path: g.winner < 0 && awake ? Game.dragonPath(g) : [],
  };
  lastPaint = 0;

  $('round').textContent = `Round ${g.round + 1}`;
  $('turn').textContent = g.winner >= 0 ? `${NAMES[g.owner[g.winner]]} wins!` : p === 'dragon' ? "Dragon's turn" : `${name(p)}'s turn`;
  $('roll').innerHTML = g.winner >= 0 ? '' : p === 'dragon' && !g.roll ? 'Dozed off <b>Zzz</b>' : `Rolled <b>${g.roll}</b>`;
  const say = drawControls(p, can);
  $('hint').textContent = touch() ? say : message || (can && hover && hover.bad) || (can ? 'Click a dot to move, or a gap for your wall.' : g.winner >= 0 ? 'Good game!' : 'Watch out...');
  $('new').hidden = g.winner < 0;
  $('seats').innerHTML = g.players.map((q, i) => `<div class="seat ${i === p && g.winner < 0 ? 'on' : ''}"><img src="${face(g.owner[i])}" alt=""><span>${two() ? '' : tag(i) + ' '}${name(i)}</span></div>`).join('');
}

function wallBox(w) {
  const len = CELL * 2 + GAP, b = w.o === 'h' ? [px(w.c), px(w.r) + CELL, len, GAP] : [px(w.c) + CELL, px(w.r), GAP, len];
  return b.map(v => v / UNIT);
}

function paint(now) {
  const t = pen, n = g.n, { p, can } = scene;
  // Glide between the whole board and the close-up.
  if (!shown || calm.matches) shown = { ...view };
  for (const k of ['x', 'y', 'w']) shown[k] = Math.abs(view[k] - shown[k]) < 1 ? view[k] : shown[k] + (view[k] - shown[k]) * .25;
  // Draw a little bigger than the screen needs so every art pixel stays square.
  const want = view.w / UNIT * Math.max(2, Math.min(8, Math.ceil(board.clientWidth * devicePixelRatio / (view.w / UNIT))));
  if (board.width !== want) board.width = board.height = want;
  const k = board.width / (shown.w / UNIT);
  t.setTransform(k, 0, 0, k, -shown.x / UNIT * k, -shown.y / UNIT * k);
  t.imageSmoothingEnabled = false;
  Art.box(t, 0, 0, n * 20 + 4, n * 20 + 4, '#3f8a3a');

  for (let i = 0; i < n * n; i++) {
    const [x, y] = art(i), start = g.starts.indexOf(i);
    Art.ground(t, !Game.inLair(g, i) ? 'grass' : scene.watched.has(i) || i === g.dragon ? 'seen' : 'stone', x, y, i * 13 + (i >> 3));
    if (start >= 0) Art.home(t, g.owner[start], tag(start), x, y);
    if (i === g.center) { Art.box(t, x, y, 16, 16, Art.INK); Art.box(t, x + 1, y + 1, 14, 14, '#fff3b0'); Art.put(t, 'gold', x, y); }
  }
  for (const cell of scene.path) { const [x, y] = art(cell); Art.box(t, x + 5, y + 5, 6, 6, Art.INK); Art.box(t, x + 6, y + 6, 4, 4, '#ff5a6e'); }
  for (const w of g.walls) if (w.owner < 0) Art.rock(t, ...wallBox(w));
  g.walls.forEach((w, i) => {
    if (w.owner < 0) return;
    t.globalAlpha = can && hover && !hover.same && i === myWall() ? .35 : 1;
    Art.wall(t, g.owner[w.owner], tag(w.owner), ...wallBox(w));
    t.globalAlpha = 1;
  });
  for (const cell of scene.targets) if (!g.players.some(q => q.cell === cell)) { const [x, y] = art(cell); Art.dot(t, x + 8, y + 8); }
  if (can && mode === 'move' && pick >= 0) {
    const [x, y] = art(pick);
    if (!g.players.some(q => q.cell === pick)) { t.globalAlpha = .6; Art.put(t, Art.HEROES[g.owner[p]], x, y - 4); t.globalAlpha = 1; }
    Art.corners(t, x, y, 16, 2, '#fff');
  }

  // Pieces, back row first, with the fence in between.
  const things = [];
  let moving = false;
  const spot = a => {
    const k = a.t ? Math.min(1, (now - a.t) / (STEP * .95)) : 1;
    if (k < 1) moving = true;
    return [a.fromX + (a.x - a.fromX) * k, a.fromY + (a.y - a.fromY) * k, k < 1 ? 1 + Math.floor(k * 2) : 0];
  };
  g.players.forEach((q, i) => {
    const [x, y, foot] = spot(actors[i]), mine = i === p && g.winner < 0;
    const hop = g.winner === i && !calm.matches ? Math.round(Math.abs(Math.sin(now / 160)) * 5) : foot ? 1 : mine && Math.floor(now / 450) % 2 ? 1 : 0;
    things.push([y, () => {
      if (mine) Art.corners(t, x, y, 16, Math.floor(now / 450) % 2, '#ffd83d');
      Art.put(t, Art.HEROES[g.owner[i]], x, y - 4 - hop, foot);
      Art.badge(t, tag(i), x + 14, y + 13);
    }]);
  });
  const [dx, dy, foot] = spot(actors.dragon);
  things.push([dy, () => {
    Art.put(t, scene.asleep ? 'asleep' : 'dragon', dx - 4, dy - 5 - (foot ? 1 : 0), foot);
    if (scene.asleep) Art.snore(t, dx + 16, dy - 2, now);
    if (now < bang) Art.bubble(t, '!', dx + 8, dy - 12);
  }]);
  for (let i = 0; i < n * n; i++) {
    const [x, y] = art(i);
    if (g.fence[i] & 4) things.push([y + 8, () => Art.fence(t, x, y + 16, 16, 4)]);
    if (g.fence[i] & 2) things.push([y + 8, () => Art.fence(t, x + 16, y, 4, 16)]);
  }
  things.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());

  if (can && hover) hover.bad ? Art.noWall(t, ...wallBox(hover)) : Art.wall(t, g.owner[p], tag(p), ...wallBox(hover));
  puffs = puffs.filter(f => now - f.t < 500);
  for (const f of puffs) Art.puff(t, f.x, f.y, (now - f.t) / 500);
  return moving || puffs.length > 0 || shown.w !== view.w || shown.x !== view.x || shown.y !== view.y;
}

function film(now) {
  const c = document.querySelector(`#${screenName} .film`), t = c.getContext('2d');
  t.setTransform(4, 0, 0, 4, 0, 0);
  t.imageSmoothingEnabled = false;
  if (screenName === 'menu') return Art.lair(t, calm.matches ? 0 : now, { wake: true });
  const k = (now - beatStart) / BEATS[beat][0];
  Art.lair(t, calm.matches ? 0 : now, BEATS[beat][2](Math.min(1, k)));
  if (k >= 1) setBeat(beat + 1);
}

// Runs every frame, but only redraws often while something is moving.
let lively = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!lively && now - lastPaint < 100) return;
  if (screenName === 'game' && scene) { lastPaint = now; lively = paint(now); }
  else if (screenName === 'menu' || screenName === 'intro') { lastPaint = now; lively = false; film(now); }
}

// ---- touch ---------------------------------------------------------------
function boardPoint(e, lift = 0) {
  const box = board.getBoundingClientRect(), k = view.w / box.width;
  return [view.x + (e.clientX - box.left) * k, view.y + (e.clientY - lift - box.top) * k];
}
// Try your wall at the crossing (r, c). Both directions share the same middle point.
function tryWall(r, c, o) {
  const at = v => Math.max(0, Math.min(g.n - 2, v)), old = g.walls[myWall()];
  r = at(r); c = at(c);
  if (hover && hover.r === r && hover.c === c && hover.o === o) return;
  const same = !!old && old.r === r && old.c === c && old.o === o;
  message = '';
  hover = { r, c, o, same, bad: same ? '' : Game.wallProblem(g, Game.current(g), r, c, o, myWall()) };
  draw();
}
function dragWall(e, lift) {
  const [x, y] = boardPoint(e, lift), at = v => Math.round((v - GAP * 1.5 - CELL) / PITCH);
  tryWall(at(y), at(x), hover.o);
}
let down = null;
board.addEventListener('pointerdown', e => {
  if (!touch() || !yours() || !e.isPrimary) return;
  down = { x: e.clientX, y: e.clientY, moved: false };
  if (mode === 'wall') board.setPointerCapture(e.pointerId);
});
board.addEventListener('pointermove', e => {
  if (!down || !e.isPrimary) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down.moved = true;
  if (down.moved && mode === 'wall' && yours()) dragWall(e, 50); // sits above your thumb so you can see it
});
board.addEventListener('pointerup', e => {
  if (!down || !e.isPrimary) return;
  const tap = !down.moved;
  down = null;
  if (!tap || !yours()) return;
  if (mode === 'wall') return dragWall(e, 0);
  const [x, y] = boardPoint(e), far = c => Math.hypot(mid(c)[0] - x, mid(c)[1] - y);
  const best = Game.moveTargets(g, Game.current(g)).sort((a, b) => far(a) - far(b))[0];
  pick = best !== undefined && far(best) < PITCH * 1.2 ? best : -1;
  message = '';
  draw();
});
board.addEventListener('pointercancel', () => { down = null; });
function setMode(to) {
  if (!yours() || mode === to) return;
  mode = to; pick = -1; hover = null; message = '';
  if (to === 'move') return draw();
  const old = g.walls[myWall()], me = g.players[Game.current(g)].cell;
  if (old) return tryWall(old.r, old.c, old.o);
  tryWall(Math.floor(me / g.n), me % g.n, 'h'); // starts next to your piece
}
$('move').addEventListener('click', () => setMode('move'));
$('wall').addEventListener('click', () => setMode('wall'));
$('aux').addEventListener('click', () => {
  if (!yours()) return;
  if (mode === 'wall') return tryWall(hover.r, hover.c, hover.o === 'h' ? 'v' : 'h');
  wide = !wide; draw();
});
$('ok').addEventListener('click', () => {
  if (yours()) act(mode === 'wall' ? { type: 'wall', r: hover.r, c: hover.c, o: hover.o, from: myWall() } : { type: 'move', to: pick });
});
$('new').addEventListener('click', start);
function fitScreen() {
  document.body.classList.toggle('touch', touch());
  if (g) { mode = 'move'; pick = -1; hover = null; draw(); }
}
small.addEventListener('change', fitScreen);

// ---- mouse ---------------------------------------------------------------
// What is under the pointer: a square, or the nearest wall spot in a gap.
function under(e) {
  const [bx, by] = boardPoint(e), x = bx - GAP, y = by - GAP;
  const c = Math.floor(x / PITCH), r = Math.floor(y / PITCH), fx = x - c * PITCH, fy = y - r * PITCH;
  if (x < 0 || y < 0 || r >= g.n || c >= g.n) return null;
  const clamp = v => Math.max(0, Math.min(g.n - 2, v));
  if (fy > CELL && r < g.n - 1 && fx <= CELL) return { wall: { r, c: clamp(fx < CELL / 2 ? c - 1 : c), o: 'h' } };
  if (fx > CELL && c < g.n - 1 && fy <= CELL) return { wall: { r: clamp(fy < CELL / 2 ? r - 1 : r), c, o: 'v' } };
  if (fx <= CELL && fy <= CELL) return { cell: r * g.n + c };
  return null;
}
board.addEventListener('pointermove', e => {
  if (touch() || !yours()) return;
  const u = under(e), w = u && u.wall ? u.wall : null;
  const same = w && hover && w.r === hover.r && w.c === hover.c && w.o === hover.o;
  if (same || (!w && !hover)) return;
  message = '';
  hover = w && { ...w, bad: Game.wallProblem(g, Game.current(g), w.r, w.c, w.o, myWall()) };
  draw();
});
board.addEventListener('pointerleave', () => { if (!touch() && hover) { hover = null; draw(); } });
board.addEventListener('click', e => {
  if (touch() || !yours()) return;
  const u = under(e);
  if (!u) return;
  act(u.wall ? { type: 'wall', ...u.wall, from: myWall() } : { type: 'move', to: u.cell });
});

// ---- first load ----------------------------------------------------------
function key(label, f) {
  const row = Object.assign(document.createElement('div'), { className: 'key' }), c = Object.assign(document.createElement('canvas'), { width: 96, height: 96 }), t = c.getContext('2d');
  t.setTransform(4, 0, 0, 4, 0, 0); t.imageSmoothingEnabled = false;
  Art.box(t, 0, 0, 24, 24, '#b9e788'); f(t);
  row.append(c, label);
  $('keys').append(row);
}
key('The dragon sees here', t => { Art.box(t, 0, 0, 24, 24, '#5a5374'); Art.ground(t, 'seen', 4, 4, 4); });
key("It can't see here", t => { Art.box(t, 0, 0, 24, 24, '#c9c0ae'); Art.ground(t, 'stone', 4, 4, 4); });
key('You can move here', t => Art.dot(t, 12, 12));
key("A wall can't go here", t => Art.noWall(t, 2, 10, 20, 4));
key('It just saw someone', t => Art.bubble(t, '!', 12, 11));
load();
fitScreen();
requestAnimationFrame(frame);
if (store('dragon-intro') === 'seen') show('menu'); else playIntro();
if (document.fonts) document.fonts.load('16px "Jersey 15"').catch(() => {}).then(() => { lastPaint = 0; });
