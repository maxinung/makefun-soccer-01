// Players: squad creation, steering with acceleration, stamina, separation
// so bodies do not stack, and the tackle that wins the ball back.
'use strict';
window.EL = window.EL || {};

EL.players = (function () {
  function createSquad(teamIndex, dir) {
    var team = EL.TEAMS[teamIndex];
    return EL.FORMATION.map(function (slot, i) {
      return {
        team: teamIndex, slot: i, role: slot.role,
        name: team.names[i], number: team.numbers[i],
        skin: team.skins[i], hair: team.hairs[i],
        homeX: slot.homeX, homeY: slot.homeY, pace: slot.pace, shootSkill: slot.shoot,
        x: 0, y: 0, vx: 0, vy: 0,
        dirX: dir, dirY: 0, facing: dir > 0 ? 0 : Math.PI,
        stamina: 1, anim: Math.random() * 6, moving: 0,
        kickCd: 0, tackleCd: 0, stun: 0, thinkCd: Math.random() * 0.4,
        dive: 0, celebrate: 0, targetX: 0, targetY: 0, wantSprint: false,
      };
    });
  }

  // Formation anchor in pitch pixels, mirrored when a team defends the
  // right-hand goal (second half, or Tide in the first).
  function homeSpot(p, dir) {
    var P = EL.PITCH;
    var fx = dir > 0 ? p.homeX : 1 - p.homeX;
    return { x: P.x + fx * P.w, y: P.y + p.homeY * P.h };
  }

  function resetPositions(state, kickoffTeam) {
    state.teams.forEach(function (squad, ti) {
      var dir = state.dirs[ti];
      squad.forEach(function (p) {
        var spot = homeSpot(p, dir);
        p.x = spot.x; p.y = spot.y;
        p.vx = 0; p.vy = 0; p.stun = 0; p.dive = 0; p.celebrate = 0;
        p.dirX = dir; p.dirY = 0; p.facing = dir > 0 ? 0 : Math.PI;
        p.targetX = p.x; p.targetY = p.y;
      });
    });
    // The striker and a midfielder step up to the centre spot for kickoff.
    var squad = state.teams[kickoffTeam], dir = state.dirs[kickoffTeam];
    var cx = EL.PITCH.x + EL.PITCH.w / 2, cy = EL.PITCH.y + EL.PITCH.h / 2;
    squad[7].x = cx - dir * 14; squad[7].y = cy;
    squad[5].x = cx - dir * 46; squad[5].y = cy + 34;
    return squad[7];
  }

  // Steer one player toward (tx, ty). Speed is capped by role pace, stamina
  // and whether they are carrying the ball; sprinting drains the tank.
  function steer(p, tx, ty, dt, opts) {
    opts = opts || {};
    var dx = tx - p.x, dy = ty - p.y;
    var d = EL.len(dx, dy);
    var top = 182 * p.pace * (opts.speedMul || 1);
    if (opts.carrying) top *= 0.92;
    if (opts.sprint && p.stamina > 0.04) {
      top *= 1.38;
      p.stamina = Math.max(0, p.stamina - dt * 0.30);
    } else {
      p.stamina = Math.min(1, p.stamina + dt * (opts.carrying ? 0.05 : 0.10));
    }
    top *= 0.78 + 0.22 * p.stamina;
    if (p.stun > 0) { p.stun -= dt; top *= 0.25; }
    var wantX = 0, wantY = 0;
    if (d > 4) {
      var arrive = EL.clamp(d / 46, 0.25, 1);
      wantX = dx / d * top * arrive;
      wantY = dy / d * top * arrive;
    }
    var blend = Math.min(1, dt * (opts.snappy ? 14 : 9));
    p.vx += (wantX - p.vx) * blend;
    p.vy += (wantY - p.vy) * blend;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    var sp = EL.len(p.vx, p.vy);
    p.moving = sp;
    if (sp > 14) {
      p.dirX = p.vx / sp; p.dirY = p.vy / sp;
      p.facing = Math.atan2(p.vy, p.vx);
      p.anim += dt * (4 + sp * 0.055);
    }
    if (p.kickCd > 0) p.kickCd -= dt;
    if (p.tackleCd > 0) p.tackleCd -= dt;
    if (p.dive > 0) p.dive -= dt;
    if (p.celebrate > 0) p.celebrate -= dt;
    var P = EL.PITCH;
    p.x = EL.clamp(p.x, P.x - 26, P.x + P.w + 26);
    p.y = EL.clamp(p.y, P.y - 14, P.y + P.h + 14);
  }

  // Gentle body separation so two players chasing the same ball do not
  // occupy the same pixels.
  function separate(all) {
    for (var i = 0; i < all.length; i++) {
      for (var j = i + 1; j < all.length; j++) {
        var a = all[i], b = all[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = EL.len(dx, dy);
        var min = 24;
        if (d > 0.01 && d < min) {
          var push = (min - d) / d * 0.5;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
      }
    }
  }

  // A standing tackle: lunge at the carrier. Success depends on distance
  // and angle; a miss leaves the tackler briefly off balance.
  function tackle(tackler, carrier, ball) {
    if (tackler.tackleCd > 0 || tackler.stun > 0) return 'cooldown';
    tackler.tackleCd = 1.05;
    var d = EL.dist(tackler.x, tackler.y, carrier.x, carrier.y);
    tackler.vx += (carrier.x - tackler.x) * 3.2;
    tackler.vy += (carrier.y - tackler.y) * 3.2;
    EL.audio.tackle();
    if (d > 42) { tackler.stun = Math.max(tackler.stun, 0.35); return 'miss'; }
    var facingDot = tackler.dirX * carrier.dirX + tackler.dirY * carrier.dirY;
    var chance = 0.62 - (d - 18) * 0.012 - (facingDot > 0.6 ? 0.14 : 0);
    if (Math.random() < chance) {
      ball.owner = tackler;
      ball.lastTouch = tackler.team;
      ball.receiver = null;
      ball.shot = false;
      carrier.stun = Math.max(carrier.stun, 0.45);
      return 'won';
    }
    // Poked loose instead of won cleanly.
    ball.owner = null;
    var away = EL.norm(ball.x - tackler.x + EL.rand(-30, 30), ball.y - tackler.y + EL.rand(-30, 30));
    ball.vx = away.x * 210; ball.vy = away.y * 210;
    ball.lastTouch = tackler.team;
    ball.deadTimer = 0.12;
    tackler.stun = Math.max(tackler.stun, 0.3);
    return 'loose';
  }

  function nearest(squad, x, y, skipKeeper) {
    var best = null, bestD = 1e9;
    squad.forEach(function (p) {
      if (skipKeeper && p.role === 'GK') return;
      var d = EL.dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    });
    return best;
  }

  return {
    createSquad: createSquad, homeSpot: homeSpot,
    resetPositions: resetPositions, steer: steer,
    separate: separate, tackle: tackle, nearest: nearest,
  };
})();
