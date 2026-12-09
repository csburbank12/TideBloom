/* ============================================================
   REEFTURN REEF LIFE — who the Bloomlings are, how close you are
   to each one, the rare ones you find on the board, and the reef
   you grow back in your tide pool.
   Loaded before ui.js; touches Save and the UI only at run time.
   ============================================================ */

/* ---------------- who they are ---------------- */
// act: how each one behaves in the pool. Lines are picked by moment: hello, morning, night, after a big move, a gift,
// each heart of friendship (1 to 5), a rare look, and the reef growing.
const PERSONA = {
  pip: { trait: 'Cheerful, and very easily startled', act: 'puff', likes: 'Company. Any company at all.',
    hello: ['Hi hi hi! You came back!', 'I puffed up the second I saw you. Happy puff.', 'Everyone’s here! Well, everyone I know. Which is you.', 'Did you see me wave? I don’t have arms, but I tried.', 'I counted the bubbles while you were gone. Lots.', 'You’re my favourite. Don’t tell the others. Actually, tell them.'],
    morning: 'Good morning! The water’s all sparkly.', night: 'It’s dark. I’m not scared. I’m puffed for… other reasons.',
    big: 'That ×{m} chain! I puffed up so big I nearly floated away.', gift: 'I found this and thought of you straight away!',
    bond: ['You know my name now? Eee!', 'Watch! I learned to spin!', 'This is my puffball. I want you to have it.', 'I saved you a bubble. It popped. But I saved it!', 'Best friends? Best friends.'],
    rare: 'Look at me! I’m all fancy!', grow: 'More reef means more friends to puff at!' },
  lumo: { trait: 'Dreamy, and awake when everyone else sleeps', act: 'night', likes: 'Midnight, and the moon',
    hello: ['Mm? Oh, it’s you. Hello, bright thing.', 'I was dreaming about the surface. It had a moon in it.', 'Stars up there, stars down here. I’m the down-here kind.', 'Sailors used to follow me home. I’m glad you did too.', 'Shh. Listen. The reef is humming.', 'I’ll glow a little brighter for you.'],
    morning: 'Too bright… wake me at midnight.', night: 'This is my favourite hour. Everything glows.',
    big: 'Your ×{m} chain woke me up. I didn’t mind.', gift: 'I kept a little moonlight for you.',
    bond: ['I’ll remember your glow.', 'I can twinkle on purpose now. Look.', 'Take my night-light. For the dark parts.', 'I found something shiny on my midnight swim.', 'Wherever you are, I’ll glow toward you.'],
    rare: 'I feel… sparkly. Is that new?', grow: 'The reef has new lights in it.' },
  fenn: { trait: 'Waves at everyone, every single time', act: 'wave', likes: 'Anyone who waves back',
    hello: ['Hi! Hello! Hi!', 'I waved at a fish today. It didn’t wave back. Still counts.', 'Every tentacle says hello. That’s seven hellos.', 'You’re here! Wave with me!', 'I wave at the current too. It’s very polite.', 'Today I’m waving extra.'],
    morning: 'Morning wave!', night: 'Sleepy wave…',
    big: '×{m}! I waved so hard I got tangled.', gift: 'I caught this while waving. It’s yours!',
    bond: ['You waved back. I’ll never forget it.', 'New wave! It goes all the way round!', 'Here’s my flag, so you can wave too.', 'I’ve been saving waves for you all day.', 'Best friends wave first. You always do.'],
    rare: 'Do I look different? I feel wavier.', grow: 'More reef, more things to wave at!',
    first: 'You… waved back? Nobody ever waves back! This is the best day of my life!' },
  nubi: { trait: 'Goes wherever the tide feels friendliest', act: 'drift', likes: 'Soft currents and doing nothing',
    hello: ['Oh. Hello. I drifted this way on purpose.', 'The tide feels friendly today.', 'I don’t sting. I tickle. Want proof?', 'Floating is a kind of thinking.', 'I went nowhere today. It was lovely.', 'Hello, hello, hello. That’s an echo. I’m practising.'],
    morning: 'The morning current is the softest.', night: 'I’m just a little lamp, drifting.',
    big: 'Your ×{m} chain sent me spinning. Wheee.', gift: 'This drifted into my tentacles. It wanted to be yours.',
    bond: ['I’ll drift your way more often.', 'I learned a twirl from the current.', 'Rest your head on my cloud pillow.', 'The tide brought you something. I helped.', 'Of every current, yours is my favourite.'],
    rare: 'I’m glowing? How peaceful.', grow: 'The water feels kinder with all this reef.' },
  inka: { trait: 'Hugs everyone and writes poems about it', act: 'hug', likes: 'Hugs, ink and rhymes',
    hello: ['Eight arms, eight hugs. Ready?', 'I wrote you a poem. Then I lost it. It rhymed, though.', 'Hug incoming!', 'I inked a little heart. On purpose this time.', 'Everyone’s a friend if you hug them enough.',
      'The tide goes out, the tide comes in, and here you are again. I grin.', 'A ripple here, a pulse right there, I’d hug you all if arms could share.', 'Small fish, big sea, you came back to me.'],
    morning: 'Morning hugs are the best hugs.', night: 'Night poems are spookier. Want one? Boo. That was it.',
    big: '×{m}! I wrote a poem about it. It’s mostly exclamation marks.', gift: 'I wrapped this in all eight arms. It’s a bit squished.',
    bond: ['Your name fits nicely in a poem.', 'I can do a cartwheel. All eight arms!', 'This poem is yours. I didn’t lose this one.', 'I keep things for you in my ink pocket.', 'If I had a ninth arm, it would be for you.'],
    rare: 'I’m shimmering! Quick, someone write it down!', grow: 'Look at the reef! It needs a poem.' },
  coro: { trait: 'Has a tiny house and invites everyone in', act: 'host', likes: 'Guests. Lots of guests.',
    hello: ['Come in, come in! It’s crowded, but there’s always room.', 'I tidied up. Then everyone visited.', 'Tea? We have seawater, or seawater.', 'My house has six walls and a hundred guests.', 'Welcome home. This is your home too, you know.', 'Mind the step. And the crab. Hi, Snip.'],
    morning: 'Morning! The door’s open.', night: 'Lights out in the little house. Sleep well.',
    big: 'Your ×{m} chain rattled every room in my house!', gift: 'A housewarming present, from my house to yours.',
    bond: ['You’re on the guest list now. Forever.', 'Watch me roll! Houses can roll.', 'Here, a spare house. Every friend needs one.', 'I saved you the best room. Here’s a thank-you.', 'My door’s always open to you. Always.'],
    rare: 'Fancy new walls! Do you like them?', grow: 'So many new neighbours!' },
  moss: { trait: 'Slow, wise, and in no hurry at all', act: 'slow', likes: 'Long naps and old stories',
    hello: ['Ah. You. Good.', 'I’ve swum the whole ocean twice. This pool is my favourite part.', 'No hurry. The tide always comes back.', 'In my day, this was all sand. Look at it now.', 'Sit with me a while. Or swim. Both are fine.', 'Patience is a current too.'],
    morning: 'Mornings were slower in my day. Not much slower.', night: 'The stars move slower than me. Barely.',
    big: 'A ×{m} chain. I remember the last one. It was also you.', gift: 'I picked this up on my second trip around the world.',
    bond: ['I’ll remember you. I remember everything.', 'I can do a slow spin. Very slow. Watch closely.', 'Take my map. I won’t need it. I’m staying here.', 'Found this a hundred years ago. Kept it for you.', 'Of all the seas, you’re the best thing in them.'],
    rare: 'Hm. Sparkly. At my age.', grow: 'It’s growing back. I knew it would.' },
  saffi: { trait: 'Holds on to the nearest friend and never lets go', act: 'hold', likes: 'Staying close',
    hello: ['Hold on! Oh, you’re here. I’ll hold on to you.', 'I’m holding on to the nearest friend. Today that’s everyone.', 'I never get lost. I just stay close.', 'The current pulled. I held on. I always hold on.', 'You came back. I knew you would.', 'Can I hold your hand? Fin? Finger?'],
    morning: 'Morning! I held on all night.', night: 'Hold on tight, the night’s a long one.',
    big: 'That ×{m} chain! I held on so tight!', gift: 'I held on to this all day so I could give it to you.',
    bond: ['I’ve got you. I won’t let go.', 'I learned a loop-de-loop! I held on the whole time.', 'Here’s a ribbon. Tie it round something you love.', 'I brought you something. I held it the whole way.', 'You’re the one I hold on to.'],
    rare: 'I’m shining! Hold me up so everyone sees!', grow: 'More reef to hold on to!' },
  snip: { trait: 'All bluster, all heart', act: 'walk', likes: 'Walking sideways. Being brave.',
    hello: ['Hah! You again! Good. Fine. Whatever. Hi.', 'Snip snip. That means hello.', 'I wasn’t waiting for you. I was waiting near you.', 'Nobody snips at my friends. Except me. Gently.', 'Sideways is the best way. You’ll see.', 'My shell is hard. Inside, maybe a bit soft.'],
    morning: 'Morning. I’ve been up for hours. Snipping.', night: 'Night patrol! I keep everyone safe. Snip.',
    big: '×{m}?! Huh. Not bad. Snip snip!', gift: 'Took this off a rock. The rock didn’t mind. Here.',
    bond: ['Fine. You can know my name.', 'Watch my moves! Sideways spin!', 'My pebble stack. Don’t knock it over. It’s for you.', 'Found you a thing. Don’t make it weird.', 'Best friend? Hmph. Yes. Best friend.'],
    rare: 'Shiny shell! Nobody laugh. …It’s very nice, isn’t it.', grow: 'More places to walk sideways!' },
};
const GUARDIAN_LINES = ['The reef remembers what you did for it.', 'Rest here a while, little tide-turner.', 'Every Bloomling here is home because of you.', 'Listen. The whole pool is happy.'];

/* ---------------- friendship ---------------- */
// bond points come from linking a friend in play (one each), saying hello once a day, feeding them and their gifts
const BOND_AT = [0, 30, 120, 300, 700, 1500];
const BOND_PERK = ['', 'Knows your name', 'Shows you a trick', 'Gives you a keepsake', 'Brings you gifts', 'Best friends'];

/* ---------------- rare looks ---------------- */
// a rare Bloomling turns up on the board now and then; clear it before the game ends and it comes home wearing that look
const VARIANTS = [
  { key: 'shimmer', name: 'Shimmer', odds: 1 / 500, about: 'Gold at the edges and full of twinkles.' },
  { key: 'glow', name: 'Glowfin', odds: 1 / 1500, about: 'A deep-sea look, lit from the inside.' },
  { key: 'aurora', name: 'Aurora', odds: 1 / 4000, about: 'Northern lights ripple across it.' },
];

/* ---------------- the reef you grow back ---------------- */
const REEF_STAGES = [
  { at: 0, name: 'Bare sand', grew: '' },
  { at: 6, name: 'First sprouts', grew: 'Sea grass is sprouting in the sand.' },
  { at: 20, name: 'Sea grass meadow', grew: 'A meadow of sea grass sways in your pool.' },
  { at: 45, name: 'Coral garden', grew: 'The first coral heads have bloomed.' },
  { at: 80, name: 'Living reef', grew: 'A school of little fish has moved in.' },
  { at: 120, name: 'Glowing reef', grew: 'Sea fans open, and the water glows at night.' },
  { at: 170, name: 'Reef of wonders', grew: 'Giant anemones and more coral fill the pool.' },
  { at: 240, name: 'Reefheart', grew: 'The Reefheart beats at the centre of your pool.' },
];

const todayKey = () => C.localDateKey();
const Life = {
  persona(key) { return PERSONA[key] || null; },
  bond(key) { return +(Save.data.bond[key] || 0); },
  levelOf(n) { let lv = 0; for (let i = 1; i < BOND_AT.length; i++) if (n >= BOND_AT[i]) lv = i; return lv; },
  level(key) { return this.levelOf(this.bond(key)); },
  maxLevel() { return Math.max(0, ...C.CAST.map(b => this.level(b.key))); },
  // adds friendship and announces a new heart; quiet: no toast (the pool shows it instead)
  addBond(key, n, quiet) {
    if (!PERSONA[key] || !(n > 0)) return 0;
    const before = this.level(key);
    Save.data.bond[key] = this.bond(key) + Math.round(n);
    const after = this.level(key);
    if (after > before) {
      const b = C.CAST.find(x => x.key === key);
      (Save.data.life.newHeart = Save.data.life.newHeart || {})[key] = after;
      Telemetry.track('bond_up', { k: key, lv: after });
      if (!quiet) setTimeout(() => toast(`${b.name} ${'♥'.repeat(after)}`, `“${PERSONA[key].bond[after - 1]}”`, Art.portrait(b, 40, { look: this.look(key) })), 600);
    }
    return after - before;
  },
  // everything linked or cleared in a move draws that friend closer
  fromMove(res) {
    const n = {};
    for (const st of res.steps || []) if (st.t === 'clear') for (const x of st.cleared) if (x.k === 'c' && x.col >= 0 && C.BLOOMLINGS[x.col]) { const k = C.BLOOMLINGS[x.col].key; n[k] = (n[k] || 0) + 1; }
    let up = 0;
    for (const k in n) up += this.addBond(k, n[k], up > 0) > 0 ? 1 : 0;   // one heart toast per move; the rest wait in the pool
  },
  raresFound(variant) { return Object.keys(Save.data.rares).filter(k => !variant || k.endsWith('.' + variant)).length; },
  hasRare(key, v) { return !!Save.data.rares[key + '.' + v]; },
  look(key) { const v = Save.data.looks[key]; return v && this.hasRare(key, v) ? v : null; },
  // the view asks for every new Bloomling: is this one rare? Friends you've met only; a little luckier the longer it's been
  roll(x) {
    if (!x || x.k !== 'c' || x.col < 0 || x.sp || x.bub || !Save.data.tutorial || Save.totalStars() < 3) return null;   // not before the first couple of levels
    const spec = C.BLOOMLINGS[x.col];
    if (!spec || !Save.data.seen.includes(spec.key)) return null;
    const L = Save.data.life;
    L.luck = (L.luck || 0) + 1;
    const boost = (this.raresFound() ? 1 : 8) * (1 + L.luck / 900);
    const u = Math.random();
    let acc = 0;
    for (let i = VARIANTS.length - 1; i >= 0; i--) {   // rarest first
      acc += VARIANTS[i].odds * boost;
      if (u < acc) { L.luck = 0; return VARIANTS[i].key; }
    }
    return null;
  },
  // a rare one cleared from the board swims home
  rescue(key, v) {
    const id = key + '.' + v, first = !Save.data.rares[id], b = C.CAST.find(x => x.key === key), V = VARIANTS.find(x => x.key === v);
    if (!b || !V) return;
    Save.data.rares[id] = (Save.data.rares[id] || 0) + 1;
    if (first && !this.look(key)) Save.data.looks[key] = v;
    (Save.data.life.newRare = Save.data.life.newRare || {})[key] = v;
    this.addBond(key, 20, true);
    Save.save();
    Telemetry.track('rare_found', { k: key, v, first });
    toast(first ? `Rare find: ${V.name} ${b.name}` : `${V.name} ${b.name} again`, first ? `${b.name} swam home to your tide pool wearing it.` : 'Another one for the collection.', Art.portrait(b, 40, { look: v }));
    Speak.say(`Rare find. A ${V.name} ${b.name} is coming home to your tide pool.`);
    if (first && this.raresFound() === 1 && typeof checkStarAch === 'function') checkStarAch();
  },
  // how much of the reef has grown back: stars, restored worlds, masteries, rare finds and friendships
  points() {
    const worlds = C.WORLDS.filter((w, i) => Save.data.ach['w' + i]).length;
    const hearts = C.CAST.reduce((a, b) => a + this.level(b.key), 0);
    const tides = Math.min(TIDE_POINTS_MAX, +Save.data.life.tides || 0);   // days with all three little tides done
    return Save.totalStars() + worlds * 5 + Math.floor(Save.masteryCount() / 2) + this.raresFound() * 2 + hearts * 2 + tides;
  },
  stage(p) { p = p == null ? this.points() : p; let s = 0; REEF_STAGES.forEach((x, i) => { if (p >= x.at) s = i; }); return s; },
  // the next line a friend says when tapped
  line(key, c) {
    const P = PERSONA[key];
    if (!P) return GUARDIAN_LINES[Math.floor(Math.random() * GUARDIAN_LINES.length)];
    const L = Save.data.life, h = new Date().getHours(), night = h >= 20 || h < 6;
    const big = Save.data.spect && Save.data.spect.last;
    if (c && c.reason === 'grow') return P.grow;
    const nr = L.newRare && L.newRare[key];
    if (nr) { delete L.newRare[key]; Save.save(); return P.rare; }
    const nh = L.newHeart && L.newHeart[key];
    if (nh) { delete L.newHeart[key]; Save.save(); return P.bond[nh - 1]; }
    // each friend mentions your latest big chain reaction once, for a day or so after it
    if (big && big.m >= 5 && Date.now() - big.t < 36e5 * 30) {
      if (!L.heardBig || L.heardBig.t !== big.t) L.heardBig = { t: big.t };
      if (!L.heardBig[key]) { L.heardBig[key] = 1; return P.big.replace('{m}', big.m); }
    }
    const pool = P.hello.slice();
    pool.push(night ? P.night : P.morning);
    let i = Math.floor(Math.random() * pool.length);
    if (pool[i] === this.lastLine && pool.length > 1) i = (i + 1) % pool.length;
    return (this.lastLine = pool[i]);
  },
  night() { const h = new Date().getHours(); return h >= 20 || h < 6; },
};

/* ---------------- the tide pool: home, where your friends live and the reef grows back ---------------- */
const Pool = {
  creatures: [], editing: false, built: false, food: [], hearts: [], fish: [], plankton: [], say: null,
  // everyone you've met, plus the guardian of every world you've restored
  friends() {
    const out = C.CAST.filter(b => Save.data.seen.includes(b.key)).map(b => ({ spec: b, crown: false }));
    C.WORLDS.forEach((w, i) => { if (Save.data.ach['w' + i] && C.GUARDIANS[w.guardian]) out.push({ spec: C.GUARDIANS[w.guardian], crown: true }); });
    return out;
  },
  data() { const p = Save.data.pool; p.d = p.d || {}; return p; },
  // tells the player once when something new can go in the pool, and when the reef has grown
  checkNew() {
    const p = this.data(), first = !p.k;
    p.k = p.k || [];
    for (const d of DECOR) if (d.ok() && !p.k.includes(d.id)) {
      p.k.push(d.id);
      if (!first && d.id !== 'heart') toast('New for your tide pool', d.name, decoIcon(d, 34));
    }
    const L = Save.data.life, st = Life.stage();
    if (L.stageSeen == null) L.stageSeen = st;
    if (st > L.stageSeen && !L.stageTold) { L.stageTold = st; setTimeout(() => toast('Your reef grew', REEF_STAGES[st].grew + ' Go and see.'), 700); }
    $('#btn-pool').classList.toggle('fresh', st > L.stageSeen || this.giftReady());
    Save.save();
  },
  giftReady() { return Save.data.tutorial && Save.data.life.gift !== todayKey() && this.friends().some(f => f.spec.key); },
  open() {
    this.cv = $('#pool-cv'); this.ctx = this.cv.getContext('2d'); this.box = $('#pool');
    this.bk = $('#pool-back'); this.bctx = this.bk.getContext('2d');
    if (!this.built) this.wire();
    const fr = this.friends();
    this.creatures = fr.map((f, i) => {
      const old = this.creatures.find(c => c.spec === f.spec);
      if (old) return old;
      const P = f.spec.key && PERSONA[f.spec.key], act = P ? P.act : 'guard';
      const floor = act === 'wave' || act === 'host' || act === 'walk';
      const x = 0.12 + Math.random() * 0.76, y = floor ? 0.78 : 0.18 + Math.random() * 0.46;
      return { spec: f.spec, key: f.spec.key || null, act, crown: f.crown, x, y, tx: x, ty: y, home: x, sp: (0.035 + Math.random() * 0.03) * (act === 'slow' ? 0.45 : act === 'guard' ? 0.6 : 1),
        ph: Math.random() * 6.28, hop: -1e9, trick: -1e9, puff: -1e9, wave: -1e9, face: 1, seed: i, wait: 0, hugT: 0, buddy: null };
    });
    const by = k => this.creatures.find(c => c.key === k);
    for (const c of this.creatures) if (c.act === 'hold') c.buddy = by('pip') || by('nubi') || this.creatures.find(o => o !== c && o.key) || null;
    if (!this.data().d.coral && !this.data().placed) { this.data().d.coral = [0.2, 0.8]; this.data().d.shell = [0.78, 0.86]; this.data().placed = 1; Save.save(); }
    this.setEditing(false);
    this.renderDecos();
    backdrop.setWorld(C.WORLDS[0]);
    this.box.classList.toggle('night', Life.night());
    this.food = []; this.hearts = []; this.hideSay();
    // the reef: what has grown, and whether something new is growing right now
    const L = Save.data.life, st = Life.stage();
    if (L.stageSeen == null) L.stageSeen = st;
    this.reef = this.buildReef(st);
    this.growing = st > L.stageSeen ? { from: L.stageSeen, t0: performance.now() + 500 } : null;
    this.renderStatus();
    const hint = $('#pool-hint');
    let msg = fr.length > 1 ? 'Tap a friend to say hello. Tap the water to drop them a snack.' : 'Every Bloomling you meet on your dives comes to live here.';
    if (this.growing) {
      msg = 'Your reef grew! ' + REEF_STAGES[st].grew;
      L.stageSeen = st; L.stageTold = 0; Save.save();
      setTimeout(() => { if (UI.cur !== 'pool') return; Sound.win(); this.creatures.forEach((c, i) => setTimeout(() => { c.hop = performance.now(); }, i * 90)); this.cheer(); }, 900);
      Telemetry.track('reef_stage', { s: st });
    }
    hint.textContent = msg;
    hint.classList.remove('gone'); clearTimeout(this.hintT); this.hintT = setTimeout(() => hint.classList.add('gone'), this.growing ? 6500 : 4500);
    // one friend has a present for you each day
    this.gift = null;
    if (this.giftReady()) {
      const pals = this.creatures.filter(c => c.key);
      if (pals.length) this.gift = pals[(C.omdNumber(todayKey()) % pals.length + pals.length) % pals.length];
    }
    $('#btn-pool').classList.remove('fresh');
    this.last = 0;
  },
  close() { if (this.editing) this.setEditing(false); this.hideSay(); },
  cheer() { const s = this.creatures.find(c => c.key); if (s) this.speak(s, Life.line(s.key, { reason: 'grow' })); },
  wire() {
    this.built = true;
    $('#btn-decorate').addEventListener('click', () => { Sound.ui(); this.setEditing(!this.editing); });
    $('#btn-friends').addEventListener('click', () => { Sound.unlock(); Sound.ui(); friendsModal(); });
    $('#reef-chip').addEventListener('click', () => { Sound.unlock(); Sound.ui(); reefModal(); });
    // taps: a friend says something (and hops); a held friend opens its page; an empty spot of water gets a snack
    this.box.addEventListener('pointerdown', e => {
      Sound.unlock();
      if (e.target.closest('.pool-say')) return;
      const r = this.box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      const deco = e.target.closest('.deco');
      if (deco && this.editing) return this.drag(deco, e);
      const hit = this.hit(x, y, r);
      if (hit) {
        clearTimeout(this.holdT);
        this.holdT = setTimeout(() => { this.held = true; Haptic.tap(12); if (hit.key) friendCard(hit.key); }, 520);
        this.held = false; this.press = hit;
        return;
      }
      if (deco) { deco.classList.remove('wiggle'); void deco.offsetWidth; deco.classList.add('wiggle'); Sound.pop(1); Haptic.tap(6); return; }
      if (!this.editing && y > 0.08 && y < 0.74) this.drop(x, y);
    });
    const up = () => { clearTimeout(this.holdT); if (this.press && !this.held) this.hello(this.press); this.press = null; };
    this.box.addEventListener('pointerup', up);
    this.box.addEventListener('pointercancel', () => { clearTimeout(this.holdT); this.press = null; });
    // keyboard: the friends list opens every friend's page
    this.box.setAttribute('aria-label', 'Your tide pool. The Friends button lists everyone who lives here.');
  },
  hit(x, y, r) {
    return this.creatures.map(c => ({ c, d: Math.hypot((c.x - x) * r.width, (c.y - y) * r.height) })).filter(o => o.d < this.size(r) * 0.6).sort((a, b) => a.d - b.d).map(o => o.c)[0] || null;
  },
  size(r) { return Math.max(46, Math.min(r.width / 5.2, r.height / 4.2, 110)); },
  // a friend says hello: the daily hello and a waiting gift draw you closer
  hello(c) {
    const now = performance.now();
    c.hop = now;
    const i = C.CAST.indexOf(c.spec);
    Sound.link(i >= 0 ? i * 2 : 9); Haptic.tap(8);
    if (!c.key) return this.speak(c, Life.line(null));
    const L = Save.data.life, lv0 = Life.level(c.key);
    let text;
    if (this.gift === c) {
      this.gift = null; L.gift = todayKey();
      Life.addBond(c.key, 25, true); this.heart(c, 3);
      text = PERSONA[c.key].gift; Sound.star(2);
      Telemetry.track('pool_gift', { k: c.key });
    } else if (c.key === 'fenn' && !L.waved) {
      L.waved = 1; Life.addBond('fenn', 30, true); this.heart(c, 2);
      text = PERSONA.fenn.first;
    } else text = Life.line(c.key);
    const hi = L.hi && L.hi.d === todayKey() ? L.hi : (L.hi = { d: todayKey(), k: [] });
    if (!hi.k.includes(c.key)) { hi.k.push(c.key); Life.addBond(c.key, 10, true); this.heart(c, 1); Quests.bump('hello', 1); }
    // a new heart earned right here is said out loud straight away
    const lv = Life.level(c.key);
    if (lv > lv0) { text = PERSONA[c.key].bond[lv - 1]; if (L.newHeart) delete L.newHeart[c.key]; this.heart(c, 3); Sound.star(2); }
    if (lv >= 2) c.trick = now;
    Save.save();
    this.speak(c, text);
    this.renderStatus();
  },
  speak(c, text) {
    this.hideSay();
    const b = el('button', 'pool-say');
    b.append(el('b', null, c.spec.name), el('span', null, text));
    if (c.key) { b.setAttribute('aria-label', `${c.spec.name} says: ${text}. Open ${c.spec.name}’s page.`); b.addEventListener('click', e => { e.stopPropagation(); Sound.ui(); friendCard(c.key); }); }
    else b.disabled = true;
    this.box.appendChild(b);
    this.say = { el: b, c, t0: performance.now() };
    Speak.say(`${c.spec.name}: ${text}`);
    clearTimeout(this.sayT); this.sayT = setTimeout(() => this.hideSay(), 4200);
  },
  hideSay() { if (this.say) { this.say.el.remove(); this.say = null; } },
  heart(c, n) { for (let k = 0; k < (n || 1); k++) this.hearts.push({ x: c.x + (Math.random() - 0.5) * 0.06, y: c.y - 0.04, t0: performance.now() + k * 160 }); },
  // a snack sinks; whoever is nearest and hungry swims to it
  drop(x, y) {
    if (this.food.length >= 3) return;
    this.food.push({ x, y, t0: performance.now() });
    Sound.bubble(); Haptic.tap(4);
    const L = Save.data.life;
    if (!L.fedTip) { L.fedTip = 1; Save.save(); }
  },
  eat(c, f) {
    this.food.splice(this.food.indexOf(f), 1);
    c.hop = performance.now(); this.heart(c, 1); Sound.pop(2);
    Quests.bump('snack', 1);
    if (!c.key) return;
    const L = Save.data.life, fed = L.fed && L.fed.d === todayKey() ? L.fed : (L.fed = { d: todayKey(), n: {} });
    if ((fed.n[c.key] || 0) < 5) { fed.n[c.key] = (fed.n[c.key] || 0) + 1; Life.addBond(c.key, 2, true); Save.save(); }
  },
  setEditing(on) {
    this.editing = !!on;
    this.box.classList.toggle('editing', this.editing);
    $('#btn-decorate').textContent = this.editing ? 'Done' : 'Decorate';
    $('#tray').classList.toggle('hidden', !this.editing);
    if (this.editing) { this.renderTray(); this.hideSay(); }
  },
  renderStatus() {
    const p = Life.points(), st = Life.stage(p), cur = REEF_STAGES[st], nx = REEF_STAGES[st + 1];
    const chip = $('#reef-chip');
    chip.querySelector('b').textContent = cur.name;
    chip.querySelector('i').style.width = (nx ? Math.round((p - cur.at) / (nx.at - cur.at) * 100) : 100) + '%';
    chip.querySelector('small').textContent = nx ? `${nx.at - p} more to ${nx.name}` : 'Fully restored';
    chip.setAttribute('aria-label', `Your reef: ${cur.name}. ${nx ? `${nx.at - p} more to ${nx.name}.` : 'Fully restored.'} Tap to see what grows it.`);
  },
  renderDecos() {
    const host = $('#decos'); host.innerHTML = '';
    const d = this.data().d;
    for (const dec of DECOR) {
      const pos = d[dec.id];
      if (!pos || !dec.ok()) continue;
      const b = el('div', 'deco'); b.dataset.id = dec.id;
      b.style.left = (pos[0] * 100) + '%'; b.style.top = (pos[1] * 100) + '%';
      b.style.width = (dec.w * 100) + '%';
      b.setAttribute('aria-label', dec.name);
      b.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${dec.svg}</svg>`;
      host.appendChild(b);
    }
  },
  renderTray() {
    const tray = $('#tray'); tray.innerHTML = '';
    const d = this.data().d;
    const n = DECOR.filter(x => x.ok()).length;
    tray.appendChild(el('span', 'tray-count', `${n} of ${DECOR.length}`));
    for (const dec of DECOR) {
      const ok = dec.ok(), on = !!d[dec.id];
      const b = el('button', 'item' + (on ? ' on' : '') + (ok ? '' : ' locked'));
      b.setAttribute('aria-label', ok ? `${dec.name}, ${on ? 'in the pool. Tap to take it out' : 'tap to add'}` : `${dec.name}, locked: ${dec.need}`);
      b.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${ok ? dec.svg : cutShape('M30 46h40v36H30z', '#d9eee5') + cutPath('M38 46V34a12 12 0 0 1 24 0v12', '#d9eee5', 4)}</svg>`;
      b.appendChild(el('span', null, ok ? dec.name : dec.need));
      b.addEventListener('click', () => {
        if (!ok) { Sound.deny(); toast(dec.name, dec.need); return; }
        if (on) delete d[dec.id];
        else d[dec.id] = [0.15 + Math.random() * 0.7, 0.62 + Math.random() * 0.24];
        Save.save(); Sound.ui(); this.renderDecos(); this.renderTray();
      });
      tray.appendChild(b);
    }
  },
  drag(node, e) {
    e.preventDefault();
    const r = this.box.getBoundingClientRect(), id = node.dataset.id;
    try { node.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
    node.classList.add('lifted');
    const move = ev => {
      const x = Math.max(0.05, Math.min(0.95, (ev.clientX - r.left) / r.width)), y = Math.max(0.12, Math.min(0.95, (ev.clientY - r.top) / r.height));
      node.style.left = (x * 100) + '%'; node.style.top = (y * 100) + '%';
      this.data().d[id] = [+x.toFixed(3), +y.toFixed(3)];
    };
    const up = () => { node.classList.remove('lifted'); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); Save.save(); Haptic.tap(6); };
    node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  },

  /* the reef that grows back: placed the same way every time, so it never jumps around between visits */
  buildReef(st) {
    let s = 4242; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const R = { grass: [], coral: [], fans: [], anem: [], heart: st >= 7, st };
    const grassN = st >= 2 ? 18 : st >= 1 ? 7 : 0;
    for (let i = 0; i < 18; i++) { const g = { x: 0.04 + rnd() * 0.92, h: 0.08 + rnd() * 0.12, ph: rnd() * 6.28, w: 0.008 + rnd() * 0.006, stage: i < 7 ? 1 : 2, col: ['#3f9a63', '#2f8a57', '#5bb37a'][i % 3] }; if (i < grassN) R.grass.push(g); }
    const corals = [[0.3, 'branch', '#ff7e8e', 3], [0.66, 'brain', '#b7a6e8', 3], [0.12, 'tube', '#ffb35c', 3], [0.86, 'branch', '#ffcf33', 4], [0.48, 'brain', '#ff9cc0', 4], [0.56, 'tube', '#7ed0e8', 6], [0.22, 'brain', '#f0c06a', 6], [0.76, 'tube', '#ff8c6a', 6], [0.4, 'branch', '#c9b8ff', 6]];
    for (const [x, kind, col, at] of corals) if (st >= at) R.coral.push({ x, kind, col, s: 0.8 + rnd() * 0.4, stage: at, seed: rnd() });
    if (st >= 5) R.fans.push({ x: 0.08, col: '#d68cff', s: 1, stage: 5 }, { x: 0.93, col: '#ff7eb0', s: 0.85, stage: 5 });
    if (st >= 6) R.anem.push({ x: 0.36, col: '#43dd7a', s: 1, stage: 6 }, { x: 0.7, col: '#ff9cf0', s: 0.9, stage: 6 });
    return R;
  },
  // how far along an element is in its grow-in, 0 to 1 (everything older than the new stage is fully grown)
  grown(stage, k, now) {
    const G = this.growing;
    if (!G || stage <= G.from) return 1;
    const p = (now - G.t0 - k * 140) / 1400;
    return Math.max(0, Math.min(1, p));
  },
  drawReef(now, W, H, t, still) {
    const ctx = this.bctx, R = this.reef, floor = H * 0.8, ink = '#173033';
    if (!R) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // sea grass: blades that sway
    R.grass.forEach((g, i) => {
      const k = this.grown(g.stage, i % 6, now); if (k <= 0) return;
      const h = g.h * H * k, sway = still ? 0 : Math.sin(t * 1.3 + g.ph) * W * 0.02, x = g.x * W;
      for (const [w, col] of [[g.w * W + 4, ink], [g.w * W, g.col]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, floor + 6); ctx.quadraticCurveTo(x + sway * 0.4, floor - h * 0.5, x + sway, floor - h); ctx.stroke(); }
    });
    // sea fans: a lattice of paper
    R.fans.forEach((f, i) => {
      const k = this.grown(f.stage, i, now); if (k <= 0) return;
      const x = f.x * W, s = Math.min(W, H) * 0.2 * f.s * k, sway = still ? 0 : Math.sin(t * 0.8 + i) * 0.05;
      ctx.save(); ctx.translate(x, floor + 4); ctx.rotate(sway);
      ctx.fillStyle = f.col; ctx.strokeStyle = ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-s * 0.9, -s * 0.4, -s * 0.7, -s * 1.3, 0, -s * 1.2); ctx.bezierCurveTo(s * 0.7, -s * 1.3, s * 0.9, -s * 0.4, 0, 0); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(23,48,51,0.45)'; ctx.lineWidth = 1.5;
      for (let a = -3; a <= 3; a++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(a * s * 0.16, -s * 1.1); ctx.stroke(); }
      ctx.restore();
    });
    // corals
    R.coral.forEach((c, i) => {
      const k = this.grown(c.stage, i, now); if (k <= 0) return;
      const x = c.x * W, s = Math.min(W, H) * 0.12 * c.s * (0.2 + 0.8 * k);
      ctx.save(); ctx.translate(x, floor + 6);
      if (c.kind === 'branch') {
        const arm = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.9); ctx.moveTo(0, -s * 0.45); ctx.quadraticCurveTo(-s * 0.5, -s * 0.6, -s * 0.55, -s * 1.1); ctx.moveTo(0, -s * 0.6); ctx.quadraticCurveTo(s * 0.5, -s * 0.7, s * 0.6, -s * 1.25); ctx.moveTo(0, -s * 0.9); ctx.lineTo(-s * 0.12, -s * 1.35); ctx.stroke(); };
        arm(s * 0.22 + 6, ink); arm(s * 0.22, c.col);
      } else if (c.kind === 'brain') {
        ctx.fillStyle = c.col; ctx.strokeStyle = ink; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, -s * 0.42, s * 0.75, s * 0.5, 0, Math.PI, 0); ctx.lineTo(s * 0.75, 0); ctx.lineTo(-s * 0.75, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(23,48,51,0.45)'; ctx.lineWidth = 2;
        for (let j = 0; j < 3; j++) { ctx.beginPath(); for (let q = 0; q <= 12; q++) { const px = -s * 0.6 + q * s * 0.1, py = -s * (0.2 + j * 0.22) + Math.sin(q * 1.4 + j + c.seed * 6) * s * 0.06; if (q) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke(); }
      } else {
        for (const [dx, h] of [[-0.32, 0.8], [0, 1.15], [0.32, 0.95]]) {
          ctx.fillStyle = c.col; ctx.strokeStyle = ink; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.rect(dx * s - s * 0.13, -h * s, s * 0.26, h * s); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(23,48,51,0.5)'; ctx.beginPath(); ctx.ellipse(dx * s, -h * s, s * 0.13, s * 0.06, 0, 0, 6.28); ctx.fill(); ctx.stroke();
        }
      }
      ctx.restore();
    });
    // giant anemones: a crown of swaying tentacles
    R.anem.forEach((a, i) => {
      const k = this.grown(a.stage, i, now); if (k <= 0) return;
      const x = a.x * W, s = Math.min(W, H) * 0.11 * a.s * k;
      for (let j = 0; j < 9; j++) {
        const an = -Math.PI * 0.9 + j * Math.PI * 0.8 / 8, sw = still ? 0 : Math.sin(t * 1.6 + j + i) * s * 0.18;
        const tx = x + Math.cos(an) * s * 1.1 + sw, ty = floor - s * 0.3 + Math.sin(an) * s * 1.2;
        for (const [w, col] of [[s * 0.2 + 5, ink], [s * 0.2, a.col]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, floor - s * 0.2); ctx.quadraticCurveTo((x + tx) / 2 + sw, (floor + ty) / 2 - s * 0.3, tx, ty); ctx.stroke(); }
      }
      ctx.fillStyle = a.col; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, floor - s * 0.1, s * 0.6, s * 0.35, 0, 0, 6.28); ctx.fill(); ctx.stroke();
    });
    // the Reefheart: a crystal heart that beats
    if (R.heart) {
      const k = this.grown(7, 0, now); if (k > 0) {
        const beat = still ? 0 : Math.max(0, Math.sin(t * 2.4)) ** 6 * 0.08, s = Math.min(W, H) * 0.09 * k * (1 + beat), x = W * 0.5, y = floor - s * 0.9;
        const g = ctx.createRadialGradient(x, y, 0, x, y, s * 2.6); g.addColorStop(0, 'rgba(200,255,244,0.7)'); g.addColorStop(1, 'rgba(200,255,244,0)');
        ctx.fillStyle = g; ctx.fillRect(x - s * 3, y - s * 3, s * 6, s * 6);
        ctx.save(); ctx.translate(x, y);
        ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.bezierCurveTo(-s * 1.3, 0, -s * 0.7, -s * 1.1, 0, -s * 0.45); ctx.bezierCurveTo(s * 0.7, -s * 1.1, s * 1.3, 0, 0, s * 0.9); ctx.closePath();
        ctx.fillStyle = '#6effe0'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = ink; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(-s * 0.35, -s * 0.35, s * 0.18, s * 0.1, -0.6, 0, 6.28); ctx.fill();
        ctx.restore();
      }
    }
  },
  draw(now) {
    const cv = this.cv;
    if (!cv) return;
    const r = this.box.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [cv, this.bk]) if (c.width !== Math.round(r.width * dpr) || c.height !== Math.round(r.height * dpr)) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); }
    const ctx = this.ctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height);
    this.bctx.setTransform(dpr, 0, 0, dpr, 0, 0); this.bctx.clearRect(0, 0, r.width, r.height);
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016; this.last = now;
    const t = now / 1000, size = this.size(r), still = Save.data.settings.reduced, W = r.width, H = r.height, night = this.box.classList.contains('night');
    const st = this.reef ? this.reef.st : 0;
    this.drawReef(now, W, H, t, still);
    // plankton glows at night once the reef is glowing
    if (st >= 5) {
      if (!this.plankton.length) for (let i = 0; i < 30; i++) this.plankton.push({ x: Math.random(), y: 0.1 + Math.random() * 0.6, ph: Math.random() * 6.28 });
      for (const p of this.plankton) {
        const a = (night ? 0.55 : 0.18) * (still ? 0.7 : (Math.sin(t * 1.2 + p.ph) + 1) / 2);
        const x = (p.x + (still ? 0 : Math.sin(t * 0.2 + p.ph) * 0.01)) * W, y = p.y * H;
        ctx.fillStyle = `rgba(160,255,236,${a})`; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.28); ctx.fill();
        ctx.fillStyle = `rgba(160,255,236,${a * 0.25})`; ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.28); ctx.fill();
      }
    }
    // a few paper bubbles rise through the water
    if (!this.bubbles) this.bubbles = Array.from({ length: 9 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 3 + Math.random() * 6, sp: 0.03 + Math.random() * 0.04, ph: i }));
    for (const bb of this.bubbles) {
      if (!still) { bb.y -= bb.sp * dt; if (bb.y < -0.05) { bb.y = 0.75; bb.x = Math.random(); } }
      const bx = (bb.x + Math.sin(t * 1.3 + bb.ph) * 0.01) * W, by = bb.y * H;
      ctx.beginPath(); ctx.arc(bx, by, bb.r, 0, 6.28); ctx.fillStyle = 'rgba(238,248,242,0.55)'; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(23,48,51,0.5)'; ctx.stroke();
    }
    // a school of little paper fish, once the reef is living
    if (st >= 4) this.drawFish(ctx, W, H, t, dt, still, this.grown(4, 0, now));
    // snacks sink slowly
    for (const f of this.food.slice()) {
      if (!still) f.y = Math.min(0.8, f.y + dt * 0.05);
      if (now - f.t0 > 9000) { this.food.splice(this.food.indexOf(f), 1); continue; }
      ctx.fillStyle = '#f0c06a'; ctx.strokeStyle = '#173033'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.x * W, f.y * H, 4.5, 0, 6.28); ctx.fill(); ctx.stroke();
    }
    // friends: each one moves the way it is
    const others = c => this.creatures.filter(o => o !== c);
    for (const c of this.creatures) {
      if (!still) this.think(c, others(c), dt, now, night);
      const hk = (now - c.hop) / 650;
      let y = c.y * H + (still ? 0 : Math.sin(t * 1.4 + c.ph) * size * (c.act === 'walk' || c.act === 'wave' || c.act === 'host' ? 0.015 : 0.06));
      if (hk >= 0 && hk < 1) y -= Math.sin(hk * Math.PI) * size * 0.6;
      const x = c.x * W;
      const asleep = c.act === 'night' && !night && !(hk >= 0 && hk < 1);
      const blink = asleep ? 1 : ((t + c.seed * 0.77) % 4.6) < 0.14 ? 1 : 0;
      let sc = c.crown ? 1.15 : 1, rot = still ? 0 : Math.sin(t * 1.1 + c.ph) * 0.06, sx = 1, sy = 1;
      const pk = (now - c.puff) / 900;
      if (pk >= 0 && pk < 1) sc *= 1 + Math.sin(pk * Math.PI) * 0.22;
      const wk = (now - c.wave) / 1000;
      if (wk >= 0 && wk < 1 && !still) rot += Math.sin(wk * 18) * 0.25 * (1 - wk);
      const tk = (now - c.trick) / 900;
      if (tk >= 0 && tk < 1) rot += (still ? 0 : ease.inOut(tk) * 6.283);
      if (c.act === 'walk' && !still) { sx = 1 + Math.sin(t * 9 + c.ph) * 0.03; }
      // a glowing look (and Lumo at night) lights the water around it
      const look = c.key ? Life.look(c.key) : null;
      if ((c.act === 'night' && night) || (look === 'glow' && night)) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, size * 1.1); g.addColorStop(0, 'rgba(255,240,170,0.45)'); g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g; ctx.fillRect(x - size * 1.2, y - size * 1.2, size * 2.4, size * 2.4);
      }
      const mood = hk >= 0 && hk < 1 ? 'happy' : pk >= 0 && pk < 1 ? 'wow' : 'idle';
      Art.creature(ctx, x, y, size, { spec: c.spec }, { t: t + c.seed, dpr, gx: c.act === 'walk' ? 0 : c.face * 1.6, gy: 0, blink, mood, rot, scale: sc, sx, sy, look });
      if (c.crown) { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); Art.crown(ctx, size * 0.4); ctx.restore(); }
      if (asleep && !still) { ctx.fillStyle = 'rgba(23,48,51,0.7)'; ctx.font = `900 ${size * 0.22}px Grandstander, system-ui, sans-serif`; const zk = (t * 0.5 + c.seed) % 1; ctx.globalAlpha = 1 - zk; ctx.fillText('z', x + size * 0.3 + zk * size * 0.2, y - size * 0.4 - zk * size * 0.4); ctx.globalAlpha = 1; }
      if (c.key && Life.level(c.key) >= 5) this.badge(ctx, x + size * 0.36, y - size * 0.34, size * 0.13);
      if (this.gift === c) this.giftBox(ctx, x, y - size * 0.75 + (still ? 0 : Math.sin(t * 3) * 3), size * 0.18);
      if (this.say && this.say.c === c) {
        // the bubble stays inside the pool; its tail still points at whoever is talking
        const bw = this.say.el.offsetWidth || 160, lx = Math.max(bw / 2 + 6, Math.min(W - bw / 2 - 6, x));
        this.say.el.style.left = lx + 'px'; this.say.el.style.top = Math.max(size * 0.9, y) + 'px';
        this.say.el.style.setProperty('--tail', Math.max(-bw / 2 + 18, Math.min(bw / 2 - 18, x - lx)) + 'px');
      }
    }
    // hearts drift up
    this.hearts = this.hearts.filter(h => now - h.t0 < 1400);
    for (const h of this.hearts) {
      const k = (now - h.t0) / 1400; if (k < 0) continue;
      this.badge(ctx, h.x * W, h.y * H - (still ? 0 : k * size * 0.8), size * 0.11, 1 - k);
    }
  },
  badge(ctx, x, y, s, a) {
    ctx.save(); ctx.globalAlpha = a == null ? 1 : a; ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.6, -s * 0.1, -s * 0.7, -s * 1.3, 0, -s * 0.5); ctx.bezierCurveTo(s * 0.7, -s * 1.3, s * 1.6, -s * 0.1, 0, s); ctx.closePath();
    ctx.fillStyle = '#ff4f7a'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#173033'; ctx.stroke();
    ctx.restore();
  },
  giftBox(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.lineWidth = 2.5; ctx.strokeStyle = '#173033';
    ctx.fillStyle = '#d63a46'; ctx.beginPath(); ctx.rect(-s, -s * 0.6, s * 2, s * 1.4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0c06a'; ctx.fillRect(-s * 0.2, -s * 0.6, s * 0.4, s * 1.4); ctx.strokeRect(-s * 0.2, -s * 0.6, s * 0.4, s * 1.4);
    ctx.beginPath(); ctx.ellipse(-s * 0.4, -s * 0.8, s * 0.4, s * 0.25, -0.5, 0, 6.28); ctx.ellipse(s * 0.4, -s * 0.8, s * 0.4, s * 0.25, 0.5, 0, 6.28); ctx.fill(); ctx.stroke();
    ctx.restore();
  },
  // where each friend wants to be next
  think(c, others, dt, now, night) {
    const near = (o, d) => Math.hypot(o.x - c.x, (o.y - c.y) * 0.8) < d;
    // a snack nearby wins over everything
    const snack = this.food.filter(f => Math.hypot(f.x - c.x, f.y - c.y) < 0.55).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
    if (snack && c.act !== 'walk') { c.tx = snack.x; c.ty = snack.y; if (Math.hypot(snack.x - c.x, snack.y - c.y) < 0.04) this.eat(c, snack); }
    else if (snack && c.act === 'walk' && snack.y > 0.74 && Math.abs(snack.x - c.x) < 0.04) this.eat(c, snack);
    else if (c.act === 'drift') { c.tx = c.x + Math.sin(now / 4000 + c.ph) * 0.1; c.ty = 0.3 + Math.sin(now / 5200 + c.ph) * 0.18; }
    else if (c.act === 'hold' && c.buddy && UI.cur === 'pool') { c.tx = c.buddy.x - 0.08 * c.buddy.face; c.ty = c.buddy.y + 0.02; }
    else if (c.act === 'hug') {
      const pal = others.filter(o => o.key).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (pal && now > c.hugT) {
        c.tx = pal.x + 0.05; c.ty = pal.y;
        if (near(pal, 0.07)) { this.heart(c, 1); pal.hop = now; c.hugT = now + 9000; c.tx = 0.1 + Math.random() * 0.8; c.ty = 0.2 + Math.random() * 0.4; }
      } else if (Math.hypot(c.tx - c.x, c.ty - c.y) < 0.02) { c.tx = 0.1 + Math.random() * 0.8; c.ty = 0.2 + Math.random() * 0.4; }
    } else if (c.act === 'wave' || c.act === 'host') {
      c.ty = 0.78; c.tx = c.home + Math.sin(now / 6000 + c.ph) * 0.03;
      if (others.some(o => near(o, 0.18)) && now - c.wave > 2600) { c.wave = now; if (c.act === 'host') c.hop = now; }
    } else if (c.act === 'walk') {
      c.ty = 0.82;
      if (Math.abs(c.tx - c.x) < 0.02) c.tx = 0.1 + Math.random() * 0.8;
    } else if (c.act === 'night') {
      if (!night) { c.ty = 0.76; if (Math.abs(c.tx - c.x) < 0.02) c.tx = c.home; }
      else if (Math.hypot(c.tx - c.x, c.ty - c.y) < 0.02) { c.tx = 0.1 + Math.random() * 0.8; c.ty = 0.12 + Math.random() * 0.3; }
    } else if (Math.hypot(c.tx - c.x, c.ty - c.y) < 0.02) {
      // everyone else wanders, and now and then pops in on Coro
      const coro = others.find(o => o.act === 'host');
      if (coro && Math.random() < 0.25) { c.tx = coro.x + (Math.random() < 0.5 ? -0.1 : 0.1); c.ty = 0.66; }
      else { c.tx = 0.08 + Math.random() * 0.84; c.ty = 0.14 + Math.random() * 0.52; }
    }
    if (c.act === 'puff' && now - c.puff > 4000 && others.some(o => near(o, 0.11))) c.puff = now;
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
    const sp = c.sp * (snack ? 2.2 : 1) * (c.act === 'night' && !night ? 0.4 : 1);
    if (d > 0.005) { const step = Math.min(d, sp * dt); c.x += dx / d * step; c.y += dy / d * step; if (Math.abs(dx) > 0.01 && c.act !== 'walk') c.face = dx > 0 ? 1 : -1; }
  },
  drawFish(ctx, W, H, t, dt, still, k) {
    if (!this.fish.length) for (let i = 0; i < 7; i++) this.fish.push({ dx: (i % 3) * 0.035 - (i > 3 ? 0.02 : 0), dy: Math.floor(i / 3) * 0.04 + (i % 2) * 0.012, col: ['#ffcf33', '#ff8c3a', '#5ff6ff'][i % 3] });
    const cx = 0.5 + Math.sin(t * 0.12) * 0.38, cy = 0.3 + Math.sin(t * 0.21) * 0.1, dir = Math.cos(t * 0.12) >= 0 ? 1 : -1;
    ctx.save(); ctx.globalAlpha = k;
    for (const f of this.fish) {
      const x = (cx + f.dx * dir) * W + (still ? 0 : Math.sin(t * 3 + f.dy * 40) * 2), y = (cy + f.dy) * H, s = Math.min(W, H) * 0.022;
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.fillStyle = f.col; ctx.strokeStyle = '#173033'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, s * 1.4, s * 0.8, 0, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 1.2, 0); ctx.lineTo(-s * 2.2, -s * 0.8); ctx.lineTo(-s * 2.2, s * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#173033'; ctx.beginPath(); ctx.arc(s * 0.7, -s * 0.15, s * 0.18, 0, 6.28); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  },
};
// on a results card: how far this game took the reef back home, and whether it grew
function reefRow(card, before) {
  const p = Life.points(), st = Life.stage(p), grew = st > Life.stage(before), nx = REEF_STAGES[st + 1];
  if (p <= before && !grew) return;
  const row = el('div', 'reef-row' + (grew ? ' grew' : ''));
  row.append(el('b', null, grew ? `Your reef grew: ${REEF_STAGES[st].name}` : `Your reef: ${REEF_STAGES[st].name}`), el('span', null, grew ? 'Go and see what came back in your tide pool.' : nx ? `${nx.at - p} more to ${nx.name}` : 'Fully restored'));
  card.appendChild(row);
}
function decoIcon(d, size) { const s = el('span', 'm-ico'); s.innerHTML = `<svg viewBox="0 0 100 100">${d.svg}</svg>`; s.style.width = s.style.height = (size || 34) + 'px'; return s; }

/* ---------------- a friend's own page ---------------- */
function hearts(lv) { const s = el('span', 'hearts'); s.setAttribute('aria-label', `${lv} of 5 hearts`); for (let i = 1; i <= 5; i++) s.appendChild(el('i', i <= lv ? 'on' : '')); return s; }
function friendCard(key) {
  const b = C.CAST.find(x => x.key === key), P = PERSONA[key];
  if (!b || !P) return;
  Modal.open(card => {
    const lv = Life.level(key), pts = Life.bond(key), nx = BOND_AT[lv + 1];
    const pc = Art.portrait(b, 132, { mood: 'happy', look: Life.look(key) }); pc.style.display = 'block'; pc.style.margin = '0 auto';
    card.append(pc, el('h2', null, b.name), el('p', 'fc-kind', b.kind));
    card.appendChild(el('p', 'fc-trait', P.trait));
    const bond = el('div', 'fc-bond');
    bond.appendChild(hearts(lv));
    const bar = el('div', 'restore'), fill = el('i'); fill.style.width = (nx ? Math.round((pts - BOND_AT[lv]) / (nx - BOND_AT[lv]) * 100) : 100) + '%'; bar.appendChild(fill);
    bond.appendChild(bar);
    bond.appendChild(el('small', null, nx ? `Next: ${BOND_PERK[lv + 1].toLowerCase()} (${nx - pts} more)` : 'Best friends, forever'));
    card.appendChild(bond);
    card.appendChild(el('p', 'fc-how', `Link ${b.name} in any mode, say hello each day and drop the odd snack to grow closer.`));
    // the looks found for this friend
    card.appendChild(el('h3', 'sub', 'Looks'));
    const row = el('div', 'fc-looks');
    const cur = Life.look(key) || 'classic';
    [{ key: 'classic', name: 'Classic' }].concat(VARIANTS).forEach(V => {
      const got = V.key === 'classic' || Life.hasRare(key, V.key);
      const bt = el('button', 'fc-look' + (cur === V.key ? ' on' : '') + (got ? '' : ' locked'));
      bt.appendChild(got ? Art.portrait(b, 52, { look: V.key === 'classic' ? null : V.key }) : Art.silhouette(48));
      bt.appendChild(el('span', null, got ? V.name : '???'));
      bt.setAttribute('aria-label', got ? `${V.name} look${cur === V.key ? ', wearing it' : ''}` : 'Not found yet: a rare look found by chance on the board');
      bt.addEventListener('click', () => {
        if (!got) { Sound.deny(); toast('Not found yet', `Rare ${b.name}s turn up now and then on the board. Clear one to bring it home.`); return; }
        Save.data.looks[key] = V.key === 'classic' ? '' : V.key; Save.save(); Sound.ui(); Modal.close(); friendCard(key);
      });
      row.appendChild(bt);
    });
    card.appendChild(row);
    card.appendChild(el('p', 'small-note', `Likes: ${P.likes.replace(/\.$/, '')}. ${b.lore}`));
    const acts = el('div', 'acts'); acts.appendChild(btn('Close', 'btn-glass', () => Modal.close())); card.appendChild(acts);
  });
}
function friendsModal() {
  Modal.open(card => {
    card.append(el('h2', null, 'Friends'), el('p', null, 'Everyone who lives in your tide pool.'));
    const grid = el('div', 'cards');
    C.CAST.forEach(b => {
      const seen = Save.data.seen.includes(b.key);
      const c = el('button', 'card' + (seen ? '' : ' locked'));
      c.append(seen ? Art.portrait(b, 64, { look: Life.look(b.key) }) : Art.silhouette(64), el('b', null, seen ? b.name : '???'));
      if (seen) { c.appendChild(hearts(Life.level(b.key))); c.addEventListener('click', () => { Sound.ui(); Modal.close(); friendCard(b.key); }); }
      grid.appendChild(c);
    });
    card.appendChild(grid);
    const acts = el('div', 'acts'); acts.appendChild(btn('Close', 'btn-glass', () => Modal.close())); card.appendChild(acts);
  });
}
function reefModal() {
  Modal.open(card => {
    const p = Life.points(), st = Life.stage(p);
    card.append(el('p', null, 'Your reef'), el('h2', null, REEF_STAGES[st].name));
    card.appendChild(el('p', null, 'Everything you do out there grows the reef back in here: stars, restored worlds, masteries, rare finds, friendships and each day’s three little tides.'));
    const list = el('div', 'reef-stages');
    REEF_STAGES.forEach((s, i) => {
      if (!i) return;
      const row = el('div', 'rs' + (i <= st ? ' got' : '') + (i === st + 1 ? ' next' : ''));
      row.append(el('b', null, s.name), el('span', null, i <= st ? s.grew : i === st + 1 ? `${s.at - p} more to grow` : '?'));
      list.appendChild(row);
    });
    card.appendChild(list);
    const acts = el('div', 'acts'); acts.appendChild(btn('Close', 'btn-glass', () => Modal.close())); card.appendChild(acts);
  });
}
