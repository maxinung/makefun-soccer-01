// Emberlight Derby — shared constants, teams and small maths helpers.
// Everything in the game hangs off one global namespace so the page can be
// opened straight from disk with classic scripts and no build step.
'use strict';
window.EL = window.EL || {};

EL.W = 1280;
EL.H = 720;
// The whole pitch stays on screen at all times: both goals, both teams and
// the ball are always visible, which keeps tactics readable at a glance.
EL.PITCH = { x: 78, y: 118, w: 1124, h: 524 };
EL.GOAL_H = 124;          // goal mouth height in pixels
EL.GOAL_DEPTH = 34;       // how far the net box sticks out behind the line
EL.BALL_R = 9;
EL.PLAYER_R = 13;

// homeX runs from 0 (own goal line) to 1 (opponents' goal line), homeY is
// the lane across the pitch. One keeper, three defenders, three midfielders
// and a striker gives a real shape while keeping every player big on screen.
EL.FORMATION = [
  { role: 'GK', homeX: 0.035, homeY: 0.50, pace: 0.86, shoot: 0.10 },
  { role: 'LB', homeX: 0.20,  homeY: 0.16, pace: 0.98, shoot: 0.35 },
  { role: 'CB', homeX: 0.15,  homeY: 0.50, pace: 0.92, shoot: 0.30 },
  { role: 'RB', homeX: 0.20,  homeY: 0.84, pace: 0.98, shoot: 0.35 },
  { role: 'LM', homeX: 0.45,  homeY: 0.20, pace: 1.04, shoot: 0.62 },
  { role: 'CM', homeX: 0.38,  homeY: 0.50, pace: 0.99, shoot: 0.70 },
  { role: 'RM', homeX: 0.45,  homeY: 0.80, pace: 1.04, shoot: 0.62 },
  { role: 'ST', homeX: 0.66,  homeY: 0.50, pace: 1.08, shoot: 1.00 },
];

EL.TEAMS = [
  {
    id: 'ember', name: 'EMBER CITY', short: 'EMB',
    shirt: '#ff7a1a', shirtDark: '#d9540d', trim: '#fff3e2',
    shorts: '#26202b', socks: '#ff7a1a', keeper: '#ffd23e',
    names: ['Raka', 'Bimo', 'Seno', 'Dimas', 'Arka', 'Galang', 'Fajar', 'Nara'],
    numbers: [1, 3, 5, 2, 11, 8, 7, 9],
    skins: ['#8d5524', '#c68642', '#a0662c', '#e0ac69', '#8d5524', '#c68642', '#a0662c', '#e0ac69'],
    hairs: ['#191410', '#241a12', '#0f0d0b', '#33241a', '#191410', '#241a12', '#0f0d0b', '#2b1d13'],
  },
  {
    id: 'tide', name: 'TIDE ROVERS', short: 'TID',
    shirt: '#12b5c9', shirtDark: '#0a8296', trim: '#e8fbff',
    shorts: '#10243e', socks: '#12b5c9', keeper: '#e84fd8',
    names: ['Varo', 'Nils', 'Theo', 'Bram', 'Ivo', 'Sander', 'Luuk', 'Finn'],
    numbers: [1, 4, 6, 2, 10, 8, 7, 9],
    skins: ['#f1c27d', '#e0ac69', '#ffdbac', '#c68642', '#f1c27d', '#e0ac69', '#ffdbac', '#c68642'],
    hairs: ['#5a3a1a', '#2b1d13', '#8a6224', '#191410', '#6e4a22', '#33241a', '#a67c3a', '#241a12'],
  },
];

EL.DIFFICULTY = {
  casual: { label: 'Casual', aiSpeed: 0.84, aiReact: 0.55, aiShot: 0.72, press: 1 },
  pro:    { label: 'Pro',    aiSpeed: 0.94, aiReact: 0.78, aiShot: 0.85, press: 2 },
  legend: { label: 'Legend', aiSpeed: 1.07, aiReact: 1.05, aiShot: 1.08, press: 2 },
};
EL.DURATIONS = [120, 180, 300]; // real seconds for a 90-minute match

EL.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
EL.lerp = function (a, b, t) { return a + (b - a) * t; };
EL.dist = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
EL.len = function (x, y) { return Math.sqrt(x * x + y * y); };
EL.norm = function (x, y) { var l = EL.len(x, y) || 1; return { x: x / l, y: y / l }; };
EL.rand = function (lo, hi) { return lo + Math.random() * (hi - lo); };
EL.choice = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
// Deterministic scatter for crowd dots and grass speckle, so the stadium
// looks identical on every load instead of shimmering between frames.
EL.seeded = function (seed) {
  var s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

// Fictional sponsors on the pitch-side boards and the words on the stands.
EL.BOARDS = ['LENTERA COLA', 'KALA AIR', 'EMBER CITY', 'NUSA BANK',
  'TIDE ROVERS', 'PELITA SPORT', 'ARUNIKA TEA', 'SAGARA MOTORS'];
EL.STAND_WORDS = ['EMBERLIGHT STADIUM', 'DERBY NIGHT'];

EL.CONTROLS = [
  ['Move', 'WASD / Arrow keys'],
  ['Pass / Press', 'J'],
  ['Through ball', 'L'],
  ['Shoot (hold = power)', 'Space / K'],
  ['Sprint', 'Shift'],
  ['Switch player', 'Q / Tab'],
  ['Pause', 'P / Esc'],
  ['Mute', 'M'],
];
