// Rules only: no drawing, no page code. Works in the browser and in Node.
(function (root) {
  'use strict';

  const DEFAULTS = {
    size: 13,            // board is size x size, must be odd
    lairReach: 4,        // lair walls sit this many squares out from the center
    fence: 'small',      // low fence around the treasure, open left and right: 'none', 'small' (1x1), 'big' (3x3, one door per side), 'rails' (3x3, top and bottom only)
    pace: 0,             // with nobody to chase, the dragon paces within this many squares of the center (0 = it doesn't)
    leavesLair: false,   // false = the dragon stays inside the lair and ignores anyone outside it
    goesHome: false,     // with pace 0: true = walks back to the treasure, false = sits wherever it stopped
    // Each list is a die: one entry is picked at random every turn. [2] always gives 2.
    playerRolls: [1, 2, 3, 4], // the top roll must stay under lairReach + 1, or someone can sprint from outside the lair to the treasure
    dragonRolls: [0, 1, 2, 3, 4], // the dragon's own die. 0 = stays asleep
    sameCorner: false,   // with two pieces each: true = one starts in the corner, the other two squares over. Both are the same walk from the treasure
    piecesEach: 1,       // 2 = two people play two pieces each, in opposite corners. Every piece has its own turn, roll, and wall
    wallsEach: 1,        // you can keep moving yours, so one goes a long way
  };

  // Directions: up, right, down, left. Bit d of blocked[cell] = wall on that side.
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];

  function seededRandom(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Permanent walls around the center, built from the corners in. The opening is in
  // the middle of each side, so none face a player's corner.
  function lairWalls(n, reach) {
    const m = (n - 1) / 2, out = [];
    for (const side of [m - reach - 1, m + reach]) for (let i = 0; i < reach; i += 2) {
      const k = Math.min(i, reach - 2); // odd lengths: the last wall overlaps the one before
      for (const along of [m - reach + k, m + reach - 1 - k]) {
        out.push({ r: side, c: along, o: 'h', owner: -1 }, { r: along, c: side, o: 'v', owner: -1 });
      }
    }
    return out;
  }

  // Same bits as walls, but only for walking. The dragon can see over a fence.
  function fenceEdges(n, kind) {
    const f = new Uint8Array(n * n), m = (n - 1) / 2, k = kind === 'small' ? 0 : 1;
    if (kind === 'none') return f;
    for (let i = -k; i <= k; i++) {
      f[(m - k) * n + m + i] |= 1; f[(m - k - 1) * n + m + i] |= 4;
      f[(m + k) * n + m + i] |= 4; f[(m + k + 1) * n + m + i] |= 1;
      if (kind === 'big' && i !== 0) {
        f[(m + i) * n + m - k] |= 8; f[(m + i) * n + m - k - 1] |= 2;
        f[(m + i) * n + m + k] |= 2; f[(m + i) * n + m + k + 1] |= 8;
      }
    }
    return f;
  }

  function newGame(playerCount, options, random) {
    if (playerCount !== 2 && playerCount !== 4) throw new Error('2 or 4 players only');
    const cfg = Object.assign({}, DEFAULTS, options);
    const n = cfg.size, last = n - 1;
    if (cfg.piecesEach === 2 && playerCount !== 2) throw new Error('Two pieces each is only for 2 players');
    const corners = playerCount * cfg.piecesEach === 2
      ? [0, n * n - 1]
      : cfg.piecesEach === 2 && cfg.sameCorner ? [0, n * n - 1, n * n - 3, 2]
      : cfg.piecesEach === 2 ? [0, last, n * last, n * n - 1] // turns go first, second, second, first, so going first is less of an edge
      : [0, last, n * n - 1, n * last]; // clockwise
    const g = {
      cfg, n,
      center: (n * n - 1) / 2,
      starts: corners,
      owner: cfg.piecesEach === 2 ? [0, 1, 1, 0] : corners.map((_, i) => i), // who plays each piece
      players: corners.map(cell => ({ cell, wallsLeft: cfg.wallsEach })),
      walls: lairWalls(n, cfg.lairReach),
      blocked: new Uint8Array(n * n),
      fence: fenceEdges(n, cfg.fence),
      dragon: (n * n - 1) / 2,
      target: -1,    // player the dragon sees and is chasing
      tied: '',
      lastSeen: -1,  // where it last saw someone
      roam: -1,      // where it is wandering to
      round: 0,
      turnInRound: 0,
      winner: -1,
      roll: 0,
      random: random || Math.random,
      events: [],
    };
    rebuild(g);
    rollDie(g);
    return g;
  }

  // Sets how far whoever is up can move.
  function rollDie(g) {
    const p = current(g), die = p === 'dragon' ? g.cfg.dragonRolls : g.cfg.playerRolls;
    g.roll = die[Math.floor(g.random() * die.length)];
  }

  // Whose turn: player index, or 'dragon'.
  function current(g) {
    return g.turnInRound === g.players.length ? 'dragon' : g.turnInRound;
  }

  // ---- walls -------------------------------------------------------------
  // A wall is {r, c, o, owner}. o 'h' lies under cells (r,c) and (r,c+1).
  // o 'v' lies right of cells (r,c) and (r+1,c).
  function rebuild(g) {
    const n = g.n, b = g.blocked;
    b.fill(0);
    for (const w of g.walls) {
      const i = w.r * n + w.c;
      if (w.o === 'h') { b[i] |= 4; b[i + 1] |= 4; b[i + n] |= 1; b[i + n + 1] |= 1; }
      else { b[i] |= 2; b[i + n] |= 2; b[i + 1] |= 8; b[i + n + 1] |= 8; }
    }
  }

  // Would this wall touch a side of the treasure square? Those stay open.
  function blocksTreasure(g, r, c, o) {
    const m = (g.n - 1) / 2, [side, along] = o === 'h' ? [r, c] : [c, r];
    return (side === m || side === m - 1) && (along === m || along === m - 1);
  }

  function wallFits(g, r, c, o, ignore) {
    if (r < 0 || c < 0 || r > g.n - 2 || c > g.n - 2) return false;
    if (blocksTreasure(g, r, c, o)) return false;
    // Can't cover or cross a fence.
    const i0 = r * g.n + c, f = g.fence;
    const under = [f[i0] & 4, f[i0 + 1] & 4], beside = [f[i0] & 2, f[i0 + g.n] & 2];
    const [along, across] = o === 'h' ? [under, beside] : [beside, under];
    if (along[0] || along[1] || (across[0] && across[1])) return false;
    for (let i = 0; i < g.walls.length; i++) {
      if (i === ignore) continue;
      const w = g.walls[i];
      if (w.r === r && w.c === c) return false; // same spot or crossing
      if (w.o === o) {
        if (o === 'h' && w.r === r && Math.abs(w.c - c) === 1) return false;
        if (o === 'v' && w.c === c && Math.abs(w.r - r) === 1) return false;
      }
    }
    return true;
  }

  function inLair(g, cell) {
    const m = (g.n - 1) / 2, k = g.cfg.lairReach;
    return Math.abs(Math.floor(cell / g.n) - m) <= k && Math.abs(cell % g.n - m) <= k;
  }
  const dragonCanGo = (g, cell) => g.cfg.leavesLair || inLair(g, cell);

  // Walking distance from a cell to every cell. Start squares are never walked through.
  // allowed: optional limit on which cells can be used. -1 = can't get there.
  function distances(g, from, allowed) {
    const n = g.n, dist = new Int16Array(n * n).fill(-1), queue = [from];
    dist[from] = 0;
    for (let q = 0; q < queue.length; q++) {
      const cell = queue[q];
      if (cell !== from && g.starts.includes(cell)) continue; // reached, but a dead end
      for (let d = 0; d < 4; d++) {
        const next = step(g, cell, d);
        if (next < 0 || dist[next] >= 0 || (allowed && !allowed(g, next))) continue;
        dist[next] = dist[cell] + 1;
        queue.push(next);
      }
    }
    return dist;
  }

  function step(g, cell, d) {
    if ((g.blocked[cell] | g.fence[cell]) & (1 << d)) return -1;
    const r = Math.floor(cell / g.n) + DR[d], c = cell % g.n + DC[d];
    if (r < 0 || c < 0 || r >= g.n || c >= g.n) return -1;
    return r * g.n + c;
  }

  function allReachable(g) {
    const dist = distances(g, g.center);
    for (let i = 0; i < dist.length; i++) if (dist[i] < 0) return false;
    return true;
  }

  // from: index of a placed wall being moved, or -1 for a new one.
  function wallProblem(g, p, r, c, o, from) {
    const me = g.players[p];
    if (from < 0) {
      if (me.wallsLeft < 1) return 'No walls left. Move one you placed.';
    } else {
      const old = g.walls[from];
      if (!old || old.owner !== p) return 'That is not your wall.';
      if (old.r === r && old.c === c && old.o === o) return 'That wall is already there.';
    }
    if (blocksTreasure(g, r, c, o)) return "Walls can't block the treasure.";
    if (!wallFits(g, r, c, o, from)) return 'Walls can\'t overlap, cross, or leave the board.';
    const saved = g.walls;
    g.walls = saved.filter((_, i) => i !== from).concat({ r, c, o, owner: p });
    rebuild(g);
    const ok = allReachable(g);
    g.walls = saved;
    rebuild(g);
    return ok ? '' : "Walls can't seal off part of the board.";
  }

  // ---- moving ------------------------------------------------------------
  // Cells a player can end on. You can't pass through players or the dragon.
  function moveTargets(g, p, reach = g.roll) {
    const from = g.players[p].cell, seen = new Set([from]), out = [];
    let edge = [from];
    for (let s = 0; s < reach; s++) {
      const nextEdge = [];
      for (const cell of edge) for (let d = 0; d < 4; d++) {
        const next = step(g, cell, d);
        if (next < 0 || seen.has(next) || next === g.dragon) continue;
        const start = g.starts.indexOf(next);
        if (start >= 0 && start !== p) continue; // other people's start squares are off limits
        seen.add(next);
        out.push(next);
        if (!g.players.some((q, i) => i !== p && q.cell === next)) nextEdge.push(next);
      }
      edge = nextEdge;
    }
    return out;
  }

  // The squares a player walks through to get to one of its move targets, for drawing.
  function walkPath(g, p, to) {
    const from = g.players[p].cell, came = new Map([[from, -1]]), queue = [from], path = [];
    const open = moveTargets(g, p);
    for (const cell of queue) {
      if (cell !== from && g.players.some((q, i) => i !== p && q.cell === cell)) continue; // can't pass through
      for (let d = 0; d < 4; d++) {
        const next = step(g, cell, d);
        if (open.includes(next) && !came.has(next)) { came.set(next, cell); queue.push(next); }
      }
    }
    for (let cell = to; cell !== from; cell = came.get(cell)) path.unshift(cell);
    return path;
  }

  function sendHome(g, p) { g.players[p].cell = g.starts[p]; }

  // ---- turns -------------------------------------------------------------
  // action: {type:'move', to} | {type:'wall', r, c, o, from} | {type:'pass'}
  // Returns '' if it worked, or the reason it didn't.
  function play(g, action) {
    const p = current(g);
    if (g.winner >= 0) return 'The game is over.';
    if (p === 'dragon') return "It's the dragon's turn.";
    const me = g.players[p];
    if (action.type === 'move') {
      if (!moveTargets(g, p).includes(action.to)) return "You can't move there.";
      const hit = g.players.findIndex((q, i) => i !== p && q.cell === action.to);
      me.cell = action.to;
      g.events.push({ type: 'move', p });
      if (hit >= 0) { sendHome(g, hit); g.events.push({ type: 'kick', p, hit }); }
      if (me.cell === g.center) { g.winner = p; g.events.push({ type: 'win', p }); return ''; }
    } else if (action.type === 'wall') {
      const from = action.from === undefined ? -1 : action.from;
      const problem = wallProblem(g, p, action.r, action.c, action.o, from);
      if (problem) return problem;
      if (from < 0) me.wallsLeft--; else g.walls.splice(from, 1);
      g.walls.push({ r: action.r, c: action.c, o: action.o, owner: p });
      rebuild(g);
      g.events.push({ type: from < 0 ? 'wall' : 'rewall', p });
    } else {
      g.events.push({ type: 'pass', p });
    }
    g.turnInRound++;
    look(g);
    rollDie(g);
    return '';
  }

  // The dragon sees any square with no wall on the straight line between them, in every
  // direction. Touching the end of a wall counts as blocked. Fences and players don't block.
  function canSee(g, cell) {
    if (g.starts.includes(cell) || !dragonCanGo(g, cell)) return false; // start squares are safe
    const n = g.n, y0 = Math.floor(g.dragon / n), x0 = g.dragon % n;
    const dy = Math.floor(cell / n) - y0, dx = cell % n - x0, tiny = 1e-9;
    return !g.walls.some(w => {
      // A wall is a line of length 2 on the edge between squares.
      const [line, from, a0, da, b0, db] = w.o === 'h'
        ? [w.r + 0.5, w.c - 0.5, y0, dy, x0, dx] : [w.c + 0.5, w.r - 0.5, x0, dx, y0, dy];
      if (!da) return false;
      const t = (line - a0) / da;
      if (t < 0 || t > 1) return false;
      const hit = b0 + t * db;
      return hit >= from - tiny && hit <= from + 2 + tiny;
    });
  }

  // Every square it can see, for drawing.
  function sight(g) {
    const cells = [];
    for (let i = 0; i < g.n * g.n; i++) if (i !== g.dragon && canSee(g, i)) cells.push(i);
    return cells;
  }

  // The players it can see who are fewest steps away.
  function nearestSeen(g) {
    let seen = g.players.map((q, p) => p).filter(p => canSee(g, g.players[p].cell));
    if (!seen.length) return { who: [], steps: Infinity };
    const dist = distances(g, g.dragon, dragonCanGo);
    seen = seen.filter(p => dist[g.players[p].cell] >= 0);
    if (!seen.length) return { who: [], steps: Infinity };
    const steps = Math.min(...seen.map(p => dist[g.players[p].cell]));
    return { who: seen.filter(p => dist[g.players[p].cell] === steps), steps };
  }

  // Picks the closest player it can see. Ties are random, picked again when the tied group changes.
  function look(g) {
    const { who } = nearestSeen(g), key = who.join();
    if (key !== g.tied || !who.includes(g.target)) g.target = who.length ? who[Math.floor(g.random() * who.length)] : -1;
    g.tied = key;
    if (g.target >= 0) g.lastSeen = g.players[g.target].cell;
  }

  function dragonGoal(g) {
    if (g.target >= 0) return g.players[g.target].cell;
    if (g.lastSeen >= 0) return g.lastSeen;
    const { pace } = g.cfg, m = (g.n - 1) / 2, spot = () => m - pace + Math.floor(g.random() * (2 * pace + 1));
    if (!pace) return g.cfg.goesHome ? g.center : g.dragon;
    while (g.roam < 0 || g.roam === g.dragon || g.starts.includes(g.roam)) g.roam = spot() * g.n + spot();
    return g.roam;
  }

  // Cells from the dragon to its goal, not counting where it stands.
  function dragonPath(g) {
    const goal = dragonGoal(g), dist = distances(g, goal, dragonCanGo), path = [];
    if (dist[g.dragon] < 0) return path; // walled off
    let cell = g.dragon;
    while (cell !== goal) {
      for (let d = 0; d < 4; d++) {
        const next = step(g, cell, d);
        if (next >= 0 && dist[next] === dist[cell] - 1 && !g.starts.includes(next)) { cell = next; break; }
      }
      path.push(cell);
    }
    return path;
  }

  // One step at a time, so it can spot someone along the way and so the page can animate it.
  function* dragonWalk(g) {
    if (current(g) !== 'dragon' || g.winner >= 0) return;
    for (let left = g.roll; left > 0; left--) {
      const next = dragonPath(g)[0];
      if (next === undefined) break;
      g.dragon = next;
      yield next;
      const hit = g.players.findIndex(q => q.cell === next);
      if (hit >= 0) {
        g.events.push({ type: 'catch', hit });
        sendHome(g, hit);
        g.lastSeen = -1;
        break;
      }
      look(g);
      if (g.target < 0 && g.lastSeen === next) { g.lastSeen = -1; break; } // nobody here: it stops, confused
    }
    g.turnInRound = 0;
    g.round++;
    look(g);
    rollDie(g);
  }

  // Runs the whole turn. Returns the cells it walked.
  function dragonTurn(g) { return [...dragonWalk(g)]; }

  const api = { DEFAULTS, seededRandom, newGame, current, play, dragonTurn, dragonWalk, dragonPath, canSee, sight, nearestSeen, moveTargets, walkPath, wallProblem, wallFits, inLair, distances, rebuild, step };
  if (typeof module !== 'undefined') module.exports = api; else root.Game = api;
})(this);
