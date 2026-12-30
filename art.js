// All the pictures. Original pixel art, drawn from letters: each letter is one color.
// Most sprites are symmetric, so only the left half is written out and then mirrored.
(function (root) {
  'use strict';
  const INK = '#1a1020';
  const COLORS = {
    k: INK, w: '#ffffff', s: '#ffd2a6', S: '#e39a6b', y: '#ffd83d', Y: '#e0a010', i: '#fff4d8', n: '#7a4a22', N: '#55300f',
    b: '#2f74ff', B: '#1742b8', g: '#cdd9ee', c: '#8ff0ff',      // wizard
    o: '#ff8f1f', O: '#c9570a', h: '#c3cbdb', H: '#7f8aa3',      // knight
    p: '#ff9fcf', P: '#d9478f', q: '#ffe0f0', // princess
    e: '#5cc94f', E: '#2f8a35', D: '#12664a', d: '#0a4030', M: '#7a3fb0', // witch
    r: '#e8334a', R: '#a3142e', Q: '#ff8a5c',                    // dragon
  };

  const HALVES = {
    wizard: [
      '.......k', '......kb', '......kb', '.....kbb', '.....kby', '....kbyy', '....kbby', '...kBBBB', '.kkbbbbb', 'kbbbbbbb',
      '.kkkkkkk', '..ksssss', '..kskkss', '..kwkkss', '..kwwwwS', '.kbkwwww', 'kbbkwwww', 'kskbkwww', '.kkbbkww', '..kkkkkk'],
    knight: [
      '........', '........', '.....kkk', '...kkhhw', '..khhhhw', '.khwhhhh', '.khwhhhh', '.khhhhhh', '.kHHHHHH', '.khkkkkk',
      '.khkssss', '.khskkss', '.khwkkss', '.kHkssss', '..kHkssS', '.kkkkkkk', 'khhkoooo', 'kHHkoooi', '.kkkoooi', '..kkkkkk'],
    princess: [
      '.......k', '...k..ky', '..kykkyy', '..kyyyyr', '..kYYYYY', '.knnnnnn', 'knnnnsss', 'knnnssss', 'knnskkss', 'knnwkkss',
      'knnpssss', 'knnksssr', 'knnkkPPP', 'knkpkppp', '.kkskppq', '..kkpppq', '.kpppppq', 'kppPpppq', 'kpPppPpp', 'kkkkkkkk'],
    witch: [
      '........', '........', '......kk', '.....kDD', '.....kDD', '....kDDD', '....kyyy', 'kkkkkDDD', 'kDDDDDDD', '.kkkkkkk',
      '.kMMeeee', '.kMekkee', '.kMwkkeE', '.kMeeeeE', '.kMMeeer', '.kMkkkkk', 'kDMkDDDD', 'kDDkDDDy', '.kekDDDD', '..kkkkkk'],
    dragon: [
      '......kk....', '......kik...', '......kiik..', '.......kiikk', 'kk.....krrrr', 'kRk...krrrrr', 'kRRk..krrrrr', 'kRQRk.kryyrr',
      'kRQQRkkrykrr', 'kRQQQRkrykrr', 'kRQQQQRkrrrr', 'kRQQQQRkrrrr', 'kRkQQkRkrkrr', 'kk.kQRkrrrrr', '....kRkkkkkk', '.....kkkwkkw',
      '......krkkkk', '.....krryyyy', '....krrriiii', '....krrryyyy', '....krrkiiii', '...krrrkyyyy', '...kwrwkkkkk', '...kkkkk....'],
    asleep: [
      '............', '............', '............', '............', '............', '............', '......kk....', '......kikk..',
      '....kkkiirkk', '..kkRRkkrrrr', '.kRRQQkrrrrr', 'kRQQQQkrrrrr', 'kRQQQkrrrrrr', 'kRQQQkrkrrkr', 'kRQQQkrrkkrr', 'kRQQkrrrrrrr',
      'kRQQkrrrrrrr', 'kRQkrrrrrkrr', '.kkkrrrrrrrr', '.krrkrrrrrrr', '.krrrkkkkkkk', '.kwrwkkyyyyy', '.kkkkk.kkkkk', '............'],
    gold: [
      '........', '........', '........', '.......k', '......ky', '.....kyw', '.....kyy', '....kkyy', '...kykky', '..kywykk',
      '..kyyyky', '.kkyykyw', '.kykkyyy', 'kywyykky', 'kyyyYkyY', 'kkkkkkkk'],
  };
  // Extra pixels that only go on one side: [x, y, letters].
  const EXTRAS = {
    wizard: [[13, 5, 'kkk'], [12, 6, 'kccwk'], [12, 7, 'kccck'], [13, 8, 'kkk'], [14, 9, 'nk'], [14, 10, 'nk'], [14, 11, 'nk'], [14, 12, 'nk'], [14, 13, 'nk'], [14, 14, 'nk'], [14, 15, 'nk'], [14, 16, 'nk'], [13, 17, 'snk'], [14, 18, 'nk'], [14, 19, 'kk']],
    knight: [[8, 0, 'kkkkk'], [7, 1, 'koooook'], [7, 2, 'kooOoook'], [11, 3, 'kkoook'], [13, 4, 'kook'], [14, 5, 'kok'], [14, 6, 'kk'], [15, 7, 'k'], [14, 8, 'kgk'], [14, 9, 'kgk'], [14, 10, 'kgk'], [14, 11, 'kgk'], [14, 12, 'kgk'], [14, 13, 'kgk'], [14, 14, 'kgk'], [14, 15, 'kgk'], [13, 16, 'kyyk'], [14, 17, 'snk'], [14, 18, 'kkk'], [0, 14, 'kkkkkkk'], [0, 15, 'koowook'], [0, 16, 'kwwwwwk'], [0, 17, 'koowook'], [1, 18, 'kowok'], [2, 19, 'kkk']],
    witch: [[8, 0, 'kkkk'], [7, 1, 'kDDDDk'], [6, 2, 'kDDDkDk'], [11, 3, 'kyk'], [12, 4, 'k'], [14, 9, 'knk'], [14, 10, 'knk'], [14, 11, 'knk'], [14, 12, 'knk'], [14, 13, 'knk'], [14, 14, 'ek'], [13, 15, 'kyyk'], [13, 16, 'kyYk'], [13, 17, 'kYyk'], [13, 18, 'kyYk'], [13, 19, 'kkkk']],
  };

  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  // step: 0 stands still, 1 and 2 lift one foot. Every sprite gets a thin white edge so it shows on dark ground.
  function make(kind, step) {
    const rows = HALVES[kind].map(r => r + [...r].reverse().join('')), w = rows[0].length, h = rows.length;
    const grid = rows.map(r => [...r]);
    for (const [x, y, s] of EXTRAS[kind] || []) [...s].forEach((c, k) => { if (x + k < w + 1) grid[y][x + k] = c; });
    if (step) for (let x = 0; x < w / 2; x++) grid[h - 1][step === 1 ? x : w - 1 - x] = '.';
    const at = (x, y) => (grid[y] && grid[y][x] && grid[y][x] !== '.') ? grid[y][x] : '';
    const c = canvas(w + 3, h + 2), t = c.getContext('2d');
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w + 1; x++) {
      const me = at(x, y);
      if (me) t.fillStyle = COLORS[me];
      else if (kind !== 'gold' && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) t.fillStyle = '#fff';
      else continue;
      t.fillRect(x + 1, y + 1, 1, 1);
    }
    return c;
  }
  const cache = {};
  const sprite = (kind, step = 0) => cache[kind + step] || (cache[kind + step] = make(kind, step));
  // Draws with (x, y) as the top left of the sprite itself, not of its white edge.
  function put(t, kind, x, y, step = 0, size = 1) {
    const s = sprite(kind, step);
    t.drawImage(s, x - size, y - size, s.width * size, s.height * size);
  }

  // ---- board pieces, in art pixels: a square is 16, a gap is 4 ----
  const box = (t, x, y, w, h, c) => { t.fillStyle = c; t.fillRect(x, y, w, h); };
  function letter(t, s, x, y, size, c = INK) {
    t.fillStyle = c; t.font = `${size * 1.3}px "Jersey 15", ui-monospace, monospace`;
    t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText(s, x, y);
  }
  const GROUND = { grass: ['#b9e788', '#a0d66b', '#8cc758'], stone: ['#e2dbcd', '#c9c0ae', '#cfc7b6'], seen: ['#6f688a', '#5a5374', '#625b7d'] };
  // Each square also paints half of the gaps around it.
  function ground(t, kind, x, y, seed) {
    const [face, gap, mark] = GROUND[kind];
    box(t, x - 2, y - 2, 20, 20, gap); box(t, x, y, 16, 16, face);
    const a = seed * 7 % 11 + 1, b = seed * 5 % 9 + 2;
    if (kind === 'grass') { if (seed % 3 === 0) { box(t, x + a, y + b, 1, 2, mark); box(t, x + a + 2, y + b, 1, 2, mark); box(t, x + a + 1, y + b + 1, 1, 2, mark); } }
    else if (seed % 4 === 0) { box(t, x + a, y + b, 3, 1, mark); box(t, x + a + 2, y + b + 1, 1, 2, mark); }
  }
  function home(t, who, tag, x, y) {
    const [c, ink] = [['#2f74ff', '#fff'], ['#ff8f1f', INK], ['#ff9fcf', INK], ['#12664a', '#fff']][who];
    box(t, x, y, 16, 16, INK); box(t, x + 1, y + 1, 14, 14, '#fff'); box(t, x + 2, y + 2, 12, 12, c);
    letter(t, tag, x + 8, y + 8.5, 11, ink);
  }
  function badge(t, tag, x, y) {
    box(t, x - 3, y - 4, 7, 9, INK); box(t, x - 4, y - 3, 9, 7, INK); box(t, x - 3, y - 3, 7, 7, '#fff');
    letter(t, tag, x + .5, y + .8, 8);
  }
  // Lair rock: dark with a light top edge, a bit longer than its spot so the pieces join up.
  function rock(t, x, y, w, h) {
    const flat = w > h;
    if (flat) { x -= 2; w += 4; y -= 2; h += 4; } else { y -= 2; h += 4; x -= 2; w += 4; }
    box(t, x, y, w, h, INK); box(t, x + 1, y + 1, w - 2, h - 2, '#453a63');
    box(t, x + 1, y + 1, w - 2, 1, '#a79dcb'); if (!flat) box(t, x + 1, y + 1, 1, h - 2, '#a79dcb');
    for (let k = 9; k < Math.max(w, h) - 2; k += 10) flat ? box(t, x + k, y + 2, 1, h - 3, INK) : box(t, x + 2, y + k, w - 3, 1, INK);
  }
  // A player's wall: ice, planks, candy stripes, or hedge. The pattern matters as much as the color.
  function wall(t, who, tag, x, y, w, h) {
    const flat = w > h, long = Math.max(w, h);
    if (flat) { y -= 1; h += 2; } else { x -= 1; w += 2; }
    box(t, x - 1, y - 1, w + 2, h + 2, '#fff'); box(t, x, y, w, h, INK);
    const [a, b] = [['#2f74ff', '#8ff0ff'], ['#ff8f1f', '#7a4a22'], ['#ff9fcf', '#b02d70'], ['#12664a', '#7be06c']][who];
    box(t, x + 1, y + 1, w - 2, h - 2, a);
    const dot = (k, j) => flat ? box(t, x + k, y + 1 + j, 1, 1, b) : box(t, x + 1 + j, y + k, 1, 1, b);
    for (let k = 1; k < long - 1; k++) for (let j = 0; j < 4; j++) {
      if (who === 0 ? (k + (j < 2 ? j : 3 - j)) % 6 < 1 || (k - (j < 2 ? j : 3 - j) + 6) % 6 < 1 : who === 1 ? k % 5 === 0 : who === 2 ? (k + j) % 5 < 2 : (k * 3 + j * 5) % 7 < 2) dot(k, j);
    }
    badge(t, tag, x + w / 2 - .5, y + h / 2 - .5);
  }
  function noWall(t, x, y, w, h) {
    const flat = w > h, cx = x + w / 2, cy = y + h / 2;
    box(t, x - 2, y - 2, w + 4, h + 4, '#fff');
    for (let k = 0; k < Math.max(w, h); k += 4) flat ? box(t, x + k, y, 2, h, '#c00000') : box(t, x, y + k, w, 2, '#c00000');
    for (const [r, c] of [[3, '#fff'], [1.5, '#c00000']]) for (let k = -5; k <= 5; k += .5) { box(t, cx + k - r / 2, cy + k - r / 2, r, r, c); box(t, cx + k - r / 2, cy - k - r / 2, r, r, c); }
  }
  function fence(t, x, y, w, h) {
    const flat = w > h;
    if (flat) { box(t, x - 1, y, w + 2, h, INK); box(t, x, y + 1, w, 2, '#c98a4b'); for (let k = 0; k <= w - 2; k += w - 2) { box(t, x + k - 1, y - 2, 4, h + 3, INK); box(t, x + k, y - 1, 2, h + 1, '#f3cf9a'); } }
    else { box(t, x, y - 1, w, h + 2, INK); box(t, x + 1, y, 2, h, '#c98a4b'); for (let k = 0; k <= h - 2; k += h - 2) { box(t, x - 1, y + k - 1, w + 2, 4, INK); box(t, x, y + k, w, 2, '#f3cf9a'); } }
  }
  function dot(t, x, y) { // where you can move
    box(t, x - 2, y - 3, 4, 6, INK); box(t, x - 3, y - 2, 6, 4, INK); box(t, x - 2, y - 2, 4, 4, '#fff');
  }
  function corners(t, x, y, w, grow, c) {
    x -= grow; y -= grow; w += grow * 2;
    for (const [m, o] of [[0, INK], [1, c]]) for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + w, 1, -1], [x + w, y + w, -1, -1]]) {
      const L = 6 - m * 2, W = 3 - m * 2, bx = (d, l, s) => s > 0 ? d + m : d - m - l;
      box(t, bx(cx, L, sx), bx(cy, W, sy), L, W, o); box(t, bx(cx, W, sx), bx(cy, L, sy), W, L, o);
    }
  }
  function puff(t, x, y, k) { // k runs 0 to 1
    const far = 3 + k * 9, r = Math.max(1, Math.round(5 * (1 - k)));
    for (let a = 0; a < 6; a++) {
      const px = Math.round(x + Math.cos(a * 1.05) * far), py = Math.round(y + Math.sin(a * 1.05) * far);
      box(t, px - r, py - r, r * 2, r * 2, INK); if (r > 1) box(t, px - r + 1, py - r + 1, r * 2 - 2, r * 2 - 2, '#fff');
    }
  }
  function bubble(t, s, x, y) {
    box(t, x - 5, y - 6, 11, 12, INK); box(t, x - 4, y - 5, 9, 10, '#fff'); box(t, x - 1, y + 5, 3, 3, INK); box(t, x, y + 4, 1, 3, '#fff');
    letter(t, s, x + .5, y + .5, 10);
  }
  function snore(t, x, y, now, size = 1) {
    for (let i = 0; i < 2; i++) {
      const k = (now / 2400 + i / 2) % 1, px = x + k * 7 * size, py = y - k * 10 * size;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) letter(t, 'Z', px + dx * size, py + dy * size, (5 + k * 4) * size, INK);
      letter(t, 'Z', px, py, (5 + k * 4) * size, '#fff');
    }
  }

  // The lair scene for the intro and the menu, 240 x 150. wake: is the dragon up? near: 0 far away, 1 in place.
  function lair(t, now, { near = 1, wake = false, hop = false, alarm = false }) {
    box(t, 0, 0, 240, 150, '#2a2145');
    for (let y = 0; y < 110; y += 16) for (let x = (y / 16 % 2) * -14; x < 240; x += 28) box(t, x + 1, y + 1, 26, 14, (x * 3 + y) % 5 === 0 ? '#3a2f5e' : '#332953');
    box(t, 0, 108, 240, 42, '#5a5374'); box(t, 0, 108, 240, 2, INK);
    for (let i = 0; i < 9; i++) box(t, (i * 53 + 12) % 236, 116 + i * 7 % 30, 9, 1, '#6f688a');
    for (const [x, y, z] of [[44, 82, 2], [164, 82, 2], [66, 70, 3], [126, 70, 3]]) put(t, 'gold', x, y, 0, z);
    put(t, wake ? 'dragon' : 'asleep', 84, wake ? 46 : 50, 0, 3);
    for (const x of [72, 142]) put(t, 'gold', x, 98, 0, 1.5);
    if (Math.floor(now / 500) % 3 === 0) { box(t, 76, 88, 1, 5, '#fff'); box(t, 74, 90, 5, 1, '#fff'); }
    if (Math.floor(now / 500) % 3 === 1) { box(t, 172, 96, 1, 5, '#fff'); box(t, 170, 98, 5, 1, '#fff'); }
    if (!wake) snore(t, 146, 66, now, 2);
    [[8, -84], [42, -84], [164, 84], [198, 84]].forEach(([x, from], i) => {
      const moving = near > 0 && near < 1, foot = moving ? 1 + Math.floor(now / 160 + i) % 2 : 0;
      const up = hop ? Math.round(Math.abs(Math.sin(now / 110 + i)) * 8) : !moving && Math.floor(now / 450 + i) % 4 === 0 ? 1 : 0;
      put(t, HEROES[i], Math.round(x + from * (1 - near)), 104 - up + (i % 3 ? 0 : 3), foot, 2);
    });
    if (alarm) bubble(t, '!', 120, 34);
  }

  const HEROES = ['wizard', 'knight', 'princess', 'witch'];
  root.Art = { INK, COLORS, HEROES, sprite, put, box, letter, ground, home, badge, rock, wall, noWall, fence, dot, corners, puff, bubble, snore, lair };
})(this);
