// The ball: rolling friction, lofted shots with height, post rebounds and
// the line decisions (goal, out of play) that the match state reacts to.
'use strict';
window.EL = window.EL || {};

EL.ball = (function () {
  function create() {
    return {
      x: EL.W / 2, y: EL.H / 2, vx: 0, vy: 0,
      z: 0, vz: 0, spin: 0,
      owner: null,          // player dribbling it, or null while it travels
      receiver: null,       // intended target of a pass
      lastTouch: null,      // team index that touched it last
      lastKicker: null,     // player who struck it (for scorer credit)
      shot: false,          // travelling as a shot, keepers react to this
      deadTimer: 0,         // brief grace after a kick before anyone collects
    };
  }

  function place(ball, x, y) {
    ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0;
    ball.z = 0; ball.vz = 0; ball.owner = null; ball.receiver = null;
    ball.shot = false; ball.deadTimer = 0;
  }

  // Strike the ball toward a point. `speed` is ground speed, `lift` is the
  // upward velocity that makes a shot rise over its shadow.
  function kick(ball, from, tx, ty, speed, lift, isShot) {
    var d = EL.norm(tx - ball.x, ty - ball.y);
    ball.vx = d.x * speed;
    ball.vy = d.y * speed;
    ball.vz = lift || 0;
    if (lift) ball.z = Math.max(ball.z, 2);
    ball.owner = null;
    ball.receiver = null;
    ball.shot = !!isShot;
    ball.lastTouch = from ? from.team : ball.lastTouch;
    ball.lastKicker = from || ball.lastKicker;
    ball.deadTimer = 0.16;
    EL.audio.kick(EL.clamp(speed / 950, 0.15, 1));
  }

  function speedOf(ball) { return EL.len(ball.vx, ball.vy); }

  // Advance a loose ball. Returns an event string when a line is crossed:
  // 'goal-left' / 'goal-right' (ball in that net), 'out-side',
  // 'out-left' / 'out-right' (behind a goal line, outside the mouth).
  function update(ball, dt) {
    if (ball.deadTimer > 0) ball.deadTimer -= dt;
    if (ball.owner) {
      var o = ball.owner;
      var tx = o.x + o.dirX * 17, ty = o.y + o.dirY * 17 + 6;
      var k = Math.min(1, dt * 18);
      ball.x += (tx - ball.x) * k;
      ball.y += (ty - ball.y) * k;
      ball.vx = o.vx; ball.vy = o.vy;
      ball.z = 0; ball.vz = 0;
      ball.spin += EL.len(o.vx, o.vy) * dt * 0.05;
      return null;
    }
    var prevX = ball.x;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.spin += speedOf(ball) * dt * 0.045;
    // Rolling resistance; a lofted ball keeps its pace until it lands.
    var damp = ball.z > 1 ? 0.10 : 0.85;
    var f = Math.exp(-damp * dt);
    ball.vx *= f; ball.vy *= f;
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= 900 * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (ball.vz < -130) { ball.vz = -ball.vz * 0.42; EL.audio.bounce(); }
        else ball.vz = 0;
      }
    }
    return lineEvent(ball, prevX);
  }

  function goalMouth() {
    var cy = EL.PITCH.y + EL.PITCH.h / 2;
    return { top: cy - EL.GOAL_H / 2, bottom: cy + EL.GOAL_H / 2, cy: cy };
  }

  function lineEvent(ball, prevX) {
    var P = EL.PITCH, mouth = goalMouth();
    // Posts: a hard rebound off either upright, with a clang.
    var posts = [
      { x: P.x, y: mouth.top }, { x: P.x, y: mouth.bottom },
      { x: P.x + P.w, y: mouth.top }, { x: P.x + P.w, y: mouth.bottom },
    ];
    for (var i = 0; i < posts.length; i++) {
      var post = posts[i];
      if (EL.dist(ball.x, ball.y, post.x, post.y) < EL.BALL_R + 4 && ball.z < 46) {
        var n = EL.norm(ball.x - post.x, ball.y - post.y);
        var dot = ball.vx * n.x + ball.vy * n.y;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * n.x) * 0.62;
          ball.vy = (ball.vy - 2 * dot * n.y) * 0.62;
          ball.x = post.x + n.x * (EL.BALL_R + 5);
          ball.y = post.y + n.y * (EL.BALL_R + 5);
          ball.shot = false;
          EL.audio.post();
        }
      }
    }
    var inMouth = ball.y > mouth.top + 4 && ball.y < mouth.bottom - 4 && ball.z < 52;
    if (prevX >= P.x && ball.x < P.x && inMouth) return 'goal-left';
    if (prevX <= P.x + P.w && ball.x > P.x + P.w && inMouth) return 'goal-right';
    if (ball.y < P.y - 6 || ball.y > P.y + P.h + 6) return 'out-side';
    if (ball.x < P.x - 10) return 'out-left';
    if (ball.x > P.x + P.w + 10) return 'out-right';
    return null;
  }

  // Where the ball will be shortly, used by keepers and receivers running
  // onto a pass. Friction is approximated with the same damp as update().
  function predict(ball, seconds) {
    var damp = ball.z > 1 ? 0.10 : 0.85;
    var travel = damp > 0 ? (1 - Math.exp(-damp * seconds)) / damp : seconds;
    return { x: ball.x + ball.vx * travel, y: ball.y + ball.vy * travel };
  }

  return {
    create: create, place: place, kick: kick, update: update,
    speedOf: speedOf, goalMouth: goalMouth, predict: predict,
  };
})();
