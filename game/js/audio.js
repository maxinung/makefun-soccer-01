// All sound is synthesised live with WebAudio: whistle, kicks, crowd bed and
// goal cheers. No audio files are loaded, so the game stays fully offline.
'use strict';
window.EL = window.EL || {};

EL.audio = (function () {
  var ctx = null, master = null, crowdGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);
    startCrowdBed();
    return true;
  }

  function noiseBuffer(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28; // soften into a crowd-like wash
      data[i] = last * 1.6;
    }
    return buf;
  }

  function startCrowdBed() {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(4);
    src.loop = true;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.55;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.035;
    src.connect(filter); filter.connect(crowdGain); crowdGain.connect(master);
    src.start();
    // Slow swells so the terrace breathes even during quiet passages.
    (function swell() {
      if (!ctx) return;
      var t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
      crowdGain.gain.linearRampToValueAtTime(0.028 + Math.random() * 0.035, t + 2.4);
      setTimeout(swell, 2600);
    })();
  }

  function tone(freqA, freqB, seconds, type, gain, when) {
    if (!ensure()) return;
    var t = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + seconds + 0.02);
  }

  function noiseBurst(seconds, filterFreq, gain, type) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(Math.max(0.1, seconds));
    var filter = ctx.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    var g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t); src.stop(t + seconds + 0.02);
  }

  return {
    unlock: function () { ensure(); },
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.85;
      return muted;
    },
    // Referee whistle: a piercing warble. `blasts` repeats it (full time = 3).
    whistle: function (blasts) {
      if (!ensure()) return;
      var n = blasts || 1;
      for (var i = 0; i < n; i++) {
        var t = ctx.currentTime + i * 0.34;
        var osc = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 2350;
        lfo.frequency.value = 38;
        lg.gain.value = 260;
        lfo.connect(lg); lg.connect(osc.frequency);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.055, t + 0.02);
        g.gain.setValueAtTime(0.055, t + (n > 1 && i === n - 1 ? 0.5 : 0.2));
        g.gain.exponentialRampToValueAtTime(0.0001, t + (n > 1 && i === n - 1 ? 0.62 : 0.27));
        osc.connect(g); g.connect(master);
        osc.start(t); lfo.start(t);
        osc.stop(t + 0.7); lfo.stop(t + 0.7);
      }
    },
    kick: function (power) {
      var p = EL.clamp(power || 0.4, 0, 1);
      tone(150 + p * 60, 48, 0.13 + p * 0.08, 'sine', 0.16 + p * 0.3);
      noiseBurst(0.06, 900, 0.05 + p * 0.08, 'lowpass');
    },
    bounce: function () { tone(210, 90, 0.07, 'sine', 0.05); },
    post: function () { tone(1180, 1150, 0.5, 'triangle', 0.12); tone(1770, 1740, 0.34, 'sine', 0.05); },
    tackle: function () { noiseBurst(0.12, 420, 0.14, 'lowpass'); },
    save: function () { noiseBurst(0.16, 700, 0.16, 'bandpass'); tone(180, 70, 0.12, 'sine', 0.12); },
    click: function () { tone(760, 620, 0.06, 'triangle', 0.07); },
    // Goal roar: crowd bed surges while a bright noise wave rolls over it.
    cheer: function (big) {
      if (!ensure()) return;
      var t = ctx.currentTime;
      if (crowdGain) {
        crowdGain.gain.cancelScheduledValues(t);
        crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
        crowdGain.gain.linearRampToValueAtTime(big ? 0.34 : 0.2, t + 0.22);
        crowdGain.gain.exponentialRampToValueAtTime(0.045, t + 3.4);
      }
      noiseBurst(2.6, 1050, big ? 0.30 : 0.18, 'bandpass');
      noiseBurst(1.8, 560, 0.16, 'bandpass');
      for (var i = 0; i < 5; i++) tone(520 + Math.random() * 620, 700 + Math.random() * 500, 0.32, 'triangle', 0.018, i * 0.13);
    },
    groan: function () { noiseBurst(1.1, 380, 0.12, 'bandpass'); },
  };
})();
