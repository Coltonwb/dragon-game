// Computer players. Used for test games and to fill empty seats.
(function (root) {
  'use strict';
  const G = typeof module !== 'undefined' ? require('./game.js') : root.Game;

  const mean = die => die.reduce((a, b) => a + b, 0) / die.length;
  const chance = (die, need) => die.filter(x => x >= need).length / die.length;

  // How good the board looks for player p, just after p's turn.
  function score(g, p) {
    const count = g.players.length, die = g.cfg.playerRolls, pace = mean(die);
    const toCenter = G.distances(g, g.center);
    const turns = i => toCenter[g.players[i].cell] / pace;

    let rival = Infinity, others = 0;
    const mine = i => g.owner[i] === g.owner[p], foes = g.players.filter((_, i) => !mine(i)).length;
    let s = -2 * turns(p);
    for (let i = 0; i < count; i++) {
      if (!mine(i)) { rival = Math.min(rival, turns(i)); others += turns(i); }
      else if (i !== p) s -= turns(i); // my other piece
    }
    s += 0.9 * rival + 0.5 * others / foes;

    // Dragon: who can it see, and how close are they?
    const { who, steps } = G.nearestSeen(g);
    const progress = i => (toCenter[g.starts[i]] - toCenter[g.players[i].cell]) / pace;
    const left = count - 1 - g.turnInRound; // players still to act before the dragon
    const reach = chance(g.cfg.dragonRolls, steps);
    if (reach > 0) {
      const sure = reach / (1 + 0.35 * left);
      for (const i of who) {
        const odds = sure / who.length;
        if (i === p) s -= odds * (2 + 2 * Math.max(0, progress(i)));
        else if (mine(i)) s -= odds * (0.5 + Math.max(0, progress(i))); // baiting with my other piece costs less
        else s += odds * (0.5 + Math.max(0, progress(i))) / foes * 1.5;
      }
    }

    // Someone close enough to land on me next?
    if (g.players[p].cell !== g.starts[p]) {
      const fromMe = G.distances(g, g.players[p].cell);
      for (let i = 0; i < count; i++) if (!mine(i) && fromMe[g.players[i].cell] >= 0) {
        s -= 0.6 * chance(die, fromMe[g.players[i].cell]) * (1 + Math.max(0, progress(p)));
      }
    }
    // A clear run at an empty center is a near win. So is a rival's.
    if (g.dragon !== g.center) {
      s += 3 * chance(die, toCenter[g.players[p].cell]);
      for (let i = 0; i < count; i++) if (i !== p) s += (mine(i) ? 3 : -8) * chance(die, toCenter[g.players[i].cell]);
    }
    return s + 0.1 * g.players[p].wallsLeft;
  }

  // Wall spots near anyone's route or the dragon's path. Checking every spot is slow.
  function wallSpots(g) {
    const cells = new Set(G.dragonPath(g).slice(0, 8));
    cells.add(g.dragon);
    const toCenter = G.distances(g, g.center);
    for (const q of g.players) {
      let cell = q.cell;
      for (let k = 0; k < 6 && cell !== g.center; k++) {
        cells.add(cell);
        for (let d = 0; d < 4; d++) {
          const next = G.step(g, cell, d);
          if (next >= 0 && toCenter[next] === toCenter[cell] - 1) { cell = next; break; }
        }
      }
    }
    const spots = new Map();
    for (const cell of cells) {
      const r = Math.floor(cell / g.n), c = cell % g.n;
      for (const rr of [r - 1, r]) for (const cc of [c - 1, c]) for (const o of ['h', 'v']) spots.set(rr + ',' + cc + o, { r: rr, c: cc, o });
    }
    return [...spots.values()];
  }

  function tryAction(g, p, a) {
    const me = g.players[p], cell = me.cell, left = me.wallsLeft, walls = g.walls;
    let hit = -1, hitCell;
    if (a.type === 'move') {
      if (a.to === g.center) return 1000;
      hit = g.players.findIndex((q, i) => i !== p && q.cell === a.to);
      me.cell = a.to;
      if (hit >= 0) { hitCell = g.players[hit].cell; g.players[hit].cell = g.starts[hit]; }
    } else if (a.type === 'wall') {
      g.walls = walls.filter((_, i) => i !== a.from).concat({ r: a.r, c: a.c, o: a.o, owner: p });
      if (a.from < 0) me.wallsLeft--;
      G.rebuild(g);
    }
    const s = score(g, p);
    me.cell = cell; me.wallsLeft = left;
    if (hit >= 0) g.players[hit].cell = hitCell;
    if (a.type === 'wall') { g.walls = walls; G.rebuild(g); }
    return s;
  }

  function pick(g, actions, p, noise) {
    let best = null, top = -Infinity;
    for (const a of actions) {
      const s = tryAction(g, p, a) + g.random() * noise;
      if (s > top) { top = s; best = a; }
    }
    return best;
  }

  // kind: 'smart' uses everything. 'casual' does too, but makes plenty of mistakes.
  // 'racer' only walks to the center. 'random' does anything.
  function choose(g, kind) {
    const p = G.current(g);
    const moves = G.moveTargets(g, p).map(to => ({ type: 'move', to }));
    if (kind === 'racer') {
      const d = G.distances(g, g.center);
      moves.sort((a, b) => d[a.to] - d[b.to] || g.random() - 0.5);
      return moves[0] || { type: 'pass' };
    }
    const sources = g.players[p].wallsLeft > 0 ? [-1] : [];
    g.walls.forEach((w, i) => { if (w.owner === p) sources.push(i); });
    const walls = [];
    for (const from of sources) for (const s of wallSpots(g)) {
      if (G.wallFits(g, s.r, s.c, s.o, from)) walls.push({ type: 'wall', from, ...s });
    }
    if (kind === 'random') {
      const pool = g.random() < 0.7 && moves.length ? moves : walls;
      for (let k = 0; k < 10 && pool.length; k++) {
        const a = pool[Math.floor(g.random() * pool.length)];
        if (a.type === 'move' || !G.wallProblem(g, p, a.r, a.c, a.o, a.from)) return a;
      }
      return { type: 'pass' };
    }
    // Casual players look at only a handful of wall ideas and misjudge what they see.
    // 'kid' is a guess at an 8-10 year old: mostly heads for the treasure, bigger misreads.
    const { ideas: count, noise } = { smart: { ideas: Infinity, noise: 0.3 }, casual: { ideas: 12, noise: 2.5 }, kid: { ideas: 2, noise: 4 } }[kind];
    const ideas = walls.filter(() => g.random() < count / walls.length);
    const all = moves.concat(ideas);
    while (all.length) {
      const a = pick(g, all, p, noise);
      if (a.type === 'move' || !G.wallProblem(g, p, a.r, a.c, a.o, a.from)) return a;
      all.splice(all.indexOf(a), 1); // sealed something off or not allowed, try the next best
    }
    return { type: 'pass' };
  }

  const api = { choose };
  if (typeof module !== 'undefined') module.exports = api; else root.Bots = api;
})(this);
