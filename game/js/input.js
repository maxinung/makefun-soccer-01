// Keyboard and mouse state. Held keys are polled each frame; one-shot
// presses are queued so a tap between frames is never lost.
'use strict';
window.EL = window.EL || {};

EL.input = (function () {
  var held = {};
  var pressed = {};
  var mouse = { x: 0, y: 0, clicked: false, down: false };
  var canvas = null;

  var GAME_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ',
    'w', 'a', 's', 'd', 'j', 'k', 'l', 'q', 'p', 'm', 'h', 'z', 'x', 'c',
    'shift', 'tab', 'enter', 'escape'];

  function keyName(e) {
    var k = (e.key || '').toLowerCase();
    return k === ' ' ? ' ' : k;
  }

  function attach(el) {
    canvas = el;
    window.addEventListener('keydown', function (e) {
      var k = keyName(e);
      if (GAME_KEYS.indexOf(k) >= 0) e.preventDefault();
      if (!held[k]) pressed[k] = true;
      held[k] = true;
      EL.audio.unlock();
    });
    window.addEventListener('keyup', function (e) { held[keyName(e)] = false; });
    window.addEventListener('blur', function () { held = {}; mouse.down = false; });
    el.addEventListener('mousemove', function (e) { updateMouse(e); });
    el.addEventListener('mousedown', function (e) {
      updateMouse(e);
      mouse.down = true;
      mouse.clicked = true;
      EL.audio.unlock();
    });
    window.addEventListener('mouseup', function () { mouse.down = false; });
    el.addEventListener('touchstart', function (e) {
      if (e.touches[0]) { updateMouse(e.touches[0]); mouse.clicked = true; }
      e.preventDefault();
    }, { passive: false });
  }

  function updateMouse(e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (EL.W / r.width);
    mouse.y = (e.clientY - r.top) * (EL.H / r.height);
  }

  function down() {
    for (var i = 0; i < arguments.length; i++) if (held[arguments[i]]) return true;
    return false;
  }
  function hit() {
    for (var i = 0; i < arguments.length; i++) if (pressed[arguments[i]]) return true;
    return false;
  }
  // Movement vector from WASD / arrows, normalised so diagonals are not faster.
  function moveVector() {
    var x = 0, y = 0;
    if (down('a', 'arrowleft')) x -= 1;
    if (down('d', 'arrowright')) x += 1;
    if (down('w', 'arrowup')) y -= 1;
    if (down('s', 'arrowdown')) y += 1;
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    return { x: x, y: y };
  }
  function endFrame() { pressed = {}; mouse.clicked = false; }

  return {
    attach: attach, down: down, hit: hit, moveVector: moveVector,
    endFrame: endFrame, mouse: mouse,
  };
})();
