// Entry point: canvas setup, the frame loop, menu wiring and shortcuts.
// An AI-vs-AI demo plays behind the title screen so the stadium is alive
// from the first second.
'use strict';
window.EL = window.EL || {};

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  EL.input.attach(canvas);

  var state = EL.match.create();
  state.menuOpen = true;
  EL.match.toMenu(state);
  state.menuOpen = true;
  var pausedFrom = 'play';

  function startHumanMatch() {
    EL.audio.unlock();
    EL.audio.click();
    state.menuOpen = false;
    state.help = false;
    EL.match.startMatch(state, false);
  }
  function startDemo() {
    EL.audio.unlock();
    EL.audio.click();
    state.menuOpen = false;
    state.help = false;
    EL.match.startMatch(state, true);
    EL.match.setBanner(state, 'AI vs AI', 'Ember City vs Tide Rovers — Esc for menu', 2.2);
  }
  function backToMenu() {
    EL.audio.click();
    EL.match.toMenu(state);
    state.menuOpen = true;
    state.help = false;
  }

  function handleButton(id) {
    if (id === 'kickoff' || id === 'rematch' || id === 'restart') startHumanMatch();
    else if (id === 'demo') startDemo();
    else if (id === 'menu') backToMenu();
    else if (id === 'resume') { state.mode = pausedFrom; EL.audio.click(); }
    else if (id === 'help') { state.help = true; EL.audio.click(); }
    else if (id === 'close-help') { state.help = false; EL.audio.click(); }
    else if (id === 'duration') {
      var i = EL.DURATIONS.indexOf(state.duration);
      state.duration = EL.DURATIONS[(i + 1) % EL.DURATIONS.length];
      EL.audio.click();
    } else if (id === 'difficulty') {
      var order = ['casual', 'pro', 'legend'];
      state.difficulty = order[(order.indexOf(state.difficulty) + 1) % order.length];
      EL.audio.click();
    }
  }

  function handleClicks() {
    if (!EL.input.mouse.clicked) return;
    var list = EL.render.buttons();
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (EL.input.mouse.x >= b.x && EL.input.mouse.x <= b.x + b.w &&
          EL.input.mouse.y >= b.y && EL.input.mouse.y <= b.y + b.h) {
        handleButton(b.id);
        return;
      }
    }
  }

  function handleShortcuts() {
    var input = EL.input;
    if (input.hit('m')) EL.audio.toggleMute();
    if (input.hit('h') && !state.menuOpen) state.help = !state.help;
    if (state.menuOpen) {
      if (input.hit('enter')) startHumanMatch();
      if (input.hit('escape')) state.help = false;
      return;
    }
    if (input.hit('p', 'escape')) {
      if (state.demo) { backToMenu(); return; }
      if (state.mode === 'pause') state.mode = pausedFrom;
      else if (state.mode !== 'fulltime') { pausedFrom = state.mode; state.mode = 'pause'; }
    }
    if (state.mode === 'fulltime' && input.hit('enter')) startHumanMatch();
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleClicks();
    handleShortcuts();
    // Two physics substeps keep fast shots from tunnelling through players.
    var steps = 2;
    for (var i = 0; i < steps; i++) EL.match.update(state, dt / steps);
    EL.render.draw(ctx, state);
    EL.input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Small public handle: handy for embedding, testing and curious players
  // in the console. It only exposes what the screen already shows.
  window.Emberlight = {
    state: state,
    kickOff: startHumanMatch,
    watchDemo: startDemo,
    mainMenu: backToMenu,
    setMatchSeconds: function (seconds) { state.duration = seconds; },
    setDifficulty: function (name) {
      if (EL.DIFFICULTY[name]) state.difficulty = name;
    },
  };
})();
