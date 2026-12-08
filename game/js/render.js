// Rendering: stadium, crowd, pitch markings, goals, players, ball, HUD and
// every overlay screen. The full pitch is always in frame.
'use strict';
window.EL = window.EL || {};

EL.render = (function () {
  var buttons = [];
  var crowd = buildCrowd();

  function buildCrowd() {
    var rnd = EL.seeded(20261207);
    var dots = [];
    var palette = ['#d9d4c5', '#8fa3b8', '#5b6b7f', '#b8574d', '#476b8a',
      '#c9a86a', '#6f8f6a', '#e3e0d8', '#7a5c8f', '#3e4a5a'];
    function fill(x0, y0, x1, y1, tint) {
      for (var y = y0; y < y1; y += 11) {
        for (var x = x0; x < x1; x += 10) {
          if (rnd() < 0.14) continue;
          var color = rnd() < 0.30 ? tint : palette[Math.floor(rnd() * palette.length)];
          dots.push({
            x: x + rnd() * 5, y: y + rnd() * 5, color: color,
            skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'][Math.floor(rnd() * 4)],
            phase: rnd() * 6.28, size: 2.6 + rnd() * 1.6,
          });
        }
      }
    }
    fill(8, 8, 640, 82, '#ff7a1a');       // Ember end of the top stand
    fill(640, 8, 1272, 82, '#12b5c9');    // Tide end
    fill(8, 676, 640, 714, '#ff7a1a');
    fill(640, 676, 1272, 714, '#12b5c9');
    fill(6, 92, 58, 666, '#c9a86a');
    fill(1222, 92, 1274, 666, '#c9a86a');
    return dots;
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || 800) + ' ' + size + 'px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawStands(ctx, state) {
    var grad = ctx.createLinearGradient(0, 0, 0, EL.H);
    grad.addColorStop(0, '#141c2e');
    grad.addColorStop(0.16, '#1d2942');
    grad.addColorStop(0.86, '#1d2942');
    grad.addColorStop(1, '#101827');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, EL.W, EL.H);
    // Tier lines behind the crowd.
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2;
    for (var y = 20; y < 92; y += 18) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(EL.W, y); ctx.stroke(); }
    for (var i = 0; i < crowd.length; i++) {
      var d = crowd[i];
      var bounce = state.crowd > 0.05
        ? Math.abs(Math.sin(state.time * 9 + d.phase)) * state.crowd * 5 : 0;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y - bounce, d.size, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = d.skin;
      ctx.beginPath();
      ctx.arc(d.x, d.y - bounce - d.size - 1.4, d.size * 0.62, 0, 6.283);
      ctx.fill();
    }
    // Stadium name stretched across the top tier, clear of the scoreboard.
    banner(ctx, 862, 28, 356, 34, '#24365a', 'EMBERLIGHT STADIUM');
    // Floodlight glow from the four corners.
    [[70, 30], [1210, 30], [70, 690], [1210, 690]].forEach(function (pos) {
      var g = ctx.createRadialGradient(pos[0], pos[1], 4, pos[0], pos[1], 330);
      g.addColorStop(0, 'rgba(255,246,200,0.30)');
      g.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(pos[0] - 330, pos[1] - 330, 660, 660);
      ctx.fillStyle = '#fff6c8';
      for (var r = 0; r < 2; r++) for (var c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(pos[0] - 18 + c * 12, pos[1] - 8 + r * 13, 4, 0, 6.283);
        ctx.fill();
      }
    });
  }
  function banner(ctx, x, y, w, h, color, label) {
    ctx.fillStyle = color;
    rr(ctx, x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, 19, '#ffffff', 'center', 900);
  }

  function drawBoards(ctx) {
    var P = EL.PITCH;
    var boards = EL.BOARDS;
    var bw = (P.w + 90) / boards.length;
    for (var i = 0; i < boards.length; i++) {
      var x = P.x - 45 + i * bw;
      var colors = ['#123a5e', '#7a2d12', '#0d4d57', '#3d2c63'];
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, P.y - 27, bw - 3, 23);
      ctx.fillRect(x, P.y + P.h + 5, bw - 3, 23);
      text(ctx, boards[i], x + bw / 2 - 1, P.y - 15, 13, '#ffffff', 'center', 800);
      text(ctx, boards[(i + 4) % boards.length], x + bw / 2 - 1, P.y + P.h + 17, 13, '#ffffff', 'center', 800);
    }
  }

  function drawPitch(ctx, state) {
    var P = EL.PITCH;
    ctx.fillStyle = '#1e6b34';
    ctx.fillRect(P.x - 42, P.y - 4, P.w + 84, P.h + 8);
    var stripes = 14, sw = P.w / stripes;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#2c8a44' : '#35a04e';
      ctx.fillRect(P.x + i * sw, P.y, sw + 1, P.h);
    }
    // Mowing sheen and worn patches near the goals.
    var sheen = ctx.createLinearGradient(P.x, P.y, P.x, P.y + P.h);
    sheen.addColorStop(0, 'rgba(255,255,220,0.10)');
    sheen.addColorStop(0.5, 'rgba(255,255,220,0)');
    sheen.addColorStop(1, 'rgba(0,40,10,0.16)');
    ctx.fillStyle = sheen;
    ctx.fillRect(P.x, P.y, P.w, P.h);
    [[P.x + 60, P.y + P.h / 2], [P.x + P.w - 60, P.y + P.h / 2], [P.x + P.w / 2, P.y + P.h / 2]]
      .forEach(function (pos) {
        var g = ctx.createRadialGradient(pos[0], pos[1], 6, pos[0], pos[1], 110);
        g.addColorStop(0, 'rgba(214,196,130,0.20)');
        g.addColorStop(1, 'rgba(214,196,130,0)');
        ctx.fillStyle = g;
        ctx.fillRect(pos[0] - 110, pos[1] - 110, 220, 220);
      });

    ctx.strokeStyle = 'rgba(255,255,255,0.94)';
    ctx.lineWidth = 3;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    var cx = P.x + P.w / 2, cy = P.y + P.h / 2;
    ctx.beginPath(); ctx.moveTo(cx, P.y); ctx.lineTo(cx, P.y + P.h); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 78, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 6.283); ctx.fill();
    [1, -1].forEach(function (side) {
      var gx = side > 0 ? P.x : P.x + P.w;
      var inward = side > 0 ? 1 : -1;
      // Penalty box, six-yard box, spot and arc.
      ctx.strokeRect(Math.min(gx, gx + inward * 158), cy - 152, 158, 304);
      ctx.strokeRect(Math.min(gx, gx + inward * 64), cy - 86, 64, 172);
      ctx.beginPath(); ctx.arc(gx + inward * 112, cy, 4.5, 0, 6.283); ctx.fill();
      ctx.beginPath();
      if (inward > 0) ctx.arc(gx + 112, cy, 66, -0.93, 0.93);
      else ctx.arc(gx - 112, cy, 66, Math.PI - 0.93, Math.PI + 0.93);
      ctx.stroke();
    });
    // Corner arcs.
    [[P.x, P.y, 0], [P.x + P.w, P.y, Math.PI / 2],
     [P.x + P.w, P.y + P.h, Math.PI], [P.x, P.y + P.h, Math.PI * 1.5]]
      .forEach(function (c) {
        ctx.beginPath();
        ctx.arc(c[0], c[1], 16, c[2], c[2] + Math.PI / 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd23e';
        ctx.fillRect(c[0] - 2, c[1] - 16, 4, 16);
        ctx.beginPath();
        ctx.moveTo(c[0] + 2, c[1] - 16);
        ctx.lineTo(c[0] + 15, c[1] - 11);
        ctx.lineTo(c[0] + 2, c[1] - 6);
        ctx.closePath();
        ctx.fillStyle = '#ff7a1a';
        ctx.fill();
      });
    drawGoal(ctx, state, -1);
    drawGoal(ctx, state, 1);
  }

  function drawGoal(ctx, state, side) {
    var P = EL.PITCH, mouth = EL.ball.goalMouth();
    var lineX = side < 0 ? P.x : P.x + P.w;
    var backX = lineX + side * EL.GOAL_DEPTH;
    var ripple = state.netRipple.side === side && state.netRipple.timer > 0
      ? Math.sin(state.time * 34) * 5 * state.netRipple.timer : 0;
    // Net box with a simple mesh.
    ctx.fillStyle = 'rgba(230,242,255,0.20)';
    ctx.beginPath();
    ctx.moveTo(lineX, mouth.top);
    ctx.lineTo(backX + ripple, mouth.top + 12);
    ctx.lineTo(backX + ripple, mouth.bottom - 12);
    ctx.lineTo(lineX, mouth.bottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 5; i++) {
      var t = i / 5;
      ctx.beginPath();
      ctx.moveTo(lineX + (backX - lineX) * t, mouth.top + 12 * t);
      ctx.lineTo(lineX + (backX - lineX) * t, mouth.bottom - 12 * t);
      ctx.stroke();
    }
    for (var j = 1; j < 7; j++) {
      var y = mouth.top + (mouth.bottom - mouth.top) * j / 7;
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(backX + ripple, y + (mouth.cy - y) * 0.18);
      ctx.stroke();
    }
    // Posts and crossbar read as thick white uprights from this angle.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(lineX, mouth.top - 3); ctx.lineTo(lineX, mouth.bottom + 3); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    [mouth.top, mouth.bottom].forEach(function (y) {
      ctx.beginPath(); ctx.arc(lineX, y, 6, 0, 6.283); ctx.fill();
    });
    ctx.lineCap = 'butt';
  }

  function drawBall(ctx, state) {
    var ball = state.ball;
    var scale = 1 + ball.z / 95;
    // Ground shadow stays put while the ball rises: the height cue.
    ctx.fillStyle = 'rgba(0,30,8,' + EL.clamp(0.42 - ball.z / 260, 0.14, 0.42) + ')';
    ctx.beginPath();
    ctx.ellipse(ball.x + 3, ball.y + 8, EL.BALL_R * 1.05, EL.BALL_R * 0.45, 0, 0, 6.283);
    ctx.fill();
    var bx = ball.x, by = ball.y - ball.z * 0.72;
    var r = EL.BALL_R * scale;
    var g = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.4, r * 0.2, bx, by, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#c8d2dc');
    ctx.fillStyle = g;
    ctx.strokeStyle = 'rgba(20,30,40,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1c2733';
    for (var i = 0; i < 5; i++) {
      var a = ball.spin + i * 6.283 / 5;
      var px = bx + Math.cos(a) * r * 0.58, py = by + Math.sin(a) * r * 0.58;
      ctx.beginPath(); ctx.arc(px, py, r * 0.24, 0, 6.283); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(bx, by, r * 0.30, 0, 6.283); ctx.fill();
  }

  function drawPlayer(ctx, state, p) {
    var team = EL.TEAMS[p.team];
    var shirt = p.role === 'GK' ? team.keeper : team.shirt;
    var shirtDark = p.role === 'GK' ? team.keeper : team.shirtDark;
    var run = EL.clamp(p.moving / 190, 0, 1.35);
    var bob = Math.abs(Math.sin(p.anim)) * 2.6 * run;
    var jump = p.celebrate > 0 ? Math.abs(Math.sin(state.time * 7 + p.slot)) * 13 : 0;
    var diveLean = p.dive > 0 ? EL.clamp(p.vy / 320, -1, 1) * 0.85 : 0;
    var x = p.x, y = p.y - bob - jump;
    // Shadow + selection rings on the turf.
    ctx.fillStyle = 'rgba(0,30,8,0.36)';
    ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 17, 14, 5.5, 0, 0, 6.283); ctx.fill();
    if (!state.demo && !state.menuOpen && p === state.controlled) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 17, 19, 8, 0, 0, 6.283); ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(p.x - 8, y - 40); ctx.lineTo(p.x + 8, y - 40); ctx.lineTo(p.x, y - 30);
      ctx.closePath(); ctx.fill();
      text(ctx, p.name.toUpperCase(), p.x, y - 50, 12, '#ffffff', 'center', 900);
    } else if (state.ball.owner === p) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 17, 17, 7.5, 0, 0, 6.283); ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(diveLean + EL.clamp(p.vx / 900, -0.16, 0.16));
    var swing = Math.sin(p.anim) * 10 * run;
    var legSpread = p.role === 'GK' && p.dive > 0 ? 13 : 6;
    // Legs with socks and boots.
    ctx.lineCap = 'round';
    [-1, 1].forEach(function (s) {
      var fx = s * legSpread + (s > 0 ? swing : -swing) * 0.55;
      var fy = 17 - Math.max(0, (s > 0 ? -swing : swing)) * 0.28 - jump * 0.2;
      ctx.strokeStyle = p.skin;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(s * 5, 4); ctx.lineTo(fx, fy - 5); ctx.stroke();
      ctx.strokeStyle = p.role === 'GK' ? '#22262e' : team.socks;
      ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(fx, fy - 6); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = '#14181f';
      ctx.beginPath(); ctx.ellipse(fx + p.dirX * 3, fy + 1.5, 5.5, 3, 0, 0, 6.283); ctx.fill();
    });
    // Arms swing opposite the legs; celebrating arms go up.
    [-1, 1].forEach(function (s) {
      var ax, ay;
      if (p.celebrate > 0) { ax = s * 15; ay = -26; }
      else if (p.role === 'GK') { ax = s * 17; ay = -4 + (p.dive > 0 ? -8 : 0); }
      else { ax = s * 14; ay = 2 + (s > 0 ? swing : -swing) * 0.5; }
      ctx.strokeStyle = shirtDark;
      ctx.lineWidth = 6.4;
      ctx.beginPath(); ctx.moveTo(s * 9, -13); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = p.role === 'GK' ? '#ffffff' : p.skin;
      ctx.beginPath(); ctx.arc(ax, ay, p.role === 'GK' ? 4.6 : 3.6, 0, 6.283); ctx.fill();
    });
    // Shorts, then the shirt with a chest stripe and squad number.
    ctx.fillStyle = team.shorts;
    rr(ctx, -10, -3, 20, 11, 3); ctx.fill();
    var bodyGrad = ctx.createLinearGradient(-11, -20, 11, 0);
    bodyGrad.addColorStop(0, shirt);
    bodyGrad.addColorStop(1, shirtDark);
    ctx.fillStyle = bodyGrad;
    rr(ctx, -11.5, -20, 23, 19, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(10,16,24,0.45)';
    ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.fillRect(-11.5, -13, 23, 4.4);
    text(ctx, String(p.number), 0, -4.5, 11, p.team === 0 ? '#ffffff' : '#ffffff', 'center', 900);
    // Head and hair.
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.arc(0, -27, 7.6, 0, 6.283); ctx.fill();
    ctx.fillStyle = p.hair;
    ctx.beginPath(); ctx.arc(0, -29.4, 7.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(-7.4, -30.5, 14.8, 3.4);
    ctx.restore();
    ctx.lineCap = 'butt';
  }

  function clockLabel(state) {
    var m = Math.floor(state.clock);
    return (m < 10 ? '0' : '') + m + "'";
  }

  function drawScoreboard(ctx, state) {
    var x = 16, y = 12, w = 524, h = 62;
    ctx.fillStyle = 'rgba(8,14,24,0.92)';
    rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2; ctx.stroke();
    // Team colour chips and the big score. The arrow beside a short name
    // shows which way that team attacks, so the half-time swap is clear.
    ctx.fillStyle = EL.TEAMS[0].shirt;
    rr(ctx, x + 12, y + 13, 34, 36, 6); ctx.fill();
    ctx.fillStyle = EL.TEAMS[1].shirt;
    rr(ctx, x + 272, y + 13, 34, 36, 6); ctx.fill();
    text(ctx, EL.TEAMS[0].short + (state.dirs[0] > 0 ? ' ▶' : ' ◀'),
      x + 56, y + 32, 29, '#ffffff', 'left', 900);
    text(ctx, state.score[0] + ' - ' + state.score[1], x + 208, y + 32, 36, '#ffd23e', 'center', 900);
    text(ctx, (state.dirs[1] > 0 ? '▶ ' : '◀ ') + EL.TEAMS[1].short,
      x + 316, y + 32, 29, '#ffffff', 'left', 900);
    ctx.fillStyle = '#ffd23e';
    rr(ctx, x + 432, y + 10, 80, 42, 8); ctx.fill();
    text(ctx, clockLabel(state), x + 472, y + 26, 25, '#16202e', 'center', 900);
    text(ctx, state.half === 1 ? '1ST HALF' : '2ND HALF', x + 472, y + 45, 10.5, '#16202e', 'center', 900);
  }

  function drawHud(ctx, state) {
    if (state.menuOpen) return;
    drawScoreboard(ctx, state);
    if (state.demo) {
      ctx.fillStyle = 'rgba(8,14,24,0.88)';
      rr(ctx, 12, EL.H - 42, 252, 32, 8); ctx.fill();
      text(ctx, 'AI vs AI DEMO — Esc for menu', 24, EL.H - 25, 14.5, '#ffffff', 'left', 900);
      return;
    }
    var p = state.controlled;
    // Stamina and shot-power meters, bottom left over the boards.
    var x = 16, y = EL.H - 58;
    ctx.fillStyle = 'rgba(8,14,24,0.88)';
    rr(ctx, x, y, 252, 46, 9); ctx.fill();
    text(ctx, 'STAMINA', x + 12, y + 13, 11, '#cfe3f5', 'left', 900);
    ctx.fillStyle = '#26344a';
    rr(ctx, x + 82, y + 7, 156, 12, 6); ctx.fill();
    ctx.fillStyle = p && p.stamina > 0.3 ? '#7ee787' : '#ff5d5d';
    if (p) { rr(ctx, x + 82, y + 7, Math.max(8, 156 * p.stamina), 12, 6); ctx.fill(); }
    text(ctx, 'SHOT', x + 12, y + 34, 11, '#cfe3f5', 'left', 900);
    ctx.fillStyle = '#26344a';
    rr(ctx, x + 82, y + 28, 156, 12, 6); ctx.fill();
    if (state.charge > 0) {
      ctx.fillStyle = state.charge > 0.86 ? '#ff5d5d' : '#ffd23e';
      rr(ctx, x + 82, y + 28, Math.max(8, 156 * state.charge), 12, 6); ctx.fill();
    }
    ctx.fillStyle = 'rgba(8,14,24,0.88)';
    rr(ctx, EL.W - 592, EL.H - 40, 576, 30, 8); ctx.fill();
    text(ctx, 'J pass · L through · hold SPACE shoot · SHIFT sprint · Q switch · P pause',
      EL.W - 28, EL.H - 24, 13.5, '#ffffff', 'right', 700);
    if (EL.audio.isMuted()) {
      text(ctx, 'MUTED (M)', EL.W - 16, 30, 14, '#ffd23e', 'right', 900);
    }
  }

  function drawBanner(ctx, state) {
    if (state.banner.timer <= 0 || !state.banner.title) return;
    var a = EL.clamp(state.banner.timer / 0.35, 0, 1);
    var scale = 1 + (1 - a) * 0.12;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(EL.W / 2, 238);
    ctx.scale(scale, scale);
    var big = state.banner.title === 'GOAL!';
    ctx.fillStyle = big ? 'rgba(217,84,13,0.94)' : 'rgba(8,14,24,0.90)';
    rr(ctx, -280, -50, 560, state.banner.sub ? 102 : 80, 16); ctx.fill();
    ctx.strokeStyle = big ? '#ffd23e' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3; ctx.stroke();
    text(ctx, state.banner.title, 0, state.banner.sub ? -20 : 0, big ? 56 : 40, '#ffffff', 'center', 900);
    if (state.banner.sub) text(ctx, state.banner.sub, 0, 27, 21, '#ffe9c9', 'center', 800);
    ctx.restore();
  }

  function drawParticles(ctx, state) {
    state.particles.forEach(function (c) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = EL.clamp(c.life, 0, 1);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  function button(ctx, state, id, x, y, w, h, label, primary) {
    var hover = EL.input.mouse.x >= x && EL.input.mouse.x <= x + w &&
                EL.input.mouse.y >= y && EL.input.mouse.y <= y + h;
    ctx.fillStyle = primary ? (hover ? '#ff8c33' : '#f26d12') : (hover ? '#2b3d5c' : '#1b2942');
    rr(ctx, x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = primary ? '#ffd9ae' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, primary ? 23 : 18, '#ffffff', 'center', 900);
    buttons.push({ id: id, x: x, y: y, w: w, h: h });
    void state;
  }

  function kitCard(ctx, teamIndex, x, y) {
    var team = EL.TEAMS[teamIndex];
    ctx.fillStyle = 'rgba(8,14,24,0.88)';
    rr(ctx, x, y, 252, 86, 12); ctx.fill();
    ctx.strokeStyle = team.shirt;
    ctx.lineWidth = 3; ctx.stroke();
    // Mini shirt swatch.
    ctx.fillStyle = team.shirt;
    rr(ctx, x + 16, y + 16, 44, 40, 8); ctx.fill();
    ctx.fillStyle = team.trim;
    ctx.fillRect(x + 16, y + 32, 44, 7);
    ctx.fillStyle = team.shorts;
    ctx.fillRect(x + 20, y + 56, 36, 14);
    text(ctx, team.name, x + 74, y + 30, 21, '#ffffff', 'left', 900);
    text(ctx, teamIndex === 0 ? 'You control Ember' : 'Computer controlled',
      x + 74, y + 56, 14, '#cfe3f5', 'left', 700);
  }

  function drawMenu(ctx, state) {
    ctx.fillStyle = 'rgba(5,10,18,0.55)';
    ctx.fillRect(0, 0, EL.W, EL.H);
    text(ctx, 'EMBERLIGHT DERBY', EL.W / 2, 84, 66, '#ffffff', 'center', 900);
    text(ctx, '8-a-side arcade football under the floodlights — Ember City vs Tide Rovers',
      EL.W / 2, 132, 20, '#ffe9c9', 'center', 700);
    kitCard(ctx, 0, 238, 172);
    text(ctx, 'VS', EL.W / 2, 215, 34, '#ffd23e', 'center', 900);
    kitCard(ctx, 1, 790, 172);
    var bx = EL.W / 2 - 170;
    button(ctx, state, 'kickoff', bx, 286, 340, 60, '▶  KICK OFF', true);
    button(ctx, state, 'duration', bx, 360, 164, 48,
      'Match: ' + (state.duration / 60) + ' min', false);
    button(ctx, state, 'difficulty', bx + 176, 360, 164, 48,
      EL.DIFFICULTY[state.difficulty].label, false);
    button(ctx, state, 'demo', bx, 420, 164, 48, 'Watch AI vs AI', false);
    button(ctx, state, 'help', bx + 176, 420, 164, 48, 'How to play', false);
    // Controls strip along the bottom of the menu.
    ctx.fillStyle = 'rgba(8,14,24,0.88)';
    rr(ctx, 190, 496, 900, 128, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 2; ctx.stroke();
    EL.CONTROLS.forEach(function (row, i) {
      var col = i % 4, line = Math.floor(i / 4);
      var x = 226 + col * 222, y = 532 + line * 52;
      text(ctx, row[0], x, y, 15, '#ffd23e', 'left', 900);
      text(ctx, row[1], x, y + 21, 14.5, '#ffffff', 'left', 700);
    });
    text(ctx, 'Pass into space, sprint when it matters, and mind the stamina bar. Enter also kicks off.',
      EL.W / 2, 640, 16, 'rgba(255,255,255,0.95)', 'center', 700);
    if (state.help) drawHelp(ctx, state);
  }

  function drawHelp(ctx, state) {
    ctx.fillStyle = 'rgba(5,10,18,0.78)';
    ctx.fillRect(0, 0, EL.W, EL.H);
    ctx.fillStyle = '#101c2e';
    rr(ctx, 290, 96, 700, 528, 18); ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'HOW TO PLAY', EL.W / 2, 140, 38, '#ffffff', 'center', 900);
    var lines = [
      'You are Ember City (orange). Score more than Tide Rovers in 90 minutes.',
      'Teams swap ends at half time — check the arrow under the scoreboard.',
      '',
      'J passes to the teammate your movement points at, led into their run.',
      'L plays a through ball into space for a runner to chase.',
      'Hold SPACE to charge a shot; aim the corner with W / S. Overcharging',
      'lifts the ball and can send it wide.',
      'SHIFT sprints but drains stamina. Q switches to the nearest player.',
      'Without the ball, J tackles; the nearest teammate presses for you.',
      'Throw-ins, corners and goal kicks restart play automatically.',
    ];
    lines.forEach(function (line, i) {
      text(ctx, line, EL.W / 2, 190 + i * 30, 18.5, '#e8f2fb', 'center', 600);
    });
    button(ctx, state, 'close-help', EL.W / 2 - 110, 540, 220, 52, 'Back', true);
  }

  function drawPause(ctx, state) {
    ctx.fillStyle = 'rgba(5,10,18,0.68)';
    ctx.fillRect(0, 0, EL.W, EL.H);
    text(ctx, 'PAUSED', EL.W / 2, 190, 58, '#ffffff', 'center', 900);
    text(ctx, EL.TEAMS[0].short + ' ' + state.score[0] + ' - ' + state.score[1] + ' ' +
      EL.TEAMS[1].short + '   ·   ' + clockLabel(state), EL.W / 2, 242, 24, '#ffd23e', 'center', 800);
    var bx = EL.W / 2 - 150;
    button(ctx, state, 'resume', bx, 292, 300, 56, 'Resume', true);
    button(ctx, state, 'restart', bx, 362, 300, 52, 'Restart match', false);
    button(ctx, state, 'menu', bx, 428, 300, 52, 'Main menu', false);
  }

  function drawFullTime(ctx, state) {
    ctx.fillStyle = 'rgba(5,10,18,0.52)';
    ctx.fillRect(0, 0, EL.W, EL.H);
    var x = EL.W / 2 - 330, y = 104, w = 660, h = 472;
    ctx.fillStyle = 'rgba(10,18,30,0.95)';
    rr(ctx, x, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3; ctx.stroke();
    text(ctx, 'FULL TIME', EL.W / 2, y + 52, 44, '#ffffff', 'center', 900);
    kitCard(ctx, 0, x + 42, y + 86);
    kitCard(ctx, 1, x + w - 294, y + 86);
    text(ctx, state.score[0] + ' - ' + state.score[1], EL.W / 2, y + 216, 54, '#ffd23e', 'center', 900);
    var verdict = state.score[0] > state.score[1] ? 'EMBER CITY WIN THE DERBY!'
      : state.score[1] > state.score[0] ? 'TIDE ROVERS TAKE IT'
      : 'HONOURS EVEN — A DRAW';
    text(ctx, verdict, EL.W / 2, y + 256, 26, '#ffffff', 'center', 900);
    var poss = state.stats[0].possession + state.stats[1].possession || 1;
    var rows = [
      ['Shots', state.stats[0].shots, state.stats[1].shots],
      ['Passes', state.stats[0].passes, state.stats[1].passes],
      ['Possession', Math.round(state.stats[0].possession / poss * 100) + '%',
        Math.round(state.stats[1].possession / poss * 100) + '%'],
    ];
    rows.forEach(function (row, i) {
      var ry = y + 296 + i * 36;
      text(ctx, String(row[1]), EL.W / 2 - 120, ry, 22, '#ffb37a', 'center', 900);
      text(ctx, row[0], EL.W / 2, ry, 18, '#cfe3f5', 'center', 700);
      text(ctx, String(row[2]), EL.W / 2 + 120, ry, 22, '#8fe3f2', 'center', 900);
    });
    button(ctx, state, 'rematch', EL.W / 2 - 272, y + h - 76, 256, 56, '▶  REMATCH', true);
    button(ctx, state, 'menu', EL.W / 2 + 16, y + h - 76, 256, 56, 'Main menu', false);
  }

  function draw(ctx, state) {
    buttons = [];
    drawStands(ctx, state);
    drawBoards(ctx);
    drawPitch(ctx, state);
    var actors = state.teams[0].concat(state.teams[1])
      .slice().sort(function (a, b) { return a.y - b.y; });
    actors.forEach(function (p) { drawPlayer(ctx, state, p); });
    drawBall(ctx, state);
    drawParticles(ctx, state);
    // Soft vignette to seat the floodlit pitch in the night.
    var v = ctx.createRadialGradient(EL.W / 2, EL.H / 2, EL.H * 0.42, EL.W / 2, EL.H / 2, EL.H * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,10,0.34)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, EL.W, EL.H);
    drawHud(ctx, state);
    if (!state.menuOpen) drawBanner(ctx, state);
    if (state.menuOpen) drawMenu(ctx, state);
    else if (state.mode === 'pause') drawPause(ctx, state);
    else if (state.mode === 'fulltime' && state.banner.timer <= 0) drawFullTime(ctx, state);
    else if (state.help) drawHelp(ctx, state);
  }

  return {
    draw: draw,
    buttons: function () { return buttons; },
  };
})();
