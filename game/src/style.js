/* ============================================================
   REEFTURN STYLE — what you collect to make the reef your own:
   seas (deep-sea scenes behind every mode but Adventure), seasonal
   reefs you collect by playing during a season, swipe trails that
   leave something behind, and more pool decorations.
   Everything here is earned by playing. Nothing is sold.
   Loaded before ui.js; reads Save, Life and Seasons only at run time.
   ============================================================ */

/* each decoration is a paper cut-out: a thick ink outline drawn under a thinner coloured stroke or shape */
const INK_ = '#173033';
const cutPath = (d, col, w) => `<path d="${d}" fill="none" stroke="${INK_}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const cutShape = (d, col) => `<path d="${d}" fill="${col}" stroke="${INK_}" stroke-width="4" stroke-linejoin="round"/>`;
const cutDot = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="${INK_}" stroke-width="3"/>`;

/* ---------------- seasons: a reef, a trail and a decoration to collect in each one ---------------- */
// collected by playing a daily (the Daily Tide or the Daily One Move) on NEED different days of the season
const SEASON_DEF = [
  { id: 'winter', name: 'Winter', months: [12, 1, 2], sea: 'snow', trail: 'snowfall', deco: 'snowcoral' },
  { id: 'spring', name: 'Spring', months: [3, 4, 5], sea: 'blossom', trail: 'petals', deco: 'blossom' },
  { id: 'summer', name: 'Summer', months: [6, 7, 8], sea: 'sunlit', trail: 'sunbeam', deco: 'sunshell' },
  { id: 'autumn', name: 'Autumn', months: [9, 10, 11], sea: 'harvest', trail: 'leaves', deco: 'amberkelp' },
];
const Seasons = {
  NEED: 3,
  of(dateKey) { const m = +dateKey.slice(5, 7); return SEASON_DEF.find(s => s.months.includes(m)); },
  // one key per season per year; a winter belongs to the year it starts in
  key(dateKey) { const s = this.of(dateKey), y = +dateKey.slice(0, 4), m = +dateKey.slice(5, 7); return `${s.id}-${s.id === 'winter' && m <= 2 ? y - 1 : y}`; },
  has(id) { return !!(Save.data.seasons || {})[id]; },
  progress(dateKey) {
    const k = dateKey || C.localDateKey(), def = this.of(k), days = (Save.data.seasons[this.key(k)] || []);
    return { def, n: Math.min(this.NEED, days.length), need: this.NEED, done: this.has(def.id) };
  },
  // a daily finished on dateKey (on the day itself): counts toward this season's reef
  daily(dateKey) {
    if (dateKey !== C.localDateKey()) return;
    const def = this.of(dateKey), key = this.key(dateKey), S = Save.data.seasons;
    const days = Array.isArray(S[key]) ? S[key] : (S[key] = []);
    if (!days.includes(dateKey)) days.push(dateKey);
    if (days.length >= this.NEED && !S[def.id]) {
      S[def.id] = Date.now();
      const sea = SEAS.find(x => x.id === def.sea);
      setTimeout(() => toast(`${sea.name} collected`, 'A new sea, trail and decoration are yours. Find them in the Journal.', seaSwatch(sea, 40)), 1400);
      Telemetry.track('season_collected', { s: def.id });
    }
    Save.save();
  },
};

/* ---------------- seas: the scene behind the pool ---------------- */
// pal: page, light, then three torn layers front to back (as PAPER in view.js); fx: what lives in it
const SEAS = [
  { id: 'world', name: 'Each world’s own', need: 'Always yours', ok: () => true, about: 'Every mode wears the paper of its world.' },
  { id: 'kelp', name: 'Kelp Forest', fx: 'kelp', pal: ['#2f7d5a', '#5fae84', '#286e4f', '#215e43', '#1a4d37'], need: 'Restore the Forgotten Reef', ok: () => !!Save.data.ach.w2, about: 'Tall kelp sways around the pool.' },
  { id: 'lagoon', name: 'Moonlit Lagoon', fx: 'moon', pal: ['#33406e', '#5a68a3', '#2c3862', '#252f55', '#1d2647'], need: 'Earn 2 weekly pearls', ok: () => Save.pearls() >= 2, about: 'A paper moon over still water.' },
  { id: 'wreck', name: 'Sunken Ship', fx: 'ship', pal: ['#3d7f86', '#6eb0b4', '#357178', '#2d6268', '#245358'], need: 'Play the Daily One Move on 5 days', ok: () => omdDaysPlayed() >= 5, about: 'An old wreck rests on the sand.' },
  { id: 'vent', name: 'Ember Vents', fx: 'vents', pal: ['#6e3b3b', '#a0605a', '#613333', '#522a2b', '#432222'], need: 'Restore Leviathan’s Kingdom', ok: () => !!Save.data.ach.w5, about: 'Warm vents send up streams of bubbles.' },
  { id: 'trench', name: 'Abyssal Trench', fx: 'glow', pal: ['#1d2f4f', '#3a5482', '#192a47', '#14223b', '#0f1a2f'], need: 'Reach depth 7 in Endless', ok: () => (Save.data.endlessDepth || 0) >= 7, about: 'The deep dark, lit by drifting glow.' },
  { id: 'heart', name: 'The Reefheart', fx: 'heart', pal: ['#2b8f8a', '#7fd9cf', '#24807c', '#1c6f6c', '#155e5c'], need: 'Restore all seven worlds', ok: () => !!Save.data.ach.w6, about: 'The heart of the ocean beats behind every board.' },
  { id: 'snow', season: 'winter', name: 'Snowfall Reef', fx: 'snow', pal: ['#7fb6d6', '#c8e6f5', '#6fa5c6', '#5f94b5', '#4f82a2'], ok: () => Seasons.has('winter'), about: 'Paper snow drifts down all winter long.' },
  { id: 'blossom', season: 'spring', name: 'Blossom Reef', fx: 'petals', pal: ['#c77fa0', '#ebb3c9', '#b77091', '#a46282', '#8f5372'], ok: () => Seasons.has('spring'), about: 'Pink petals float on the current.' },
  { id: 'sunlit', season: 'summer', name: 'Sunlit Reef', fx: 'sun', pal: ['#2fb3b0', '#8ee3d6', '#27a19e', '#208d8b', '#187877'], ok: () => Seasons.has('summer'), about: 'Long summer light through shallow water.' },
  { id: 'harvest', season: 'autumn', name: 'Harvest Reef', fx: 'leaves', pal: ['#a8703a', '#d4a06a', '#996433', '#86572b', '#724923'], ok: () => Seasons.has('autumn'), about: 'Amber leaves of kelp drift by.' },
];
SEAS.forEach(s => { if (s.season) s.need = `Play a daily on ${Seasons.NEED} days in ${SEASON_DEF.find(d => d.id === s.season).name.toLowerCase()}`; });
function omdDaysPlayed() { return Object.values(Save.data.omd || {}).filter(o => o && o.s != null).length; }
function seaOf() { const s = SEAS.find(x => x.id === Save.data.sea); return s && s.ok() && s.pal ? s : null; }
function seaSwatch(sea, size) {
  const s = el('span', 'm-ico sea-sw');
  const p = sea.pal || PAPER.coral;
  s.style.width = s.style.height = (size || 40) + 'px';
  s.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="9" fill="${p[0]}" stroke="${INK_}" stroke-width="3"/><path d="M3 24c6-3 10 2 17-1s10-3 17 0V30q0 8-8 8H11q-8 0-8-8z" fill="${p[2]}"/><path d="M3 31c7-2 11 1 18-1s10-2 16 0v1q0 7-8 7H11q-8 0-8-7z" fill="${p[4]}"/><rect x="2" y="2" width="36" height="36" rx="9" fill="none" stroke="${INK_}" stroke-width="3"/></svg>`;
  return s;
}

/* what lives in each sea: drawn once into the paper (still), and live on top of it (moving).
   The seven worlds have scenes of their own (WORLD_FX in view.js); their still parts are laid out from each level's seed,
   so the corals, ruins, icebergs and towers stand somewhere new on every level. */
const WORLD_LIVE = { shallows: 'fish', jellies: 'jellies', ruins: 'motes', ice: 'snow', night: 'glow', castle: 'vents', vortex: 'heart' };
const SeaFX = {
  still(ctx, W, H, fx, rnd, pal) {
    const ink = 'rgba(23,48,51,0.55)', m = Math.min(W, H);
    if (fx === 'shallows') {
      // long summer light and fan corals in the back of the cove
      this.still(ctx, W, H, 'sun', rnd, pal);
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) {
        const x = W * (0.06 + rnd() * 0.88), b = H * (0.66 + rnd() * 0.08), h = m * (0.16 + rnd() * 0.16);
        ctx.strokeStyle = `rgba(${['120,30,60', '150,90,20', '30,80,90'][i % 3]},0.32)`; ctx.lineCap = 'round';
        const arm = (x0, y0, a, len, w, d) => {
          const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
          ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
          if (d < 3) { arm(x1, y1, a - 0.35 - rnd() * 0.25, len * 0.7, w * 0.7, d + 1); arm(x1, y1, a + 0.35 + rnd() * 0.25, len * 0.7, w * 0.7, d + 1); }
        };
        arm(x, b, -Math.PI / 2 + (rnd() - 0.5) * 0.4, h * 0.45, 9, 0);
      }
    } else if (fx === 'jellies') {
      // great pale jellies hanging far back in the gardens
      for (let i = 0; i < 3; i++) {
        const x = W * (0.1 + rnd() * 0.8), y = H * (0.1 + rnd() * 0.4), r = m * (0.07 + rnd() * 0.07);
        ctx.fillStyle = 'rgba(240,220,255,0.13)';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.8, 0, Math.PI, 0); ctx.quadraticCurveTo(x, y + r * 0.35, x - r, y); ctx.fill();
        ctx.strokeStyle = 'rgba(240,220,255,0.12)'; ctx.lineWidth = 3;
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(x + k * r * 0.35, y + r * 0.1); ctx.bezierCurveTo(x + k * r * 0.35 + 12, y + r * 1.2, x + k * r * 0.35 - 12, y + r * 1.8, x + k * r * 0.4, y + r * 2.6); ctx.stroke(); }
      }
    } else if (fx === 'ruins') {
      // broken arches and columns of the old reef, and the kelp that grew over them
      this.still(ctx, W, H, 'kelp', rnd, pal);
      ctx.fillStyle = 'rgba(12,40,34,0.42)';
      const n = 2 + Math.floor(rnd() * 2);
      for (let i = 0; i < n; i++) {
        const x = W * ((i + 0.2 + rnd() * 0.6) / n), b = H * (0.68 + rnd() * 0.06), s = m * (0.1 + rnd() * 0.08);
        if (rnd() < 0.5) {
          ctx.beginPath(); ctx.moveTo(x - s, b); ctx.lineTo(x - s, b - s * 1.3); ctx.arc(x, b - s * 1.3, s, Math.PI, 0); ctx.lineTo(x + s, b);
          ctx.lineTo(x + s * 0.6, b); ctx.lineTo(x + s * 0.6, b - s * 1.3); ctx.arc(x, b - s * 1.3, s * 0.6, 0, Math.PI, true); ctx.lineTo(x - s * 0.6, b); ctx.closePath(); ctx.fill();
        } else {
          const h = s * (1.6 + rnd() * 1.4);
          ctx.fillRect(x - s * 0.28, b - h, s * 0.56, h); ctx.fillRect(x - s * 0.45, b - h - s * 0.2, s * 0.9, s * 0.24);
          ctx.beginPath(); ctx.moveTo(x - s * 0.28, b - h - s * 0.2); ctx.lineTo(x + s * 0.1, b - h - s * 0.55); ctx.lineTo(x + s * 0.28, b - h - s * 0.2); ctx.fill();
        }
      }
    } else if (fx === 'ice') {
      // the underside of the glacier hangs over the water, with a few drifting floes below
      ctx.fillStyle = 'rgba(235,250,255,0.42)'; ctx.strokeStyle = 'rgba(23,48,51,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(-10, H * 0.05);
      for (let x = -10; x < W + 30; x += 18 + rnd() * 30) ctx.lineTo(x, H * (0.03 + rnd() * (rnd() < 0.25 ? 0.16 : 0.06)));
      ctx.lineTo(W + 10, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(225,246,255,0.22)';
      for (let i = 0; i < 3; i++) {
        const x = W * (0.1 + rnd() * 0.8), y = H * (0.25 + rnd() * 0.3), s = m * (0.05 + rnd() * 0.06);
        ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x - s * 0.4, y - s * 0.7); ctx.lineTo(x + s * 0.5, y - s * 0.5); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.2, y + s * 1.2); ctx.closePath(); ctx.fill();
      }
    } else if (fx === 'night') {
      // the moon moves around the sky from level to level
      const x = W * (0.15 + rnd() * 0.7), y = H * (0.08 + rnd() * 0.1), r = m * (0.06 + rnd() * 0.03);
      ctx.fillStyle = '#fff4cc'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill();
      ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.arc(x + r * (rnd() < 0.5 ? 0.45 : -0.45), y - r * 0.25, r * 0.92, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,204,0.8)';
      for (let i = 0; i < 34; i++) { ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.5, 0.8 + rnd() * 1.8, 0, 6.28); ctx.fill(); }
    } else if (fx === 'castle') {
      // the Leviathan's towers on the horizon, and the vents that warm its halls
      ctx.fillStyle = 'rgba(40,12,24,0.42)';
      const n = 2 + Math.floor(rnd() * 3), b = H * 0.68;
      for (let i = 0; i < n; i++) {
        const x = W * (0.08 + rnd() * 0.84), w = m * (0.05 + rnd() * 0.05), h = m * (0.2 + rnd() * 0.25);
        ctx.fillRect(x - w, b - h, w * 2, h + 30);
        for (let k = 0; k < 3; k++) ctx.fillRect(x - w + k * w * 0.8, b - h - w * 0.35, w * 0.45, w * 0.4);
        ctx.beginPath(); ctx.moveTo(x - w * 1.1, b - h - w * 0.3); ctx.lineTo(x, b - h - w * 1.9); ctx.lineTo(x + w * 1.1, b - h - w * 0.3); ctx.fill();
      }
      this.still(ctx, W, H, 'vents', rnd, pal);
    } else if (fx === 'vortex') {
      // the Lost Ocean turns around a great slow whirlpool
      const x = W * (0.3 + rnd() * 0.4), y = H * (0.2 + rnd() * 0.15);
      ctx.strokeStyle = 'rgba(200,255,244,0.16)'; ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) { ctx.lineWidth = 7 - k * 0.7; ctx.beginPath(); ctx.arc(x, y, m * (0.05 + k * 0.06), k * 1.1, k * 1.1 + 4.2); ctx.stroke(); }
    } else if (fx === 'moon') {
      ctx.fillStyle = '#fff4cc'; ctx.beginPath(); ctx.arc(W * 0.78, H * 0.14, Math.min(W, H) * 0.08, 0, 6.28); ctx.fill();
      ctx.fillStyle = pal[0]; ctx.beginPath(); ctx.arc(W * 0.78 + Math.min(W, H) * 0.035, H * 0.14 - Math.min(W, H) * 0.02, Math.min(W, H) * 0.075, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,204,0.8)';
      for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.45, 1 + rnd() * 1.8, 0, 6.28); ctx.fill(); }
    } else if (fx === 'ship') {
      // a paper wreck on its side in the second layer of sand
      const x = W * 0.2, y = H * 0.7, s = Math.min(W, H) * 0.5;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-0.16);
      ctx.fillStyle = 'rgba(20,50,54,0.55)';
      ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.lineTo(s * 0.5, 0); ctx.lineTo(s * 0.38, s * 0.2); ctx.lineTo(-s * 0.42, s * 0.2); ctx.closePath(); ctx.fill();
      ctx.fillRect(-s * 0.05, -s * 0.5, s * 0.04, s * 0.5);
      ctx.beginPath(); ctx.moveTo(-s * 0.01, -s * 0.46); ctx.lineTo(s * 0.26, -s * 0.2); ctx.lineTo(-s * 0.01, -s * 0.16); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (fx === 'vents') {
      ctx.fillStyle = 'rgba(30,10,10,0.45)';
      for (const fx0 of [0.18, 0.56, 0.84]) {
        const x = W * fx0, b = H * 0.86, h = H * (0.14 + rnd() * 0.1), w = 22 + rnd() * 14;
        ctx.beginPath(); ctx.moveTo(x - w, b); ctx.lineTo(x - w * 0.35, b - h); ctx.lineTo(x + w * 0.35, b - h); ctx.lineTo(x + w, b); ctx.closePath(); ctx.fill();
      }
    } else if (fx === 'kelp') {
      ctx.fillStyle = 'rgba(14,50,32,0.45)';
      for (let i = 0; i < Math.ceil(W / 60); i++) {
        const x = rnd() * W, h = H * (0.5 + rnd() * 0.35), w = 12 + rnd() * 10, bend = (rnd() - 0.5) * 70, b = H + 10;
        ctx.beginPath(); ctx.moveTo(x - w / 2, b);
        ctx.bezierCurveTo(x - w / 2 + bend, b - h * 0.4, x - w / 2 - bend, b - h * 0.75, x + bend * 0.3, b - h);
        ctx.bezierCurveTo(x + w / 2 - bend, b - h * 0.75, x + w / 2 + bend, b - h * 0.4, x + w / 2, b); ctx.fill();
      }
    } else if (fx === 'sun') {
      ctx.fillStyle = 'rgba(255,250,220,0.16)';
      for (let i = 0; i < 5; i++) { const x = W * (0.1 + i * 0.2 + rnd() * 0.06); ctx.beginPath(); ctx.moveTo(x - 20, -10); ctx.lineTo(x + 30, -10); ctx.lineTo(x + 120, H * 0.8); ctx.lineTo(x + 40, H * 0.8); ctx.closePath(); ctx.fill(); }
    }
    void ink;
  },
  // moving things; parts lives on the Backdrop so it survives redraws
  live(ctx, W, H, t, dt, fx, reduced, st) {
    fx = WORLD_LIVE[fx] || fx;
    if (!fx || fx === 'kelp' || fx === 'ship' || fx === 'sun') return;
    const n = { snow: 34, petals: 18, leaves: 14, glow: 40, vents: 24, moon: 0, heart: 0, fish: 7, jellies: 6, motes: 26 }[fx] || 0;
    if (!st.parts || st.fx !== fx) {
      st.fx = fx; st.parts = [];
      for (let i = 0; i < n; i++) st.parts.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8, ph: Math.random() * 6.28, v: 0.5 + Math.random() * 0.8, src: i % 3 });
    }
    if (fx === 'heart') {
      // the Reefheart beats low behind the board
      const k = reduced ? 0.5 : (Math.sin(t * 2.6) + 1) / 2, x = W / 2, y = H * 0.92, r = Math.min(W, H) * (0.22 + 0.02 * k);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(200,255,244,${0.32 + 0.18 * k})`); g.addColorStop(1, 'rgba(200,255,244,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
      return;
    }
    for (const p of st.parts) {
      if (!reduced) {
        if (fx === 'snow') { p.y += 0.018 * p.v * dt; p.x += Math.sin(t * 0.9 + p.ph) * 0.0004; }
        else if (fx === 'petals' || fx === 'leaves') { p.y += 0.026 * p.v * dt; p.x += (0.012 + Math.sin(t + p.ph) * 0.01) * dt; }
        else if (fx === 'glow') { p.y -= 0.006 * p.v * dt; p.x += Math.sin(t * 0.4 + p.ph) * 0.0002; }
        else if (fx === 'vents') { p.y -= 0.06 * p.v * dt; p.x = [0.18, 0.56, 0.84][p.src] + Math.sin(t * 2 + p.ph) * 0.008; }
        else if (fx === 'fish') { p.x += 0.03 * p.v * dt; p.y = (p.y0 == null ? (p.y0 = 0.12 + p.src * 0.14 + Math.random() * 0.06) : p.y0) + Math.sin(t * 0.8 + p.ph) * 0.01; }
        else if (fx === 'jellies') { p.y -= 0.012 * p.v * dt; p.x += Math.sin(t * 0.3 + p.ph) * 0.0003; }
        else if (fx === 'motes') { p.y += 0.004 * p.v * dt; p.x += Math.sin(t * 0.25 + p.ph) * 0.0003; }
        if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
        if (p.y < -0.05) { p.y = fx === 'vents' ? 0.86 - Math.random() * 0.04 : 1.05; if (fx !== 'vents') p.x = Math.random(); }
        if (p.x > 1.05) p.x = -0.05;
      }
      const x = p.x * W, y = p.y * H, s = p.s;
      ctx.save(); ctx.translate(x, y);
      if (fx === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.strokeStyle = 'rgba(23,48,51,0.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 3.2 * s, 0, 6.28); ctx.fill(); ctx.stroke(); }
      else if (fx === 'petals') { ctx.rotate(t * 0.8 * p.v + p.ph); ctx.fillStyle = '#ffd6e6'; ctx.strokeStyle = 'rgba(23,48,51,0.45)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, 7 * s, 4 * s, 0, 0, 6.28); ctx.fill(); ctx.stroke(); }
      else if (fx === 'leaves') { ctx.rotate(t * 0.6 * p.v + p.ph); ctx.fillStyle = ['#e8a04a', '#d9783a', '#f0c06a'][p.src]; ctx.strokeStyle = 'rgba(23,48,51,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-9 * s, 0); ctx.quadraticCurveTo(0, -6 * s, 9 * s, 0); ctx.quadraticCurveTo(0, 6 * s, -9 * s, 0); ctx.fill(); ctx.stroke(); }
      else if (fx === 'glow') { const a = 0.35 + 0.35 * (reduced ? 0.5 : (Math.sin(t * 1.5 + p.ph) + 1) / 2); ctx.fillStyle = `rgba(150,255,240,${a})`; ctx.beginPath(); ctx.arc(0, 0, 2.2 * s, 0, 6.28); ctx.fill(); ctx.fillStyle = `rgba(150,255,240,${a * 0.25})`; ctx.beginPath(); ctx.arc(0, 0, 7 * s, 0, 6.28); ctx.fill(); }
      else if (fx === 'fish') { ctx.scale(s, s); ctx.fillStyle = ['#ffcf33', '#ff8c3a', '#e8fbff'][p.src]; ctx.strokeStyle = 'rgba(23,48,51,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(0, 0, 9, 5, 0, 0, 6.28); ctx.moveTo(-8, 0); ctx.lineTo(-15, -5); ctx.lineTo(-15, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#173033'; ctx.beginPath(); ctx.arc(4, -1, 1.3, 0, 6.28); ctx.fill(); }
      else if (fx === 'jellies') {
        const pu = reduced ? 0 : Math.sin(t * 2 * p.v + p.ph) * 0.12, r = 11 * s;
        ctx.fillStyle = 'rgba(236,205,255,0.55)'; ctx.strokeStyle = 'rgba(23,48,51,0.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(0, 0, r * (1 + pu), r * (0.8 - pu), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(236,205,255,0.6)'; ctx.lineWidth = 1.6;
        for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * r * 0.5, 0); ctx.quadraticCurveTo(k * r * 0.5 + Math.sin(t * 2 + k + p.ph) * 4, r, k * r * 0.4, r * 1.9); ctx.stroke(); }
      }
      else if (fx === 'motes') { ctx.fillStyle = 'rgba(220,255,230,0.35)'; ctx.beginPath(); ctx.arc(0, 0, 1.6 * s, 0, 6.28); ctx.fill(); }
      else if (fx === 'vents') { ctx.fillStyle = 'rgba(255,220,190,0.35)'; ctx.strokeStyle = 'rgba(23,48,51,0.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 3.5 * s, 0, 6.28); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
  },
};

/* ---------------- trails: more swipe trails, some that leave things in the water ---------------- */
// fx: what the tip of the swipe sheds as it moves (bubble, ink, heart, spark, snow, petal, leaf)
const EXTRA_TRAILS = [
  { id: 'bubbles', name: 'Bubble Stream', need: 'Find a rare Bloomling', ok: () => Life.raresFound() >= 1, colors: ['#e8fbff', '#9fe9ff', '#5ff6ff'], fx: 'bubble' },
  { id: 'inkwell', name: 'Inka’s Ink', need: 'Reach ♥♥♥ with Inka', ok: () => Life.level('inka') >= 3, colors: ['#3e1c96', '#845aed', '#c9b8ff'], fx: 'ink' },
  { id: 'starlight', name: 'Starlight', need: 'Set off a ×6 Tsunami', ok: () => (Save.data.spect.best || 0) >= 6, colors: ['#fff3b0', '#ffd84d', '#ffffff'], fx: 'spark' },
  { id: 'friends', name: 'Best Friends', need: 'Reach ♥♥♥♥♥ with any Bloomling', ok: () => Life.maxLevel() >= 5, colors: ['#ffd6e6', '#ff7eb0', '#ff4f7a'], fx: 'heart' },
  { id: 'snowfall', season: 'winter', name: 'Snowfall', need: 'Collect the Snowfall Reef', ok: () => Seasons.has('winter'), colors: ['#ffffff', '#cfefff', '#9fd3ea'], fx: 'snow' },
  { id: 'petals', season: 'spring', name: 'Petal Drift', need: 'Collect the Blossom Reef', ok: () => Seasons.has('spring'), colors: ['#ffe3ee', '#ffb3cf', '#ff7eb0'], fx: 'petal' },
  { id: 'sunbeam', season: 'summer', name: 'Sunbeam', need: 'Collect the Sunlit Reef', ok: () => Seasons.has('summer'), colors: ['#fffbe0', '#ffe08a', '#ffb35c'], fx: 'spark' },
  { id: 'leaves', season: 'autumn', name: 'Falling Leaves', need: 'Collect the Harvest Reef', ok: () => Seasons.has('autumn'), colors: ['#f0c06a', '#e8a04a', '#c0582a'], fx: 'leaf' },
];

/* ---------------- more decorations: keepsakes from friends, seasonal pieces, rare trophies ---------------- */
const EXTRA_DECOR = [
  // keepsakes: each Bloomling gives one at ♥♥♥
  { id: 'k_pip', friend: 'pip', name: 'Pip’s puffball', w: 0.15, svg: cutPath('M50 96V62', '#b8740a', 5) + cutShape('M50 18l7 10 12-4-3 12 12 6-11 7 6 11-13-1-3 13-7-11-10 8-1-13-13-1 8-10-9-9 12-4-2-12 12 5z', '#ff7a9a') + cutDot(44, 40, 4, '#fff') },
  { id: 'k_lumo', friend: 'lumo', name: 'Lumo’s night-light', w: 0.15, svg: cutShape('M30 30h40v52a12 12 0 0 1-12 12H42a12 12 0 0 1-12-12z', '#e8fbff') + cutShape('M34 22h32v10H34z', '#5f8fa8') + cutShape('M50 44l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z', '#ffcf33') },
  { id: 'k_fenn', friend: 'fenn', name: 'Fenn’s waving flag', w: 0.16, svg: cutPath('M30 96V14', '#8a6a3a', 5) + cutShape('M33 16c14-6 24 6 40 0v28c-16 6-26-6-40 0z', '#43dd7a') + cutPath('M45 26c4 4 8 4 12 0', '#127a3a', 2) },
  { id: 'k_nubi', friend: 'nubi', name: 'Nubi’s cloud pillow', w: 0.22, svg: cutShape('M14 74c-8 0-10-14 0-16-2-12 14-18 22-10 4-12 24-12 28 0 10-6 22 2 18 12 10 2 8 14-2 14z', '#c2e7ff') + cutPath('M30 66c10 4 30 4 40 0', '#3aa8ff', 2) },
  { id: 'k_inka', friend: 'inka', name: 'Inka’s poem', w: 0.18, svg: cutShape('M22 20h50c6 0 8 6 4 10H26c-6 0-8-10-4-10zM26 30h48v50c0 6-4 10-10 10H22c6 0 4-8 4-12z', '#fff4e0') + cutPath('M34 44h30M34 54h24M34 64h28M34 74h16', '#845aed', 2) },
  { id: 'k_coro', friend: 'coro', name: 'Coro’s spare house', w: 0.18, svg: cutShape('M50 14l32 18v36L50 86 18 68V32z', '#ff9a52') + cutShape('M42 86V64a8 8 0 0 1 16 0v22z', '#ad4706') + cutDot(50, 40, 6, '#ffd9bb') },
  { id: 'k_moss', friend: 'moss', name: 'Moss’s map', w: 0.22, svg: cutShape('M10 26l26-8 28 8 26-8v58l-26 8-28-8-26 8z', '#f3e2b8') + cutPath('M36 18v58M64 26v58', '#c9a76a', 2) + cutPath('M18 64c10-10 18 2 26-8s16-12 24-4', '#173033', 2) + cutPath('M70 44l8 8M78 44l-8 8', '#d63a46', 3) },
  { id: 'k_saffi', friend: 'saffi', name: 'Saffi’s ribbon', w: 0.15, svg: cutShape('M50 46C34 22 14 30 22 44s28 4 28 2zM50 46c16-24 36-16 28-2s-28 4-28 2z', '#ffcf33') + cutShape('M46 46l-12 46 12-8 6 10 4-46z', '#ffcf33') + cutDot(50, 46, 7, '#b8740a') },
  { id: 'k_snip', friend: 'snip', name: 'Snip’s pebble stack', w: 0.17, svg: cutShape('M22 92c-6 0-8-14 4-16h48c12 2 10 16 4 16z', '#8fa3a8') + cutShape('M30 76c-6-2-4-14 6-14h28c10 0 12 12 6 14z', '#ff8c3a') + cutShape('M38 62c-4-2-2-12 6-12h12c8 0 10 10 6 12z', '#c9d6da') + cutShape('M44 50c-2-2 0-10 6-10s8 8 6 10z', '#ffd9bb') },
  // seasonal pieces, collected with that season's reef
  { id: 'snowcoral', season: 'winter', name: 'Snow coral', w: 0.24, svg: cutPath('M50 96V56M50 66C40 58 36 46 28 38M50 56C60 48 62 36 72 28M40 50c-8-2-14-7-17-14', '#e8f6ff', 9) + cutShape('M20 34c0-8 14-8 14 0z', '#ffffff') + cutShape('M64 26c0-8 14-8 14 0z', '#ffffff') + cutShape('M42 52c0-6 12-6 12 0z', '#ffffff') },
  { id: 'blossom', season: 'spring', name: 'Blossom branch', w: 0.24, svg: cutPath('M50 96C46 70 60 52 52 30M52 52c10-6 18-6 24-14M50 66C38 62 30 54 26 44', '#8a5a3a', 5) + [[52, 28], [76, 36], [26, 42], [64, 56]].map(([x, y]) => cutDot(x, y, 8, '#ffb3cf') + `<circle cx="${x}" cy="${y}" r="3" fill="#ffcf33"/>`).join('') },
  { id: 'sunshell', season: 'summer', name: 'Sun shell', w: 0.18, svg: cutShape('M50 90L18 46C26 22 74 22 82 46z', '#ffd84d') + cutPath('M50 88V30M50 88L34 34M50 88L66 34M50 88L24 46M50 88L76 46', '#ff8c3a', 2) },
  { id: 'amberkelp', season: 'autumn', name: 'Amber kelp', w: 0.2, svg: cutPath('M50 98C42 74 58 60 50 40 44 26 54 14 50 6', '#c0582a', 8) + cutShape('M50 40c10-10 22-8 24 0-10 6-18 6-24 0zM50 62c-10-10-22-8-24 0 10 6 18 6 24 0zM50 22c8-8 18-6 20 0-8 5-14 5-20 0z', '#e8a04a') },
  // trophies for big moments
  { id: 'lighthouse', name: 'Lighthouse', need: 'Play the Daily One Move 7 days in a row', ok: () => !!Save.data.ach.omd7, w: 0.17, svg: cutShape('M38 92l4-62h16l4 62z', '#ffffff') + cutShape('M40 70h20l1 12H39zM41 46h18l1 12H40z', '#d63a46') + cutShape('M36 30h28l-4-12H40z', '#5f8fa8') + cutDot(50, 24, 5, '#ffe08a') },
  { id: 'whale', name: 'Paper whale', need: 'Set off a ×6 Tsunami', ok: () => (Save.data.spect.best || 0) >= 6, w: 0.32, svg: cutShape('M8 60c4-22 28-34 52-30 18 3 28 14 30 26l8-10c2 8 0 16-6 20 4 4 6 10 4 16-8-6-14-6-18-4C64 88 34 92 18 82 10 76 7 68 8 60z', '#5f8fa8') + cutShape('M14 66c12 10 40 12 62 2-6 12-24 18-42 16-10-1-18-8-20-18z', '#d9eee5') + cutDot(30, 54, 3, INK_) },
  { id: 'gem', name: 'Aurora crystal', need: 'Find an Aurora Bloomling', ok: () => Life.raresFound('aurora') >= 1, w: 0.16, svg: cutShape('M50 10l22 26-8 52H36l-8-52z', '#c9b8ff') + cutPath('M28 36h44M50 10v78M36 88l14-52 14 52', '#ffffff', 2) },
];
// keepsakes open at ♥♥♥ with their friend; seasonal pieces with their season's reef
EXTRA_DECOR.forEach(d => {
  if (d.friend) { d.need = `Reach ♥♥♥ with ${d.friend[0].toUpperCase() + d.friend.slice(1)}`; d.ok = () => Life.level(d.friend) >= 3; }
  if (d.season) { const def = SEASON_DEF.find(s => s.id === d.season); d.need = `Collect the ${SEAS.find(x => x.id === def.sea).name}`; d.ok = () => Seasons.has(d.season); }
});
