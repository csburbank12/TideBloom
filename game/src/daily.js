/* ============================================================
   REEFTURN DAILY — three reasons to drop in each day:
   Little Tides (three small goals a day that grow friendships and
   the reef), spare shells (a streak saver for the Daily One Move)
   and, in the phone apps only, an opt-in reminder when the day's
   board is waiting. Nothing here ever locks play or takes anything
   away. Loaded before ui.js; reads Save, Life and the UI at run time.
   ============================================================ */

/* ---------------- Little Tides: three small goals a day ---------------- */
// one from each row every day, picked by the date, so they're the same on all of a player's devices.
// kind: what counts toward it. n: how many. text(n, friend): the goal in words.
const QUEST_POOL = {
  play: [
    { id: 'link', n: 30, text: (n, f) => `Link ${n} ${f.name}s`, friend: true },
    { id: 'link', n: 45, text: (n, f) => `Link ${n} ${f.name}s`, friend: true },
    { id: 'long', n: 2, text: n => `Link 6 or more in one swipe, ${n} times` },
    { id: 'clear', n: 150, text: n => `Clear ${n} Bloomlings` },
    { id: 'moves', n: 25, text: n => `Make ${n} swipes` },
  ],
  skill: [
    { id: 'chain', n: 2, text: n => `Set off a ×3 chain reaction, ${n} times` },
    { id: 'chain4', n: 1, text: () => 'Set off a ×4 chain reaction' },
    { id: 'make', n: 4, text: n => `Make ${n} specials` },
    { id: 'fire', n: 5, text: n => `Fire ${n} specials` },
    { id: 'loop', n: 1, text: () => 'Close a loop for a Whirlpool' },
  ],
  home: [
    { id: 'omd', n: 1, text: () => 'Play today’s Daily One Move' },
    { id: 'tide', n: 1, text: () => 'Finish today’s Daily Tide' },
    { id: 'hello', n: 2, text: n => `Say hello to ${n} friends in your tide pool` },
    { id: 'snack', n: 2, text: n => `Feed ${n} snacks to your friends` },
    { id: 'omd', n: 1, text: () => 'Play today’s Daily One Move' },
  ],
};
const QUEST_BOND = 15, QUEST_ALL_BOND = 40, TIDE_POINTS_MAX = 40;
const Quests = {
  // today's three goals and friend, made the first time they're asked for each day
  today() {
    const k = C.localDateKey(), Q = Save.data.quests;
    if (Q && Q.d === k && Array.isArray(Q.g) && Q.g.length === 3) return Q;
    const rng = new Tide.RNG(Tide.hashString('reefturn-tides-' + k));
    const met = C.CAST.filter(b => Save.data.seen.includes(b.key));
    const friend = (met.length ? met : C.CAST.slice(0, 1))[rng.int(Math.max(1, met.length))];
    const g = ['play', 'skill', 'home'].map(row => {
      const list = QUEST_POOL[row], q = list[rng.int(list.length)];
      return { row, i: list.indexOf(q), have: 0 };
    });
    return (Save.data.quests = { d: k, f: friend.key, g, all: 0 });
  },
  def(g) { return QUEST_POOL[g.row][g.i]; },
  friend(Q) { return C.CAST.find(b => b.key === Q.f) || C.CAST[0]; },
  text(g, Q) { const q = this.def(g); return q.text(q.n, this.friend(Q)); },
  done(g) { return g.have >= this.def(g).n; },
  count() { const Q = this.today(); return Q.g.filter(g => this.done(g)).length; },
  // something happened: kind is a goal id, by is how much
  bump(kind, by) {
    if (!Save.data.tutorial || !(by > 0)) return;
    const Q = this.today();
    let changed = false;
    for (const g of Q.g) {
      const q = this.def(g);
      if (q.id !== kind || g.have >= q.n) continue;
      g.have = Math.min(q.n, g.have + by); changed = true;
      if (g.have >= q.n) this.finish(g, Q);
    }
    if (changed) { Save.save(); this.paint(); }
  },
  finish(g, Q) {
    const f = this.friend(Q), n = Q.g.filter(x => this.done(x)).length;
    Life.addBond(f.key, QUEST_BOND, true);
    Telemetry.track('tide_goal', { id: this.def(g).id, n });
    if (n < 3) { Sound.goal(n); toast(`Little tide ${n} of 3`, this.text(g, Q) + `. ${f.name} is pleased.`, Art.portrait(f, 40, { mood: 'happy', look: Life.look(f.key) })); return; }
    // all three: the reef grows a little, and today's friend is delighted
    Q.all = 1;
    const L = Save.data.life;
    L.tides = (L.tides || 0) + 1;
    Life.addBond(f.key, QUEST_ALL_BOND, true);
    toast('All three little tides!', `Your reef grew a little, and ${f.name} is delighted.`, Art.portrait(f, 40, { mood: 'happy', look: Life.look(f.key) }));
    Sound.goal(3); Haptic.tap([20, 40, 60]);
    Speak.say('All three little tides done. Your reef grew a little.');
    Telemetry.track('tide_all', { days: L.tides });
    if (typeof Pool !== 'undefined') Pool.checkNew();
  },
  // a move in any mode
  fromMove(res) {
    let cleared = 0, mine = 0;
    const fk = this.today().f;
    for (const st of res.steps || []) if (st.t === 'clear') for (const x of st.cleared) if (x.k === 'c' && x.col >= 0) { cleared++; if (C.BLOOMLINGS[x.col] && C.BLOOMLINGS[x.col].key === fk) mine++; }
    this.bump('moves', 1); this.bump('clear', cleared); this.bump('link', mine);
    if (res.n >= 6) this.bump('long', 1);
    if (res.cascades + 1 >= 3) this.bump('chain', 1);
    if (res.cascades + 1 >= 4) this.bump('chain4', 1);
    this.bump('make', (res.created || []).length); this.bump('fire', (res.triggered || []).length);
    if (res.loop) this.bump('loop', 1);
  },
  // the chip on the title screen
  paint() {
    const chip = document.getElementById('btn-tides');
    if (!chip) return;
    const show = !!Save.data.tutorial;
    chip.classList.toggle('hidden', !show);
    if (!show) return;
    const n = this.count();
    chip.querySelector('b').textContent = `${n}/3`;
    chip.classList.toggle('done', n === 3);
    chip.setAttribute('aria-label', `Today’s little tides: ${n} of 3 done`);
  },
  modal() {
    Modal.open(card => {
      const Q = this.today(), f = this.friend(Q), n = this.count();
      const pc = Art.portrait(f, 84, { mood: n === 3 ? 'happy' : 'idle', look: Life.look(f.key) }); pc.style.display = 'block'; pc.style.margin = '0 auto';
      card.append(pc, el('h2', null, 'Today’s little tides'));
      card.appendChild(el('p', null, n === 3 ? `All done. ${f.name} is delighted, and your reef grew a little. Three new ones arrive at midnight.` : `Three small things to do today. Each one brings you closer to ${f.name}; all three grow your reef a little.`));
      const list = el('div', 'tides');
      Q.g.forEach(g => {
        const q = this.def(g), ok = this.done(g), row = el('div', 'tide-row' + (ok ? ' got' : ''));
        const tx = el('div'); tx.appendChild(el('b', null, this.text(g, Q)));
        const bar = el('div', 'restore'), fill = el('i'); fill.style.width = Math.round(g.have / q.n * 100) + '%'; bar.appendChild(fill); tx.appendChild(bar);
        row.append(tx, el('span', 'tide-n', ok ? '✓' : `${g.have}/${q.n}`));
        row.setAttribute('aria-label', `${this.text(g, Q)}: ${ok ? 'done' : `${g.have} of ${q.n}`}`);
        list.appendChild(row);
      });
      card.appendChild(list);
      card.appendChild(el('p', 'small-note', 'They count in every mode. Missing a day costs you nothing.'));
      const acts = el('div', 'acts'); acts.appendChild(btn('Close', 'btn-glass', () => Modal.close())); card.appendChild(acts);
    });
  },
};

/* ---------------- spare shells: a streak saver for the Daily One Move ---------------- */
// every seventh day of a streak earns a shell (two at most). A shell covers one missed day, on its own,
// the next time the game is opened. Covered days are kept in Save.data.omdSaved.
const SHELL_EVERY = 7, SHELL_MAX = 2;
const Shells = {
  have() { return Math.max(0, Math.min(SHELL_MAX, +Save.data.shells || 0)); },
  covered(k) { return !!(Save.data.omdSaved || {})[k]; },
  // after an official Daily One Move: does this day of the streak earn a shell?
  earn(streak) {
    if (!(streak > 0) || streak % SHELL_EVERY || this.have() >= SHELL_MAX) return false;
    Save.data.shells = this.have() + 1; Save.save();
    setTimeout(() => Sound.shell(), 1500);
    setTimeout(() => toast('You earned a spare shell', `${streak} days in a row. A shell covers a day you miss, so your streak carries on.`, shellIcon(36)), 1500);
    Telemetry.track('shell_earned', { streak });
    return true;
  },
  // when the game opens: if days were missed since the streak's last day and there are shells to cover them, cover them
  mend() {
    if (!Save.data.tutorial) return 0;
    const today = C.localDateKey(), counts = k => Save.omdToday(k) || this.covered(k);
    if (counts(today)) return 0;
    const d = parseDay(today), missed = [];
    for (let i = 0; i < SHELL_MAX + 1; i++) {
      d.setDate(d.getDate() - 1);
      const k = C.localDateKey(d);
      if (counts(k)) break;
      missed.push(k);
    }
    if (!missed.length || missed.length > this.have()) return 0;
    // only worth a shell if there was a streak to save (two days or more before the gap)
    let run = 0;
    while (counts(C.localDateKey(d))) { run++; d.setDate(d.getDate() - 1); }
    if (run < 2) return 0;
    Save.data.omdSaved = Save.data.omdSaved || {};
    missed.forEach(k => { Save.data.omdSaved[k] = 1; });
    Save.data.shells = this.have() - missed.length; Save.save();
    setTimeout(() => Sound.shell(), 900);
    setTimeout(() => toast('A spare shell saved your streak', `${run + missed.length} days and counting. Play today’s One Move to keep it going.`, shellIcon(36)), 900);
    Telemetry.track('shell_used', { n: missed.length, streak: run });
    return missed.length;
  },
};
function shellIcon(size) {
  const s = el('span', 'm-ico'); s.style.width = s.style.height = (size || 36) + 'px';
  s.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 35L5 17C8 7 32 7 35 17z" fill="#ffd9bb" stroke="#173033" stroke-width="3" stroke-linejoin="round"/><path d="M20 34V11M20 34L12 12M20 34L28 12M20 34L7 17M20 34L33 17" stroke="#ad4706" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
  return s;
}

/* ---------------- the daily reminder (phone apps only, and only if the player turns it on) ---------------- */
// One notification a day at REMIND_HOUR on days the Daily One Move hasn't been played yet, set a week ahead and
// re-set every time the game opens or the day's board is played. Nothing leaves the device.
const REMIND_HOUR = 18, REMIND_DAYS = 7, REMIND_ID0 = 9100;
const Remind = {
  get api() { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.LocalNotifications || null; },
  get available() { return !!this.api; },
  get on() { return !!Save.data.settings.remind; },
  // turns it on (asking the phone for permission the first time) or off; resolves to whether it is now on
  async set(on) {
    const api = this.api;
    if (!api) return false;
    if (on) {
      let ok = false;
      try { let p = await api.checkPermissions(); if (p.display !== 'granted') p = await api.requestPermissions(); ok = p.display === 'granted'; } catch (e) { ok = false; }
      if (!ok) { Save.data.settings.remind = false; Save.save(); toast('Reminders are off', 'Notifications for Reefturn are switched off in your phone’s settings.'); return false; }
    }
    Save.data.settings.remind = !!on; Save.save();
    Telemetry.track('remind', { on: !!on });
    await this.plan();
    return !!on;
  },
  // what to say on a given day: the streak, if tomorrow continues one
  message(i, streak) {
    const played = Save.omdToday(C.localDateKey());
    if (streak >= 2 && ((i === 0 && !played) || (i === 1 && played))) return { title: `Day ${streak + 1} of your streak`, body: 'Today’s One Move board is waiting. One swipe keeps it going.' };
    const lines = ['A new One Move board is waiting. One swipe, same board for everyone.', 'Your Bloomlings are wondering where you are. Today’s board is ready.', 'One board, one swipe. Can you find today’s best tide?'];
    return { title: 'Today’s One Move is ready', body: lines[i % lines.length] };
  },
  // clears what was set and, if reminders are on, sets the next week's
  async plan() {
    const api = this.api;
    if (!api) return;
    try {
      const ids = []; for (let i = 0; i < REMIND_DAYS + 1; i++) ids.push({ id: REMIND_ID0 + i });
      await api.cancel({ notifications: ids });
      if (!this.on) return;
      const now = new Date(), list = [], streak = Save.omdStreak();
      for (let i = 0; i <= REMIND_DAYS; i++) {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMIND_HOUR, 0, 0);
        if (at <= now || (i === 0 && Save.omdToday(C.localDateKey()))) continue;   // already past, or already played today
        const m = this.message(i, streak);
        list.push({ id: REMIND_ID0 + i, title: m.title, body: m.body, schedule: { at, allowWhileIdle: false }, isExactNotification: false, smallIcon: 'ic_stat_reefturn', iconColor: '#2a9f9a' });
      }
      if (list.length) await api.schedule({ notifications: list });
    } catch (e) { /* reminders are a nicety: never get in the way of the game */ }
  },
};
