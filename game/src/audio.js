/* ============================================================
   REEFTURN AUDIO — every sound is synthesised with WebAudio.
   Notes climb a pentatonic scale as chains and cascades grow.
   ============================================================ */
const Sound = (() => {
  let ctx = null, master, sfx, music, verb, verbIn, lowpass, limiter;
  let sfxOn = true, musicOn = true, started = false, musicTimer = null, musicMood = 'game';
  const SFX_GAIN = 1.15, MUSIC_GAIN = 0.3;   // loud enough for phone speakers; the limiter catches stacked peaks
  const SCALE = [0, 2, 4, 7, 9];
  const note = i => { const o = Math.floor(i / 5), s = SCALE[((i % 5) + 5) % 5]; return 261.63 * Math.pow(2, (o * 12 + s) / 12); };

  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return buf;
  }
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = 0.9;
    // brick-wall-ish limiter: stacked pops, blasts and chords never clip small phone speakers
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9; limiter.knee.value = 4; limiter.ratio.value = 16; limiter.attack.value = 0.002; limiter.release.value = 0.12;
    master.connect(limiter); limiter.connect(ctx.destination);
    lowpass = ctx.createBiquadFilter(); lowpass.type = 'lowpass'; lowpass.frequency.value = 9000; lowpass.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = sfxOn ? SFX_GAIN : 0; sfx.connect(lowpass);
    music = ctx.createGain(); music.gain.value = musicOn ? MUSIC_GAIN : 0; music.connect(lowpass);
    verb = ctx.createConvolver(); verb.buffer = impulse(2.4, 2.6);
    verbIn = ctx.createGain(); verbIn.gain.value = 0.35; verbIn.connect(verb); verb.connect(lowpass);
    return true;
  }
  function unlock() {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (!started) { started = true; if (musicOn) startMusic(); }
  }
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(freq, opt) {
    if (!ctx || !sfxOn) return;
    opt = opt || {};
    const t = ctx.currentTime + (opt.delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(Math.min(freq, 20000), t);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opt.slide), t + (opt.dur || 0.3));
    env(g, t, opt.a || 0.005, opt.vol || 0.3, opt.dur || 0.3);
    o.connect(g); g.connect(sfx); if (opt.verb !== false) g.connect(verbIn);
    o.start(t); o.stop(t + (opt.a || 0.005) + (opt.dur || 0.3) + 0.05);
    if (opt.fm) {
      const m = ctx.createOscillator(), mg = ctx.createGain();
      m.frequency.value = Math.min(freq * opt.fm, 20000);   // keep every modulator inside what audio hardware can play mg.gain.value = freq * 0.6;
      mg.gain.setValueAtTime(freq * 0.6, t); mg.gain.exponentialRampToValueAtTime(1, t + (opt.dur || 0.3));
      m.connect(mg); mg.connect(o.frequency); m.start(t); m.stop(t + (opt.dur || 0.3) + 0.05);
    }
  }
  function noise(opt) {
    if (!ctx || !sfxOn) return;
    opt = opt || {};
    const t = ctx.currentTime + (opt.delay || 0), dur = opt.dur || 0.4;
    const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = opt.ftype || 'bandpass'; f.Q.value = opt.q || 1.2;
    f.frequency.setValueAtTime(opt.f0 || 400, t); f.frequency.exponentialRampToValueAtTime(opt.f1 || 2400, t + dur);
    const g = ctx.createGain(); env(g, t, opt.a || 0.02, opt.vol || 0.25, dur);
    src.connect(f); f.connect(g); g.connect(sfx); g.connect(verbIn);
    src.start(t); src.stop(t + dur + 0.1);
  }
  let lastPop = -1;
  const api = {
    unlock,
    get ready() { return !!ctx; },
    get state() { return ctx ? ctx.state : 'not started'; },
    get rate() { return ctx ? ctx.sampleRate : 0; },
    setSfx(v) { sfxOn = v; if (sfx) sfx.gain.value = v ? SFX_GAIN : 0; },
    setMusic(v) { musicOn = v; if (music) music.gain.value = v ? MUSIC_GAIN : 0; if (v && started) startMusic(); if (!v) stopMusic(); },
    setMood(m) { musicMood = m; },
    link(i) { tone(note(7 + Math.min(i, 14)), { type: 'triangle', dur: 0.32, vol: 0.22, fm: 2.01 }); tone(note(12 + Math.min(i, 14)), { type: 'sine', dur: 0.2, vol: 0.06, delay: 0.01 }); },
    unlink() { tone(note(5), { type: 'sine', dur: 0.12, vol: 0.08, slide: 0.7 }); },
    pop(level) {
      if (!ctx) return;
      const now = ctx.currentTime; if (now - lastPop < 0.028) return; lastPop = now;
      const f = 420 + Math.random() * 160 + (level || 0) * 40;
      tone(f, { type: 'sine', dur: 0.14, vol: 0.3, slide: 0.45, verb: false });
      tone(f * 2.5, { type: 'sine', dur: 0.06, vol: 0.09, delay: 0.01, verb: false });
    },
    // the music answers a chain reaction: each wave adds a layer. Bells climb the current chord, a soft
    // heartbeat joins from the fourth wave, and a Tidal Wave rolls a swell of noise underneath
    swell(m) {
      if (!ctx || !musicOn || m < 2) return;
      const t = ctx.currentTime + 0.02, ch = CHORDS[(chordIdx + CHORDS.length - 1) % CHORDS.length];
      const n = Math.min(m + 1, 8);
      for (let k = 0; k < n; k++) bell(146.83 * Math.pow(2, (ch[k % ch.length] + 12 * (1 + Math.floor(k / ch.length))) / 12), t + k * 0.075, 0.035 + 0.006 * Math.min(m, 7));
      if (m >= 4) for (let k = 0; k < 2; k++) {
        const o = ctx.createOscillator(), g = ctx.createGain(), at = t + k * 0.42;
        o.type = 'sine'; o.frequency.setValueAtTime(82, at); o.frequency.exponentialRampToValueAtTime(48, at + 0.3);
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
        o.connect(g); g.connect(music); o.start(at); o.stop(at + 0.4);
      }
      if (m >= 5) noise({ f0: 180, f1: 1600, dur: 1.4, vol: 0.12, q: 0.6 });
    },
    cascade(m) {
      const root = 5 + Math.min(m, 10) * 2;
      [0, 2, 4].forEach((k, i) => tone(note(root + k), { type: 'triangle', dur: 0.5, vol: 0.12, delay: i * 0.05, fm: 3 }));
    },
    blast(kind) {
      noise({ f0: 300, f1: 4200, dur: 0.45, vol: 0.22, q: 0.8 });
      tone(kind === 'big' ? 95 : 140, { type: 'sine', dur: 0.5, vol: 0.4, slide: 0.35, verb: false });
    },
    whirl() {
      // a draining swirl: a filtered sweep falling away, with a spiral of notes going down
      noise({ f0: 3200, f1: 180, dur: 0.95, vol: 0.24, q: 3, ftype: 'bandpass' });
      tone(220, { type: 'sine', dur: 0.9, vol: 0.32, slide: 0.4, verb: false });
      for (let i = 0; i < 7; i++) tone(note(16 - i * 2), { type: 'triangle', dur: 0.22, vol: 0.09, delay: i * 0.07, fm: 3 });
    },
    surge() {
      // the wave builds, then crashes
      noise({ f0: 200, f1: 5200, dur: 0.55, vol: 0.2, q: 0.7 });
      noise({ f0: 4800, f1: 300, dur: 1.1, vol: 0.28, q: 0.6, delay: 0.45 });
      tone(70, { type: 'sine', dur: 1.2, vol: 0.42, slide: 0.6, verb: false, delay: 0.42 });
      [0, 2, 3, 5].forEach((k, i) => tone(note(10 + k), { type: 'triangle', dur: 0.4, vol: 0.1, delay: 0.5 + i * 0.06, fm: 2 }));
    },
    starfire() { [0, 2, 4, 5].forEach((k, i) => tone(note(12 + k), { type: 'triangle', dur: 0.25, vol: 0.09, delay: i * 0.035, fm: 3 })); },
    surgeReady() { [0, 2, 4, 5].forEach((k, i) => tone(note(8 + k), { type: 'sine', dur: 0.4, vol: 0.12, delay: i * 0.08, fm: 2 })); },
    make(sp) {
      const base = sp === 'lev' ? 12 : sp === 'prism' ? 10 : sp === 'pulse' ? 8 : sp === 'star' ? 11 : 7;
      [0, 2, 4, 5].forEach((k, i) => tone(note(base + k), { type: 'sine', dur: 0.35, vol: 0.14, delay: i * 0.06, fm: 2 }));
    },
    legendary() {
      noise({ f0: 150, f1: 6000, dur: 1.4, vol: 0.3, q: 0.6 });
      tone(65, { type: 'sine', dur: 1.4, vol: 0.45, slide: 0.5, verb: false });
      for (let i = 0; i < 10; i++) tone(note(10 + i), { type: 'triangle', dur: 0.5, vol: 0.12, delay: 0.1 + i * 0.07, fm: 2 });
    },
    bubble() { tone(900, { type: 'sine', dur: 0.12, vol: 0.12, slide: 1.8 }); tone(1400, { type: 'sine', dur: 0.08, vol: 0.06, delay: 0.04, slide: 1.5 }); },
    crack() { noise({ f0: 1800, f1: 400, dur: 0.16, vol: 0.2, q: 2, ftype: 'bandpass' }); tone(220, { type: 'square', dur: 0.06, vol: 0.04, verb: false }); },
    thaw() { tone(1800 + Math.random() * 400, { type: 'sine', dur: 0.22, vol: 0.06, slide: 0.8 }); },
    pearl() { [0, 4, 7, 12].forEach((k, i) => tone(note(14) * Math.pow(2, k / 12), { type: 'sine', dur: 0.6, vol: 0.12, delay: i * 0.07, fm: 3.5 })); },
    tide() { noise({ f0: 260, f1: 1500, dur: 0.3, vol: 0.13, q: 0.6 }); tone(104, { type: 'sine', dur: 0.32, vol: 0.2, slide: 0.62, verb: false }); },
    chime(n) { const k = Math.min(n || 1, 7); tone(note(10 + k * 2), { type: 'sine', dur: 0.3, vol: 0.08, fm: k > 4 ? 2 : 3 }); },
    whoosh() { noise({ f0: 200, f1: 1600, dur: 0.35, vol: 0.1, q: 0.7 }); },
    ui() { tone(note(9), { type: 'sine', dur: 0.08, vol: 0.12, verb: false }); },
    deny() { tone(180, { type: 'triangle', dur: 0.16, vol: 0.12, slide: 0.8, verb: false }); },
    win() { [0, 2, 4, 5, 7, 9, 10].forEach((k, i) => tone(note(7 + k), { type: 'triangle', dur: 0.5, vol: 0.14, delay: i * 0.09, fm: 2 })); },
    star(i) { tone(note(12 + i * 2), { type: 'sine', dur: 0.45, vol: 0.18, fm: 3 }); tone(note(17 + i * 2), { type: 'sine', dur: 0.3, vol: 0.08, delay: 0.05 }); },
    lose() { [4, 3, 1, 0].forEach((k, i) => tone(note(5 + k), { type: 'sine', dur: 0.5, vol: 0.12, delay: i * 0.16 })); },
    // the biggest chain reactions: 3 is a Tsunami (a boom and a climbing brass-like run), 4 a Maelstrom (a falling swirl that opens into a chord)
    fanfare(level) {
      if (!ctx) return;
      if (level >= 4) {
        noise({ f0: 4200, f1: 160, dur: 1.2, vol: 0.22, q: 2.4 });
        tone(55, { type: 'sine', dur: 1.8, vol: 0.4, slide: 0.7, verb: false, delay: 0.6 });
        [0, 4, 7, 11, 14, 19].forEach((k, i) => tone(130.81 * Math.pow(2, k / 12), { type: 'triangle', dur: 1.6, vol: 0.1, delay: 0.9 + i * 0.05, fm: 1.5 }));
        for (let i = 0; i < 8; i++) tone(note(20 - i), { type: 'sine', dur: 0.3, vol: 0.07, delay: i * 0.08 });
        return;
      }
      tone(62, { type: 'sine', dur: 1.2, vol: 0.42, slide: 0.55, verb: false });
      noise({ f0: 120, f1: 3800, dur: 0.9, vol: 0.18, q: 0.7 });
      [0, 4, 7, 12, 16].forEach((k, i) => tone(196 * Math.pow(2, k / 12), { type: 'sawtooth', dur: 0.32, vol: 0.05, delay: 0.12 + i * 0.09 }));
      [0, 4, 7, 12].forEach(k => tone(392 * Math.pow(2, k / 12), { type: 'triangle', dur: 1.2, vol: 0.07, delay: 0.6, fm: 2 }));
    },
  };

  /* Generative ambient score: slow pad chords + sparse bell notes */
  const CHORDS = [[0, 4, 7, 11, 14], [-3, 0, 4, 7, 11], [-7, -3, 0, 4, 7], [-5, -1, 2, 5, 9]];
  let chordIdx = 0, nextChordAt = 0, nextBellAt = 0;
  function pad(freqs, t, dur) {
    for (const f of freqs) {
      for (const det of [-6, 6]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
        o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
        lp.type = 'lowpass'; lp.frequency.value = 900;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.03, t + 1.6);
        g.gain.linearRampToValueAtTime(0.022, t + dur - 1.2);
        g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.2);
        o.connect(lp); lp.connect(g); g.connect(music); g.connect(verbIn);
        o.start(t); o.stop(t + dur + 1.4);
      }
    }
  }
  function bell(f, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createOscillator(), mg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; m.frequency.value = f * 3.5; mg.gain.value = f * 0.8;
    mg.gain.setValueAtTime(f * 0.8, t); mg.gain.exponentialRampToValueAtTime(1, t + 1.5);
    m.connect(mg); mg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g); g.connect(music); g.connect(verbIn);
    o.start(t); m.start(t); o.stop(t + 2.3); m.stop(t + 2.3);
  }
  function tick() {
    if (!ctx || !musicOn) return;
    const now = ctx.currentTime;
    const span = musicMood === 'zen' ? 9 : 6.4;
    if (now + 0.3 > nextChordAt) {
      const t = Math.max(now + 0.05, nextChordAt);
      const ch = CHORDS[chordIdx % CHORDS.length]; chordIdx++;
      pad(ch.slice(0, 3).map(s => 146.83 * Math.pow(2, s / 12)), t, span);
      nextChordAt = t + span;
    }
    if (now + 0.3 > nextBellAt) {
      const t = Math.max(now + 0.05, nextBellAt);
      const ch = CHORDS[(chordIdx + 3) % CHORDS.length];
      const s = ch[Math.floor(Math.random() * ch.length)] + 12 * (Math.random() < 0.5 ? 1 : 2);
      bell(146.83 * Math.pow(2, s / 12), t, musicMood === 'zen' ? 0.035 : 0.045);
      nextBellAt = t + (musicMood === 'zen' ? 1.6 : 0.8) + Math.random() * 1.6;
    }
  }
  function startMusic() { if (!ctx || musicTimer) return; nextChordAt = ctx.currentTime + 0.1; nextBellAt = ctx.currentTime + 1; musicTimer = setInterval(tick, 200); }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
  // test hook: every loud sound at once (used by tools/audio_check.py)
  window.__tideSoundTest = name => { if (name) { api[name](name === 'link' ? 6 : name === 'cascade' ? 3 : undefined); return; } api.legendary(); api.whirl(); api.surge(); api.starfire(); api.blast('big'); api.cascade(6); api.make('lev'); api.win(); api.pearl(); api.pop(5); api.link(14); };
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend().catch(() => {}); } else if (started) { ctx.resume().catch(() => {}); }
  });
  return api;
})();

const Haptic = {
  on: true, last: 0, sw: null,
  get ios() { const ua = navigator.userAgent || ''; return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  get native() { const c = window.Capacitor; return c && c.Plugins && c.Plugins.Haptics; },
  get method() { return this.native ? 'native app haptics' : navigator.vibrate ? 'Vibration API' : this.ios ? 'iPhone switch tick (iOS 18+)' : 'none'; },
  tap(ms) {
    if (!this.on) return;
    const big = Array.isArray(ms) || ms >= 25;
    const nat = this.native;
    if (nat) { try { const pr = nat.impact({ style: big ? 'MEDIUM' : 'LIGHT' }); if (pr && pr.catch) pr.catch(() => {}); } catch (e) { /* plugin missing */ } return; }
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* refused */ } return; }
    if (!this.ios) return;
    // Safari has no Vibration API. Since iOS 18, toggling a switch control gives a system haptic tick.
    const now = performance.now();
    if (now - this.last < 70) return;
    this.last = now;
    try {
      if (!this.sw) {
        const l = document.createElement('label'); l.setAttribute('aria-hidden', 'true');
        l.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
        const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
        l.appendChild(i); document.body.appendChild(l); this.sw = l;
      }
      const a = document.activeElement;
      this.sw.click();
      if (a && document.activeElement !== a && a.focus) a.focus({ preventScroll: true });
    } catch (e) { /* best effort */ }
  },
};
