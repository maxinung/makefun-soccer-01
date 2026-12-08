// Team AI for both sides: formation shape that shifts with the ball,
// pressing, support runs, carrier decisions and goalkeeper reactions.
// The human's teammates use the same brain minus the carrier decisions,
// because the human makes those.
'use strict';
window.EL = window.EL || {};

EL.ai = (function () {
  function goalPoint(state, team) {
    var P = EL.PITCH, dir = state.dirs[team];
    return { x: dir > 0 ? P.x + P.w : P.x, y: P.y + P.h / 2 };
  }
  function ownGoal(state, team) { return goalPoint(state, 1 - team); }

  // Formation anchor pulled toward the ball: the whole block slides up and
  // across together instead of standing on fixed spots.
  function shiftedHome(state, p) {
    var spot = EL.players.homeSpot(p, state.dirs[p.team]);
    var ball = state.ball;
    var pull = p.role === 'GK' ? 0 : (p.role === 'ST' ? 0.30 : 0.24);
    var attacking = ball.owner && ball.owner.team === p.team;
    var x = spot.x + (ball.x - spot.x) * pull;
    var y = spot.y + (ball.y - spot.y) * (pull * 0.55);
    if (attacking && p.role !== 'GK') x += state.dirs[p.team] * 46;
    var P = EL.PITCH;
    return {
      x: EL.clamp(x, P.x + 18, P.x + P.w - 18),
      y: EL.clamp(y, P.y + 22, P.y + P.h - 22),
    };
  }

  function nearestOpponent(state, p) {
    return EL.players.nearest(state.teams[1 - p.team], p.x, p.y, true);
  }

  function isAiControlled(state, p) {
    if (state.demo) return true;
    return p.team === 1; // Tide is always computer-run in a normal match
  }

  function speedMul(state, p) {
    if (!isAiControlled(state, p)) return 1.0;
    return EL.DIFFICULTY[state.difficulty].aiSpeed;
  }

  // ---- goalkeeper -------------------------------------------------------
  function keeper(state, p, dt) {
    var ball = state.ball, dir = state.dirs[p.team];
    var goal = ownGoal(state, p.team);
    if (ball.owner === p) {
      // Hold a beat, then launch it toward a midfielder in space.
      p.thinkCd -= dt;
      EL.players.steer(p, p.x, p.y, dt, {});
      if (p.thinkCd <= 0) {
        p.thinkCd = 0.9;
        var mate = EL.match.bestOutlet(state, p);
        if (mate) EL.match.passTo(state, p, mate, false);
      }
      return;
    }
    // Stand on a shallow arc, tracking the ball across the mouth.
    var ballNear = EL.clamp(1 - EL.dist(ball.x, ball.y, goal.x, goal.y) / 620, 0, 1);
    var tx = goal.x + dir * (20 + ballNear * 34);
    var ty = goal.y + (ball.y - goal.y) * (0.42 + ballNear * 0.30);
    var mouth = EL.ball.goalMouth();
    ty = EL.clamp(ty, mouth.top - 26, mouth.bottom + 26);
    var mul = speedMul(state, p);
    // A shot on its way: throw the body across the predicted line.
    var towardGoal = dir > 0 ? ball.vx < -160 : ball.vx > 160;
    if (ball.shot && towardGoal && !ball.owner) {
      var tHit = Math.abs((goal.x - ball.x) / (ball.vx || 1));
      if (tHit < 0.85) {
        var predictedY = ball.y + ball.vy * tHit;
        if (predictedY > mouth.top - 40 && predictedY < mouth.bottom + 40) {
          ty = EL.clamp(predictedY, mouth.top - 18, mouth.bottom + 18);
          tx = goal.x + dir * 30;
          mul *= 2.0 * EL.DIFFICULTY[state.difficulty].aiReact + 0.8;
          if (Math.abs(ty - p.y) > 34) p.dive = 0.45;
        }
      }
    }
    EL.players.steer(p, tx, ty, dt, { speedMul: mul, snappy: true });
    p.dirX = dir; p.dirY = 0;
  }

  // ---- carrier decisions ------------------------------------------------
  function carrier(state, p, dt) {
    var ball = state.ball, dir = state.dirs[p.team];
    var goal = goalPoint(state, p.team);
    var foe = nearestOpponent(state, p);
    var foeDist = foe ? EL.dist(p.x, p.y, foe.x, foe.y) : 999;
    var goalDist = EL.dist(p.x, p.y, goal.x, goal.y);
    var diff = EL.DIFFICULTY[state.difficulty];
    p.thinkCd -= dt;

    if (p.thinkCd <= 0 && state.mode === 'play') {
      p.thinkCd = EL.rand(0.28, 0.55) / diff.aiReact;
      var central = Math.abs(p.y - goal.y) < 210;
      var inRange = goalDist < 275 * p.shootSkill + 70;
      if (inRange && central && Math.random() < 0.62 * diff.aiShot) {
        EL.match.shoot(state, p, EL.clamp(0.55 + goalDist / 560, 0.55, 0.95),
          (Math.random() < 0.5 ? -1 : 1) * EL.rand(0.35, 0.95));
        return;
      }
      var pressured = foeDist < 88;
      var wideOpenRun = foeDist > 150 && goalDist > 260;
      if (pressured || (!wideOpenRun && Math.random() < 0.36)) {
        var through = Math.random() < 0.30;
        var target = EL.match.findPass(state, p, dir, (goal.y - p.y) / 300, through);
        if (target && target !== p) {
          EL.match.passTo(state, p, target, through);
          return;
        }
      }
    }
    // Dribble: head for goal, bending away from the nearest defender and
    // cutting inside when the lane to goal is blocked.
    var aimY = goal.y + EL.clamp((p.y - goal.y) * 0.35, -120, 120);
    var tx = goal.x, ty = aimY;
    if (foe && foeDist < 130) {
      var side = p.y < foe.y ? -1 : 1;
      tx = p.x + dir * 190;
      ty = p.y + side * 130;
      var P = EL.PITCH;
      if (ty < P.y + 60 || ty > P.y + P.h - 60) ty = p.y - side * 130;
    }
    var sprint = foeDist > 105 && p.stamina > 0.25;
    EL.players.steer(p, tx, ty, dt, {
      carrying: true, sprint: sprint, speedMul: speedMul(state, p),
    });
    void ball;
  }

  // ---- off the ball -----------------------------------------------------
  function offBall(state, p, dt) {
    var ball = state.ball, dir = state.dirs[p.team];
    var owner = ball.owner;
    var mul = speedMul(state, p);
    var diff = EL.DIFFICULTY[state.difficulty];

    // The named receiver runs to meet the pass.
    if (!owner && ball.receiver === p) {
      var meet = EL.ball.predict(ball, 0.35);
      EL.players.steer(p, meet.x, meet.y, dt, { sprint: true, speedMul: mul });
      return;
    }

    if (!owner) {
      // Loose ball: the closest computer-run outfield player goes for it.
      // The human's player is excluded so a teammate always helps chase
      // instead of assuming the human has it covered.
      var pool = state.teams[p.team].filter(function (q) {
        return q.role !== 'GK' && (state.demo || q !== state.controlled);
      });
      var chaser = EL.players.nearest(pool, ball.x, ball.y, true);
      if (chaser === p) {
        var spot = EL.ball.predict(ball, 0.25);
        EL.players.steer(p, spot.x, spot.y, dt, { sprint: true, speedMul: mul });
        return;
      }
      var loose = shiftedHome(state, p);
      EL.players.steer(p, loose.x, loose.y, dt, { speedMul: mul });
      return;
    }

    if (owner.team === p.team) {
      // Support: hold shape, but forwards and wide players make runs into
      // the space behind the line so a through ball has somewhere to go.
      var home = shiftedHome(state, p);
      var tx = home.x, ty = home.y;
      var ballAhead = (ball.x - p.x) * dir;
      if ((p.role === 'ST' || p.role === 'LM' || p.role === 'RM') && ballAhead > -160) {
        tx += dir * 145;
        ty += (p.homeY < 0.5 ? -1 : 1) * (p.role === 'ST' ? 26 : 52);
      }
      if (p.role === 'CM') { tx = home.x - dir * 30; ty = home.y; }
      var P = EL.PITCH;
      tx = EL.clamp(tx, P.x + 24, P.x + P.w - 24);
      ty = EL.clamp(ty, P.y + 26, P.y + P.h - 26);
      var far = EL.dist(p.x, p.y, tx, ty) > 190;
      EL.players.steer(p, tx, ty, dt, { sprint: far, speedMul: mul });
      return;
    }

    // Defending: the nearest player presses the carrier, the next one
    // screens the lane to goal, everyone else drops goal-side in shape.
    // Rank only computer-run defenders: if the human is nearest, the next
    // teammate still presses instead of leaving the carrier unchallenged.
    var squad = state.teams[p.team].filter(function (q) {
      return q.role !== 'GK' && (state.demo || q !== state.controlled);
    });
    squad.sort(function (a, b) {
      return EL.dist(a.x, a.y, owner.x, owner.y) - EL.dist(b.x, b.y, owner.x, owner.y);
    });
    var rank = squad.indexOf(p);
    var pressCount = isAiControlled(state, p) ? diff.press : 1;
    if (rank === 0 || (rank < pressCount && EL.dist(p.x, p.y, owner.x, owner.y) < 195)) {
      var lead = { x: owner.x + owner.vx * 0.22, y: owner.y + owner.vy * 0.22 };
      EL.players.steer(p, lead.x, lead.y, dt, { sprint: true, speedMul: mul });
      if (EL.dist(p.x, p.y, owner.x, owner.y) < 36 && p.tackleCd <= 0 &&
          Math.random() < 0.50 * diff.aiReact + 0.20) {
        EL.players.tackle(p, owner, ball);
        if (ball.owner === p) EL.match.onPossessionChange(state, p);
      }
      return;
    }
    if (rank === 1) {
      var goal = ownGoal(state, p.team);
      var sx = owner.x + (goal.x - owner.x) * 0.34;
      var sy = owner.y + (goal.y - owner.y) * 0.34;
      EL.players.steer(p, sx, sy, dt, { speedMul: mul });
      return;
    }
    var shape = shiftedHome(state, p);
    shape.x -= dir * ((p.role === 'LB' || p.role === 'CB' || p.role === 'RB') ? 48 : 26); // goal-side
    EL.players.steer(p, shape.x, shape.y, dt, { speedMul: mul });
  }

  function updatePlayer(state, p, dt) {
    if (state.mode === 'goal') {
      // Scorer's team wheels away; the conceding team trudges back.
      if (p.team === state.lastScorerTeam) {
        p.celebrate = Math.max(p.celebrate, 0.2);
        EL.players.steer(p, p.x + state.dirs[p.team] * 60,
          EL.PITCH.y + EL.PITCH.h / 2 + (p.slot - 3.5) * 34, dt, { sprint: true });
      } else {
        var home = shiftedHome(state, p);
        EL.players.steer(p, home.x, home.y, dt, {});
      }
      return;
    }
    if (p.role === 'GK') { keeper(state, p, dt); return; }
    if (state.ball.owner === p) { carrier(state, p, dt); return; }
    offBall(state, p, dt);
  }

  return { updatePlayer: updatePlayer, goalPoint: goalPoint, ownGoal: ownGoal, shiftedHome: shiftedHome };
})();
