/* ============================================================
   REEFTURN CONTENT — worlds, creatures, levels, modes.
   Levels are generated deterministically from their index; move limits and
   star thresholds come from bot calibration (tools/calibrate.js → CAL).
   ============================================================ */
(function (root) {
  'use strict';
  const { RNG, hashString } = root.Tide;

  /* The whole cast. Each Bloomling wears one of six colour slots, and colour is what you match,
     so a seahorse and a starfish of the same yellow never share a reef. */
  const SLOT = [
    { color: '#ff4f7a', light: '#ffc4d3', dark: '#a8143f' },   // 0 pink
    { color: '#ffcf33', light: '#fff4b5', dark: '#b8740a' },   // 1 yellow
    { color: '#43dd7a', light: '#c6ffd8', dark: '#127a3a' },   // 2 green
    { color: '#3aa8ff', light: '#c2e7ff', dark: '#0b4f9c' },   // 3 blue
    { color: '#845aed', light: '#e3d9ff', dark: '#3e1c96' },   // 4 purple: deep enough to tell from blue with red-green colour blindness
    { color: '#ff8c3a', light: '#ffd9bb', dark: '#ad4706' },   // 5 orange
  ];
  const CAST = [
    { key: 'pip', slot: 0, name: 'Pip', kind: 'Puffer Bloomling', shape: 'puffer',
      lore: 'Puffs up with joy whenever a friend swims by. Pip has never once managed to look intimidating.' },
    { key: 'lumo', slot: 1, name: 'Lumo', kind: 'Starfish Bloomling', shape: 'star',
      lore: 'Glows brightest at midnight. Sailors once followed Lumo home and found a reef instead.' },
    { key: 'fenn', slot: 2, name: 'Fenn', kind: 'Anemone Bloomling', shape: 'anemone',
      lore: 'Waves at every fish that passes. Nobody has ever waved back, and Fenn is not discouraged.' },
    { key: 'nubi', slot: 3, name: 'Nubi', kind: 'Jelly Bloomling', shape: 'jelly',
      lore: 'Drifts wherever the tide feels friendliest. Nubi’s tentacles tickle, never sting.' },
    { key: 'inka', slot: 4, name: 'Inka', kind: 'Octopus Bloomling', shape: 'octopus',
      lore: 'Has eight arms and uses every one of them for hugs. Writes poems in ink, then forgets where.' },
    { key: 'coro', slot: 5, name: 'Coro', kind: 'Shell Bloomling', shape: 'shell',
      lore: 'Carries a tiny hexagonal house and invites everyone in. It is very crowded in there.' },
    { key: 'moss', slot: 2, name: 'Moss', kind: 'Sea Turtle Bloomling', shape: 'turtle',
      lore: 'Has swum the whole ocean twice and is in no hurry at all to do it a third time.' },
    { key: 'saffi', slot: 1, name: 'Saffi', kind: 'Seahorse Bloomling', shape: 'seahorse',
      lore: 'Holds on to the nearest friend in every current. Saffi has never once been lost.' },
    { key: 'snip', slot: 5, name: 'Snip', kind: 'Crab Bloomling', shape: 'crab',
      lore: 'Walks sideways into every conversation and snips at nothing in particular. All bluster, all heart.' },
  ].map(b => Object.assign({}, SLOT[b.slot], b));
  const byKey = k => CAST.find(b => b.key === k);
  // who fills each colour slot in each world. The Lost Ocean alternates the classic and new casts level by level.
  const CLASSIC = ['pip', 'lumo', 'fenn', 'nubi', 'inka', 'coro'];
  const WORLD_CAST = [
    CLASSIC,                                              // Coral Cove
    CLASSIC,                                              // Jellyfish Gardens: Inka joins
    ['pip', 'lumo', 'moss', 'nubi', 'inka', 'coro'],      // The Forgotten Reef: Moss the sea turtle
    ['pip', 'lumo', 'moss', 'nubi', 'inka', 'coro'],      // Glacier Depths: Coro joins
    ['pip', 'saffi', 'moss', 'nubi', 'inka', 'coro'],     // The Midnight Sea: Saffi the seahorse
    ['pip', 'saffi', 'moss', 'nubi', 'inka', 'snip'],     // Leviathan's Kingdom: Snip the crab
  ];
  function castKeys(world, levelIndex) {
    if (world >= 6) return levelIndex != null && levelIndex % 2 ? WORLD_CAST[5] : CLASSIC;
    return WORLD_CAST[Math.max(0, world)];
  }
  // the six Bloomlings on the board right now; everything that draws or names a colour reads this
  const BLOOMLINGS = CLASSIC.map(byKey);
  function setCast(world, levelIndex) { castKeys(world, levelIndex).forEach((k, i) => { BLOOMLINGS[i] = byKey(k); }); return BLOOMLINGS; }

  const WORLDS = [
    { key: 'coral', name: 'Coral Cove', mech: 'Learn the tide', guardian: 0,
      blurb: 'Sunlit shallows where the first Bloomlings are waiting for someone to bend the tide.',
      sky: ['#0e5a8a', '#073459', '#041a33'], accent: '#ff7eb0', glow: '#5ff6ff' },
    { key: 'jelly', name: 'Jellyfish Gardens', mech: 'Bubbles', guardian: 1, newBloom: 4,
      blurb: 'Bloomlings are sleeping in bubbles. Clear a match beside one to pop it free.',
      sky: ['#3a2a7a', '#1d1650', '#0b0a2a'], accent: '#d68cff', glow: '#ff9cf0' },
    { key: 'reef', name: 'The Forgotten Reef', mech: 'Reef rocks', guardian: 2,
      blurb: 'Old rocks drift with the tide. Crack them with matches beside them or with blasts.',
      sky: ['#1a5a52', '#0c332f', '#051a19'], accent: '#7de3b0', glow: '#a6ffcf' },
    { key: 'glacier', name: 'Glacier Depths', mech: 'Frost', guardian: 3, newBloom: 5,
      blurb: 'Frost clings to the seabed. Clear what sits on it to thaw it, layer by layer.',
      sky: ['#2a6e9e', '#123f66', '#081d38'], accent: '#a8f0ff', glow: '#e2fbff' },
    { key: 'midnight', name: 'The Midnight Sea', mech: 'Pearls', guardian: 4,
      blurb: 'Lost pearls drift in the dark. Tide them against the edge they are falling toward.',
      sky: ['#14183f', '#0a0c26', '#030414'], accent: '#ffe08a', glow: '#fff1b8' },
    { key: 'kingdom', name: 'Leviathan’s Kingdom', mech: 'Everything, deeper', guardian: 5,
      blurb: 'Ancient stone, deep frost and sleeping bubbles guard the Leviathan’s halls.',
      sky: ['#5a2a3a', '#2e1222', '#150811'], accent: '#ffb35c', glow: '#ffd28a' },
    { key: 'lost', name: 'The Lost Ocean', mech: 'The final tide', guardian: 6,
      blurb: 'Every Bloomling, every obstacle, one last ocean to bring back to life.',
      sky: ['#0d5a5e', '#062f3e', '#02121e'], accent: '#6effe0', glow: '#c8fff4' },
  ];

  const GUARDIANS = [
    { name: 'Mother Coraline', shape: 'puffer', color: '#ff7eb0', light: '#ffd6e6', dark: '#b02d68', lore: 'The oldest puffer in Coral Cove. She remembers when the whole sea glowed.' },
    { name: 'Lady Lumen', shape: 'jelly', color: '#d68cff', light: '#f3dcff', dark: '#7a2fb5', lore: 'Her light ripples through the Gardens like a lullaby.' },
    { name: 'Old Barnacle', shape: 'shell', color: '#6fd6a0', light: '#d2ffe7', dark: '#1f7a50', lore: 'Has been napping on the same rock for three hundred years. Very good at naps.' },
    { name: 'Frostfin', shape: 'seahorse', color: '#9fe9ff', light: '#effdff', dark: '#2a7fa8', lore: 'Carves the glaciers into slides for younger Bloomlings.' },
    { name: 'Nyx the Lanternstar', shape: 'star', color: '#ffe08a', light: '#fff7d6', dark: '#a8781a', lore: 'Lights the way through the Midnight Sea, one pearl at a time.' },
    { name: 'The Leviathan', shape: 'puffer', color: '#ff9a4a', light: '#ffe0c2', dark: '#9a3c08', lore: 'Not a monster after all. It was lonely, and now it has friends.' },
    { name: 'The Reefheart', shape: 'prism', color: '#6effe0', light: '#e6fff9', dark: '#1a8f80', lore: 'The heart of the ocean, blooming again because of you.' },
  ];

  const SPECIALS = [
    { key: 'ripple', name: 'Ripple', how: 'Link 4', what: 'Fires a whole line along your tide: aim sideways to clear its row, up or down to clear its column.' },
    { key: 'pulse', name: 'Pulse', how: 'Link 5', what: 'Bursts in a diamond, clearing everything nearby.' },
    { key: 'prism', name: 'Prism', how: 'Link 6 or 7', what: 'A rainbow wildcard that joins any colour. Connect it to clear every Bloomling of that colour.' },
    { key: 'lev', name: 'Leviathan', how: 'Link 8 or more', what: 'Clears a huge square plus its whole row and column.' },
    { key: 'crosscurrent', name: 'Crosscurrent', how: 'Ripple + Ripple in one swipe', what: 'Each Ripple fires both ways at once.' },
    { key: 'riptide', name: 'Riptide', how: 'Ripple + Pulse in one swipe', what: 'Clears three rows and three columns.' },
    { key: 'bloomburst', name: 'Bloomburst', how: 'Pulse + Pulse in one swipe', what: 'An enormous octagon blast where your swipe ends.' },
    { key: 'kaleidoscope', name: 'Kaleidoscope', how: 'Prism + Ripple, Pulse or Urchin', what: 'Every Bloomling of that colour becomes that special and fires.' },
    { key: 'legendary', name: 'Legendary Tide', how: 'Three specials, two Prisms, or a Leviathan + any special', what: 'A wave that washes the entire board clean.' },
    { key: 'whirlpool', name: 'Whirlpool', how: 'Drag back into your first Bloomling to close a loop', what: 'Swallows the loop and a ring around it. A 2×2 loop clears a 4×4 block. Loops grow no special.' },
    { key: 'star', name: 'Urchin', how: 'Set off 3 cascades in one swipe', what: 'Fires its spines along both diagonals and clears its neighbours.' },
    { key: 'compass', name: 'Compass Rose', how: 'Urchin + Ripple in one swipe', what: 'Fires lines in all eight directions.' },
    { key: 'starburst', name: 'Starburst', how: 'Urchin + Pulse in one swipe', what: 'A thick X that splits the board in four.' },
    { key: 'constellation', name: 'Spine Storm', how: 'Urchin + Urchin in one swipe', what: 'Each Urchin fires in all eight directions.' },
    { key: 'surge', name: 'Tide Surge', how: 'Fill the Surge meter (a chain of 10+ fills it at once)', what: 'Tap it, then a side: a wave wipes the three lines nearest that edge. Costs no move.' },
  ];

  /* ---------- layout helpers ---------- */
  function blank() { return Array.from({ length: 7 }, () => Array(7).fill('.')); }
  function patternOrder(pattern, rng) {
    const cells = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c <= 3; c++) {
      const d = Math.abs(r - 3) + Math.abs(c - 3);
      let k;
      switch (pattern) {
        case 'diamond': k = d; break;
        case 'ring': k = Math.abs(d - 3) * 10 + Math.abs(r - 3); break;
        case 'x': k = Math.min(Math.abs(r - c), Math.abs(r - (6 - c))) * 10 + Math.abs(r - 3); break;
        case 'corners': k = Math.min(Math.max(r, c), Math.max(6 - r, c)) * 10 + d; break;
        case 'band': k = Math.abs(r - 3) * 10 + Math.abs(c - 2); break;
        case 'cols': k = Math.abs(c - 1) * 10 + Math.abs(r - 3); break;
        case 'rows': k = Math.min(Math.abs(r - 1), Math.abs(r - 5)) * 10 + Math.abs(c - 2); break;
        case 'checker': k = ((r + c) % 2) * 100 + d; break;
        case 'top': k = r * 10 + Math.abs(c - 2); break;
        case 'bottom': k = (6 - r) * 10 + Math.abs(c - 2); break;
        default: k = 0;
      }
      cells.push({ r, c, k: k + rng.next() * 0.9 });
    }
    cells.sort((a, b) => a.k - b.k);
    return cells;
  }
  function place(lay, n, ch, pattern, rng, noEdge) {
    if (!n) return 0;
    const order = patternOrder(pattern, rng);
    let placed = 0;
    const free = (r, c) => lay[r][c] === '.' && !(noEdge && (r === 0 || r === 6 || c === 0 || c === 6));
    for (const { r, c } of order) {
      if (n - placed < 2) break;
      const m = 6 - c;
      if (m === c || !free(r, c) || !free(r, m)) continue;
      lay[r][c] = ch; lay[r][m] = ch; placed += 2;
    }
    for (const { r, c } of order) {
      if (placed >= n) break;
      if (c !== 3 || !free(r, c)) continue;
      lay[r][c] = ch; placed++;
    }
    return placed;
  }
  function count(lay, chs) { let n = 0; for (const row of lay) for (const ch of row) if (chs.indexOf(ch) >= 0) n++; return n; }
  function str(lay) { return lay.map(r => r.join('')); }

  const P5 = [0, 1, 2, 3, 4], ALL6 = [0, 1, 2, 3, 4, 5];
  /* Reef shapes: '#' is a gap no Bloomling can sit in. Each stretch of a line between gaps falls and refills on its own,
     and (except on shore levels) a pearl resting on a gap drops through it. */
  const SHAPES = {
    notch:   ['##...##', '#.....#', '.......', '.......', '.......', '#.....#', '##...##'],
    pillars: ['.......', '.......', '..#.#..', '.......', '..#.#..', '.......', '.......'],
    donut:   ['.......', '.......', '..###..', '..###..', '..###..', '.......', '.......'],
    islands: ['...#...', '...#...', '...#...', '.......', '...#...', '...#...', '...#...'],
    cross:   ['##...##', '##...##', '.......', '.......', '.......', '##...##', '##...##'],
    arch:    ['.......', '.......', '.......', '.......', '..###..', '..###..', '..###..'],
    hourglass: ['.......', '.......', '#.....#', '##...##', '#.....#', '.......', '.......'],
    cove:    ['#.....#', '.......', '.......', '.......', '.......', '.......', '#.....#'],
    field:   ['.......', '.#...#.', '.......', '...#...', '.......', '.#...#.', '.......'],
    tunnel:  ['.#...#.', '.#...#.', '.......', '.......', '.......', '.#...#.', '.#...#.'],
    slant:   ['......#', '.....##', '.......', '.......', '.......', '##.....', '#......'],
    eye:     ['##...##', '.......', '.......', '...#...', '.......', '.......', '##...##'],
    teeth:   ['.#.#.#.', '.......', '.......', '.......', '.......', '.......', '.#.#.#.'],
    zigzag:  ['.......', '##.....', '.......', '.......', '.......', '.....##', '.......'],
    // the guardians' reefs
    round:   ['##...##', '#.....#', '.......', '.......', '.......', '#.....#', '##...##'],
    jelly:   ['##...##', '#.....#', '.......', '.......', '.#.#.#.', '.#.#.#.', '.#.#.#.'],
    shell:   ['.......', '.......', '.......', '#.....#', '#.....#', '##...##', '###.###'],
    star:    ['###.###', '##...##', '.......', '.......', '.......', '##...##', '###.###'],
    heart:   ['#..#..#', '.......', '.......', '.......', '#.....#', '##...##', '###.###'],
  };
  /* Per-level recipe: [palette, items, extraGoals, patterns, options]
     items: b=bubbles r=rock R=rock(2) K=rock(3) g=kelp p=pearls(goal) f1=frost f2=frost(2 layers)
     options: shape (SHAPES key), shore (the one side pearls wash up on), pace ('easy' breather or 'hard' spike),
              boss (the world's guardian level), twist (a line on the level banner when something new turns up)
     Each world: an easy opener, something new by the middle, a breather around level 5, a spike near the end,
     and a guardian level on its own reef shape to finish. */
  const RECIPES = [
    // Coral Cove — concrete goals that each teach one idea, and the first shaped reefs
    [[0, 1, 2, 3], {}, [{ t: 'color', col: 1, n: 20 }]],
    [[0, 1, 2, 3], {}, [{ t: 'special', n: 2 }]],
    [[0, 1, 2, 3], {}, [{ t: 'color', col: 0, n: 30 }, { t: 'color', col: 2, n: 30 }]],
    [[0, 1, 2, 3], { p: 2 }, [], null, { twist: 'Pearls ride the tide. Aim it at an edge to wash them out.' }],
    [[0, 1, 2, 3], {}, [{ t: 'special', n: 4 }], null, { shape: 'notch', twist: 'A new shape of reef. Nothing lives in the gaps.' }],
    [[0, 1, 2, 3], {}, [{ t: 'chain', n: 6 }, { t: 'color', col: 3, n: 30 }], null, { shape: 'hourglass' }],
    [[0, 1, 2, 3], {}, [{ t: 'loop', n: 2 }]],
    [[0, 1, 2, 3], {}, [{ t: 'color', col: 0, n: 35 }, { t: 'color', col: 1, n: 35 }, { t: 'color', col: 2, n: 35 }], null, { shape: 'pillars' }],
    [[0, 1, 2, 3], {}, [{ t: 'color', col: 3, n: 45 }, { t: 'special', n: 4 }], null, { shape: 'tunnel', pace: 'hard' }],
    [[0, 1, 2, 3], {}, [{ t: 'color', col: 0, n: 45 }, { t: 'chain', n: 7 }], null, { shape: 'round', boss: true }],
    // Jellyfish Gardens — bubbles, Inka the octopus joins
    [[0, 1, 3, 4], { b: 6 }, [], ['diamond']],
    [[0, 1, 3, 4], { b: 8 }, [{ t: 'color', col: 3, n: 20 }], ['x'], { shape: 'field' }],
    [[0, 1, 3, 4], { b: 8 }, [], ['ring'], { shape: 'donut' }],
    [[0, 1, 3, 4], { b: 10 }, [{ t: 'loop', n: 1 }], ['corners']],
    [[0, 1, 3, 4], { b: 6 }, [{ t: 'chain', n: 7 }], ['checker'], { shape: 'eye', pace: 'easy' }],
    [P5, { b: 10 }, [{ t: 'color', col: 2, n: 25 }], ['band'], { shape: 'islands' }],
    [P5, { b: 12 }, [{ t: 'special', n: 3 }], ['cols'], { shape: 'eye' }],
    [P5, { b: 14 }, [], ['ring'], { shape: 'pillars' }],
    [P5, { b: 16 }, [{ t: 'color', col: 4, n: 25 }], ['rows'], { shape: 'slant', pace: 'hard' }],
    [P5, { b: 14 }, [{ t: 'loop', n: 1 }], ['diamond'], { shape: 'jelly', boss: true }],
    // The Forgotten Reef — rocks, then kelp that grows if you leave it
    [[0, 2, 3, 4], { r: 6 }, [], ['top']],
    [[0, 2, 3, 4], { r: 8 }, [], ['diamond'], { shape: 'notch' }],
    [[0, 2, 3, 4], { r: 6, b: 4 }, [], ['corners', 'diamond'], { shape: 'teeth' }],
    [[0, 2, 3, 4], { g: 2 }, [], ['diamond'], { twist: 'Kelp! Cut some with every move, or it creeps onto a neighbour.' }],
    [P5, { R: 4, r: 4 }, [], ['diamond', 'ring'], { shape: 'arch' }],
    [P5, { r: 6 }, [{ t: 'chain', n: 7 }], ['x'], { shape: 'cove', pace: 'easy' }],
    [P5, { g: 3, r: 4 }, [], ['ring', 'corners'], { shape: 'cross' }],
    [P5, { R: 8 }, [{ t: 'color', col: 2, n: 25 }], ['checker'], { shape: 'zigzag' }],
    [P5, { g: 4, R: 4 }, [], ['ring', 'diamond'], { shape: 'hourglass', pace: 'hard' }],
    [P5, { K: 2, R: 4, g: 2 }, [], ['diamond', 'ring', 'corners'], { shape: 'shell', boss: true }],
    // Glacier Depths — frost, Coro joins
    [[1, 3, 4, 5], { f1: 9 }, [], [null, 'diamond']],
    [[1, 3, 4, 5], { f1: 12 }, [], [null, 'ring'], { shape: 'donut' }],
    [[1, 3, 4, 5], { f1: 12, f2: 4 }, [], [null, 'ring', 'diamond'], { shape: 'field' }],
    [[1, 3, 4, 5], { f1: 14, b: 4 }, [{ t: 'loop', n: 1 }], ['corners', 'band']],
    [[0, 1, 3, 4, 5], { f1: 10 }, [{ t: 'special', n: 4 }], [null, 'checker'], { shape: 'teeth', pace: 'easy' }],
    [[0, 1, 3, 4, 5], { f2: 9 }, [], [null, 'diamond'], { shape: 'islands' }],
    [[0, 1, 3, 4, 5], { f1: 10, f2: 6, r: 4 }, [], ['top', 'ring', 'diamond'], { shape: 'zigzag' }],
    [[0, 1, 3, 4, 5], { f1: 12, g: 3 }, [], ['corners', 'diamond'], { shape: 'cove' }],
    [[0, 1, 3, 4, 5], { f2: 14 }, [], [null, 'band'], { shape: 'pillars', pace: 'hard' }],
    [[0, 1, 3, 4, 5], { f2: 16, r: 4 }, [], ['corners', 'x'], { shape: 'cross', boss: true }],
    // The Midnight Sea — pearls: gaps to drop them through, and shores that only one tide reaches
    [[0, 1, 2, 4, 5], { p: 2 }, []],
    [[0, 1, 2, 4, 5], { p: 3 }, [], null, { shape: 'arch', twist: 'A pearl resting on a gap in the reef drops right through it.' }],
    [[0, 1, 2, 4, 5], { p: 3 }, [], null, { shore: 'left', twist: 'Only the sandy shore takes pearls here. Aim the tide at it.' }],
    [[0, 1, 2, 4, 5], { p: 4, b: 6 }, [], ['ring'], { shape: 'donut' }],
    [[0, 1, 2, 4, 5], { p: 3 }, [{ t: 'chain', n: 7 }], null, { shape: 'cove', pace: 'easy' }],
    [[0, 1, 2, 4, 5], { p: 4, f1: 8 }, [], [null, 'band'], { shore: 'right' }],
    [[0, 1, 2, 4, 5], { p: 5, r: 4 }, [], ['corners'], { shape: 'islands' }],
    [[0, 1, 2, 4, 5], { p: 4, R: 4 }, [{ t: 'special', n: 3 }], ['top'], { shore: 'up' }],
    [[0, 1, 2, 4, 5], { p: 5, g: 3 }, [], ['ring'], { shore: 'down', pace: 'hard' }],
    [[0, 1, 2, 4, 5], { p: 6, f1: 10 }, [], [null, 'ring'], { shape: 'star', boss: true }],
    // Leviathan's Kingdom — everything, deeper
    [[0, 1, 2, 3, 5], { R: 6, f1: 8 }, [], ['ring', 'diamond'], { shape: 'notch' }],
    [[0, 1, 2, 3, 5], { K: 2, r: 4, g: 3 }, [], ['diamond', 'corners'], { shape: 'teeth' }],
    [[0, 1, 2, 3, 5], { f2: 10, b: 6 }, [], ['corners', 'diamond'], { shape: 'donut' }],
    [[0, 1, 2, 3, 5], { p: 4, r: 6 }, [], ['top'], { shore: 'left' }],
    [[0, 1, 2, 3, 5], {}, [{ t: 'color', col: 0, n: 40 }, { t: 'chain', n: 7 }], null, { shape: 'teeth', pace: 'easy' }],
    [[0, 1, 2, 3, 5], { K: 4, f1: 12 }, [], ['x', 'band'], { shape: 'pillars' }],
    [[0, 1, 2, 3, 5], { b: 14, p: 3 }, [], ['checker'], { shape: 'arch' }],
    [[0, 1, 2, 3, 5], { g: 5, R: 6 }, [], ['ring', 'diamond'], { shape: 'slant' }],
    [[0, 1, 2, 3, 5], { K: 3, R: 4, b: 6 }, [], ['diamond', 'ring', 'corners'], { shape: 'cross', pace: 'hard' }],
    [[0, 1, 2, 3, 5], { f2: 14, K: 3, p: 3 }, [], ['corners', 'diamond'], { shape: 'donut', boss: true }],
    // The Lost Ocean — the final tide
    [ALL6, { b: 12, f1: 12 }, [], ['ring', 'diamond'], { shape: 'islands' }],
    [P5, { R: 8, p: 4 }, [], ['band'], { shore: 'right' }],
    [ALL6, {}, [{ t: 'loop', n: 1 }, { t: 'special', n: 6 }], null, { pace: 'easy' }],
    [P5, { K: 4, b: 8, f1: 8 }, [], ['diamond', 'corners', 'band'], { shape: 'notch' }],
    [ALL6, { p: 6, f2: 12 }, [], [null, 'ring'], { shape: 'arch' }],
    [[0, 1, 2, 4, 5], { g: 6 }, [{ t: 'color', col: 4, n: 35 }, { t: 'color', col: 5, n: 35 }], ['x'], { shape: 'zigzag' }],
    [P5, { f2: 20, r: 6 }, [], ['corners', 'diamond'], { shape: 'pillars' }],
    [ALL6, { b: 16, p: 4 }, [], ['checker'], { shore: 'up', shape: 'arch' }],
    [P5, { K: 5, R: 4, f1: 10, g: 3 }, [], ['diamond', 'ring', 'x'], { shape: 'tunnel', pace: 'hard' }],
    [P5, { f2: 20, R: 6, p: 4, b: 6 }, [], ['corners', 'x', 'band'], { shape: 'heart', boss: true }],
  ];

  /* Calibrated [moves, twoStar, threeStar] per level — written by tools/calibrate.js */
  const CAL = /*CAL*/[[12,5200,6500],[12,4100,5200],[12,6900,9500],[12,4500,6600],[12,4600,5800],[13,5800,7300],[12,3900,4900],[19,5700,7100],[13,7700,9700],[16,8800,11200],[14,3600,4800],[14,4600,5800],[14,2600,3300],[14,6300,7900],[17,2900,3600],[22,4400,5500],[17,3700,5200],[14,3200,4000],[13,4200,5500],[17,3100,3900],[15,5800,7300],[15,3000,3800],[15,5300,6600],[15,3800,4800],[15,2600,3300],[18,3100,3900],[15,2300,2900],[16,6200,7800],[13,3400,4400],[15,3300,4100],[15,4600,6100],[15,3300,4300],[15,5000,6300],[15,7300,9100],[18,4800,6000],[15,4400,5500],[17,6200,7800],[17,6100,7600],[15,4900,6100],[16,5400,6800],[16,3300,4100],[16,2600,3300],[16,3700,4800],[16,2900,3600],[19,6000,9700],[16,8100,10100],[16,3800,4800],[20,8100,10100],[16,7900,9900],[16,4900,6100],[16,3600,4500],[17,4700,5900],[31,4300,5400],[21,6400,9000],[19,7700,9600],[22,4500,5600],[16,4300,5400],[16,4600,5800],[14,3700,4600],[33,6700,8400],[18,3700,4600],[29,9400,11800],[21,5900,7400],[18,4300,5400],[22,6300,7900],[20,7400,9300],[21,6800,8500],[28,5100,6400],[20,6000,7800],[19,8700,10900]]/*END*/;

  const LEVEL_COUNT = RECIPES.length;
  const SURGE_FROM = 8;     // level 9 introduces the Tide Surge meter
  const LOOP_LESSON = 6;    // level 7 teaches Whirlpools and opens with a square to close

  function buildLevel(i) {
    const [palette, items, extra, pats, opt] = RECIPES[i];
    const o = opt || {};
    const rng = new RNG(hashString('tidebloom-layout-' + i));
    const lay = blank(), fro = blank();
    const shape = o.shape ? SHAPES[o.shape] : null;
    if (shape) for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) if (shape[r][c] === '#') { lay[r][c] = '#'; fro[r][c] = '#'; }
    const p = (pats || []).filter(x => x !== null);
    let pi = 0;
    const nextPat = () => p[pi++] || 'diamond';
    const goals = [];
    // pattern order: rocks, then frost, then kelp, then bubbles
    if (items.r || items.R || items.K) {
      const pat = nextPat();
      if (items.K) place(lay, items.K, 'K', pat, rng);
      if (items.R) place(lay, items.R, 'R', pat, rng);
      if (items.r) place(lay, items.r, 'r', pat, rng);
    }
    let hasFrost = false;
    if (items.f1 || items.f2) {
      const pat = nextPat();
      if (items.f2) place(fro, items.f2, '2', pat, rng);
      if (items.f1) place(fro, items.f1, '1', pat, rng);
      hasFrost = true;
    }
    if (items.g) place(lay, items.g, 'g', nextPat(), rng);
    if (items.b) place(lay, items.b, 'b', nextPat(), rng);
    let pearlsOnBoard = 0;
    if (items.p) pearlsOnBoard = place(lay, Math.min(2, items.p), 'p', 'diamond', rng, true);
    const rocks = count(lay, 'rRK');
    if (rocks) goals.push({ t: 'rock', n: rocks });
    const kelp = count(lay, 'g');
    if (kelp) goals.push({ t: 'kelp', n: kelp });
    const bubbles = count(lay, 'b');
    if (bubbles) goals.push({ t: 'bubble', n: bubbles });
    if (hasFrost) { let n = 0; for (const row of fro) for (const ch of row) n += ch === '2' ? 2 : ch === '1' ? 1 : 0; goals.push({ t: 'frost', n }); }
    if (items.p) goals.push(o.shore ? { t: 'pearl', n: items.p, shore: o.shore } : { t: 'pearl', n: items.p });
    for (const g of extra) goals.push(Object.assign({}, g));
    const cal = CAL && CAL[i];
    return {
      index: i, number: i + 1, world: Math.floor(i / 10), seed: hashString('tidebloom-level-' + i),
      palette: palette.slice(), goals, layout: str(lay), frostLayout: hasFrost ? str(fro) : null,
      moves: cal ? cal[0] : 40, stars: cal ? [cal[1], cal[2]] : [3000, 6000], pearlsOnBoard,
      shape: o.shape || null, shore: o.shore || null, pace: o.pace || null, boss: !!o.boss, twist: o.twist || null,
    };
  }

  function engineFor(level, override) {
    return new root.Tide.TideEngine(Object.assign({
      seed: level.seed, palette: level.palette, goals: level.goals, layout: level.layout,
      frostLayout: level.frostLayout, moves: level.moves, pearlsMax: 2, richStart: true, shore: level.shore,
      surge: level.index >= SURGE_FROM, square: level.index === LOOP_LESSON,
    }, override || {}));
  }

  /* ---------- other modes ---------- */
  function localDateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  /* weeks run Monday to Sunday in the player's own time zone; keys are local dates, so DST never moves a day */
  function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); }
  function weekKey(dateKey) {
    const d = parseKey(dateKey), back = (d.getDay() + 6) % 7;   // days since Monday
    d.setDate(d.getDate() - back);
    return localDateKey(d);
  }
  function weekDays(dateKey) {
    const d = parseKey(weekKey(dateKey)), out = [];
    for (let i = 0; i < 7; i++) { out.push(localDateKey(d)); d.setDate(d.getDate() + 1); }
    return out;
  }
  // a pearl for every week with PEARL_DAYS finished Daily Tides; pearls are never taken away
  const PEARL_DAYS = 3;
  function dailyPearls(daily) {
    const weeks = {};
    for (const k of Object.keys(daily || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(k)) { const w = weekKey(k); weeks[w] = (weeks[w] || 0) + 1; }
    return Object.values(weeks).filter(n => n >= PEARL_DAYS).length;
  }
  function dailyConfig(dateKey) {
    const seed = hashString('tidebloom-daily-' + dateKey);
    const rng = new RNG(seed);
    const pals = [[0, 1, 2, 3, 4], [0, 1, 2, 3, 5], [0, 1, 3, 4, 5], [0, 2, 3, 4, 5], [1, 2, 3, 4, 5]];
    const palette = pals[rng.int(pals.length)];
    const pats = ['diamond', 'ring', 'x', 'corners', 'checker', 'band', 'cols'];
    const lay = blank();
    const twist = rng.int(3);
    if (twist === 0) place(lay, 8, 'b', pats[rng.int(pats.length)], rng);
    else if (twist === 1) place(lay, 6, 'r', pats[rng.int(pats.length)], rng);
    else { place(lay, 4, 'r', pats[rng.int(pats.length)], rng); place(lay, 4, 'b', pats[rng.int(pats.length)], rng); }
    return { seed, palette, layout: str(lay), moves: 20, dateKey, twist };
  }

  /* Weekly Twist: one board a week, Monday to Sunday, the same for everyone, with one rule turned around.
     The twists take turns, so each week brings a different one. */
  const TWISTS = [
    { key: 'contrary', name: 'Contrary Current', rule: 'The tide flows <b>against</b> your swipe.', plain: 'The tide flows against your swipe.', short: 'The tide flows backwards', world: 6 },
    { key: 'spring', name: 'Spring Tide', rule: 'Every cascade scores <b>double</b>.', plain: 'Every cascade scores double.', short: 'Cascades score double', world: 0 },
    { key: 'three', name: 'Three of a Kind', rule: 'Only <b>three</b> kinds of Bloomling. Chains everywhere.', plain: 'Only three kinds of Bloomling, so chains are everywhere.', short: 'Only three kinds', world: 1 },
    { key: 'bubbles', name: 'Bubble Bloom', rule: 'Bubbles everywhere. Pop them <b>beside</b> your chains.', plain: 'Bubbles everywhere. Pop them beside your chains for points.', short: 'Bubbles everywhere', world: 4 },
    { key: 'rocky', name: 'Rocky Reef', rule: 'Rocks keep <b>drifting in</b> with the tide.', plain: 'Rocks keep drifting in with the tide.', short: 'Rocks drift in', world: 2 },
    { key: 'frozen', name: 'Frozen Shallows', rule: 'Frost on the floor. Clear over it to <b>melt</b> it.', plain: 'Frost covers the floor. Clear over it to melt it for points.', short: 'Frost to melt', world: 3 },
  ];
  const WEEKLY_MOVES = 25;
  // whole weeks since Monday 5 January 2026; the first twist of the rota falls on that week
  function weekNumber(wk) { return Math.round((parseKey(wk) - parseKey('2026-01-05')) / 604800000); }
  function weeklyConfig(wk) {
    const seed = hashString('reefturn-weekly-' + wk), rng = new RNG(seed);
    const twist = TWISTS[((weekNumber(wk) % TWISTS.length) + TWISTS.length) % TWISTS.length];
    const pats = ['diamond', 'ring', 'x', 'corners', 'checker', 'band', 'cols'], pick = () => pats[rng.int(pats.length)];
    const pals = [[0, 1, 2, 3, 4], [0, 1, 2, 3, 5], [0, 1, 3, 4, 5], [0, 2, 3, 4, 5], [1, 2, 3, 4, 5]];
    let palette = pals[rng.int(pals.length)];
    const lay = blank(), opts = {};
    let fro = null;
    if (twist.key === 'three') palette = [[0, 1, 3], [0, 2, 3], [1, 3, 4], [0, 1, 2]][rng.int(4)];
    else if (twist.key === 'bubbles') place(lay, 16, 'b', pick(), rng);
    else if (twist.key === 'rocky') { place(lay, 6, 'r', pick(), rng); opts.rockChance = 0.05; }
    else if (twist.key === 'frozen') { fro = blank(); place(fro, 8, '2', pick(), rng); place(fro, 14, '1', pick(), rng); }
    else place(lay, 4, 'b', pick(), rng);
    if (twist.key === 'spring') opts.cascadeBoost = 2;
    if (twist.key === 'contrary') opts.contrary = true;
    return { seed, week: wk, twist, palette, layout: str(lay), frostLayout: fro ? str(fro) : null, moves: WEEKLY_MOVES, opts };
  }
  function weeklyEngine(cfg) {
    return new root.Tide.TideEngine(Object.assign({ seed: cfg.seed, palette: cfg.palette, layout: cfg.layout, frostLayout: cfg.frostLayout, moves: cfg.moves, richStart: true, surge: true }, cfg.opts));
  }

  /* Mastery: one optional extra goal on every level, for players who want more than three stars.
     Each is checked at the clear: moves to spare, one long chain, one deep chain reaction, specials fired, or a score past three stars. */
  function masteryFor(level) {
    const i = level.index, w = level.world;
    const kinds = ['spare', 'chain', 'cascade', 'specials', 'score'];
    const k = i === LOOP_LESSON ? 'loop' : kinds[i % kinds.length];
    if (k === 'loop') return { k, n: 1, text: 'Close a Whirlpool' };
    if (k === 'spare') { const n = Math.max(2, Math.round(level.moves * 0.2)); return { k, n, text: `Finish with ${n} moves to spare` }; }
    if (k === 'chain') { const n = 6 + Math.min(3, Math.floor(w / 2)); return { k, n, text: `Link ${n} in one swipe` }; }
    if (k === 'cascade') { const n = w < 2 ? 3 : 4; return { k, n, text: `Set off a ×${n} chain reaction` }; }
    if (k === 'specials') { const n = 3 + Math.min(4, w); return { k, n, text: `Fire ${n} specials` }; }
    const n = Math.round(level.stars[1] * 1.2 / 100) * 100;
    return { k, n, text: `Score ${n.toLocaleString('en-US')}` };
  }
  // stats: { chain, cascade (waves after the first), specials, loops }, spare: moves left at the clear, score: the final score
  function masteryMet(m, stats, spare, score) {
    if (m.k === 'loop') return stats.loops >= 1;
    if (m.k === 'spare') return spare >= m.n;
    if (m.k === 'chain') return stats.chain >= m.n;
    if (m.k === 'cascade') return stats.cascade + 1 >= m.n;
    if (m.k === 'specials') return stats.specials >= m.n;
    return score >= m.n;
  }

  /* One Move: 30 puzzles. Every legal swipe was scored exactly offline (tools/onemove_gen.js), so par is the true best. */
  const ONE_MOVE_TIERS = [
    { name: 'Shallows', blurb: 'Two or three specials hide one great swipe.' },
    { name: 'Currents', blurb: 'Bubbles, Prisms and longer chains.' },
    { name: 'Abyss', blurb: 'Six colours, rocks and the Leviathan.' },
  ];
  const ONE_MOVE = /*ONEMOVE*/[{"tier":0,"seed":2011608077,"palette":[0,1,2,3,4],"layout":["0022032","1124434","2341224","2240341","1421330","3212004","4230423"],"specials":[{"r":6,"c":2,"sp":"pulse"},{"r":0,"c":1,"sp":"pulse"}],"par":470,"stars":[140,310,450],"sol":{"path":[[0,2],[0,3],[1,2]],"dir":"left"}},{"tier":0,"seed":1895003387,"palette":[0,1,2,3,4],"layout":["0232230","0442201","2341330","1433214","0221124","4211430","3322331"],"specials":[{"r":5,"c":6,"sp":"rh"},{"r":4,"c":0,"sp":"pulse"},{"r":2,"c":6,"sp":"rv"}],"par":1075,"stars":[320,700,1020],"sol":{"path":[[2,1],[3,2],[3,3],[2,4]],"dir":"up"}},{"tier":0,"seed":3739997024,"palette":[0,1,2,3,4],"layout":["4113220","0344021","1230342","2232022","4124144","1032340","0241104"],"specials":[{"r":4,"c":2,"sp":"pulse"},{"r":6,"c":6,"sp":"rh"},{"r":5,"c":5,"sp":"rh"}],"par":1410,"stars":[420,920,1340],"sol":{"path":[[0,4],[0,5],[1,5],[2,6],[3,5],[3,6]],"dir":"up"}},{"tier":0,"seed":1944497601,"palette":[0,1,2,3,4],"layout":["0140244","2031004","0230331","1001331","4330210","2031101","0323142"],"specials":[{"r":3,"c":5,"sp":"pulse"},{"r":1,"c":5,"sp":"pulse"}],"par":1950,"stars":[590,1270,1850],"sol":{"path":[[5,3],[5,4],[4,5],[5,6]],"dir":"down"}},{"tier":0,"seed":1332642141,"palette":[0,1,2,3,4],"layout":["2102340","4023140","1144204","2401213","0244101","0041032","2002232"],"specials":[{"r":6,"c":0,"sp":"pulse"},{"r":1,"c":3,"sp":"rv"},{"r":5,"c":0,"sp":"pulse"}],"par":2345,"stars":[700,1520,2230],"sol":{"path":[[5,2],[4,3],[4,2],[3,1],[2,2]],"dir":"right"}},{"tier":0,"seed":1927719982,"palette":[0,1,2,3,4],"layout":["1244034","3344123","1233042","2344042","2300131","0410134","4211414"],"specials":[{"r":0,"c":6,"sp":"rv"},{"r":6,"c":1,"sp":"rh"}],"par":820,"stars":[280,530,780],"sol":{"path":[[4,0],[3,0],[2,1]],"dir":"up"}},{"tier":0,"seed":3907920309,"palette":[0,1,2,3,4],"layout":["1432104","2131102","3343224","2213024","3104032","1034330","2011042"],"specials":[{"r":4,"c":3,"sp":"rv"},{"r":2,"c":4,"sp":"pulse"}],"par":1130,"stars":[340,730,1070],"sol":{"path":[[3,3],[2,3],[1,2],[2,1]],"dir":"down"}},{"tier":0,"seed":1928558625,"palette":[0,1,2,3,4],"layout":["0343003","3003010","4420334","3031440","3122132","0312401","1134223"],"specials":[{"r":6,"c":1,"sp":"rh"},{"r":6,"c":4,"sp":"rh"}],"par":1040,"stars":[310,680,990],"sol":{"path":[[1,6],[0,5],[1,4],[2,3],[1,2],[1,1],[0,0]],"dir":"up"}},{"tier":0,"seed":1794337673,"palette":[0,1,2,3,4],"layout":["4303422","0100424","1422013","2032311","4213231","3121204","1032123"],"specials":[{"r":2,"c":0,"sp":"rv"},{"r":4,"c":1,"sp":"pulse"},{"r":1,"c":2,"sp":"rv"}],"par":1825,"stars":[550,1190,1730],"sol":{"path":[[3,0],[4,1],[5,2],[6,3],[5,4],[4,4],[3,3],[2,2]],"dir":"down"}},{"tier":0,"seed":1910942363,"palette":[0,1,2,3,4],"layout":["1210021","1104042","0332123","3422114","2134243","3242430","2201342"],"specials":[{"r":1,"c":2,"sp":"rh"},{"r":0,"c":2,"sp":"rv"},{"r":4,"c":0,"sp":"rh"}],"par":1945,"stars":[580,1260,1850],"sol":{"path":[[5,3],[4,4],[3,3],[2,3],[3,2]],"dir":"down"}},{"tier":1,"seed":260060075,"palette":[0,1,2,3,4],"layout":["0224212","133A021","1120201","0021203","044BA32","344C113","4321141"],"specials":[{"r":0,"c":1,"sp":"rh"},{"r":3,"c":4,"sp":"pulse"},{"r":4,"c":0,"sp":"rv"}],"par":1560,"stars":[520,1010,1480],"sol":{"path":[[5,4],[6,3],[6,4],[5,5]],"dir":"down"}},{"tier":1,"seed":58434457,"palette":[0,1,2,3,4],"layout":["2400303","4303402","1243044","00411DE","3100131","3014D41","02B0w12"],"specials":[{"r":6,"c":6,"sp":"pulse"},{"r":1,"c":5,"sp":"rh"}],"par":900,"stars":[270,590,860],"sol":{"path":[[4,6],[5,6],[6,5],[6,4]],"dir":"left"}},{"tier":1,"seed":2508555211,"palette":[0,1,2,3,4],"layout":["4231443","4024024","0304240","00D3244","3422011","2310234","2314332"],"specials":[{"r":2,"c":5,"sp":"rh"},{"r":6,"c":2,"sp":"rh"},{"r":4,"c":5,"sp":"rv"},{"r":6,"c":6,"sp":"pulse"}],"par":1395,"stars":[420,910,1330],"sol":{"path":[[3,6],[3,5],[2,5],[1,6],[0,5],[0,4],[1,3],[2,3]],"dir":"left"}},{"tier":1,"seed":293468218,"palette":[0,1,2,3,4],"layout":["w342233","0200204","4A03342","3420304","4302100","0234321","0221334"],"specials":[{"r":2,"c":5,"sp":"pulse"},{"r":4,"c":2,"sp":"pulse"}],"par":1595,"stars":[480,1040,1520],"sol":{"path":[[1,2],[1,3],[2,2],[3,3],[4,2]],"dir":"left"}},{"tier":1,"seed":3347408141,"palette":[0,1,2,3,4],"layout":["4102043","0402020","2233432","0021B22","0340021","3220314","10114w0"],"specials":[{"r":0,"c":6,"sp":"rh"},{"r":1,"c":2,"sp":"rh"},{"r":1,"c":3,"sp":"pulse"}],"par":1530,"stars":[460,990,1450],"sol":{"path":[[5,6],[6,5],[6,4]],"dir":"left"}},{"tier":1,"seed":3011561571,"palette":[0,1,2,3,4],"layout":["4422104","112C331","4230120","4430040","2A12203","2012430","0240C23"],"specials":[{"r":6,"c":1,"sp":"pulse"},{"r":1,"c":2,"sp":"rv"},{"r":5,"c":6,"sp":"rh"}],"par":1450,"stars":[440,940,1380],"sol":{"path":[[4,6],[5,5],[6,6]],"dir":"right"}},{"tier":1,"seed":3330630522,"palette":[0,1,2,3,4],"layout":["42BA1B4","4421014","2132402","4420200","2301243","4030343","14411C4"],"specials":[{"r":4,"c":3,"sp":"pulse"},{"r":1,"c":3,"sp":"pulse"},{"r":2,"c":2,"sp":"rh"},{"r":0,"c":4,"sp":"pulse"}],"par":1725,"stars":[520,1120,1640],"sol":{"path":[[3,3],[4,2],[5,3]],"dir":"down"}},{"tier":1,"seed":176024885,"palette":[0,1,2,3,4],"layout":["1122421","2331422","4204130","421B432","3320121","10E0112","3431224"],"specials":[{"r":5,"c":4,"sp":"rv"},{"r":6,"c":2,"sp":"rv"},{"r":6,"c":6,"sp":"pulse"}],"par":910,"stars":[270,590,860],"sol":{"path":[[3,4],[2,3],[1,4],[0,4]],"dir":"right"}},{"tier":1,"seed":1418507852,"palette":[0,1,2,3,4],"layout":["4424234","2034024","2132212","w420013","1E0242A","41413B2","D002403"],"specials":[{"r":1,"c":0,"sp":"pulse"},{"r":5,"c":6,"sp":"pulse"}],"par":1920,"stars":[580,1250,1820],"sol":{"path":[[2,1],[3,0],[4,0],[5,1]],"dir":"left"}},{"tier":1,"seed":2374187164,"palette":[0,1,2,3,4],"layout":["142w344","0020301","2204021","C330200","0340334","4C24031","1144B1A"],"specials":[{"r":5,"c":6,"sp":"rh"},{"r":6,"c":3,"sp":"pulse"}],"par":3110,"stars":[930,2020,2950],"sol":{"path":[[1,0],[1,1],[2,2],[3,3],[4,3],[5,4]],"dir":"down"}},{"tier":2,"seed":2787373655,"palette":[0,1,2,3,4,5],"layout":["211R3B5","032020r","413403r","52140r3","1313545","5120422","2305250"],"specials":[{"r":4,"c":6,"sp":"rv"},{"r":4,"c":5,"sp":"rh"},{"r":1,"c":2,"sp":"rv"},{"r":0,"c":1,"sp":"rv"}],"par":730,"stars":[220,470,690],"sol":{"path":[[4,0],[5,1],[4,2],[3,2]],"dir":"left"}},{"tier":2,"seed":2411065541,"palette":[0,1,2,3,4,5],"layout":["1D1302C","5132210","32R1332","4215143","1342012","0023401","0432211"],"specials":[{"r":4,"c":0,"sp":"rh"},{"r":2,"c":6,"sp":"rv"},{"r":2,"c":0,"sp":"lev"},{"r":1,"c":2,"sp":"pulse"},{"r":3,"c":2,"sp":"pulse"}],"par":2350,"stars":[710,1530,2230],"sol":{"path":[[4,3],[5,2],[6,3],[6,4]],"dir":"down"}},{"tier":2,"seed":2821223083,"palette":[0,1,2,3,4,5],"layout":["R243415","4032143","4323430","3003002","0044334","D112014","4033032"],"specials":[{"r":0,"c":2,"sp":"rh"},{"r":0,"c":1,"sp":"rv"},{"r":5,"c":6,"sp":"lev"},{"r":0,"c":4,"sp":"rv"},{"r":3,"c":6,"sp":"rv"}],"par":2770,"stars":[830,1800,2630],"sol":{"path":[[4,5],[4,4],[3,3],[2,3],[1,2],[2,1]],"dir":"left"}},{"tier":2,"seed":791381447,"palette":[0,1,2,3,4,5],"layout":["1030413","0253345","4D45430","4535r12","5441551","535054r","3100135"],"specials":[{"r":6,"c":4,"sp":"pulse"},{"r":0,"c":6,"sp":"pulse"},{"r":4,"c":0,"sp":"rv"}],"par":1075,"stars":[320,700,1020],"sol":{"path":[[5,4],[4,5],[4,4],[3,3],[2,3]],"dir":"up"}},{"tier":2,"seed":3559167997,"palette":[0,1,2,3,4,5],"layout":["1020225","1435255","4551144","0241211","4323055","2302022","35B132r"],"specials":[{"r":4,"c":3,"sp":"pulse"},{"r":2,"c":2,"sp":"rv"},{"r":2,"c":6,"sp":"rv"},{"r":3,"c":0,"sp":"rh"}],"par":580,"stars":[170,380,550],"sol":{"path":[[3,6],[3,5],[2,4],[2,3],[3,3]],"dir":"down"}},{"tier":2,"seed":381371000,"palette":[0,1,2,3,4,5],"layout":["04400R0","0220A44","1201134","51152BC","55C1435","3213504","1131133"],"specials":[{"r":2,"c":5,"sp":"lev"},{"r":3,"c":0,"sp":"rv"},{"r":0,"c":0,"sp":"rv"},{"r":1,"c":3,"sp":"rv"},{"r":0,"c":2,"sp":"pulse"}],"par":870,"stars":[260,570,830],"sol":{"path":[[2,3],[3,2],[4,3],[5,2],[6,3]],"dir":"right"}},{"tier":2,"seed":813388086,"palette":[0,1,2,3,4,5],"layout":["314R532","1414335","3532541","405154F","2500104","11C440D","551A454"],"specials":[{"r":4,"c":6,"sp":"lev"},{"r":3,"c":0,"sp":"pulse"},{"r":2,"c":2,"sp":"rh"},{"r":2,"c":3,"sp":"pulse"},{"r":5,"c":3,"sp":"pulse"}],"par":2230,"stars":[670,1450,2120],"sol":{"path":[[4,3],[4,2],[3,1]],"dir":"left"}},{"tier":2,"seed":2854631226,"palette":[0,1,2,3,4,5],"layout":["0C21541","21w2554","0402352","33F3043","w445355","5252112","4433250"],"specials":[{"r":4,"c":5,"sp":"pulse"},{"r":5,"c":4,"sp":"lev"},{"r":5,"c":3,"sp":"rv"}],"par":3495,"stars":[1050,2270,3320],"sol":{"path":[[4,0],[4,1],[4,2]],"dir":"right"}},{"tier":2,"seed":611057693,"palette":[0,1,2,3,4,5],"layout":["00w1332","2353C23","252113r","0230011","5R12011","1034F52","02FF43w"],"specials":[{"r":2,"c":0,"sp":"rv"}],"par":2490,"stars":[750,1620,2370],"sol":{"path":[[2,5],[1,6],[0,5],[0,4],[1,3],[0,2]],"dir":"up"}},{"tier":2,"seed":162129120,"palette":[0,1,2,3,4,5],"layout":["2523205","43553C2","22D50D2","r053451","0442025","4042405","4323R32"],"specials":[{"r":4,"c":3,"sp":"pulse"},{"r":5,"c":3,"sp":"rv"},{"r":3,"c":4,"sp":"pulse"}],"par":2125,"stars":[640,1380,2020],"sol":{"path":[[3,2],[2,3],[1,3],[1,2],[0,1]],"dir":"left"}}]/*ENDONEMOVE*/;
  function oneMoveEngine(p, extra) {
    return new root.Tide.TideEngine(Object.assign({ seed: p.seed, palette: p.palette, layout: p.layout, specials: p.specials, moves: 1, noRefill: true }, extra || {}));
  }

  /* ---------- One Move kit: every legal swipe a finger can make, scored exactly ----------
     Shared by the puzzle generator (tools/onemove_gen.js) and the Daily One Move, which builds and solves its board on the device. */
  const OM_N8 = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];   // chains link corner to corner too
  const OM_DIRV = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
  function omAllMoves(e, cap) {
    const out = [], seen = new Set();
    let capped = false;
    for (const gr of e.groups()) {
      if (gr.cells.length < 3) continue;
      const set = new Set(gr.cells.map(([r, c]) => r * 7 + c));
      for (const [r0, c0] of gr.cells) {
        const path = [r0 * 7 + c0], used = new Set(path);
        const dfs = () => {
          if (out.length > cap) { capped = true; return; }
          // a 4+ walk that ends beside its start can also be closed into a Whirlpool
          const closable = path.length >= 4 && (() => { const a = path[0], z = path[path.length - 1]; return Math.max(Math.abs(((a / 7) | 0) - ((z / 7) | 0)), Math.abs((a % 7) - (z % 7))) === 1; })();
          for (const closed of (path.length >= 3 ? (closable ? [false, true] : [false]) : [])) {
            const key = path.join(',') + (closed ? '@' : '');
            if (!seen.has(key)) {
              seen.add(key);
              const p = path.map(k => [(k / 7) | 0, k % 7]);
              if (closed) p.push(p[0]);
              const last = p[p.length - 1], prev = p[p.length - 2];
              const natural = root.Tide.naturalAims(p);
              for (const d of Object.keys(OM_DIRV)) {
                if (!natural.includes(d)) {
                  const nr = last[0] + OM_DIRV[d][0], nc = last[1] + OM_DIRV[d][1];
                  if (nr === prev[0] && nc === prev[1]) continue;      // a finger can't aim back over the previous tile
                  if (e.canExtend(p, nr, nc)) continue;                // dragging that way would link the neighbour, not aim
                }
                out.push([p, d]);
              }
            }
          }
          if (path.length >= 12) return;
          const k = path[path.length - 1], r = (k / 7) | 0, c = k % 7;
          for (const [dr, dc] of OM_N8) {
            const nr = r + dr, nc = c + dc;
            if (nr < 0 || nc < 0 || nr > 6 || nc > 6) continue;
            const nk = nr * 7 + nc;
            if (!set.has(nk) || used.has(nk)) continue;
            path.push(nk); used.add(nk); dfs(); path.pop(); used.delete(nk);
          }
        };
        dfs();
      }
    }
    return { moves: out, capped };
  }
  function omCountLeft(e) { let n = 0; for (const row of e.grid) for (const x of row) if (x) n++; return n; }
  function omScoreAll(e, cap) {
    const { moves, capped } = omAllMoves(e, cap || 250000);
    const scored = [];
    for (const mv of moves) omScoreOne(e, mv, scored);
    return { scored, capped };
  }
  function omScoreOne(e, [p, d], scored) {
    const c = e.clone();
    const r = c.play(p, d);
    if (r) scored.push({ p, d, s: r.gained, casc: r.cascades, trig: r.triggered.length, combo: r.combo, cleared: 49 - omCountLeft(c) });
  }
  function omLayout(e) {
    return e.grid.map(row => row.map(x => {
      if (!x) return '.';
      if (x.k === 'rock') return x.hp >= 3 ? 'K' : x.hp === 2 ? 'R' : 'r';
      if (x.k === 'pearl') return 'p';
      if (x.sp === 'prism') return 'w';
      if (x.bub) return String.fromCharCode(65 + x.col);
      return String(x.col);
    }).join(''));
  }
  const OM_TIERS = [
    { name: 'Shallows', count: 10, palette: [0, 1, 2, 3, 4], specials: [2, 3], kinds: ['rh', 'rv', 'pulse'], bubbles: [0, 0], rocks: [0, 0], ratio: 2.0, near: 6 },
    { name: 'Currents', count: 10, palette: [0, 1, 2, 3, 4], specials: [3, 4], kinds: ['rh', 'rv', 'pulse', 'pulse', 'prism'], bubbles: [0, 4], rocks: [0, 0], ratio: 2.5, near: 4 },
    { name: 'Abyss', count: 10, palette: [0, 1, 2, 3, 4, 5], specials: [3, 5], kinds: ['rh', 'rv', 'pulse', 'prism', 'lev'], bubbles: [0, 4], rocks: [0, 4], ratio: 3.0, near: 3 },
  ];
  function omCandidate(tier, seed) {
    const { TideEngine } = root.Tide;
    const rng = new RNG(seed ^ 0x9e3779b9);
    const base = new TideEngine({ seed, palette: tier.palette, avoidP: 1 });
    const cells = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) cells.push([r, c]);
    rng.shuffle(cells);
    const nSp = tier.specials[0] + rng.int(tier.specials[1] - tier.specials[0] + 1);
    const nB = tier.bubbles[0] + rng.int(tier.bubbles[1] - tier.bubbles[0] + 1);
    const nR = tier.rocks[0] + rng.int(tier.rocks[1] - tier.rocks[0] + 1);
    let i = 0;
    const specials = [];
    for (let k = 0; k < nSp; k++) {
      const [r, c] = cells[i++]; const x = base.grid[r][c];
      const sp = tier.kinds[rng.int(tier.kinds.length)];
      if (sp === 'lev' && specials.some(s => s[2] === 'lev')) { k--; continue; }
      x.sp = sp; if (sp === 'prism') x.col = -1;
      specials.push([r, c, sp]);
    }
    for (let k = 0; k < nB; k++) { const [r, c] = cells[i++]; base.grid[r][c].bub = 1; }
    for (let k = 0; k < nR; k++) { const [r, c] = cells[i++]; base.grid[r][c] = { id: 9000 + k, k: 'rock', col: -1, sp: null, bub: 0, hp: 1 + rng.int(2) }; }
    const layout = omLayout(base);
    const sps = specials.filter(([r, c, sp]) => sp !== 'prism').map(([r, c, sp]) => ({ r, c, sp }));
    return { layout, sps, specials };
  }
  const omPct = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  const omR10 = v => Math.max(10, Math.round(v / 10) * 10);
  // judges a scored board: is there one swipe clearly better than the obvious ones? Returns par, stars and the best swipe, or null
  function omJudge(tier, scored, capped) {
    if (capped || scored.length < 40) return null;
    const ss = scored.map(x => x.s).sort((a, b) => a - b);
    const best = scored.reduce((a, b) => b.s > a.s ? b : a);
    const par = best.s, p90 = omPct(ss, 0.9), p75 = omPct(ss, 0.75);
    const near = scored.filter(x => x.s >= par * 0.95).length;
    const ratio = par / Math.max(1, p90);
    if (ratio < tier.ratio || near > tier.near || best.p.length > 8 || (best.casc < 1 && best.trig < 1)) return null;
    return { par, stars: [omR10(Math.max(p75, par * 0.3)), omR10(par * 0.65), omR10(par * 0.95)], sol: { path: best.p, dir: best.d }, moves: scored.length, ratio, near, best };
  }

  /* ---------- Daily One Move: one board a day, the same for everyone, solved on the device ----------
     The week climbs like a crossword: Monday and Tuesday in the Shallows, midweek and Sunday in the Currents,
     Friday and Saturday in the Abyss. Boards are numbered from the first day, 7 December 2026. */
  const OMD_EPOCH = '2026-12-07';
  const OMD_TIER_BY_DAY = [1, 0, 0, 1, 1, 2, 2];   // Sunday first, as Date.getDay() counts
  // which attempt each day's search stops at, from the first day on: only a shortcut, so phones score one board
  // instead of several. A day past the end of the table, or a stale entry, is simply searched (same answer).
  const OMD_HINTS = /*OMDHINTS*/'2,0,7,5,6,3,2,2,0,5,0,f,b,1,2,1,8,3,l,b,2,1,0,3,2,9,5,2,0,0,0,2,1,11,b,1,0,3,0,8,2,3,0,1,3,1,6,l,2,0,0,b,5,a,7,2,0,6,c,0,m,e,2,0,1,3,0,8,2,4,0,0,3,5,c,6,5,0,0,1,4,2,e,1,0,6,1,3,v,8,1,1,0,0,2,r,7,1,1,0,1,3,1,2,2,1,3,5,1,s,c,3,2,4,6,5,7,1,2,1,1,0,3,0,12,8,0,0,3,0,k,j,a,0,0,0,d,a,i,0,0,1,p,2,9,4,6,0,3,2,0,3,0,b,0,0,2,0,4,4,2,0,0,1,2,c,6,0,2,0,6,0,3,x,b,3,0,0,1,s,l,1,0,2,3,7,j,h,5,0,1,9,7,g,f,b,0,1,0,1,6,0,5,0,1,9,3,b,0,0,2,0,0,4,8,h,1,0,1,7,1,4,7,5,1,0,1,4,d,7,b,2,0,1,5,u,h,0,0,0,1,d,3,a,0,0,0,0,2,s,b,6,1,0,5,4,1l,l,2,1,0,0,0,9,5,3,0,0,8,1,d,3,0,0,3,2,5,m,x,4,2,0,2,6,0,g,0,1,2,3,2,10,9,1,0,0,1,2,p,2,7,2,0,c,2,7,0,4,1,0,5,4,7,11,e,0,0,4,b,5,0,1,0,3,1,0,n,e,0,0,3,3,0,5,2,1,0,2,0,0,2,0,4,0,2,2,0,0,2,0,0,5,5,1,5,1,b,0,1,8,7,b,q,1,1,0,2,d,2,1x,1,3,0,1,c,0,8,6,0,0,0,0,3,i,1,1,0,4,2,e,q,0,3,4,1,1,f,y,b,0,0,1,0,2,6,5,1,0,a,1,0,4,2,0,0,5,1,9,0,1,1,0,1,0,1,1,0,0,1,3,a,6,e,f,1,1,1,1,3,3,0,2,0,9,4,u,8,0,0,1,1,2,q,1e,0,2,1,2,5,1,v,7,0,3,1,0,1,8,3,1,0,0,6,5,8,1,2,2,1,2,9,p,0,2,0,e,0,1g,6,3,0,0,0,3,2,l,2,0,0,3,0,2,i,7,3,0,3,2,5,2,3,3,1,4,2,e,d,2,0,1,0,6,b,0,1,0,0,2,9,2,d,8,0,0,7,c,7,1,4,0,0,0,4,v,t,0,1,5,1,2,6,5,0,0,0,3,1,p,b,7,0,0,8,0,7,u,1,1,1,6,0,5,3,1,0,0,9,1,b,9,0,3,1,2,1,h,d,f,0,0,9,4,f,9,4,0,0,c,4,k,1,5,0,0,2,1,6,9,0,2,0,4,8,8,3,0,0,1,6,2,f,j,2,0,0,5,2,1,6,6,0,2,8,3,5,1,8,2,1,5,1,7,6,2,0,1,5,k,0,5,3,0,0,4,3,6,5,7,0,1,7,f,1,4,4,1,0,5,1,u,i,4,2,1,7,0,4,0,9,1,1,0,0,0,4,5,1,0,5,2,n,m,0,1,0,i,0,7,3,0,0,8,0,0,2,7,0,1,0,1,4,15,5,2,1,1,9,9,9,3,1,0,2,0,b,b,8,6,1,0,9,2,5,y,8,0,0,1,1,4,5,5,0,1,2,0,a,5,6,0,1,5,0,18,h,a,1,0,5,3,5,6,2,0,4,1,5,l,3,1,0,1,5,0,7,0,4,0,0,3,1,4,8,2,1,3,3,1,1,2,0,0,0,0,0,b,4,g,2,0,1,3,6,a,b,0,2,0,0,11,1,1,0,2,6,1,m,1,3,0,0,9,0,y,4,7,2,1,6,1,0,d,2,0,0,4,2,7,q,2,5,0,2,7,1,0,7,1,1,4,b,5,d,3,6,2,2,4,3,m,i,0,1,5,0,7,5,3,0,0,4,a,5,1b,2,0,0,3,2,3,0,8,1,1,4,8,4,0,2,0,0,0,0,7,g,3,0,2,0,4,4,i,0,0,0,0,1,1,c,4,0,0,9,5,4,5,0,0,0,4,3,2,r,6,0,0,0,3,14,1,3,0,0,4,3,4,8,1,0,0,0,0,9,r,0,3,0,e,0,1,3,0,2,1,0,3,2,9,0,1,0,a,1,p,8,3,0,0,5,3,1,d,3,1,0,5,1,3,0,0,0,0,1,1,d,4,3,0,0,4,2,m,1u,b,0,0,2,1,6,1,7,0,0,a,2,19,d,2,1,5,0,2,3,7,1,5,1,2,3,0,e,5,2,0,3,a,e,2,3,1,1,0,5,c,1,0,0,0,2,6,2,3,0,0,1,0,1,8,0,6,0,0,2,0,u,d,4,0,3,6,0,1,2,0,0,0,0,6,j,1,1,0,4,0,5,3,2,6,0,1,0,a,0,a,2,0,0,d,2,1,8,2,1,0,0,1,6,u,4,2,0,0,0,f,1,4,0,1,9,1,1a,0,1,0,3,1,4,f,8,3,0,0,2,b,3,6,2,1,0,0,7,a,9,2,1,2,c,1,7,h,0,1,1,3,3,0,3,1,0,0,3,2,d,b,4,0,1,1,1,d,3,1,1,1,1,5,d,7,4,6,0,1,2,14,2,2,0,1,6,a,2,e,3,4,2,2,2,a,d,1,1,4,3,0,h,j,0,0,0,k'/*ENDOMDHINTS*/;
  function omdNumber(dateKey) { return 1 + Math.round((parseKey(dateKey) - parseKey(OMD_EPOCH)) / 86400000); }
  function omdTier(dateKey) { return OMD_TIER_BY_DAY[parseKey(dateKey).getDay()]; }
  function omdBuild(tierIx, seed) {
    const tier = OM_TIERS[tierIx], cand = omCandidate(tier, seed);
    return { tier: tierIx, seed, palette: tier.palette.slice(), layout: cand.layout, specials: cand.sps };
  }
  function omdTry(dateKey, k) {
    const ti = omdTier(dateKey), seed = hashString(`reefturn-omd-${dateKey}-${k}`);
    const P = omdBuild(ti, seed), e = oneMoveEngine(P);
    if (e.findRuns().length || !e.hasValidMove()) return null;
    const { scored, capped } = omScoreAll(e, 60000);
    const j = omJudge(OM_TIERS[ti], scored, capped);
    return j ? Object.assign(P, { par: j.par, stars: j.stars, sol: j.sol, k }) : null;
  }
  const omdCache = {};
  function dailyOneMove(dateKey) {
    if (omdCache[dateKey]) return omdCache[dateKey];
    const n = omdNumber(dateKey), entry = n >= 1 && OMD_HINTS ? OMD_HINTS.split(',')[n - 1] : '';
    const hint = /^[0-9a-z]{1,2}$/.test(entry || '') ? parseInt(entry, 36) : NaN;
    let P = null;
    if (hint >= 0) P = omdTry(dateKey, hint);
    for (let k = 0; !P && k < 600; k++) P = omdTry(dateKey, k);
    if (!P) {   // never seen in practice: fall back to the first playable board of the day, with par from the full search
      for (let k = 600; !P; k++) {
        const ti = omdTier(dateKey), Q = omdBuild(ti, hashString(`reefturn-omd-${dateKey}-${k}`)), e = oneMoveEngine(Q);
        if (e.findRuns().length || !e.hasValidMove()) continue;
        const { scored } = omScoreAll(e, 60000);
        if (!scored.length) continue;
        const best = scored.reduce((a, b) => b.s > a.s ? b : a), ss = scored.map(x => x.s).sort((a, b) => a - b);
        P = Object.assign(Q, { par: best.s, stars: [omR10(Math.max(omPct(ss, 0.75), best.s * 0.3)), omR10(best.s * 0.65), omR10(best.s * 0.95)], sol: { path: best.p, dir: best.d }, k });
      }
    }
    P.date = dateKey; P.number = n; P.daily = true;
    omdCache[dateKey] = P;
    return P;
  }
  // Solving a board means scoring every swipe, which can take most of a second on a slow phone. This does the same
  // work a few milliseconds at a time while the title screen is up, so the board is ready before anyone asks for it.
  // dailyOneMove() still solves in one go if it is asked first, and both give the same answer.
  function warmDailyOneMove(dateKey, done) {
    const n = omdNumber(dateKey), entry = n >= 1 && OMD_HINTS ? OMD_HINTS.split(',')[n - 1] : '';
    if (omdCache[dateKey] || !/^[0-9a-z]{1,2}$/.test(entry || '')) { if (done) done(); return; }
    const k = parseInt(entry, 36), ti = omdTier(dateKey);
    const P = omdBuild(ti, hashString(`reefturn-omd-${dateKey}-${k}`)), e = oneMoveEngine(P);
    if (e.findRuns().length || !e.hasValidMove()) { if (done) done(); return; }
    const { moves, capped } = omAllMoves(e, 60000), scored = [];
    let i = 0;
    const step = () => {
      if (omdCache[dateKey]) { if (done) done(); return; }   // someone asked in the meantime
      const t0 = Date.now();
      while (i < moves.length && Date.now() - t0 < 6) omScoreOne(e, moves[i++], scored);
      if (i < moves.length) { setTimeout(step, 0); return; }
      const j = omJudge(OM_TIERS[ti], scored, capped);
      if (j) omdCache[dateKey] = Object.assign(P, { par: j.par, stars: j.stars, sol: j.sol, k, date: dateKey, number: n, daily: true });
      if (done) done();
    };
    setTimeout(step, 0);
  }

  /* Endless: the deeper you dive, the more the sea pushes back */
  const ENDLESS = { palette: [0, 1, 2, 3, 4], moves: 30, depthEvery: 5000 };
  function endlessDepth(score) { return 1 + Math.floor(score / ENDLESS.depthEvery); }
  function endlessTune(engine) {
    const d = endlessDepth(engine.score);
    engine.rockChance = d >= 2 ? Math.min(0.07, 0.012 * (d - 1)) : 0;
    engine.rockHp = d >= 6 ? 2 : 1;
    engine.palette = d >= 4 ? [0, 1, 2, 3, 4, 5] : ENDLESS.palette.slice();
    return d;
  }

  // identifies this set of One Move boards, so progress saved against an older set is not shown on new boards
  const ONE_MOVE_SET = 'om' + hashString(ONE_MOVE.map(p => p.seed).join(',')).toString(36);
  root.TideContent = { OM_TIERS, omAllMoves, omScoreAll, omCandidate, omLayout, omJudge, OMD_EPOCH, omdNumber, omdTier, omdTry, dailyOneMove, warmDailyOneMove, TWISTS, WEEKLY_MOVES, weekNumber, weeklyConfig, weeklyEngine, masteryFor, masteryMet, weekKey, weekDays, dailyPearls, PEARL_DAYS, ONE_MOVE_SET, BLOOMLINGS, CAST, CLASSIC, castKeys, setCast, WORLDS, GUARDIANS, SPECIALS, RECIPES, SHAPES, LEVEL_COUNT, SURGE_FROM, LOOP_LESSON, buildLevel, engineFor, dailyConfig, localDateKey, ENDLESS, endlessDepth, endlessTune, ONE_MOVE, ONE_MOVE_TIERS, oneMoveEngine, setCal: c => { for (let i = 0; i < c.length; i++) (CAL_OVERRIDE[i] = c[i]); } };
  const CAL_OVERRIDE = [];
  // allow tools to inject calibration without editing the file
  const _build = buildLevel;
  root.TideContent.buildLevel = function (i) {
    const lv = _build(i);
    if (CAL_OVERRIDE[i]) { lv.moves = CAL_OVERRIDE[i][0]; lv.stars = [CAL_OVERRIDE[i][1], CAL_OVERRIDE[i][2]]; }
    return lv;
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
