/* Aurora Ring Courier — every sound is synthesised; no audio files. */
(function () {
  'use strict';
  var ARC = window.ARC;

  ARC.createAudioSynth = function createAudioSynth() {
    var ctx = null, master = null, engineOsc = null, engineGain = null;
    var windSource = null, windGain = null, muted = false;

    function ensureContext() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.46;
      master.connect(ctx.destination);
      /* Piston engine: two detuned saws through a low-pass. */
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 520;
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 72;
      var sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 36;
      engineOsc.connect(filter); sub.connect(filter);
      filter.connect(engineGain); engineGain.connect(master);
      engineOsc.start(); sub.start();
      /* Wind: looped filtered noise. */
      var len = ctx.sampleRate * 2;
      var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSource = ctx.createBufferSource(); windSource.buffer = buffer; windSource.loop = true;
      var windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass'; windFilter.frequency.value = 700; windFilter.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0;
      windSource.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
      windSource.start();
      return true;
    }

    function tone(freq, dur, type, volume, slideTo, delay) {
      if (!ensureContext()) return;
      var t = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(volume || 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain); gain.connect(master);
      osc.start(t); osc.stop(t + dur + 0.05);
    }

    function noiseBurst(dur, volume, filterFreq) {
      if (!ensureContext()) return;
      var len = Math.floor(ctx.sampleRate * dur);
      var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buffer.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buffer;
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = filterFreq || 900;
      var gain = ctx.createGain(); gain.gain.value = volume;
      src.connect(filter); filter.connect(gain); gain.connect(master);
      src.start();
    }

    return {
      unlock: function unlockAudio() { ensureContext(); },
      toggleMute: function toggleMute() {
        muted = !muted;
        if (master) master.gain.value = muted ? 0 : 0.5;
        return muted;
      },
      isMuted: function isMuted() { return muted; },
      updateEngine: function updateEngine(plane, running) {
        if (!ctx || !engineOsc) return;
        var rpm = running ? 52 + plane.throttle * 88 + (plane.boosting ? 26 : 0) : 0;
        engineOsc.frequency.setTargetAtTime(Math.max(30, rpm), ctx.currentTime, 0.08);
        engineGain.gain.setTargetAtTime(running ? 0.05 + plane.throttle * 0.07 : 0, ctx.currentTime, 0.1);
        windGain.gain.setTargetAtTime(running ? Math.min(0.16, plane.speed / 900) : 0, ctx.currentTime, 0.15);
      },
      ringChime: function ringChime(combo) {
        var base = 660 * Math.pow(1.059, Math.min(combo, 8));
        tone(base, 0.34, 'sine', 0.22); tone(base * 1.5, 0.42, 'sine', 0.16, null, 0.07);
      },
      parcelThunk: function parcelThunk(good) {
        tone(good ? 520 : 190, 0.28, 'triangle', 0.24, good ? 780 : 130);
        if (good) tone(1040, 0.3, 'sine', 0.14, null, 0.1);
      },
      stallWarning: function stallWarning() { tone(880, 0.16, 'square', 0.07); tone(880, 0.16, 'square', 0.07, null, 0.2); },
      scrape: function scrape() { noiseBurst(0.22, 0.22, 2400); },
      crash: function crash() { noiseBurst(0.9, 0.5, 500); tone(90, 0.8, 'sine', 0.34, 38); },
      fanfare: function fanfare() {
        [523, 659, 784, 1047].forEach(function note(freq, i) {
          tone(freq, 0.5, 'triangle', 0.2, null, i * 0.13);
        });
      },
      click: function click() { tone(740, 0.07, 'triangle', 0.12); }
    };
  };
})();
