/* ============================================================
   REEFTURN AUDIO — every sound is synthesised with WebAudio.
   One key for everything: the score and every effect share a
   scale, so whatever the player does lands in tune with the music.
   Each sea has its own key, chord path and pace.
   ============================================================ */
const Sound = (() => {
  let ctx = null, master, sfx, sfxWet, music, musicWet, verb, verbIn, lowpass, limiter;
  let sfxOn = true, musicOn = true, started = false, musicTimer = null, musicMood = 'game';
  let effectsLevel = 1, musicLevel = 1;
  const THEME = [5, 7, 9];
  const SFX_GAIN = 1.15, MUSIC_GAIN = 0.6;   // loud enough for phone speakers; the limiter catches stacked peaks
  const SCALE = [0, 2, 4, 7, 9];             // major pentatonic: no note of it can clash with the chords below
  /* chords, in semitones from the key note */
  const CH = {
    I: [0, 4, 7, 11, 14], vi: [-3, 0, 4, 7, 11], IV: [-7, -3, 0, 4, 7], V: [-5, -1, 2, 5, 9], iii: [-8, -5, -1, 2, 6],
  };
  const PROGS = {
    bright: [CH.I, CH.vi, CH.IV, CH.V],
    dreamy: [CH.IV, CH.I, CH.vi, CH.V],
    deep: [CH.vi, CH.IV, CH.I, CH.V],
    still: [CH.I, CH.iii, CH.IV, CH.V],
    grand: [CH.I, CH.V, CH.vi, CH.IV],
  };
  /* one entry per sea (same order as the worlds), then the menus */
  const SCENES = [
    { k: 0, prog: 'bright', bpm: 96 },    // Coral Cove — D, sunny
    { k: 3, prog: 'dreamy', bpm: 88 },    // Jellyfish Gardens — F, floating
    { k: -2, prog: 'deep', bpm: 84 },     // The Forgotten Reef — C, wistful
    { k: -3, prog: 'still', bpm: 76 },    // Glacier Depths — B, slow and clear
    { k: -4, prog: 'deep', bpm: 80 },     // The Midnight Sea — B flat, dark
    { k: 2, prog: 'grand', bpm: 100 },    // Leviathan's Kingdom — E, stately
    { k: 1, prog: 'dreamy', bpm: 92 },    // The Lost Ocean — E flat, strange
  ];
  const HOME = { k: 0, prog: 'bright', bpm: 80 };
  let scene = HOME, sceneIdx = -1, energy = 0;
  const keyHz = () => 146.83 * Math.pow(2, scene.k / 12);          // the key note, low (pads and bass)
  const note = i => { const o = Math.floor(i / 5), s = SCALE[((i % 5) + 5) % 5]; return 2 * keyHz() * Math.pow(2, (o * 12 + s) / 12); };
  const chordHz = (semi, oct) => keyHz() * Math.pow(2, (semi + 12 * (oct || 0)) / 12);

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
    sfx = ctx.createGain(); sfx.gain.value = sfxOn ? SFX_GAIN * effectsLevel : 0; sfx.connect(lowpass);
    music = ctx.createGain(); music.gain.value = musicOn ? MUSIC_GAIN * musicLevel : 0; music.connect(lowpass);
    verb = ctx.createConvolver(); verb.buffer = impulse(2.4, 2.6);
    verbIn = ctx.createGain(); verbIn.gain.value = 0.35; verbIn.connect(verb); verb.connect(lowpass);
    // the score's share of the reverb hangs off the music fader, so turning music off silences its echo too
    sfxWet = ctx.createGain(); sfxWet.gain.value = sfxOn ? effectsLevel : 0; sfxWet.connect(verbIn);
    musicWet = ctx.createGain(); musicWet.gain.value = 1.5; music.connect(musicWet); musicWet.connect(verbIn);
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
  // left-to-right placement (−1…1); older browsers without a panner simply play in the middle
  function panned(node, out, pan) {
    if (!pan || !ctx.createStereoPanner) { node.connect(out); return; }
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(p); p.connect(out);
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
    o.connect(g); panned(g, sfx, opt.pan); if (opt.verb !== false) g.connect(sfxWet);
    o.start(t); o.stop(t + (opt.a || 0.005) + (opt.dur || 0.3) + 0.05);
    if (opt.fm) {
      const m = ctx.createOscillator(), mg = ctx.createGain();
      m.frequency.value = Math.min(freq * opt.fm, 20000);   // keep every modulator inside what audio hardware can play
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
    src.connect(f); f.connect(g); g.connect(sfx); g.connect(sfxWet);
    src.start(t); src.stop(t + dur + 0.1);
  }
  // a run of notes up (or down) the scale
  const run = (from, steps, o) => steps.forEach((k, i) => tone(note(from + k), Object.assign({}, o, { delay: (o.delay || 0) + i * (o.gap || 0.07) })));
  let lastPop = -1, popRun = 0;
  const api = {
    unlock,
    get ready() { return !!ctx; },
    get state() { return ctx ? ctx.state : 'not started'; },
    get rate() { return ctx ? ctx.sampleRate : 0; },
    get info() { return { world: sceneIdx, key: scene.k, prog: scene.prog, bpm: bpm(), energy, mood: musicMood, steps: stepNo, playing: !!musicTimer, keyHz: keyHz(), a: note(0) }; },
    setSfx(v, level = effectsLevel) {
      sfxOn = v; effectsLevel = level;
      if (sfx) sfx.gain.value = v ? SFX_GAIN * level : 0;
      if (sfxWet) sfxWet.gain.value = v ? level : 0;
    },
    setMusic(v, level = musicLevel) {
      musicOn = v; musicLevel = level;
      if (music) music.gain.value = v ? MUSIC_GAIN * level : 0;
      if (v && started) startMusic();
      if (!v) stopMusic();
    },
    theme() {
      if (!ctx || !musicOn) return;
      THEME.forEach((pitch, i) => pluck(note(pitch), ctx.currentTime + 0.04 + i * 0.16, 0.16, 0));
    },
    previewMix() {
      unlock();
      api.theme();
      tone(note(THEME[2]), { type: 'triangle', dur: 0.32, vol: 0.12, delay: 0.7, fm: 2 });
    },
    setMood(m) {
      if (m === 'study' && musicMood !== m && ctx) hush();
      musicMood = m;
    },
    // which sea is playing (−1 for the menus): the key, the chords and the pace follow it
    setWorld(i) {
      const s = SCENES[i] || HOME, idx = SCENES[i] ? i : -1;
      if (idx === sceneIdx) return;
      const rekey = s.k !== scene.k || s.prog !== scene.prog;
      scene = s; sceneIdx = idx;
      if (rekey && ctx && musicTimer) { hush(); chordIdx = 0; stepNo = 0; nextStepAt = ctx.currentTime + 0.45; }
    },
    // 0 menus (pads and bells), 1 playing (a soft pulse joins in), 2 the last few moves (the pulse fills out)
    setEnergy(n) { energy = Math.max(0, Math.min(2, n | 0)); },
    link(i) { tone(note(7 + Math.min(i, 14)), { type: 'triangle', dur: 0.32, vol: 0.22, fm: 2.01 }); tone(note(12 + Math.min(i, 14)), { type: 'sine', dur: 0.2, vol: 0.06, delay: 0.01 }); },
    unlink() { tone(note(5), { type: 'sine', dur: 0.12, vol: 0.08, slide: 0.7 }); },
    // pan: where on the board it popped (−1 left … 1 right). Pops that follow close behind each other climb the scale
    pop(level, pan) {
      if (!ctx) return;
      const now = ctx.currentTime; if (now - lastPop < 0.028) return;
      popRun = now - lastPop < 0.32 ? popRun + 1 : 0; lastPop = now;
      const f = 420 + Math.random() * 160 + (level || 0) * 40, p = (pan || 0) * 0.6;
      tone(f, { type: 'sine', dur: 0.14, vol: 0.3, slide: 0.45, verb: false, pan: p });
      tone(f * 2.5, { type: 'sine', dur: 0.06, vol: 0.09, delay: 0.01, verb: false, pan: p });
      if (popRun > 0) tone(note(5 + Math.min(popRun, 13)), { type: 'triangle', dur: 0.2, vol: 0.05, pan: p });
    },
    // the music answers a chain reaction: each wave adds a layer. Bells climb the current chord, a soft
    // heartbeat joins from the fourth wave, and a Tidal Wave rolls a swell of noise underneath
    swell(m) {
      if (!ctx || !musicOn || m < 2) return;
      const t = ctx.currentTime + 0.02, ch = curChord();
      const n = Math.min(m + 1, 8);
      for (let k = 0; k < n; k++) bell(chordHz(ch[k % ch.length], 1 + Math.floor(k / ch.length)), t + k * 0.075, 0.035 + 0.006 * Math.min(m, 7));
      if (m >= 4) for (let k = 0; k < 2; k++) {
        const o = ctx.createOscillator(), g = ctx.createGain(), at = t + k * 0.42;
        o.type = 'sine'; o.frequency.setValueAtTime(82, at); o.frequency.exponentialRampToValueAtTime(48, at + 0.3);
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.16, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
        o.connect(g); g.connect(music); o.start(at); o.stop(at + 0.4);
      }
      if (m >= 5) noise({ f0: 180, f1: 1600, dur: 1.4, vol: 0.12, q: 0.6 });
    },
    cascade(m) {
      if (m === 2) {
        tone(note(THEME[2]), { type: 'triangle', dur: 0.45, vol: 0.13, fm: 2 });
        return;
      }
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
      run(10, [0, 2, 3, 5], { type: 'triangle', dur: 0.4, vol: 0.1, delay: 0.5, gap: 0.06, fm: 2 });
    },
    starfire() { run(12, [0, 2, 4, 5], { type: 'triangle', dur: 0.25, vol: 0.09, gap: 0.035, fm: 3 }); },
    surgeReady() { run(8, [0, 2, 4, 5], { type: 'sine', dur: 0.4, vol: 0.12, gap: 0.08, fm: 2 }); },
    make(sp) {
      const base = sp === 'lev' ? 12 : sp === 'prism' ? 10 : sp === 'pulse' ? 8 : sp === 'star' ? 11 : 7;
      run(base, [0, 2, 4, 5], { type: 'sine', dur: 0.35, vol: 0.14, gap: 0.06, fm: 2 });
    },
    legendary() {
      noise({ f0: 150, f1: 6000, dur: 1.4, vol: 0.3, q: 0.6 });
      tone(65, { type: 'sine', dur: 1.4, vol: 0.45, slide: 0.5, verb: false });
      for (let i = 0; i < 10; i++) tone(note(10 + i), { type: 'triangle', dur: 0.5, vol: 0.12, delay: 0.1 + i * 0.07, fm: 2 });
    },
    bubble() { tone(900, { type: 'sine', dur: 0.12, vol: 0.12, slide: 1.8 }); tone(1400, { type: 'sine', dur: 0.08, vol: 0.06, delay: 0.04, slide: 1.5 }); },
    crack() { noise({ f0: 1800, f1: 400, dur: 0.16, vol: 0.2, q: 2, ftype: 'bandpass' }); tone(220, { type: 'square', dur: 0.06, vol: 0.04, verb: false }); },
    thaw() { tone(1800 + Math.random() * 400, { type: 'sine', dur: 0.22, vol: 0.06, slide: 0.8 }); },
    pearl() { [0, 4, 7, 12].forEach((k, i) => tone(note(15) * Math.pow(2, k / 12), { type: 'sine', dur: 0.6, vol: 0.12, delay: i * 0.07, fm: 3.5 })); },
    tide() { noise({ f0: 260, f1: 1500, dur: 0.3, vol: 0.13, q: 0.6 }); tone(104, { type: 'sine', dur: 0.32, vol: 0.2, slide: 0.62, verb: false }); },
    chime() {
      run(THEME[0], [0, THEME[1] - THEME[0]], { type: 'triangle', dur: 0.2, vol: 0.08, gap: 0.1, fm: 2 });
    },
    whoosh() { noise({ f0: 200, f1: 1600, dur: 0.35, vol: 0.1, q: 0.7 }); },
    // a soft wooden tap with a little air on top, so buttons feel pressed rather than beeped
    ui() { tone(note(9), { type: 'sine', dur: 0.08, vol: 0.12, verb: false }); tone(note(14), { type: 'sine', dur: 0.04, vol: 0.035, verb: false, delay: 0.005 }); },
    deny() { tone(180, { type: 'triangle', dur: 0.16, vol: 0.12, slide: 0.8, verb: false }); },
    // a level is won: a run up the scale that lands on a bright open chord
    win() {
      run(7, [0, 2, 4, 5, 7], { type: 'triangle', dur: 0.4, vol: 0.14, gap: 0.085, fm: 2 });
      [15, 17, 20].forEach(i => tone(note(i), { type: 'triangle', dur: 1.3, vol: 0.1, delay: 0.47, fm: 2 }));
      tone(note(5), { type: 'sine', dur: 1.2, vol: 0.14, delay: 0.47 });
      run(22, [0, 1, 2, 3], { type: 'sine', dur: 0.25, vol: 0.045, delay: 0.6, gap: 0.06 });
    },
    star(i) { tone(note(12 + i * 2), { type: 'sine', dur: 0.45, vol: 0.18, fm: 3 }); tone(note(17 + i * 2), { type: 'sine', dur: 0.3, vol: 0.08, delay: 0.05 }); },
    // out of moves: two falling notes, then a kind one that says "again?"
    lose() {
      tone(note(9), { type: 'sine', dur: 0.5, vol: 0.12 }); tone(note(7), { type: 'sine', dur: 0.55, vol: 0.12, delay: 0.2 });
      tone(note(5), { type: 'sine', dur: 0.9, vol: 0.11, delay: 0.44 }); tone(note(8), { type: 'sine', dur: 0.7, vol: 0.05, delay: 0.5 });
    },
    /* ---- the reef and its friends ---- */
    // each Bloomling has a voice of its own: a two-note chirp, pitched by who is speaking
    hello(i) {
      const f = note(8 + (((i | 0) % 7) + 7) % 7), up = (i | 0) % 2 === 0;
      tone(f, { type: 'sine', dur: 0.09, vol: 0.15, slide: up ? 1.28 : 0.84 });
      tone(f * (up ? 1.5 : 1.335), { type: 'sine', dur: 0.14, vol: 0.13, slide: up ? 1.12 : 1.2, delay: 0.1 });
      tone(f * 3, { type: 'sine', dur: 0.05, vol: 0.03, delay: 0.1, verb: false });
    },
    heart() { tone(note(12), { type: 'sine', dur: 0.16, vol: 0.11, slide: 1.12 }); tone(note(14), { type: 'sine', dur: 0.22, vol: 0.09, delay: 0.09, fm: 3 }); },
    // a friendship grows a heart
    bond() {
      run(10, [0, 2, 4], { type: 'sine', dur: 0.4, vol: 0.13, gap: 0.09, fm: 3 });
      tone(note(17), { type: 'sine', dur: 0.9, vol: 0.12, delay: 0.3, fm: 3.5 }); tone(note(5), { type: 'sine', dur: 0.8, vol: 0.08, delay: 0.3 });
    },
    gift() {
      tone(700, { type: 'sine', dur: 0.1, vol: 0.1, slide: 1.7 });
      run(10, [0, 2, 4, 5], { type: 'triangle', dur: 0.3, vol: 0.11, delay: 0.1, gap: 0.055, fm: 3 });
      tone(note(20), { type: 'sine', dur: 0.6, vol: 0.07, delay: 0.34, fm: 3.5 });
    },
    // a rare Bloomling is on the board: a glint
    rare() { run(17, [0, 2, 1, 3, 5], { type: 'sine', dur: 0.22, vol: 0.06, gap: 0.05, fm: 3.5 }); },
    // …and it comes home with you
    rescue() {
      run(12, [0, 2, 4, 5, 7], { type: 'triangle', dur: 0.3, vol: 0.1, gap: 0.05, fm: 3 });
      tone(note(20), { type: 'sine', dur: 1.1, vol: 0.1, delay: 0.27, fm: 3.5 }); tone(note(22), { type: 'sine', dur: 1.0, vol: 0.06, delay: 0.33, fm: 3.5 });
      noise({ f0: 5000, f1: 9000, dur: 0.5, vol: 0.03, q: 0.8, delay: 0.25 });
    },
    // the reef grows: a slow harp sweep over a low swell of water
    grow() {
      noise({ f0: 160, f1: 1200, dur: 1.5, vol: 0.09, q: 0.6 });
      for (let i = 0; i < 11; i++) tone(note(5 + i), { type: 'triangle', dur: 0.7, vol: 0.085, delay: i * 0.085, fm: 2 });
      [15, 17, 20].forEach(i => tone(note(i), { type: 'sine', dur: 1.5, vol: 0.08, delay: 1.0, fm: 3 }));
    },
    // a little tide is done (n = 1…3); the third rounds the day off
    goal(n) {
      run(10 + ((n || 1) - 1), [0, 2], { type: 'sine', dur: 0.3, vol: 0.13, gap: 0.1, fm: 3 });
      tone(1000, { type: 'sine', dur: 0.1, vol: 0.06, slide: 1.7, delay: 0.2 });
      if (n >= 3) { run(12, [2, 3, 5], { type: 'triangle', dur: 0.45, vol: 0.11, delay: 0.3, gap: 0.09, fm: 2 }); tone(note(5), { type: 'sine', dur: 1, vol: 0.1, delay: 0.5 }); }
    },
    // a spare shell: a hollow knock and a shimmer
    shell() {
      tone(note(5), { type: 'sine', dur: 0.12, vol: 0.2, slide: 0.8, verb: false }); tone(note(5) * 2.76, { type: 'sine', dur: 0.07, vol: 0.06, verb: false });
      run(15, [0, 2, 4], { type: 'sine', dur: 0.5, vol: 0.08, delay: 0.14, gap: 0.07, fm: 3.5 });
    },
    // the biggest chain reactions: 3 is a Tsunami (a boom and a climbing brass-like run), 4 a Maelstrom (a falling swirl that opens into a chord)
    fanfare(level) {
      if (!ctx) return;
      if (level >= 4) {
        noise({ f0: 4200, f1: 160, dur: 1.2, vol: 0.22, q: 2.4 });
        tone(55, { type: 'sine', dur: 1.8, vol: 0.4, slide: 0.7, verb: false, delay: 0.6 });
        [0, 4, 7, 11, 14, 19].forEach((k, i) => tone(chordHz(k), { type: 'triangle', dur: 1.6, vol: 0.1, delay: 0.9 + i * 0.05, fm: 1.5 }));
        for (let i = 0; i < 8; i++) tone(note(20 - i), { type: 'sine', dur: 0.3, vol: 0.07, delay: i * 0.08 });
        return;
      }
      tone(62, { type: 'sine', dur: 1.2, vol: 0.42, slide: 0.55, verb: false });
      noise({ f0: 120, f1: 3800, dur: 0.9, vol: 0.18, q: 0.7 });
      [0, 4, 7, 12, 16].forEach((k, i) => tone(chordHz(k, 1), { type: 'sawtooth', dur: 0.32, vol: 0.05, delay: 0.12 + i * 0.09 }));
      [0, 4, 7, 12].forEach(k => tone(chordHz(k, 2), { type: 'triangle', dur: 1.2, vol: 0.07, delay: 0.6, fm: 2 }));
    },
  };

  /* The score. Slow pad chords and bells, as before, now on a beat: while you play, a soft plucked
     line and a low note keep time under the chords, and they fill out when moves run low. Zen stays
     beatless. Nothing loops: the notes are chosen as it goes, so it never plays the same way twice. */
  let chordIdx = 0, stepNo = 0, nextStepAt = 0, pads = [];
  const bpm = () => scene.bpm * (musicMood === 'zen' ? 0.72 : 1);
  const prog = () => PROGS[scene.prog];
  const curChord = () => prog()[(chordIdx + prog().length - 1) % prog().length];
  const SPARSE = [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0], FULL = [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0];
  const SHAPE = [0, 2, 4, 3, 1, 2, 4, 2, 0, 3, 4, 2, 1, 3, 2, 4];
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
        o.connect(lp); lp.connect(g); panned(g, music, det < 0 ? -0.35 : 0.35);
        o.start(t); o.stop(t + dur + 1.4);
        pads.push({ g, o, end: t + dur + 1.4 });
      }
    }
  }
  // the key is changing: let the chords that are still ringing fade quickly, so two keys never overlap
  function hush() {
    const now = ctx.currentTime;
    for (const p of pads) { try { p.g.gain.cancelScheduledValues(now); p.g.gain.setTargetAtTime(0.0001, now, 0.12); p.o.stop(now + 0.8); } catch (e) { /* already ended */ } }
    pads = [];
  }
  function bell(f, t, v) {
    const o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createOscillator(), mg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f; m.frequency.value = f * 3.5; mg.gain.value = f * 0.8;
    mg.gain.setValueAtTime(f * 0.8, t); mg.gain.exponentialRampToValueAtTime(1, t + 1.5);
    m.connect(mg); mg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g); g.connect(music);
    o.start(t); m.start(t); o.stop(t + 2.3); m.stop(t + 2.3);
  }
  function pluck(f, t, v, pan) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(lp); lp.connect(g); panned(g, music, pan);
    o.start(t); o.stop(t + 0.5);
  }
  function bass(f, t, v, dur) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 520;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(music);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function shake(t, v) {
    const len = Math.floor(ctx.sampleRate * 0.05), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 5200; g.gain.value = v;
    src.connect(hp); hp.connect(g); g.connect(music); src.start(t);
  }
  function step(t) {
    const zen = musicMood === 'zen', e = zen ? 0 : energy, pos = stepNo % 16, sd = 30 / bpm();
    if (pos === 0) {
      const ch = prog()[chordIdx % prog().length]; chordIdx++;
      pad(ch.slice(0, 3).map(s => chordHz(s)), t, 16 * sd);
      pads = pads.filter(p => p.end > t);
    }
    const ch = curChord();
    if (e >= 1) {
      // the low note sits an octave up when the chord's root would be too deep for a phone speaker
      const root = chordHz(ch[0]) < 105 ? chordHz(ch[0], 1) : chordHz(ch[0]);
      if (pos === 0) bass(root, t, 0.07, sd * 5);
      else if (pos === 8) bass(root, t, 0.05, sd * 4);
      else if (pos === 14 && e >= 2) bass(root * 1.5, t, 0.04, sd * 2);
      if ((e >= 2 ? FULL : SPARSE)[pos] && Math.random() > 0.12) {
        pluck(chordHz(ch[SHAPE[(pos + 5 * Math.floor(stepNo / 16)) % 16]], 1), t, e >= 2 ? 0.038 : 0.03, pos % 2 ? 0.3 : -0.3);
      }
      if (e >= 2 && pos % 2 === 1) shake(t, 0.014);
    }
    if (pos % 2 === 0 && Math.random() < (e >= 1 ? 0.13 : zen ? 0.16 : 0.2)) {
      bell(chordHz(ch[Math.floor(Math.random() * ch.length)], Math.random() < 0.5 ? 1 : 2), t, zen ? 0.035 : 0.045);
    }
    stepNo++;
  }
  function tick() {
    if (!ctx || !musicOn || musicMood === 'study') return;
    const now = ctx.currentTime;
    if (nextStepAt < now - 1) nextStepAt = now + 0.05;    // the tab slept: pick the beat up again rather than racing to catch up
    let guard = 0;
    while (nextStepAt < now + 0.3 && guard++ < 8) { step(Math.max(now + 0.02, nextStepAt)); nextStepAt += 30 / bpm(); }
  }
  function startMusic() { if (!ctx || musicTimer) return; nextStepAt = ctx.currentTime + 0.1; musicTimer = setInterval(tick, 100); }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }
  // test hook: every loud sound at once, or one by name (used by tools/audio_check.py)
  window.__tideSoundTest = (name, arg) => { if (name) { api[name](arg !== undefined ? arg : name === 'link' ? 6 : name === 'cascade' ? 3 : undefined); return; } api.legendary(); api.whirl(); api.surge(); api.starfire(); api.blast('big'); api.cascade(6); api.make('lev'); api.win(); api.pearl(); api.pop(5); api.link(14); api.grow(); api.rescue(); };
  window.__tideSoundTap = () => (ctx ? { ctx, out: limiter } : null);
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
