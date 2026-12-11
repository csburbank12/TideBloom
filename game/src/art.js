/* ============================================================
   REEFTURN ART — every creature, obstacle and icon is drawn here
   with canvas paths. Static parts are cached as sprites; faces,
   specials and bubbles animate live.
   ============================================================ */
const Art = (() => {
  const TAU = Math.PI * 2;
  const B = () => TideContent.BLOOMLINGS;
  const cache = new Map();

  function roundPoly(ctx, pts, rad) {
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const start = mid(pts[n - 1], pts[0]);
    ctx.moveTo(start[0], start[1]);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.arcTo(p[0], p[1], q[0], q[1], rad);
    }
    ctx.closePath();
  }
  function polar(ctx, R, fn, steps) {
    steps = steps || 120;
    for (let i = 0; i <= steps; i++) {
      const a = i / steps * TAU, r = R * fn(a);
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /* Distinct silhouettes so every Bloomling reads by shape as well as colour */
  function bodyPath(ctx, shape, R) {
    ctx.beginPath();
    switch (shape) {
      case 'puffer':
        polar(ctx, R, a => 0.9 + 0.12 * Math.pow(Math.abs(Math.cos(5 * a + 0.31)), 14), 160);
        break;
      case 'star':
        polar(ctx, R, a => 0.6 + 0.47 * Math.pow((1 + Math.cos(5 * (a + Math.PI / 2))) / 2, 1.35), 160);
        break;
      case 'sprout': {
        const pts = [-90, 30, 150].map(d => { const a = d * Math.PI / 180; return [Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12 + R * 0.12]; });
        roundPoly(ctx, pts, R * 0.42);
        break;
      }
      case 'jelly': {
        const cy = R * 0.12;
        ctx.moveTo(-R * 0.98, cy);
        ctx.arc(0, cy, R * 0.98, Math.PI, TAU);
        const sc = 4, w = R * 1.96 / sc;
        for (let i = 0; i < sc; i++) {
          const x0 = R * 0.98 - i * w;
          ctx.quadraticCurveTo(x0 - w / 2, cy + R * 0.42, x0 - w, cy);
        }
        ctx.closePath();
        break;
      }
      case 'gem': {
        const pts = [[-R * 0.56, -R * 0.78], [R * 0.56, -R * 0.78], [R * 1.0, -R * 0.18], [0, R * 1.0], [-R * 1.0, -R * 0.18]];
        roundPoly(ctx, pts, R * 0.2);
        break;
      }
      case 'shell': {
        const pts = [];
        for (let k = 0; k < 6; k++) { const a = (-90 + 60 * k) * Math.PI / 180; pts.push([Math.cos(a) * R * 1.04, Math.sin(a) * R * 1.04]); }
        roundPoly(ctx, pts, R * 0.3);
        break;
      }
      case 'anemone': {
        // a soft cup; its tentacles are drawn behind it
        const cx = 0, cy = R * 0.3, rx = R * 0.84, ry = R * 0.7;
        for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, c = Math.cos(a), sn = Math.sin(a); const x = cx + Math.sign(c) * Math.pow(Math.abs(c), 0.7) * rx, y = cy + Math.sign(sn) * Math.pow(Math.abs(sn), 0.8) * ry; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.closePath();
        break;
      }
      case 'octopus': {
        // tall mantle with a scalloped skirt; curling arms are drawn behind it
        const cy = R * 0.02;
        ctx.moveTo(-R * 0.86, R * 0.42);
        ctx.ellipse(0, cy, R * 0.86, R * 0.98, 0, Math.PI, TAU);
        ctx.lineTo(R * 0.86, R * 0.42);
        const n = 4, w = R * 1.72 / n;
        for (let i = 0; i < n; i++) { const x0 = R * 0.86 - i * w; ctx.quadraticCurveTo(x0 - w / 2, R * 0.78, x0 - w, R * 0.42); }
        ctx.closePath();
        break;
      }
      case 'seahorse': {
        // round head, snout to the right, belly and a curled tail
        ctx.moveTo(-R * 0.06, -R * 0.98);
        ctx.bezierCurveTo(R * 0.3, -R * 0.98, R * 0.5, -R * 0.74, R * 0.52, -R * 0.5);
        ctx.lineTo(R * 0.94, -R * 0.4);
        ctx.quadraticCurveTo(R * 1.1, -R * 0.3, R * 0.94, -R * 0.2);
        ctx.lineTo(R * 0.48, -R * 0.16);
        ctx.bezierCurveTo(R * 0.6, R * 0.08, R * 0.52, R * 0.46, R * 0.2, R * 0.62);
        ctx.bezierCurveTo(R * 0.02, R * 0.72, R * 0.12, R * 1.04, -R * 0.2, R * 1.04);
        ctx.bezierCurveTo(-R * 0.52, R * 1.04, -R * 0.56, R * 0.64, -R * 0.28, R * 0.62);
        ctx.bezierCurveTo(-R * 0.12, R * 0.62, -R * 0.1, R * 0.82, -R * 0.24, R * 0.84);
        ctx.bezierCurveTo(-R * 0.12, R * 0.9, -R * 0.02, R * 0.7, -R * 0.14, R * 0.56);
        ctx.bezierCurveTo(-R * 0.42, R * 0.4, -R * 0.5, R * 0.14, -R * 0.5, -R * 0.06);
        ctx.bezierCurveTo(-R * 0.72, -R * 0.3, -R * 0.66, -R * 0.98, -R * 0.06, -R * 0.98);
        ctx.closePath();
        break;
      }
      case 'turtle':
        // the shell; head and flippers are drawn around it
        ctx.ellipse(0, R * 0.26, R * 0.92, R * 0.7, 0, 0, TAU);
        break;
      case 'crab': {
        // wide body; claws and legs are drawn behind it
        const cy = R * 0.2, rx = R * 0.98, ry = R * 0.64;
        for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, c = Math.cos(a), sn = Math.sin(a); const x = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * rx, y = cy + Math.sign(sn) * Math.pow(Math.abs(sn), 0.85) * ry; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.closePath();
        break;
      }
      case 'prism':
      default:
        ctx.arc(0, 0, R * 0.96, 0, TAU);
    }
  }

  const eyeY = { puffer: -0.06, star: 0.06, sprout: 0.2, jelly: -0.12, gem: -0.12, shell: 0.0, prism: -0.04, anemone: 0.22, octopus: -0.12, seahorse: -0.46, turtle: -0.44, crab: 0.12 };

  function decorate(ctx, spec, R) {
    const s = spec.shape;
    ctx.save();
    if (s === 'puffer') {
      ctx.fillStyle = spec.dark; ctx.globalAlpha = 0.22;
      for (const [x, y, r] of [[0.42, -0.42, 0.09], [0.56, -0.12, 0.06], [-0.5, 0.36, 0.07], [0.3, 0.55, 0.06], [-0.2, -0.66, 0.05]]) { ctx.beginPath(); ctx.arc(x * R, y * R, r * R, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(0, R * 0.48, R * 0.52, R * 0.32, 0, 0, TAU); ctx.fill();
    } else if (s === 'star') {
      ctx.strokeStyle = spec.light; ctx.globalAlpha = 0.5; ctx.lineWidth = R * 0.05; ctx.setLineDash([R * 0.06, R * 0.12]); ctx.lineCap = 'round';
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.35, Math.sin(a) * R * 0.35); ctx.lineTo(Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85); ctx.stroke(); }
    } else if (s === 'sprout') {
      ctx.strokeStyle = spec.dark; ctx.globalAlpha = 0.25; ctx.lineWidth = R * 0.06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-R * 0.5, R * 0.62); ctx.quadraticCurveTo(0, R * 0.42, R * 0.5, R * 0.62); ctx.stroke();
    } else if (s === 'jelly') {
      ctx.strokeStyle = spec.light; ctx.globalAlpha = 0.45; ctx.lineWidth = R * 0.05;
      ctx.beginPath(); ctx.arc(0, R * 0.12, R * 0.7, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(0, R * 0.12, R * 0.42, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (s === 'gem') {
      ctx.strokeStyle = spec.light; ctx.globalAlpha = 0.55; ctx.lineWidth = R * 0.045; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-R, -R * 0.18); ctx.lineTo(R, -R * 0.18);
      ctx.moveTo(-R * 0.56, -R * 0.78); ctx.lineTo(-R * 0.3, -R * 0.18); ctx.lineTo(0, R);
      ctx.moveTo(R * 0.56, -R * 0.78); ctx.lineTo(R * 0.3, -R * 0.18); ctx.lineTo(0, R);
      ctx.moveTo(0, -R * 0.78); ctx.lineTo(-R * 0.3, -R * 0.18); ctx.moveTo(0, -R * 0.78); ctx.lineTo(R * 0.3, -R * 0.18);
      ctx.stroke();
    } else if (s === 'anemone') {
      ctx.strokeStyle = spec.light; ctx.globalAlpha = 0.35; ctx.lineWidth = R * 0.07; ctx.lineCap = 'round';
      for (const x of [-0.55, -0.18, 0.18, 0.55]) { ctx.beginPath(); ctx.moveTo(x * R, -R * 0.2); ctx.quadraticCurveTo(x * R * 1.15, R * 0.45, x * R * 0.9, R * 0.95); ctx.stroke(); }
    } else if (s === 'octopus') {
      ctx.fillStyle = spec.light; ctx.globalAlpha = 0.4;
      for (const [x, y, r] of [[-0.5, -0.5, 0.11], [0.52, -0.42, 0.09], [0.12, -0.78, 0.07], [-0.66, -0.1, 0.06], [0.68, -0.05, 0.07]]) { ctx.beginPath(); ctx.arc(x * R, y * R, r * R, 0, TAU); ctx.fill(); }
    } else if (s === 'seahorse') {
      ctx.strokeStyle = spec.dark; ctx.globalAlpha = 0.28; ctx.lineWidth = R * 0.05; ctx.lineCap = 'round';
      for (const y of [0.0, 0.16, 0.32, 0.48]) { ctx.beginPath(); ctx.moveTo(-R * 0.2, y * R); ctx.quadraticCurveTo(R * 0.12, y * R + R * 0.08, R * 0.46, y * R - R * 0.02); ctx.stroke(); }
    } else if (s === 'turtle') {
      ctx.strokeStyle = spec.dark; ctx.globalAlpha = 0.35; ctx.lineWidth = R * 0.055; ctx.lineJoin = 'round';
      const hex = (cx, cy, r) => { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = (k * 60 + 30) * Math.PI / 180, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.8; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke(); };
      hex(0, R * 0.38, R * 0.3); hex(-R * 0.58, R * 0.34, R * 0.24); hex(R * 0.58, R * 0.34, R * 0.24); hex(-R * 0.3, R * 0.8, R * 0.2); hex(R * 0.3, R * 0.8, R * 0.2);
    } else if (s === 'crab') {
      ctx.fillStyle = spec.dark; ctx.globalAlpha = 0.18;
      for (const [x, y, r] of [[-0.62, -0.08, 0.07], [0.6, 0.0, 0.06], [-0.42, 0.62, 0.05], [0.5, 0.58, 0.06]]) { ctx.beginPath(); ctx.arc(x * R, y * R, r * R, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 0.2; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, R * 0.62, R * 0.55, R * 0.2, 0, 0, TAU); ctx.fill();
    } else if (s === 'shell') {
      ctx.strokeStyle = spec.dark; ctx.globalAlpha = 0.3; ctx.lineWidth = R * 0.055; ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = (-90 + 60 * k) * Math.PI / 180; const x = Math.cos(a) * R * 0.5, y = Math.sin(a) * R * 0.5; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.closePath();
      for (let k = 0; k < 6; k++) { const a = (-90 + 60 * k) * Math.PI / 180; ctx.moveTo(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5); ctx.lineTo(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98); }
      ctx.stroke();
    }
    ctx.restore();
  }

  function limb(ctx, spec, R, draw, w) {
    // a rounded limb with the body's dark outline under its colour
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = spec.dark; ctx.lineWidth = w + R * 0.07; ctx.globalAlpha = 0.85; ctx.beginPath(); draw(); ctx.stroke();
    ctx.strokeStyle = spec.color; ctx.lineWidth = w; ctx.globalAlpha = 1; ctx.beginPath(); draw(); ctx.stroke();
    ctx.restore();
  }
  function extrasBehind(ctx, spec, R) {
    const sh = spec.shape;
    if (sh === 'anemone') {
      // a crown of swaying tentacles, each with a glowing tip
      for (let i = 0; i < 7; i++) {
        const a = (-160 + i * (140 / 6)) * Math.PI / 180, bx = Math.cos(a) * R * 0.6, by = R * -0.18 + Math.sin(a) * R * 0.15;
        const tx = Math.cos(a) * R * 1.12, ty = -R * 0.38 + Math.sin(a) * R * 0.72, sway = (i % 2 ? 1 : -1) * R * 0.14;
        limb(ctx, spec, R, () => { ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + tx) / 2 + sway, (by + ty) / 2, tx, ty); }, R * 0.17);
        ctx.save(); ctx.fillStyle = spec.light; ctx.beginPath(); ctx.arc(tx, ty, R * 0.1, 0, TAU); ctx.fill(); ctx.restore();
      }
      return;
    }
    if (sh === 'octopus') {
      // arms curling out to both sides
      for (const s of [-1, 1]) {
        for (const [y0, reach, curl] of [[0.5, 1.12, 0.2], [0.62, 0.86, 0.16]]) {
          limb(ctx, spec, R, () => {
            ctx.moveTo(s * R * 0.4, R * y0);
            ctx.bezierCurveTo(s * R * 0.7, R * (y0 + 0.38), s * R * reach, R * (y0 + 0.3), s * R * reach, R * (y0 + 0.05));
            ctx.arc(s * R * (reach - curl), R * (y0 + 0.05), R * curl, s > 0 ? 0 : Math.PI, s > 0 ? -Math.PI * 0.9 : Math.PI * 1.9, s < 0);
          }, R * 0.17);
        }
      }
      return;
    }
    if (sh === 'seahorse') {
      // dorsal fin and a little crown
      ctx.save(); ctx.fillStyle = spec.light; ctx.strokeStyle = spec.dark; ctx.lineWidth = R * 0.05; ctx.globalAlpha = 0.95;
      ctx.beginPath(); ctx.moveTo(-R * 0.48, -R * 0.02); ctx.quadraticCurveTo(-R * 0.98, R * 0.08, -R * 0.5, R * 0.42); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (const [x, y] of [[-0.3, -0.98], [-0.02, -1.08], [0.24, -1.0]]) { ctx.beginPath(); ctx.moveTo((x - 0.08) * R, (y + 0.12) * R); ctx.lineTo(x * R, (y - 0.06) * R); ctx.lineTo((x + 0.08) * R, (y + 0.12) * R); ctx.closePath(); ctx.fillStyle = spec.color; ctx.fill(); ctx.stroke(); }
      ctx.restore();
      return;
    }
    if (sh === 'turtle') {
      // four flippers and a tail peeking out from under the shell
      ctx.save(); ctx.strokeStyle = spec.dark; ctx.lineWidth = R * 0.06;
      const fl = (x, y, rx, ry, rot) => { ctx.beginPath(); ctx.ellipse(x * R, y * R, rx * R, ry * R, rot, 0, TAU); ctx.fillStyle = spec.light; ctx.fill(); ctx.stroke(); };
      fl(-0.92, 0.0, 0.42, 0.18, -0.55); fl(0.92, 0.0, 0.42, 0.18, 0.55); fl(-0.66, 0.9, 0.28, 0.15, 0.6); fl(0.66, 0.9, 0.28, 0.15, -0.6);
      ctx.beginPath(); ctx.moveTo(-R * 0.1, R * 0.9); ctx.lineTo(0, R * 1.12); ctx.lineTo(R * 0.1, R * 0.9); ctx.closePath(); ctx.fillStyle = spec.light; ctx.fill(); ctx.stroke();
      ctx.restore();
      return;
    }
    if (sh === 'crab') {
      // walking legs, then arms up to two big claws
      for (const s of [-1, 1]) for (const y of [0.22, 0.46, 0.68]) limb(ctx, spec, R, () => { ctx.moveTo(s * R * 0.78, R * y); ctx.quadraticCurveTo(s * R * 1.12, R * (y - 0.08), s * R * 1.2, R * (y + 0.22)); }, R * 0.1);
      for (const s of [-1, 1]) {
        limb(ctx, spec, R, () => { ctx.moveTo(s * R * 0.5, -R * 0.2); ctx.quadraticCurveTo(s * R * 0.9, -R * 0.4, s * R * 0.78, -R * 0.66); }, R * 0.14);
        ctx.save(); ctx.translate(s * R * 0.74, -R * 0.84); ctx.rotate(s * 0.35);
        ctx.fillStyle = spec.color; ctx.strokeStyle = spec.dark; ctx.lineWidth = R * 0.06;
        // a pincer: two rounded jaws with a gap
        ctx.beginPath(); ctx.ellipse(-R * 0.12, 0, R * 0.16, R * 0.3, -0.3, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(R * 0.13, -R * 0.02, R * 0.14, R * 0.26, 0.35, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = spec.light; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.ellipse(-R * 0.15, -R * 0.1, R * 0.05, R * 0.1, -0.3, 0, TAU); ctx.fill();
        ctx.restore();
      }
      return;
    }
    if (spec.shape === 'jelly') {
      ctx.save();
      ctx.strokeStyle = spec.color; ctx.lineWidth = R * 0.11; ctx.lineCap = 'round'; ctx.globalAlpha = 0.9;
      for (const x of [-0.5, 0, 0.5]) {
        ctx.beginPath(); ctx.moveTo(x * R, R * 0.35);
        ctx.bezierCurveTo(x * R + R * 0.18, R * 0.62, x * R - R * 0.18, R * 0.8, x * R + R * 0.05, R * 1.02);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  function extrasFront(ctx, spec, R) {
    if (spec.shape === 'turtle') {
      // the head pokes out in front of the shell; the face goes on it
      ctx.save();
      ctx.beginPath(); ctx.arc(0, -R * 0.44, R * 0.52, 0, TAU);
      const g = ctx.createRadialGradient(-R * 0.18, -R * 0.62, R * 0.05, 0, -R * 0.44, R * 0.6);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, spec.light); g.addColorStop(1, spec.color);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = R * 0.075; ctx.strokeStyle = spec.dark; ctx.globalAlpha = 0.6; ctx.stroke();
      ctx.restore();
      return;
    }
    if (spec.shape === 'sprout') {
      ctx.save();
      const leaf = (rot, len) => {
        ctx.save(); ctx.translate(0, -R * 0.92); ctx.rotate(rot);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(R * 0.22, -len * 0.5, 0, -len); ctx.quadraticCurveTo(-R * 0.22, -len * 0.5, 0, 0);
        const g = ctx.createLinearGradient(0, 0, 0, -len); g.addColorStop(0, spec.dark); g.addColorStop(1, spec.light);
        ctx.fillStyle = g; ctx.fill(); ctx.restore();
      };
      leaf(-0.55, R * 0.42); leaf(0.5, R * 0.36);
      ctx.restore();
    }
  }

  /* Cached body sprite: glow, glossy gradient, shading, rim, highlight */
  function body(spec, px) {
    const key = 'b|' + spec.shape + spec.color + '|' + px;
    if (cache.has(key)) return cache.get(key);
    const S = Math.ceil(px * 1.5);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d');
    const R = px * 0.4;
    ctx.translate(S / 2, S / 2);
    // soft bioluminescent glow (a Glowfin glows in its own colour, much brighter)
    ctx.save();
    ctx.shadowColor = spec.glowfin || spec.color; ctx.shadowBlur = R * (spec.glowfin ? 0.95 : 0.55);
    bodyPath(ctx, spec.shape, R); ctx.fillStyle = spec.glowfin || spec.color; ctx.globalAlpha = spec.glowfin ? 0.85 : 0.6; ctx.fill();
    ctx.restore();
    extrasBehind(ctx, spec, R);
    bodyPath(ctx, spec.shape, R);
    const g = ctx.createRadialGradient(-R * 0.32, -R * 0.42, R * 0.05, 0, 0, R * 1.2);
    g.addColorStop(0, spec.light); g.addColorStop(0.42, spec.color); g.addColorStop(1, spec.dark);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    const sh = ctx.createLinearGradient(0, -R, 0, R * 1.1);
    sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(20,0,50,0.38)');
    ctx.fillStyle = sh; ctx.fillRect(-R * 2, -R * 2, R * 4, R * 4);
    decorate(ctx, spec, R);
    // rim light from below (water bounce)
    ctx.globalCompositeOperation = 'lighter';
    const rl = ctx.createRadialGradient(R * 0.3, R * 0.9, 0, R * 0.3, R * 0.9, R * 0.7);
    rl.addColorStop(0, 'rgba(160,255,255,0.28)'); rl.addColorStop(1, 'rgba(160,255,255,0)');
    ctx.fillStyle = rl; ctx.fillRect(-R * 2, -R * 2, R * 4, R * 4);
    ctx.restore();
    bodyPath(ctx, spec.shape, R);
    ctx.lineWidth = R * 0.075; ctx.strokeStyle = spec.dark; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
    // glossy highlight
    ctx.save(); bodyPath(ctx, spec.shape, R); ctx.clip();
    ctx.beginPath(); ctx.ellipse(-R * 0.26, -R * 0.52, R * 0.46, R * 0.22, -0.45, 0, TAU);
    const hg = ctx.createLinearGradient(0, -R * 0.78, 0, -R * 0.28);
    hg.addColorStop(0, 'rgba(255,255,255,0.9)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(R * 0.5, -R * 0.36, R * 0.07, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
    extrasFront(ctx, spec, R);
    cache.set(key, cv);
    return cv;
  }

  /* Face: eyes that blink and look toward the tide, mouth by mood */
  function face(ctx, shape, R, o) {
    const ey = (eyeY[shape] || 0) * R;
    const gx = (o.gx || 0) * R * 0.07, gy = (o.gy || 0) * R * 0.07;
    const sep = shape === 'sprout' || shape === 'seahorse' ? 0.25 : 0.3;
    const blink = o.blink || 0;
    for (const s of [-1, 1]) {
      const x = s * sep * R, y = ey;
      if (blink > 0.85 || o.mood === 'happy') {
        ctx.beginPath(); ctx.lineWidth = R * 0.075; ctx.lineCap = 'round'; ctx.strokeStyle = '#1a1033';
        if (o.mood === 'happy') ctx.arc(x, y + R * 0.05, R * 0.13, Math.PI * 1.15, Math.PI * 1.85);
        else ctx.arc(x, y - R * 0.04, R * 0.13, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        continue;
      }
      const sy = 1 - blink;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, sy);
      ctx.beginPath(); ctx.ellipse(0, 0, R * 0.19, R * 0.22, 0, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.lineWidth = R * 0.035; ctx.strokeStyle = 'rgba(26,16,51,0.35)'; ctx.stroke();
      const pr = o.mood === 'sel' ? R * 0.135 : R * 0.12;
      ctx.beginPath(); ctx.arc(gx, gy + R * 0.02, pr, 0, TAU); ctx.fillStyle = '#1a1033'; ctx.fill();
      ctx.beginPath(); ctx.arc(gx - R * 0.045, gy - R * 0.03, R * 0.045, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
    }
    // cheeks
    ctx.fillStyle = 'rgba(255,120,170,0.38)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * (sep + 0.17) * R, ey + R * 0.2, R * 0.1, R * 0.06, 0, 0, TAU); ctx.fill(); }
    // mouth
    const my = ey + R * 0.26;
    ctx.fillStyle = '#3a0b2a'; ctx.strokeStyle = '#1a1033'; ctx.lineWidth = R * 0.06; ctx.lineCap = 'round';
    if (o.mood === 'sel' || o.mood === 'wow') {
      ctx.beginPath(); ctx.ellipse(0, my + R * 0.02, R * 0.09, R * (o.mood === 'wow' ? 0.12 : 0.08), 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, my + R * 0.07, R * 0.05, R * 0.03, 0, 0, TAU); ctx.fillStyle = '#ff7aa8'; ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, my - R * 0.06, R * 0.11, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    }
  }

  /* Prism: a rainbow wildcard orb, colours turning */
  function prism(ctx, R, t) {
    ctx.save();
    ctx.save();
    ctx.shadowColor = '#fff'; ctx.shadowBlur = R * 0.5;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.restore();
    let g;
    if (ctx.createConicGradient) {
      g = ctx.createConicGradient(t * 1.2, 0, 0);
      ['#ff4f7a', '#ffcf33', '#43dd7a', '#3aa8ff', '#b07bff', '#ff8c3a', '#ff4f7a'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
    } else {
      g = ctx.createLinearGradient(-R, -R, R, R);
      ['#ff4f7a', '#ffcf33', '#43dd7a', '#3aa8ff', '#b07bff'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
    }
    ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    const w = ctx.createRadialGradient(-R * 0.3, -R * 0.4, 0, 0, 0, R);
    w.addColorStop(0, 'rgba(255,255,255,0.85)'); w.addColorStop(0.55, 'rgba(255,255,255,0.15)'); w.addColorStop(1, 'rgba(60,0,90,0.35)');
    ctx.fillStyle = w; ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = R * 0.04;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + t * 0.3; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
    ctx.stroke();
    ctx.restore();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.98, 0, TAU); ctx.lineWidth = R * 0.07; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    ctx.restore();
  }

  function sparkle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
  }

  /* Special overlays — Ripple beams, Pulse orbit, Leviathan crown */
  function overlay(ctx, sp, R, t, spec) {
    if (sp === 'rh' || sp === 'rv') {
      ctx.save();
      if (sp === 'rv') ctx.rotate(Math.PI / 2);
      const k = (Math.sin(t * 5) + 1) / 2;
      // glowing wave band right through the body
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, -R * 0.34, 0, R * 0.34);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.55 + 0.25 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(-R * 1.15, -R * 0.34, R * 2.3, R * 0.68);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = R * 0.09; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const x = -R * 0.95 + i * R * 0.095, y = Math.sin(i * 0.9 + t * 8) * R * 0.08; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
      // chevrons pointing along the blast
      const off = R * (1.02 + 0.12 * Math.sin(t * 6));
      ctx.fillStyle = '#fff'; ctx.strokeStyle = spec ? spec.dark : '#000'; ctx.lineWidth = R * 0.06; ctx.lineJoin = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * (off + R * 0.32), 0);
        ctx.lineTo(s * off, -R * 0.26);
        ctx.lineTo(s * off, R * 0.26);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    } else if (sp === 'pulse') {
      ctx.save();
      const k = (t * 1.4) % 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - k)})`; ctx.lineWidth = R * 0.08;
      ctx.beginPath(); ctx.arc(0, 0, R * (0.95 + k * 0.45), 0, TAU); ctx.stroke();
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 3; i++) {
        const a = t * 2.4 + i * TAU / 3;
        ctx.save(); ctx.shadowColor = spec ? spec.color : '#fff'; ctx.shadowBlur = R * 0.3;
        ctx.beginPath(); ctx.arc(Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12, R * 0.12, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (sp === 'star') {
      // Urchin: spines all round, the four diagonal ones long and glowing (it fires along both diagonals)
      ctx.save();
      const k = (Math.sin(t * 4) + 1) / 2;
      ctx.lineJoin = 'round';
      for (let i = 0; i < 8; i++) {
        const diag = i % 2 === 0, a = Math.PI / 4 + i * Math.PI / 4, len = R * (diag ? 1.42 + 0.06 * k : 1.16), wd = R * (diag ? 0.16 : 0.12);
        ctx.save(); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(R * 0.7, -wd); ctx.lineTo(len, 0); ctx.lineTo(R * 0.7, wd); ctx.closePath();
        ctx.fillStyle = diag ? '#ffffff' : (spec ? spec.light : '#fff'); ctx.fill();
        ctx.lineWidth = R * 0.05; ctx.strokeStyle = spec ? spec.dark : '#334'; ctx.stroke();
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 4; i++) {
        ctx.save(); ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
        const g = ctx.createLinearGradient(R * 0.2, 0, R * 1.5, 0);
        g.addColorStop(0, `rgba(255,255,255,${0.6 + 0.3 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(R * 0.25, -R * 0.2); ctx.lineTo(R * (1.32 + 0.16 * k), 0); ctx.lineTo(R * 0.25, R * 0.2); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    } else if (sp === 'lev') {
      ctx.save();
      // aura spikes
      ctx.rotate(t * 0.6);
      ctx.fillStyle = 'rgba(255,214,102,0.35)';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? R * 1.05 : R * 1.35; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  function crown(ctx, R) {
    ctx.save();
    ctx.translate(0, -R * 0.98);
    ctx.beginPath();
    ctx.moveTo(-R * 0.42, R * 0.12); ctx.lineTo(-R * 0.48, -R * 0.26); ctx.lineTo(-R * 0.2, -R * 0.06); ctx.lineTo(0, -R * 0.36); ctx.lineTo(R * 0.2, -R * 0.06); ctx.lineTo(R * 0.48, -R * 0.26); ctx.lineTo(R * 0.42, R * 0.12); ctx.closePath();
    const g = ctx.createLinearGradient(0, -R * 0.36, 0, R * 0.12); g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#e0a020');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = R * 0.05; ctx.strokeStyle = '#8a5a00'; ctx.stroke();
    ctx.fillStyle = '#ff4f7a'; ctx.beginPath(); ctx.arc(0, -R * 0.02, R * 0.07, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* Rare looks. Shimmer: a gold rim and twinkles. Glowfin: a deep-sea body lit from the inside in its own colour.
     Aurora: northern lights rippling across it. Each keeps the Bloomling's colour, so matching never changes. */
  const glowSpecs = new Map();
  function mixHex(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), ch = (p, s) => (p >> s) & 255;
    return '#' + [16, 8, 0].map(s => Math.round(ch(pa, s) + (ch(pb, s) - ch(pa, s)) * t).toString(16).padStart(2, '0')).join('');
  }
  function glowSpec(spec) {
    let g = glowSpecs.get(spec);
    if (!g) { g = Object.assign({}, spec, { color: mixHex(spec.dark, '#06162a', 0.35), light: spec.color, dark: '#03101c', glowfin: spec.color }); glowSpecs.set(spec, g); }
    return g;
  }
  function lookOver(ctx, spec, R, t, look) {
    if (look === 'shimmer') {
      ctx.save(); bodyPath(ctx, spec.shape, R); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const k = ((t * 0.35) % 1.6) - 0.3, g = ctx.createLinearGradient(-R, -R, R, R);
      const cl = v => Math.max(0, Math.min(1, v));
      g.addColorStop(cl(k - 0.15), 'rgba(255,236,160,0)'); g.addColorStop(cl(k), 'rgba(255,236,160,0.55)'); g.addColorStop(cl(k + 0.15), 'rgba(255,236,160,0)');
      ctx.fillStyle = g; ctx.fillRect(-R * 1.5, -R * 1.5, R * 3, R * 3);
      ctx.restore();
      ctx.save(); bodyPath(ctx, spec.shape, R); ctx.lineWidth = R * 0.11; ctx.strokeStyle = '#ffd84d'; ctx.globalAlpha = 0.95; ctx.stroke(); ctx.restore();
      ctx.save(); ctx.fillStyle = '#fff6c8';
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.6, k2 = (Math.sin(t * 3 + i * 2) + 1) / 2; sparkle(ctx, Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98, R * (0.08 + 0.12 * k2)); }
      ctx.restore();
    } else if (look === 'glow') {
      ctx.save(); bodyPath(ctx, spec.shape, R); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      for (const [x, y, r, ph] of [[-0.45, -0.3, 0.1, 0], [0.4, -0.45, 0.08, 1.3], [0.55, 0.2, 0.09, 2.2], [-0.3, 0.5, 0.08, 3.1], [0.1, 0.62, 0.07, 4], [-0.62, 0.15, 0.06, 5]]) {
        const a = 0.55 + 0.45 * Math.sin(t * 2.2 + ph);
        const g = ctx.createRadialGradient(x * R, y * R, 0, x * R, y * R, r * R * 2.4);
        g.addColorStop(0, spec.glowfin); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * R, y * R, r * R * 2.4, 0, TAU); ctx.fill();
        ctx.globalAlpha = a; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x * R, y * R, r * R * 0.45, 0, TAU); ctx.fill();
      }
      ctx.restore();
      ctx.save(); bodyPath(ctx, spec.shape, R); ctx.lineWidth = R * 0.07; ctx.strokeStyle = spec.glowfin; ctx.globalAlpha = 0.9; ctx.stroke(); ctx.restore();
    } else if (look === 'aurora') {
      ctx.save(); bodyPath(ctx, spec.shape, R); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      [['rgba(110,255,220,0.42)', 0], ['rgba(255,140,220,0.36)', 2.1], ['rgba(170,150,255,0.4)', 4.2]].forEach(([col, ph], i) => {
        ctx.beginPath();
        for (let q = 0; q <= 16; q++) { const x = -R * 1.2 + q * R * 0.15, y = -R * 0.55 + i * R * 0.42 + Math.sin(q * 0.7 + t * 1.6 + ph) * R * 0.14; if (q) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.lineWidth = R * 0.26; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
      });
      ctx.restore();
      ctx.save(); bodyPath(ctx, spec.shape, R); ctx.lineWidth = R * 0.09; ctx.strokeStyle = '#d9ccff'; ctx.globalAlpha = 0.9; ctx.stroke(); ctx.restore();
    }
  }
  // a rare one on the board wears a turning gold ring, so it stands out from the rest
  function rareHalo(ctx, R, t) {
    ctx.save();
    const k = (Math.sin(t * 4) + 1) / 2;
    const g = ctx.createRadialGradient(0, 0, R * 0.6, 0, 0, R * 1.3);
    g.addColorStop(0, 'rgba(255,216,77,0)'); g.addColorStop(0.7, `rgba(255,216,77,${0.28 + 0.2 * k})`); g.addColorStop(1, 'rgba(255,216,77,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 1.3, 0, TAU); ctx.fill();
    ctx.rotate(t * 0.8);
    ctx.setLineDash([R * 0.2, R * 0.16]); ctx.lineWidth = R * 0.08; ctx.strokeStyle = '#ffe58a';
    ctx.beginPath(); ctx.arc(0, 0, R * 1.14, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  /* Full creature draw (live) */
  /* Colour-blind symbols (Settings): a white mark per colour, so a match never depends on hue alone.
     circle, triangle, square, diamond, plus, ring: all different outlines, readable at 40px */
  function symbol(ctx, col, R) {
    const r = R * 0.27, x = R * 0.7, y = R * 0.66;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, r * 1.32, 0, TAU); ctx.fillStyle = 'rgba(3,18,40,0.88)'; ctx.fill();
    ctx.lineWidth = R * 0.05; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.beginPath();
    switch (col % 6) {
      case 0: ctx.arc(0, 0, r * 0.62, 0, TAU); ctx.fill(); break;
      case 1: ctx.moveTo(0, -r * 0.78); ctx.lineTo(r * 0.76, r * 0.56); ctx.lineTo(-r * 0.76, r * 0.56); ctx.closePath(); ctx.fill(); break;
      case 2: ctx.rect(-r * 0.56, -r * 0.56, r * 1.12, r * 1.12); ctx.fill(); break;
      case 3: ctx.moveTo(0, -r * 0.82); ctx.lineTo(r * 0.66, 0); ctx.lineTo(0, r * 0.82); ctx.lineTo(-r * 0.66, 0); ctx.closePath(); ctx.fill(); break;
      case 4: ctx.rect(-r * 0.22, -r * 0.74, r * 0.44, r * 1.48); ctx.rect(-r * 0.74, -r * 0.22, r * 1.48, r * 0.44); ctx.fill(); break;
      default: ctx.arc(0, 0, r * 0.58, 0, TAU); ctx.lineWidth = r * 0.34; ctx.stroke();
    }
    ctx.restore();
  }
  function creature(ctx, x, y, px, d, o) {
    o = o || {};
    const t = o.t || 0;
    const R = px * 0.4;
    const isPrism = d.sp === 'prism' || d.shape === 'prism';
    const look = !isPrism && o.look && o.look !== 'classic' ? o.look : null;
    let spec = d.spec || (isPrism ? null : B()[d.col]);
    if (look === 'glow' && spec) spec = glowSpec(spec);
    ctx.save();
    ctx.translate(x, y);
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    const sc = (o.scale || 1) * (d.sp === 'lev' ? 1.08 : 1) * (spec && spec.shape === 'seahorse' ? 1.12 : 1);
    ctx.scale(sc * (o.sx || 1), sc * (o.sy || 1));
    if (o.rot) ctx.rotate(o.rot);
    if (o.rare) rareHalo(ctx, R, t);
    if (d.sp && d.sp !== 'prism' && (d.sp === 'pulse' || d.sp === 'lev' || d.sp === 'star')) overlay(ctx, d.sp, R, t, spec);
    if (isPrism) prism(ctx, R, t);
    else {
      const spr = body(spec, Math.round(px * (o.dpr || 1)));
      const S = spr.width / (o.dpr || 1);
      ctx.drawImage(spr, -S / 2, -S / 2, S, S);
      // on the board, a look a friend wears is drawn softly, so a real rare one (ringed in gold) still stands out
      if (look) { if (o.soft) { ctx.save(); ctx.globalAlpha *= 0.55; } lookOver(ctx, spec, R, t, look); if (o.soft) ctx.restore(); }
    }
    if (d.sp === 'rh' || d.sp === 'rv') overlay(ctx, d.sp, R, t, spec);
    if (!o.noFace) face(ctx, isPrism ? 'prism' : spec.shape, R, o);
    if (d.sp === 'lev') crown(ctx, R);
    if (api.symbols && !isPrism && !d.spec && d.col >= 0 && !o.noSymbol) symbol(ctx, d.col, R);

    if (isPrism) { ctx.fillStyle = '#fff'; sparkle(ctx, R * 0.62, -R * 0.62, R * (0.16 + 0.06 * Math.sin(t * 4))); }
    ctx.restore();
  }

  /* Bubble shell around a sleeping Bloomling */
  function bubble(ctx, x, y, px, t) {
    const r = px * 0.48;
    const wob = Math.sin(t * 2.2 + x * 0.05) * 0.025;
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + wob, 1 - wob);
    const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    g.addColorStop(0, 'rgba(180,240,255,0.05)'); g.addColorStop(0.85, 'rgba(190,245,255,0.28)'); g.addColorStop(1, 'rgba(230,252,255,0.55)');
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = px * 0.03; ctx.strokeStyle = 'rgba(235,253,255,0.8)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, Math.PI * 1.08, Math.PI * 1.42); ctx.lineWidth = px * 0.05; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(r * 0.45, r * 0.5, px * 0.035, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
    ctx.restore();
  }

  function seeded(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  /* Reef rocks: hp 1 bare stone, hp 2 coral crust, hp 3 golden barnacles */
  function rock(hp, px) {
    const key = 'rock|' + hp + '|' + px;
    if (cache.has(key)) return cache.get(key);
    const S = Math.ceil(px * 1.2);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d'); ctx.translate(S / 2, S / 2);
    const R = px * 0.43, rnd = seeded(97 + hp * 13);
    const pts = [];
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rnd() * 0.3; const r = R * (0.84 + rnd() * 0.18); pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.92 + R * 0.04]); }
    const path = () => { ctx.beginPath(); roundPoly(ctx, pts, R * 0.3); };
    ctx.save(); ctx.translate(0, R * 0.1); path(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.restore();
    path();
    const g = ctx.createLinearGradient(0, -R, 0, R);
    const tones = hp === 3 ? ['#9aa3c2', '#4b5276', '#262a45'] : hp === 2 ? ['#8d9bb8', '#4a5a7a', '#24304a'] : ['#a9b6cf', '#5d6d8c', '#2e3a55'];
    g.addColorStop(0, tones[0]); g.addColorStop(0.5, tones[1]); g.addColorStop(1, tones[2]);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); path(); ctx.clip();
    // facets
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = px * 0.03;
    ctx.beginPath(); ctx.moveTo(-R * 0.6, -R * 0.1); ctx.lineTo(-R * 0.1, -R * 0.35); ctx.lineTo(R * 0.5, -R * 0.15); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.moveTo(-R * 0.4, R * 0.35); ctx.lineTo(R * 0.1, R * 0.2); ctx.lineTo(R * 0.6, R * 0.42); ctx.stroke();
    // moss
    ctx.fillStyle = 'rgba(80,220,170,0.35)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc((rnd() - 0.5) * R * 1.4, R * (0.2 + rnd() * 0.5), R * (0.12 + rnd() * 0.1), 0, TAU); ctx.fill(); }
    ctx.restore();
    path(); ctx.lineWidth = px * 0.035; ctx.strokeStyle = 'rgba(10,14,30,0.6)'; ctx.stroke();
    if (hp >= 2) {
      // coral crust
      const cols = hp === 3 ? ['#ffd45c', '#ffb02e'] : ['#ff7eb0', '#ff4f7a'];
      for (let i = 0; i < (hp === 3 ? 6 : 5); i++) {
        const a = -Math.PI * 0.95 + i * Math.PI * 0.9 / 4 + rnd() * 0.2;
        const x = Math.cos(a) * R * 0.72, y = Math.sin(a) * R * 0.62;
        ctx.beginPath(); ctx.arc(x, y, R * (0.14 + rnd() * 0.06), 0, TAU);
        ctx.fillStyle = cols[i % 2]; ctx.fill(); ctx.lineWidth = px * 0.02; ctx.strokeStyle = 'rgba(80,10,40,0.5)'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, R * 0.05, 0, TAU); ctx.fillStyle = 'rgba(60,0,30,0.6)'; ctx.fill();
      }
    }
    if (hp === 3) {
      ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = px * 0.04;
      ctx.beginPath(); ctx.moveTo(-R * 0.8, R * 0.05); ctx.quadraticCurveTo(0, R * 0.25, R * 0.82, R * 0.02); ctx.stroke();
    }
    // highlight
    ctx.beginPath(); ctx.ellipse(-R * 0.25, -R * 0.45, R * 0.3, R * 0.1, -0.4, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
    cache.set(key, cv);
    return cv;
  }

  /* Kelp: a tangle of fronds on a little holdfast stone. It creeps onto a neighbour after any move that cuts none. */
  function kelp(px) {
    const key = 'kelp|' + px;
    if (cache.has(key)) return cache.get(key);
    const S = Math.ceil(px * 1.2);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d'); ctx.translate(S / 2, S / 2);
    const R = px * 0.44, ink = '#173033';
    const fronds = [[-0.46, -0.45, '#3fcf7f'], [0.46, -0.5, '#3fcf7f'], [-0.16, -0.85, '#62e597'], [0.18, -0.8, '#7ef0ad'], [0, -0.4, '#a8f7c8']];
    const frond = (bx, top, col, w) => {
      ctx.beginPath();
      ctx.moveTo(bx * R - w * R, R * 0.55);
      ctx.bezierCurveTo(bx * R - w * R * 2.2, R * 0.1, bx * R + w * R * 1.6, top * R * 0.6, bx * R + w * R * 0.4, top * R - R * 0.35);
      ctx.bezierCurveTo(bx * R + w * R * 2.4, top * R * 0.5, bx * R + w * R * 2.4, R * 0.15, bx * R + w * R, R * 0.55);
      ctx.closePath();
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = px * 0.045; ctx.strokeStyle = ink; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx * R, R * 0.5); ctx.quadraticCurveTo(bx * R + w * R * 0.6, top * R * 0.3, bx * R + w * R * 0.5, top * R - R * 0.2);
      ctx.lineWidth = px * 0.018; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
    };
    for (const [bx, top, col] of fronds) frond(bx, top, col, 0.2);
    // holdfast stone
    ctx.beginPath(); ctx.ellipse(0, R * 0.62, R * 0.62, R * 0.26, 0, 0, TAU);
    ctx.fillStyle = '#5d6d8c'; ctx.fill(); ctx.lineWidth = px * 0.035; ctx.strokeStyle = ink; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-R * 0.18, R * 0.54, R * 0.22, R * 0.07, -0.2, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
    // a few bubbles caught in the tangle
    ctx.fillStyle = 'rgba(230,255,245,0.85)';
    for (const [x, y, r] of [[-0.05, -0.35, 0.07], [0.3, 0.05, 0.05], [-0.3, 0.12, 0.045]]) { ctx.beginPath(); ctx.arc(x * R, y * R, r * R, 0, TAU); ctx.fill(); }
    cache.set(key, cv);
    return cv;
  }

  /* Pearl resting in a half shell */
  function pearl(px) {
    const key = 'pearl|' + px;
    if (cache.has(key)) return cache.get(key);
    const S = Math.ceil(px * 1.3);
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const ctx = cv.getContext('2d'); ctx.translate(S / 2, S / 2);
    const R = px * 0.42;
    // shell fan
    ctx.save(); ctx.translate(0, R * 0.32);
    ctx.beginPath(); ctx.moveTo(-R * 0.95, 0); ctx.quadraticCurveTo(-R * 0.9, R * 0.62, 0, R * 0.66); ctx.quadraticCurveTo(R * 0.9, R * 0.62, R * 0.95, 0); ctx.closePath();
    const sg = ctx.createLinearGradient(0, 0, 0, R * 0.66); sg.addColorStop(0, '#d9a8ff'); sg.addColorStop(1, '#6a3ab0');
    ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = px * 0.03; ctx.strokeStyle = '#3e1a75'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = px * 0.02;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * R * 0.12, R * 0.62); ctx.lineTo(i * R * 0.38, R * 0.04); ctx.stroke(); }
    ctx.restore();
    // pearl
    ctx.save(); ctx.shadowColor = '#fff4d6'; ctx.shadowBlur = R * 0.7;
    ctx.beginPath(); ctx.arc(0, -R * 0.1, R * 0.62, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
    const g = ctx.createRadialGradient(-R * 0.22, -R * 0.36, R * 0.05, 0, -R * 0.1, R * 0.66);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#ffeef8'); g.addColorStop(0.8, '#e6d8ff'); g.addColorStop(1, '#b9a6e8');
    ctx.beginPath(); ctx.arc(0, -R * 0.1, R * 0.62, 0, TAU); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = px * 0.02; ctx.strokeStyle = 'rgba(120,90,170,0.5)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-R * 0.2, -R * 0.38, R * 0.2, R * 0.1, -0.5, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
    cache.set(key, cv);
    return cv;
  }

  /* Frost tile under the board cells */
  function frost(layer, px) {
    const key = 'frost|' + layer + '|' + px;
    if (cache.has(key)) return cache.get(key);
    const cv = document.createElement('canvas'); cv.width = cv.height = px;
    const ctx = cv.getContext('2d');
    const m = px * 0.04, r = px * 0.16;
    ctx.beginPath(); roundPoly(ctx, [[m, m], [px - m, m], [px - m, px - m], [m, px - m]], r);
    const g = ctx.createLinearGradient(0, 0, px, px);
    if (layer >= 2) { g.addColorStop(0, 'rgba(230,250,255,0.95)'); g.addColorStop(1, 'rgba(120,200,240,0.85)'); }
    else { g.addColorStop(0, 'rgba(210,245,255,0.6)'); g.addColorStop(1, 'rgba(110,190,235,0.45)'); }
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = px * 0.035; ctx.strokeStyle = layer >= 2 ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.7)'; ctx.stroke();
    ctx.save(); ctx.clip();
    const rnd = seeded(31 + layer);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = px * 0.018;
    for (let i = 0; i < (layer >= 2 ? 7 : 4); i++) {
      const x = rnd() * px, y = rnd() * px, a = rnd() * TAU, l = px * (0.15 + rnd() * 0.3);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.lineTo(x + Math.cos(a + 0.8) * l * 0.6, y + Math.sin(a + 0.8) * l * 0.6); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    sparkle(ctx, px * 0.78, px * 0.22, px * 0.07);
    if (layer >= 2) sparkle(ctx, px * 0.22, px * 0.74, px * 0.05);
    ctx.restore();
    cache.set(key, cv);
    return cv;
  }

  /* Small icon canvases for HUD goals and the Journal */
  function iconCanvas(size, draw) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.width = cv.height = Math.round(size * dpr);
    cv.style.width = cv.style.height = size + 'px';
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    draw(ctx, size, dpr);
    return cv;
  }
  function goalIcon(goal, size) {
    return iconCanvas(size, (ctx, s, dpr) => {
      const c = s / 2;
      switch (goal.t) {
        case 'color': creature(ctx, c, c, s * 0.95, { col: goal.col }, { dpr, t: 0 }); break;
        case 'bubble': creature(ctx, c, c, s * 0.78, { col: 3 }, { dpr, alpha: 0.75, noFace: false, blink: 1 }); bubble(ctx, c, c, s * 0.95, 0); break;
        case 'rock': { const spr = rock(2, Math.round(s * dpr)); ctx.drawImage(spr, c - spr.width / dpr / 2, c - spr.height / dpr / 2, spr.width / dpr, spr.height / dpr); break; }
        case 'frost': { const spr = frost(2, Math.round(s * 0.9 * dpr)); ctx.drawImage(spr, s * 0.05, s * 0.05, s * 0.9, s * 0.9); break; }
        case 'pearl': { const spr = pearl(Math.round(s * dpr)); ctx.drawImage(spr, c - spr.width / dpr / 2, c - spr.height / dpr / 2, spr.width / dpr, spr.height / dpr); break; }
        case 'special': creature(ctx, c, c, s * 0.82, { col: 1, sp: 'pulse' }, { dpr, t: 0.3 }); break;
        case 'kelp': { const spr = kelp(Math.round(s * dpr)); ctx.drawImage(spr, c - spr.width / dpr / 2, c - spr.height / dpr / 2, spr.width / dpr, spr.height / dpr); break; }
        case 'loop': {
          // a whirlpool spiral
          ctx.save(); ctx.translate(c, c); ctx.beginPath();
          for (let a = 0; a < TAU * 2.3; a += 0.15) { const r = s * 0.05 + a * s * 0.028; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.lineCap = 'round'; ctx.lineWidth = s * 0.13; ctx.strokeStyle = '#173033'; ctx.stroke();
          ctx.lineWidth = s * 0.07; ctx.strokeStyle = '#5ff6ff'; ctx.stroke(); ctx.restore(); break;
        }
        case 'combo': creature(ctx, c - s * 0.16, c + s * 0.06, s * 0.62, { col: 3, sp: 'rh' }, { dpr, t: 0.2 }); creature(ctx, c + s * 0.16, c - s * 0.06, s * 0.62, { col: 0, sp: 'pulse' }, { dpr, t: 0.5 }); break;
        case 'chain': {
          // three linked Bloomlings
          ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = s * 0.09; ctx.strokeStyle = '#ffffff';
          ctx.beginPath(); ctx.moveTo(s * 0.2, s * 0.72); ctx.lineTo(s * 0.5, s * 0.36); ctx.lineTo(s * 0.8, s * 0.7); ctx.stroke(); ctx.restore();
          for (const [x, y] of [[0.2, 0.72], [0.5, 0.36], [0.8, 0.7]]) creature(ctx, s * x, s * y, s * 0.42, { col: 2 }, { dpr, t: x });
          break;
        }
        case 'score': starShape(ctx, c, c, s * 0.42, '#ffd84d', '#c27a00'); break;
      }
    });
  }
  function starShape(ctx, x, y, r, fill, stroke) {
    ctx.save(); ctx.translate(x, y); ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.48 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.lineJoin = 'round';
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = r * 0.14; ctx.strokeStyle = stroke; ctx.stroke();
    ctx.restore();
  }
  function portrait(spec, size, extra) {
    return iconCanvas(size, (ctx, s, dpr) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, spec.color + '55'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      const d = spec.shape === 'prism' ? { sp: 'prism' } : { spec };
      if (extra && extra.sp) d.sp = extra.sp;
      creature(ctx, s / 2, s / 2 + s * 0.04, s * 0.72, d, { dpr, t: 0.4, mood: extra && extra.mood, look: extra && extra.look });
      if (extra && extra.crown) { ctx.save(); ctx.translate(s / 2, s / 2 + s * 0.04); crown(ctx, s * 0.72 * 0.4); ctx.restore(); }
    });
  }
  function silhouette(size) {
    return iconCanvas(size, (ctx, s) => {
      ctx.translate(s / 2, s / 2);
      bodyPath(ctx, 'puffer', s * 0.3);
      ctx.fillStyle = 'rgba(23,48,51,0.07)'; ctx.fill();
      ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(23,48,51,0.4)'; ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = 'rgba(23,48,51,0.5)'; ctx.font = `900 ${s * 0.28}px Grandstander, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, s * 0.02);
    });
  }
  function clear() { cache.clear(); }

  const api = { symbols: false, glowSpec, lookOver, bodyPath, body, face, creature, symbol, bubble, rock, kelp, pearl, frost, prism, overlay, crown, sparkle, starShape, goalIcon, portrait, silhouette, iconCanvas, clear };
  return api;
})();
