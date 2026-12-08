// Match flow: kickoff, passing and shooting actions, line decisions,
// restarts, the clock, half time, goals and full time.
'use strict';
window.EL = window.EL || {};

EL.match = (function () {
  var CONFETTI = ['#ffd23e', '#ff7a1a', '#12b5c9', '#ffffff', '#e84fd8', '#7ee787'];

  function create() {
    var state = {
      mode: 'menu', demo: true,
      difficulty: 'pro', duration: 180,
      teams: [EL.players.createSquad(0, 1), EL.players.createSquad(1, -1)],
      dirs: [1, -1], // Ember attack right first, Tide attack left
      ball: EL.ball.create(),
      score: [0, 0], clock: 0, half: 1,
      stats: [freshStats(), freshStats()],
      controlled: null, charge: 0, charging: false,
      banner: { title: '', sub: '', timer: 0 },
      modeTimer: 0, lastScorerTeam: 0, scorerLine: '',
      crowd: 0, netRipple: { side: 0, timer: 0 },
      particles: [], help: false, time: 0, menuOpen: true,
      kickoffTeam: 0, pendingFullTime: false,
    };
    state.controlled = state.teams[0][7];
    resetForKickoff(state, 0);
    state.mode = 'menu';
    return state;
  }
  function freshStats() { return { shots: 0, passes: 0, possession: 0 }; }

  function setBanner(state, title, sub, seconds) {
    state.banner = { title: title, sub: sub || '', timer: seconds || 2 };
  }

  function resetForKickoff(state, team) {
    var striker = EL.players.resetPositions(state, team);
    var cx = EL.PITCH.x + EL.PITCH.w / 2, cy = EL.PITCH.y + EL.PITCH.h / 2;
    EL.ball.place(state.ball, cx, cy);
    state.ball.owner = striker;
    state.ball.lastTouch = team;
    striker.dirX = state.dirs[team]; striker.dirY = 0;
    striker.thinkCd = 0.7;
    state.kickoffTeam = team;
    if (!state.demo && team === 0) state.controlled = striker;
    if (!state.demo && team === 1) {
      state.controlled = EL.players.nearest(state.teams[0], cx, cy, true);
    }
  }

  function startMatch(state, demo) {
    state.demo = !!demo;
    state.score = [0, 0];
    state.clock = 0;
    state.half = 1;
    state.dirs = [1, -1];
    state.stats = [freshStats(), freshStats()];
    state.pendingFullTime = false;
    state.particles = [];
    state.teams.forEach(function (squad) {
      squad.forEach(function (p) { p.stamina = 1; });
    });
    resetForKickoff(state, 0);
    state.mode = 'kickoff';
    state.modeTimer = 1.25;
    setBanner(state, demo ? '' : 'KICKOFF',
      EL.TEAMS[0].name + '  vs  ' + EL.TEAMS[1].name, 1.25);
  }

  function toMenu(state) {
    // A demo match runs behind the title screen; menuOpen keeps its clock
    // looping forever instead of reaching half or full time.
    startMatch(state, true);
    state.menuOpen = true;
    state.banner.timer = 0;
  }

  // ---- actions ----------------------------------------------------------
  // Pick the teammate a pass should find: alignment with the aim direction
  // matters most, then forward progress, openness and a sane distance.
  function findPass(state, p, aimX, aimY, through) {
    var dir = state.dirs[p.team];
    var aim = EL.len(aimX, aimY) > 0.1 ? EL.norm(aimX, aimY) : { x: p.dirX, y: p.dirY };
    var best = null, bestScore = -1e9;
    state.teams[p.team].forEach(function (mate) {
      if (mate === p || mate.role === 'GK') return;
      var dx = mate.x - p.x, dy = mate.y - p.y;
      var d = EL.len(dx, dy);
      if (d < 36) return;
      var align = (dx * aim.x + dy * aim.y) / d;
      var forward = dx * dir / EL.PITCH.w;
      var foe = EL.players.nearest(state.teams[1 - p.team], mate.x, mate.y, true);
      var open = foe ? EL.clamp(EL.dist(mate.x, mate.y, foe.x, foe.y) / 220, 0, 1) : 1;
      var score = align * 3.2 + forward * 2.3 + open * 0.9 - d / 900;
      if (through) score += forward * 2.2 + (mate.role === 'ST' ? 0.7 : 0);
      if (score > bestScore) { bestScore = score; best = mate; }
    });
    return best;
  }

  function bestOutlet(state, keeper) {
    var best = null, bestScore = -1e9;
    state.teams[keeper.team].forEach(function (mate) {
      if (mate === keeper || mate.role === 'GK') return;
      var foe = EL.players.nearest(state.teams[1 - keeper.team], mate.x, mate.y, true);
      var open = foe ? EL.dist(mate.x, mate.y, foe.x, foe.y) : 300;
      var score = open + (mate.x - keeper.x) * state.dirs[keeper.team] * 0.35;
      if (score > bestScore) { bestScore = score; best = mate; }
    });
    return best;
  }

  // A pass is led into the receiver's run; a through ball is played into
  // the space ahead of them so they can sprint onto it.
  function passTo(state, p, mate, through) {
    var ball = state.ball, dir = state.dirs[p.team];
    var tx = mate.x, ty = mate.y;
    var dist = EL.dist(ball.x, ball.y, tx, ty);
    if (through) {
      tx += dir * 135 + mate.vx * 0.35;
      ty += mate.vy * 0.35 + (EL.PITCH.y + EL.PITCH.h / 2 - mate.y) * 0.12;
    } else {
      var travel = dist / 520;
      tx += mate.vx * travel * 0.75;
      ty += mate.vy * travel * 0.75;
    }
    var P = EL.PITCH;
    tx = EL.clamp(tx, P.x + 16, P.x + P.w - 16);
    ty = EL.clamp(ty, P.y + 16, P.y + P.h - 16);
    var speed = EL.clamp(EL.dist(ball.x, ball.y, tx, ty) * 1.78, 370, through ? 700 : 660);
    EL.ball.kick(ball, p, tx, ty, speed, through ? 26 : 0, false);
    ball.receiver = mate;
    p.kickCd = 0.35;
    state.stats[p.team].passes++;
    if (!state.demo && p.team === 0) state.controlled = mate;
  }

  // aimSide -1 picks the top corner, +1 the bottom corner. Overcharging
  // lifts the ball higher and widens the error, so power has a cost.
  function shoot(state, p, power, aimSide) {
    var ball = state.ball, dir = state.dirs[p.team];
    var P = EL.PITCH, mouth = EL.ball.goalMouth();
    var gx = dir > 0 ? P.x + P.w + 26 : P.x - 26;
    var spread = power > 0.86 ? (power - 0.86) * 340 : 0;
    var gy = mouth.cy + EL.clamp(aimSide, -1, 1) * (EL.GOAL_H / 2 - 13) +
      EL.rand(-spread, spread);
    var speed = 640 + power * 420;
    var lift = power < 0.35 ? 40 : 60 + (power - 0.35) * 330;
    EL.ball.kick(ball, p, gx, gy, speed, lift, true);
    p.kickCd = 0.5;
    state.stats[p.team].shots++;
    state.crowd = Math.max(state.crowd, 0.45);
  }

  function onPossessionChange(state, p) {
    if (state.demo || p.team !== 0) return;
    state.controlled = p.role === 'GK'
      ? EL.players.nearest(state.teams[0], state.ball.x, state.ball.y, true)
      : p;
  }

  // ---- events -----------------------------------------------------------
  function confettiBurst(state, x, y, n) {
    for (var i = 0; i < n; i++) {
      state.particles.push({
        x: x + EL.rand(-160, 160), y: y + EL.rand(-40, 30),
        vx: EL.rand(-90, 90), vy: EL.rand(-260, -60),
        life: EL.rand(1.4, 2.8), size: EL.rand(3, 7),
        rot: EL.rand(0, 6.28), vr: EL.rand(-9, 9),
        color: EL.choice(CONFETTI),
      });
    }
  }

  function onGoal(state, side) {
    // The side names the net; the scorer is whoever attacks that net.
    var scoring = (side === 'goal-right') ? (state.dirs[0] > 0 ? 0 : 1)
                                     : (state.dirs[0] > 0 ? 1 : 0);
    state.score[scoring]++;
    state.lastScorerTeam = scoring;
    var kicker = state.ball.lastKicker;
    var minute = Math.max(1, Math.floor(state.clock));
    state.scorerLine = (kicker && kicker.team === scoring
      ? kicker.name + '  ' + minute + "'"
      : 'Own goal  ' + minute + "'");
    setBanner(state, 'GOAL!', EL.TEAMS[scoring].name + '  —  ' + state.scorerLine, 3.2);
    state.mode = 'goal';
    state.modeTimer = 3.3;
    state.crowd = 1;
    state.netRipple = { side: side === 'goal-right' ? 1 : -1, timer: 1.1 };
    var gx = side === 'goal-right' ? EL.PITCH.x + EL.PITCH.w : EL.PITCH.x;
    confettiBurst(state, gx, EL.PITCH.y + EL.PITCH.h / 2, 130);
    confettiBurst(state, EL.W / 2, 90, 70);
    if (state.demo || scoring === 0) EL.audio.cheer(true);
    else { EL.audio.cheer(false); EL.audio.groan(); }
    state.ball.shot = false;
  }

  function restart(state, kind, team, x, y) {
    var P = EL.PITCH;
    x = EL.clamp(x, P.x + 14, P.x + P.w - 14);
    y = EL.clamp(y, P.y + 14, P.y + P.h - 14);
    var taker;
    if (kind === 'GOAL KICK') {
      taker = state.teams[team][0];
      x = state.dirs[team] > 0 ? P.x + 92 : P.x + P.w - 92;
      y = P.y + P.h / 2 + (state.ball.y < P.y + P.h / 2 ? -70 : 70);
    } else {
      taker = EL.players.nearest(state.teams[team], x, y, true);
    }
    taker.x = x - state.dirs[team] * 6; taker.y = y;
    taker.vx = 0; taker.vy = 0;
    taker.dirX = state.dirs[team]; taker.dirY = 0;
    taker.thinkCd = 0.8;
    EL.ball.place(state.ball, x, y);
    state.ball.owner = taker;
    state.ball.lastTouch = team;
    if (!state.demo && team === 0 && taker.role !== 'GK') state.controlled = taker;
    setBanner(state, kind, EL.TEAMS[team].name + ' ball', 1.15);
    state.mode = 'restart';
    state.modeTimer = 1.15;
    EL.audio.whistle(1);
  }

  function onOut(state, event) {
    var ball = state.ball, P = EL.PITCH;
    var last = ball.lastTouch == null ? 0 : ball.lastTouch;
    if (event === 'out-side') {
      restart(state, 'THROW-IN', 1 - last, ball.x,
        ball.y < P.y + P.h / 2 ? P.y + 16 : P.y + P.h - 16);
      return;
    }
    var leftGoalDefenders = state.dirs[0] > 0 ? 0 : 1;
    var defenders = event === 'out-left' ? leftGoalDefenders : 1 - leftGoalDefenders;
    var attackers = 1 - defenders;
    if (last === attackers) {
      restart(state, 'GOAL KICK', defenders, ball.x, ball.y);
    } else {
      var cx = event === 'out-left' ? P.x + 18 : P.x + P.w - 18;
      var cy = ball.y < P.y + P.h / 2 ? P.y + 18 : P.y + P.h - 18;
      restart(state, 'CORNER', attackers, cx, cy);
      state.crowd = Math.max(state.crowd, 0.55);
    }
  }

  // Loose-ball collection: receivers gather passes, defenders intercept,
  // keepers catch or parry shots, outfielders can block.
  function collect(state) {
    var ball = state.ball;
    if (ball.owner || ball.deadTimer > 0) return;
    var speed = EL.ball.speedOf(ball);
    var all = state.teams[0].concat(state.teams[1]);
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      var d = EL.dist(p.x, p.y, ball.x, ball.y);
      var reach = p.role === 'GK' ? 32 : (ball.receiver === p ? 30 : 20);
      if (d > reach) continue;
      if (ball.z > (p.role === 'GK' ? 56 : 30)) continue;
      if (ball.shot && p.team !== (ball.lastKicker && ball.lastKicker.team)) {
        if (p.role === 'GK') {
          EL.audio.save();
          state.crowd = Math.max(state.crowd, 0.7);
          if (speed < 575 || Math.random() < 0.40) {
            ball.owner = p; ball.shot = false; ball.receiver = null;
            ball.lastTouch = p.team; p.thinkCd = 1.0; p.dive = Math.max(p.dive, 0.3);
            onPossessionChange(state, p);
          } else {
            var away = EL.norm(ball.x - p.x, (ball.y < EL.PITCH.y + EL.PITCH.h / 2 ? -1 : 1) * 160);
            ball.vx = away.x * 330; ball.vy = away.y * 330;
            ball.vz = 90; ball.shot = false; ball.receiver = null;
            ball.lastTouch = p.team; ball.deadTimer = 0.18;
            setBanner(state, 'SAVED!', p.name + ' keeps it out', 1.1);
          }
          return;
        }
        if (speed > 520) { // block: the ball ricochets away
          ball.vx = -ball.vx * 0.35 + EL.rand(-90, 90);
          ball.vy = -ball.vy * 0.35 + EL.rand(-140, 140);
          ball.shot = false; ball.lastTouch = p.team; ball.deadTimer = 0.15;
          EL.audio.tackle();
          return;
        }
      }
      if (speed > 560 && ball.receiver !== p && p.role !== 'GK') continue;
      ball.owner = p;
      ball.receiver = null;
      ball.shot = false;
      ball.lastTouch = p.team;
      p.thinkCd = Math.max(p.thinkCd, 0.35);
      onPossessionChange(state, p);
      return;
    }
  }

  // ---- human control ----------------------------------------------------
  function switchPlayer(state) {
    var squad = state.teams[0].filter(function (p) { return p.role !== 'GK'; });
    squad.sort(function (a, b) {
      return EL.dist(a.x, a.y, state.ball.x, state.ball.y) -
             EL.dist(b.x, b.y, state.ball.x, state.ball.y);
    });
    state.controlled = squad[0] === state.controlled && squad[1] ? squad[1] : squad[0];
  }

  function humanControl(state, dt) {
    var p = state.controlled, ball = state.ball, input = EL.input;
    if (!p) return;
    var mv = input.moveVector();
    var sprint = input.down('shift');
    if (input.hit('q', 'tab') && ball.owner !== p) switchPlayer(state);
    p = state.controlled;

    if (ball.owner === p) {
      if (input.hit('j', 'z')) {
        var mate = findPass(state, p, mv.x, mv.y, false);
        if (mate) passTo(state, p, mate, false);
      } else if (input.hit('l', 'c')) {
        var runner = findPass(state, p, mv.x || state.dirs[0], mv.y, true);
        if (runner) passTo(state, p, runner, true);
      }
      if (input.down(' ', 'k', 'x')) {
        state.charging = true;
        state.charge = EL.clamp(state.charge + dt / 0.65, 0, 1);
      } else if (state.charging) {
        var aimSide = mv.y !== 0 ? mv.y : (p.y < EL.PITCH.y + EL.PITCH.h / 2 ? 0.75 : -0.75);
        shoot(state, p, Math.max(0.22, state.charge), aimSide);
        state.charging = false;
        state.charge = 0;
      }
    } else {
      state.charging = false;
      state.charge = 0;
      if (input.hit('j', 'z') && ball.owner && ball.owner.team === 1) {
        if (EL.dist(p.x, p.y, ball.owner.x, ball.owner.y) < 74) {
          EL.players.tackle(p, ball.owner, ball);
          if (ball.owner && ball.owner.team === 0) onPossessionChange(state, ball.owner);
        }
      }
    }
    var slow = state.charging ? 0.65 : 1;
    if (mv.x || mv.y) {
      EL.players.steer(p, p.x + mv.x * 120, p.y + mv.y * 120, dt, {
        sprint: sprint, carrying: ball.owner === p, snappy: true, speedMul: slow,
      });
    } else {
      EL.players.steer(p, p.x, p.y, dt, { carrying: ball.owner === p });
    }
  }

  // ---- simulation -------------------------------------------------------
  function simulate(state, dt, live) {
    var all = state.teams[0].concat(state.teams[1]);
    all.forEach(function (p) {
      if (live && !state.demo && p === state.controlled && state.mode === 'play') return;
      if ((state.mode === 'kickoff' || state.mode === 'restart' || state.mode === 'halftime') &&
          state.ball.owner !== p) {
        // True formation spots at restarts: nobody camps on the ball, so
        // the team restarting gets a fair first touch.
        var home = EL.players.homeSpot(p, state.dirs[p.team]);
        EL.players.steer(p, home.x, home.y, dt, {});
        return;
      }
      if (state.mode === 'fulltime') {
        var winner = state.score[0] === state.score[1] ? -1 : (state.score[0] > state.score[1] ? 0 : 1);
        if (p.team === winner) p.celebrate = Math.max(p.celebrate, 0.2);
        EL.players.steer(p, p.x + Math.sin(state.time * 0.7 + p.slot) * 30, p.y, dt, {});
        return;
      }
      EL.ai.updatePlayer(state, p, dt);
    });
    if (live && !state.demo && state.mode === 'play') humanControl(state, dt);
    EL.players.separate(all);
    var event = EL.ball.update(state.ball, dt);
    if (state.mode === 'play' || state.mode === 'menu') {
      if (event === 'goal-left' || event === 'goal-right') onGoal(state, event);
      else if (event) onOut(state, event);
      else collect(state);
    } else if (state.mode === 'goal') {
      // Let the ball settle in the net while the celebration runs.
      var P = EL.PITCH, mouth = EL.ball.goalMouth();
      state.ball.x = EL.clamp(state.ball.x, P.x - EL.GOAL_DEPTH + 8, P.x + P.w + EL.GOAL_DEPTH - 8);
      state.ball.y = EL.clamp(state.ball.y, mouth.top + 10, mouth.bottom - 10);
      state.ball.vx *= Math.exp(-3.2 * dt);
      state.ball.vy *= Math.exp(-3.2 * dt);
    }
    if (state.ball.owner) state.stats[state.ball.owner.team].possession += dt;
  }

  function updateParticles(state, dt) {
    state.particles = state.particles.filter(function (c) {
      c.life -= dt;
      c.vy += 330 * dt;
      c.vx *= Math.exp(-1.1 * dt);
      c.x += c.vx * dt + Math.sin(state.time * 6 + c.rot) * 26 * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      return c.life > 0 && c.y < EL.H + 12;
    });
  }

  function fullTime(state) {
    state.mode = 'fulltime';
    state.charging = false;
    EL.audio.whistle(3);
    EL.audio.cheer(state.score[0] >= state.score[1]);
    state.crowd = 1;
    confettiBurst(state, EL.W / 2, 130, 160);
    setBanner(state, 'FULL TIME', '', 2.4);
  }

  function update(state, dt) {
    state.time += dt;
    if (state.banner.timer > 0) state.banner.timer -= dt;
    if (state.netRipple.timer > 0) state.netRipple.timer -= dt;
    state.crowd = Math.max(0, state.crowd - dt * 0.22);
    updateParticles(state, dt);
    if (state.mode === 'pause') return;

    if (state.mode === 'kickoff' || state.mode === 'restart' || state.mode === 'halftime') {
      simulate(state, dt, false);
      state.modeTimer -= dt;
      if (state.modeTimer <= 0) {
        state.mode = 'play';
        EL.audio.whistle(1);
        if (state.ball.owner) state.ball.owner.thinkCd = Math.max(state.ball.owner.thinkCd, 0.45);
      }
      return;
    }
    if (state.mode === 'goal') {
      simulate(state, dt, false);
      state.modeTimer -= dt;
      if (state.modeTimer <= 0) {
        if (state.pendingFullTime || state.clock >= 90) fullTime(state);
        else {
          resetForKickoff(state, 1 - state.lastScorerTeam);
          state.mode = 'kickoff';
          state.modeTimer = 1.1;
          setBanner(state, 'KICKOFF', EL.TEAMS[1 - state.lastScorerTeam].name + ' to restart', 1.1);
        }
      }
      return;
    }
    if (state.mode === 'fulltime') { simulate(state, dt, false); return; }

    // Live play: the 90 minutes are compressed into the chosen duration.
    state.clock += dt * 90 / (state.menuOpen ? 150 : state.duration);
    simulate(state, dt, true);
    if (state.mode !== 'play') return; // a goal or restart just happened
    if (state.menuOpen && state.clock >= 90) {
      state.clock = 0; state.score = [0, 0]; state.half = 1; state.dirs = [1, -1];
      resetForKickoff(state, 0);
      state.mode = 'kickoff'; state.modeTimer = 1;
    } else if (!state.menuOpen && state.half === 1 && state.clock >= 45) {
      state.half = 2;
      state.clock = 45;
      state.dirs = [-1, 1];
      resetForKickoff(state, 1);
      state.mode = 'halftime';
      state.modeTimer = 2.6;
      setBanner(state, 'HALF TIME',
        EL.TEAMS[0].short + ' ' + state.score[0] + ' - ' + state.score[1] + ' ' + EL.TEAMS[1].short +
        '   ·   teams swap ends', 2.6);
      EL.audio.whistle(2);
    } else if (!state.menuOpen && state.clock >= 90) {
      state.clock = 90;
      fullTime(state);
    }
  }

  return {
    create: create, startMatch: startMatch, toMenu: toMenu, update: update,
    findPass: findPass, passTo: passTo, bestOutlet: bestOutlet, shoot: shoot,
    onPossessionChange: onPossessionChange, setBanner: setBanner,
    confettiBurst: confettiBurst,
  };
})();
