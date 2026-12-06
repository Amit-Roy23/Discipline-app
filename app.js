/* =========================================================
   Discipline · 30 Days — app logic
   All data lives in localStorage on the device (works offline).
   ========================================================= */
(() => {
  'use strict';

  /* ---------------- helpers ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return ymd(d); };
  const diffDays = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const words = (s) => (String(s || '').trim().match(/\S+/g) || []).length;
  const fmtClock = (sec) => { sec = Math.max(0, Math.ceil(sec)); return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`; };
  const fmtTime = (ts) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const fmtDate = (k, opts = { weekday: 'long', month: 'long', day: 'numeric' }) => parseKey(k).toLocaleDateString([], opts);
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const hashStr = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lockSvg = '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const checkSvg = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  /* ---------------- static data ---------------- */
  const KEY = 'discipline30.v1';
  const TIMER_KEY = 'discipline30.timer';

  // [number, text, sub, emoji, category, tool]
  const DEFAULT_HABITS = [
    [1, 'Wake up at the same time daily', '', '⏰', 'morning'],
    [2, 'Make your bed every morning', '', '🛏️', 'morning'],
    [3, 'No phone for the first 30 minutes', '', '📵', 'morning'],
    [4, 'Drink water before coffee', '', '💧', 'morning'],
    [5, 'Do one small workout', 'even 10 mins', '💪', 'morning', 'timer:workout'],
    [6, 'Take a cold or quick shower', '', '🚿', 'morning'],
    [7, 'Write your top 3 priorities for the day', '', '📝', 'morning', 'priorities'],
    [8, 'Finish what you start', '', '✅', 'day'],
    [9, 'Avoid multitasking', 'a focus session counts', '🎯', 'day', 'timer:focus'],
    [10, 'Read 10 pages a day', '', '📖', 'day'],
    [11, 'No sugar or junk for one meal', '', '🥗', 'day'],
    [12, 'Clean one small area daily', '', '🧹', 'day'],
    [13, 'Limit screen time after 9 PM', '', '🌙', 'evening'],
    [14, 'Say "no" to one distraction', '', '🚫', 'day', 'shield'],
    [15, 'Practice gratitude every night', '', '🙏', 'evening', 'journal:jGrat'],
    [16, 'Plan tomorrow before bed', '', '🗓️', 'evening', 'journal:jPlan'],
    [17, 'Journal for 5 minutes', '', '✍️', 'evening', 'journal:jText'],
    [18, 'Try a mindfulness or breathing exercise', '', '🌬️', 'day', 'breathe'],
    [19, "Complete a task you've been avoiding", '', '🐸', 'day'],
    [20, 'Track your habits', '', '📊', 'evening', 'stats'],
    [21, 'Go on a short walk daily', '', '🚶', 'day', 'timer:walk'],
    [22, 'Eat without distractions', '', '🍽️', 'day'],
    [23, 'Practice patience in one situation', '', '⏳', 'day'],
    [24, 'Sleep at a consistent time', '', '😴', 'evening'],
    [25, 'Spend 10 minutes in silence', '', '🤫', 'day', 'timer:silence'],
    [26, 'Reflect on what you learned today', '', '💡', 'evening', 'journal:jLearn'],
    [27, 'Skip complaining for a day', '', '🤐', 'day'],
    [28, 'Reward yourself after a hard task', '', '🎁', 'day'],
    [29, 'Stretch or meditate before bed', '', '🧘', 'evening', 'breathe'],
    [30, 'Review your progress + plan next month', '', '📈', 'evening', 'stats'],
    [31, 'Drink 4 litres of water', '', '🚰', 'day', 'water'],
    [32, 'Daily devotion', 'prayer, worship or spiritual reading', '🕯️', 'morning', 'timer:devotion'],
  ];
  const WATER_GOAL = 4000; // ml
  const fmtL = (ml) => `${+(ml / 1000).toFixed(2)} L`;

  const CATS = [
    { id: 'morning', label: 'Morning', icon: '☀️' },
    { id: 'day', label: 'Daytime', icon: '🌤️' },
    { id: 'evening', label: 'Evening', icon: '🌙' },
  ];

  const TOOL_ICONS = { timer: '⏱️', priorities: '✏️', shield: '🛡️', journal: '📔', breathe: '🌬️', stats: '📊' };

  const MOODS = [['😫', 'Rough'], ['😕', 'Meh'], ['😐', 'Okay'], ['🙂', 'Good'], ['🤩', 'Great']];

  const ACCENTS = {
    violet: ['#9b8cf2', '#7cc4dc'],
    ocean: ['#7fa6ee', '#7ccfd6'],
    emerald: ['#7fbf9c', '#c2d38c'],
    sunset: ['#eea47c', '#e590ab'],
    rose: ['#d991ae', '#a996dc'],
  };

  const TITLES = ['Beginner', 'Apprentice', 'Committed', 'Consistent', 'Disciplined', 'Relentless', 'Unstoppable', 'Master', 'Legend'];

  const QUOTES = [
    ['Discipline isn’t about being perfect… it’s about showing up, every day.', 'The 30-day list'],
    ['Small steps, done daily, create big changes.', 'The 30-day list'],
    ['We are what we repeatedly do.', 'Will Durant'],
    ['Motivation gets you started. Habit keeps you going.', 'Jim Ryun'],
    ['You will never always be motivated. You have to learn to be disciplined.', 'Unknown'],
    ['The pain of discipline weighs ounces. The pain of regret weighs tons.', 'Jim Rohn (paraphrased)'],
    ['Do something today that your future self will thank you for.', 'Unknown'],
    ['Never miss twice. One slip is an accident; two is the start of a new habit.', 'Habit rule'],
    ['Win the morning, win the day.', 'Unknown'],
    ['Discipline is choosing between what you want now and what you want most.', 'Unknown'],
    ['It’s not about having time. It’s about making time.', 'Unknown'],
    ['A year from now you’ll wish you had started today.', 'Karen Lamb'],
    ['Done is better than perfect.', 'Unknown'],
    ['The secret of getting ahead is getting started.', 'Unknown'],
    ['Consistency beats intensity.', 'Unknown'],
    ['Be stronger than your excuses.', 'Unknown'],
    ['You don’t rise to the level of your goals; you fall to the level of your systems.', 'James Clear'],
    ['Every action you take is a vote for the type of person you wish to become.', 'James Clear'],
    ['Hard choices, easy life. Easy choices, hard life.', 'Jerzy Gregorek'],
    ['The best time to plant a tree was 20 years ago. The second best time is now.', 'Proverb'],
    ['Focus on being productive instead of busy.', 'Tim Ferriss'],
    ['Little by little, a little becomes a lot.', 'Proverb'],
    ['Success is the sum of small efforts, repeated day in and day out.', 'Robert Collier'],
    ['If it’s important, do it every day.', 'Dan Gable'],
    ['Eat the frog: do the hardest thing first.', 'Productivity rule'],
    ['Quiet the mind and the soul will speak.', 'Unknown'],
    ['Comfort is the enemy of progress.', 'Unknown'],
    ['Discipline is self-respect in action.', 'Unknown'],
    ['Show up. Even on the hard days. Especially on the hard days.', 'Unknown'],
    ['Your future is created by what you do today, not tomorrow.', 'Unknown'],
  ];

  const PROMPTS = [
    'What would make today a win, looking back tonight?',
    'What did I avoid today, and why?',
    'When did I feel most focused today?',
    'What is one promise to myself I kept today?',
    'What drained my energy, and what gave me energy?',
    'If I repeat today 30 times, where do I end up?',
    'What is one thing I would do differently tomorrow?',
    'What am I proud of from this week so far?',
    'Which habit feels the hardest right now, and what makes it hard?',
    'What distraction pulled me away the most today?',
    'Who did I help today, or who helped me?',
    'What does the disciplined version of me do tomorrow morning?',
    'What small win deserves celebrating today?',
    'What am I worried about, and what can I actually control?',
    'Describe today in three words, then explain them.',
  ];

  const MODES = {
    focus: { label: 'Focus', icon: '🎯', min: 25, req: 15, habit: 'h9', note: 'A session of 15 min or more checks off #9 Avoid multitasking.' },
    workout: { label: 'Workout', icon: '💪', min: 10, req: 10, habit: 'h5', note: 'Finishing 10 min or more checks off #5 Do one small workout.' },
    devotion: { label: 'Devotion', icon: '🕯️', min: 10, req: 5, habit: 'h32', note: 'Finishing 5 min or more checks off #32 Daily devotion.' },
    silence: { label: 'Silence', icon: '🤫', min: 10, req: 10, habit: 'h25', note: 'Finishing 10 min or more checks off #25 Spend 10 minutes in silence.' },
    walk: { label: 'Walk', icon: '🚶', min: 15, req: 10, habit: 'h21', note: 'Finishing 10 min or more checks off #21 Go on a short walk.' },
    custom: { label: 'Custom', icon: '⏱️', min: 5, req: Infinity, habit: null, note: 'A free timer for anything: reading, cleaning, deep work.' },
  };

  const BREATH = {
    box: { label: 'Box 4·4·4·4', phases: [['Breathe in', 4, 'in'], ['Hold', 4, 'hold'], ['Breathe out', 4, 'out'], ['Hold', 4, 'hold']] },
    relax: { label: 'Relax 4·7·8', phases: [['Breathe in', 4, 'in'], ['Hold', 7, 'hold'], ['Breathe out', 8, 'out']] },
    calm: { label: 'Calm 4·6', phases: [['Breathe in', 4, 'in'], ['Breathe out', 6, 'out']] },
  };

  /* ---------------- state ---------------- */
  function defaultState() {
    const t = ymd(new Date());
    return {
      v: 2, start: t, firstDay: t, round: 1, nextNum: DEFAULT_HABITS.length + 1,
      habits: DEFAULT_HABITS.map(([n, text, sub, emoji, cat, tool]) => ({ id: 'h' + n, n, text, sub, emoji, cat, tool: tool || null, hidden: false, custom: false })),
      days: {}, ach: {},
      stats: { focusSessions: 0, timerMin: 0, breathSessions: 0, noTotal: 0, early: false },
      settings: { name: '', theme: 'dark', accent: 'violet', dayStart: 0, threshold: 70, hold: false, haptics: true, sound: true },
      dismissed: {},
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      return normalize(JSON.parse(raw));
    } catch (e) { console.error(e); return null; }
  }

  function normalize(d) {
    const def = defaultState();
    if (!d || typeof d !== 'object') return def;
    const out = {
      ...def, ...d,
      settings: { ...def.settings, ...(d.settings || {}) },
      stats: { ...def.stats, ...(d.stats || {}) },
      days: d.days && typeof d.days === 'object' ? d.days : {},
      ach: d.ach && typeof d.ach === 'object' ? d.ach : {},
      dismissed: d.dismissed || {},
      habits: Array.isArray(d.habits) && d.habits.length ? d.habits : def.habits,
    };
    migrateHabits(out, def);
    return out;
  }

  // Adds any built-in habit missing from saved data (e.g. #31 water, #32 devotion added in v2).
  // A custom habit already using that number is moved to a free number. History is untouched.
  function migrateHabits(st, def) {
    for (const dh of def.habits) {
      if (st.habits.some((h) => h.id === dh.id)) continue;
      const clash = st.habits.find((h) => h.n === dh.n);
      if (clash) clash.n = Math.max(...st.habits.map((h) => h.n), ...def.habits.map((h) => h.n)) + 1;
      st.habits.push({ ...dh });
    }
    st.nextNum = Math.max(st.nextNum || 0, ...st.habits.map((h) => h.n + 1));
    st.v = 2;
  }

  const fresh = !localStorage.getItem(KEY);
  let S = load() || defaultState();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('⚠️ Could not save. Device storage may be full.'); }
  }

  /* ---------------- day logic ---------------- */
  // A "day" can start later than midnight (e.g. 3 AM for night owls).
  const todayKey = () => ymd(new Date(Date.now() - S.settings.dayStart * 36e5));
  const activeHabits = () => S.habits.filter((h) => !h.hidden).sort((a, b) => a.n - b.n);
  const habitById = (id) => S.habits.find((h) => h.id === id);

  function rec(k, create) {
    let r = S.days[k];
    if (!r && create) r = S.days[k] = { done: {}, t: activeHabits().length };
    if (r && !r.done) r.done = {};
    return r;
  }

  function dayStats(k) {
    const r = S.days[k];
    if (k === todayKey()) {
      const a = activeHabits();
      const done = r ? a.filter((h) => r.done[h.id]).length : 0;
      return { done, total: a.length, p: a.length ? done / a.length : 0 };
    }
    if (!r) return { done: 0, total: 0, p: 0 };
    const done = Object.keys(r.done || {}).length;
    const total = Math.max(r.t || 0, done, 1);
    return { done, total, p: Math.min(1, done / total) };
  }

  const isGood = (k) => { const s = dayStats(k); return s.done > 0 && s.p * 100 >= S.settings.threshold - 1e-9; };

  function currentStreak() {
    const t = todayKey();
    let k = isGood(t) ? t : addDays(t, -1);
    let n = 0;
    while (isGood(k) && n < 5000) { n++; k = addDays(k, -1); }
    return n;
  }

  function bestStreak() {
    const keys = Object.keys(S.days).filter(isGood).sort();
    let best = 0, run = 0, prev = null;
    for (const k of keys) {
      run = prev && diffDays(prev, k) === 1 ? run + 1 : 1;
      best = Math.max(best, run); prev = k;
    }
    return best;
  }

  const totalChecks = () => Object.values(S.days).reduce((s, r) => s + Object.keys(r.done || {}).length, 0);
  const perfectDays = () => Object.keys(S.days).filter((k) => dayStats(k).p >= 1).length;
  const journalDays = () => Object.values(S.days).filter((r) => r.j && (words(r.j.text) >= 5 || (r.j.learn || '').trim() || (r.j.g || []).some((x) => (x || '').trim()))).length;
  const challengeDay = () => diffDays(S.start, todayKey()) + 1;

  function xpTotal() {
    return totalChecks() * 10 + perfectDays() * 50 + S.stats.focusSessions * 20 + S.stats.breathSessions * 10 + Object.keys(S.ach).length * 25;
  }
  function levelInfo() {
    const xp = xpTotal();
    let L = 1;
    while (50 * (L + 1) * L <= xp) L++;
    const base = 50 * L * (L - 1), next = 50 * (L + 1) * L;
    return { L, xp, base, next, title: TITLES[Math.min(TITLES.length - 1, Math.floor((L - 1) / 3))] };
  }

  function spotlightHabit() {
    const a = activeHabits();
    if (!a.length) return null;
    const cd = challengeDay();
    return a[(Math.max(1, cd) - 1) % a.length];
  }

  /* ---------------- achievements ---------------- */
  const ACH = [
    { id: 'first', icon: '👣', name: 'First Step', desc: 'Check off your first habit', test: () => totalChecks() >= 1 },
    { id: 'perfect', icon: '💎', name: 'Flawless', desc: 'Complete 100% of a day', test: () => perfectDays() >= 1 },
    { id: 's3', icon: '🔥', name: 'On Fire', desc: 'Reach a 3-day streak', test: () => bestStreak() >= 3 },
    { id: 's7', icon: '⚡', name: 'Week Warrior', desc: 'Reach a 7-day streak', test: () => bestStreak() >= 7 },
    { id: 's14', icon: '🛡️', name: 'Iron Will', desc: 'Reach a 14-day streak', test: () => bestStreak() >= 14 },
    { id: 's30', icon: '👑', name: 'Discipline King', desc: 'Reach a 30-day streak', test: () => bestStreak() >= 30 },
    { id: 'c100', icon: '💯', name: 'Century', desc: '100 habits checked in total', test: () => totalChecks() >= 100 },
    { id: 'c500', icon: '🏔️', name: 'Mountain Mover', desc: '500 habits checked in total', test: () => totalChecks() >= 500 },
    { id: 'c1000', icon: '🚀', name: 'Habit Machine', desc: '1,000 habits checked in total', test: () => totalChecks() >= 1000 },
    { id: 'p7', icon: '🌟', name: 'Perfectionist', desc: '7 perfect days in total', test: () => perfectDays() >= 7 },
    { id: 'early', icon: '🌅', name: 'Early Bird', desc: 'Check “Wake up” before 7 AM', test: () => !!S.stats.early },
    { id: 'focus5', icon: '🎯', name: 'Deep Worker', desc: 'Finish 5 focus sessions', test: () => S.stats.focusSessions >= 5 },
    { id: 'zen10', icon: '🌬️', name: 'Zen Mind', desc: 'Finish 10 breathing sessions', test: () => S.stats.breathSessions >= 10 },
    { id: 'j7', icon: '📔', name: 'Storyteller', desc: 'Journal on 7 different days', test: () => journalDays() >= 7 },
    { id: 'water7', icon: '💧', name: 'Hydration Hero', desc: 'Drink 4 L of water on 7 days', test: () => Object.values(S.days).filter((r) => (r.water || 0) >= WATER_GOAL).length >= 7 },
    { id: 'no10', icon: '🚫', name: 'Gatekeeper', desc: 'Say NO to 10 distractions', test: () => S.stats.noTotal >= 10 },
    { id: 'day30', icon: '🏆', name: '30-Day Finisher', desc: 'Reach day 30 of the challenge', test: () => challengeDay() >= 30 && totalChecks() > 0 },
  ];

  function checkAchievements(silent) {
    let got = [];
    for (const a of ACH) {
      if (!S.ach[a.id] && a.test()) { S.ach[a.id] = todayKey(); got.push(a); }
    }
    if (!got.length) return;
    save();
    if (silent) return;
    got.forEach((a, i) => setTimeout(() => {
      toast(`${a.icon} <span>Achievement unlocked: <b>${esc(a.name)}</b></span>`, { ms: 3600 });
      confetti(60);
      sfx.level();
    }, 900 + i * 1200));
    UI.newAch = new Set(got.map((a) => a.id));
  }

  /* ---------------- feedback: sound, haptics, toast, confetti ---------------- */
  let actx;
  function tone(freq, dur = .12, type = 'sine', vol = .07, when = 0) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t = actx.currentTime + when;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + .012);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + .05);
    } catch (e) { /* audio not available */ }
  }
  const sfx = {
    check: () => { tone(660, .09); tone(990, .16, 'sine', .06, .07); },
    done: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .3, 'triangle', .06, i * .1)),
    chime: () => [880, 1109, 1319].forEach((f, i) => tone(f, .9, 'sine', .07, i * .25)),
    soft: (f = 440) => tone(f, .5, 'sine', .035),
    level: () => [784, 988, 1175].forEach((f, i) => tone(f, .2, 'triangle', .05, i * .08)),
    tap: () => tone(520, .05, 'sine', .04),
    nope: () => tone(180, .12, 'square', .03),
  };
  const haptic = (p) => { if (S.settings.haptics && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ignore */ } };

  function toast(html, opts = {}) {
    const wrap = $('#toasts');
    while (wrap.children.length > 2) wrap.firstChild.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${html}</span>`;
    if (opts.action) {
      const b = document.createElement('button');
      b.textContent = opts.action;
      b.onclick = () => { opts.onAction && opts.onAction(); dismiss(); };
      el.appendChild(b);
    }
    wrap.appendChild(el);
    const dismiss = () => { el.classList.add('out'); setTimeout(() => el.remove(), 350); };
    setTimeout(dismiss, opts.ms || 2600);
    return el;
  }

  function confetti(count = 160) {
    if (reduceMotion) return;
    const c = $('#confetti'), ctx = c.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(document.documentElement);
    const colors = [css.getPropertyValue('--accent').trim(), css.getPropertyValue('--accent2').trim(), '#f1c884', '#e8a7c2', '#8fd3b0', '#ffffff'];
    const parts = Array.from({ length: count }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x: fromLeft ? -10 : innerWidth + 10, y: innerHeight * (.55 + Math.random() * .25),
        vx: (fromLeft ? 1 : -1) * (4 + Math.random() * 7), vy: -(9 + Math.random() * 9),
        w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .35,
        c: colors[(Math.random() * colors.length) | 0], shape: Math.random() < .3 ? 'c' : 'r',
      };
    });
    const t0 = performance.now();
    (function frame(now) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let alive = 0;
      for (const p of parts) {
        p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        if (p.y < innerHeight + 30) alive++;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.shape === 'c') { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
        ctx.restore();
      }
      if (alive && now - t0 < 5000) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })(t0);
  }

  function animateNumber(el, to, ms = 700) {
    if (!el) return;
    const from = Number(el.dataset.v ?? 0) || 0;
    el.dataset.v = to;
    const show = (v) => { el.textContent = el.id === 'wAmt' ? +(v / 100).toFixed(2) : Math.round(v); };
    if (reduceMotion || from === to) { show(to); return; }
    const t0 = performance.now();
    (function f(now) {
      const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      show(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(f);
    })(t0);
  }

  /* ---------------- wake lock (keeps screen on during timers) ---------------- */
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && 'wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { /* not supported */ }
  }

  /* ---------------- UI state ---------------- */
  const UI = { view: 'today', filter: 'all', overlay: null, ignorePop: false, curKey: null, newAch: null, lastLockToast: 0 };

  /* ---------------- theme ---------------- */
  function applyTheme() {
    const st = S.settings;
    const dark = st.theme === 'auto' ? matchMedia('(prefers-color-scheme: dark)').matches : st.theme !== 'light';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const [a1, a2] = ACCENTS[st.accent] || ACCENTS.violet;
    document.documentElement.style.setProperty('--accent', a1);
    document.documentElement.style.setProperty('--accent2', a2);
    document.documentElement.style.setProperty('--hold', '550ms');
    $('meta[name="theme-color"]').setAttribute('content', dark ? '#0d0d12' : '#f6f3ee');
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => S.settings.theme === 'auto' && applyTheme());

  /* =========================================================
     TODAY
     ========================================================= */
  function renderHeader() {
    const k = todayKey();
    $('#tbDate').textContent = fmtDate(k);
    const h = new Date().getHours();
    const g = h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    $('#tbHello').textContent = S.settings.name ? `${g}, ${S.settings.name}` : g;
    const lv = levelInfo();
    $('#lvlNum').textContent = lv.L;
    $('#lvlTitle').textContent = lv.title;
  }

  function updateHero() {
    const k = todayKey();
    const s = dayStats(k);
    const pct = Math.round(s.p * 100);
    $('#ringFg').style.strokeDashoffset = String(326.73 * (1 - s.p));
    animateNumber($('#ringPct'), pct);
    $('#ringSub').textContent = `${s.done} / ${s.total} done`;

    const st = currentStreak();
    const pill = $('#streakPill');
    const prev = Number($('#streakNum').dataset.v || 0);
    animateNumber($('#streakNum'), st);
    pill.classList.toggle('cold', st === 0);
    if (st > prev && $('#streakNum').dataset.init) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); }
    $('#streakNum').dataset.init = '1';

    const cd = challengeDay();
    $('#chalTxt').textContent = cd > 30 ? 'Complete ✓' : `Day ${cd} / 30`;
    $('#chalBar').style.width = `${clamp(cd / 30, 0, 1) * 100}%`;

    const lv = levelInfo();
    $('#xpLvl').textContent = lv.L;
    $('#xpTxt').textContent = `${lv.xp - lv.base} / ${lv.next - lv.base} XP`;
    $('#xpBar').style.width = `${((lv.xp - lv.base) / (lv.next - lv.base)) * 100}%`;
    if (UI.lastLevel && lv.L > UI.lastLevel) {
      toast(`⭐ <span>Level up! You're now <b>Level ${lv.L} · ${lv.title}</b></span>`, { ms: 3500 });
      sfx.level();
    }
    UI.lastLevel = lv.L;
    $('#lvlNum').textContent = lv.L;
    $('#lvlTitle').textContent = lv.title;

    const msg = pct === 0 ? 'A fresh day. Start with one small win.'
      : pct < 30 ? 'Momentum is building. Keep going.'
        : pct < S.settings.threshold ? `You're showing up. Reach ${S.settings.threshold}% to keep your streak.`
          : pct < 100 ? 'Streak secured 🔥 Now finish strong.'
            : 'Perfect day! Every promise to yourself kept. 🏆';
    $('#heroMsg').textContent = msg;
    $('#hero').classList.toggle('perfect', pct === 100);
  }

  function renderBanner() {
    const t = todayKey();
    const el = $('#banner');
    let html = '';
    if (!S.dismissed.welcome && totalChecks() === 0) {
      html = `<div class="banner"><span class="b-ico">👋</span><div><b>Welcome to your 30-day challenge</b>Tap a habit to check it off. Once checked, it's <b style="display:inline">locked</b> until tomorrow, when your list resets.</div><button class="b-x" data-dismiss="welcome" aria-label="Dismiss">✕</button></div>`;
    } else if (!isGood(t) && !isGood(addDays(t, -1)) && isGood(addDays(t, -2)) && !S.dismissed['miss-' + t]) {
      html = `<div class="banner warn"><span class="b-ico">⚠️</span><div><b>Never miss twice</b>Yesterday slipped. That's okay, but today decides the pattern. Get to ${S.settings.threshold}%.</div><button class="b-x" data-dismiss="miss-${t}" aria-label="Dismiss">✕</button></div>`;
    } else if (challengeDay() > 30 && !S.dismissed['done-r' + S.round]) {
      html = `<div class="banner"><span class="b-ico">🏆</span><div><b>You completed the 30-day challenge!</b>Review your progress, then start round ${S.round + 1} from Settings.</div><button class="b-x" data-dismiss="done-r${S.round}" aria-label="Dismiss">✕</button></div>`;
    }
    el.innerHTML = html;
  }

  function moodHTML(m) {
    return MOODS.map(([e, l], i) => `<button class="mood-btn${m === i ? ' on' : ''}" data-mood="${i}" aria-label="${l}"><span class="m-e">${e}</span><span class="m-l">${l}</span></button>`).join('');
  }
  function renderMoods() {
    const r = S.days[todayKey()];
    const m = r && typeof r.mood === 'number' ? r.mood : null;
    $$('[data-mood-row]').forEach((row) => { row.innerHTML = moodHTML(m); });
  }

  function renderSpotlight() {
    const el = $('#spotlight');
    const h = spotlightHabit();
    const cd = challengeDay();
    if (!h) { el.hidden = true; return; }
    el.hidden = false;
    const r = S.days[todayKey()];
    const done = !!(r && r.done[h.id]);
    el.classList.toggle('done', done);
    el.innerHTML = `
      <div class="sp-ico">${done ? '✓' : esc(h.emoji || '⭐')}</div>
      <div>
        <div class="sp-k">${cd > 30 ? 'Bonus day' : `Day ${cd}`} · Spotlight habit</div>
        <div class="sp-t">#${h.n} ${esc(h.text)}</div>
        <div class="sp-d">${done ? 'Done. Today you mastered the spotlight.' : 'Give this one extra attention today.'}</div>
      </div>`;
  }

  function renderPriorities() {
    const r = S.days[todayKey()] || {};
    const pr = r.pr || ['', '', ''];
    const prd = r.prd || [false, false, false];
    const ph = ['Most important task', 'Second priority', 'Third priority'];
    $('#prList').innerHTML = [0, 1, 2].map((i) => `
      <div class="pr-row${prd[i] ? ' done' : ''}" data-i="${i}">
        <button class="pr-check" ${!(pr[i] || '').trim() || prd[i] ? 'disabled' : ''} aria-label="Mark priority done">${checkSvg}</button>
        <input class="pr-input" maxlength="80" placeholder="${ph[i]}" value="${esc(pr[i] || '')}" ${prd[i] ? 'readonly' : ''}>
      </div>`).join('');
    $('#prTag').textContent = `${prd.filter(Boolean).length}/3 done`;
  }

  function filterCounts() {
    const r = S.days[todayKey()] || { done: {} };
    const a = activeHabits();
    const c = { all: [a.filter((h) => r.done[h.id]).length, a.length], todo: [a.filter((h) => !r.done[h.id]).length] };
    for (const cat of CATS) { const it = a.filter((h) => h.cat === cat.id); c[cat.id] = [it.filter((h) => r.done[h.id]).length, it.length]; }
    return c;
  }
  function renderFilterChips() {
    const c = filterCounts();
    const items = [['all', 'All', `${c.all[0]}/${c.all[1]}`], ['todo', 'To do', c.todo[0]], ...CATS.map((x) => [x.id, `${x.icon} ${x.label}`, `${c[x.id][0]}/${c[x.id][1]}`])];
    $('#filterChips').innerHTML = items.map(([id, l, n]) => `<button class="chip${UI.filter === id ? ' on' : ''}" data-filter="${id}" role="tab">${l}<span class="c-n">${n}</span></button>`).join('');
  }

  function habitHTML(h, r, spotId) {
    const done = !!r.done[h.id];
    const [tool] = (h.tool || '').split(':');
    const showTool = tool && !done && TOOL_ICONS[tool];
    const sub = tool === 'water' ? waterSub(r) : h.sub;
    return `<li class="habit${done ? ' done' : ''}${h.id === spotId ? ' spot' : ''}" data-id="${h.id}">
      <span class="check">${checkSvg}</span>
      <div class="h-body">
        <div class="h-line"><span class="h-num">${h.n}</span><span class="h-text">${esc(h.text)}</span></div>
        ${sub ? `<div class="h-sub">${tool === 'water' ? sub : esc(sub)}</div>` : ''}
        ${done ? `<div class="h-time">${lockSvg} Done at ${fmtTime(r.done[h.id])}</div>` : ''}
      </div>
      ${showTool ? `<button class="tool-chip" data-tool="${esc(h.tool)}" aria-label="Open tool">${TOOL_ICONS[tool]}</button>` : `<span class="h-emoji">${esc(h.emoji || '')}</span>`}
    </li>`;
  }

  function renderHabits() {
    const r = S.days[todayKey()] || { done: {} };
    const hs = activeHabits();
    const spot = spotlightHabit();
    const spotId = spot && spot.id;
    const f = UI.filter;
    let html = '';
    if (f === 'todo') {
      const items = hs.filter((h) => !r.done[h.id]);
      html = items.length ? items.map((h) => habitHTML(h, r, spotId)).join('') : emptyHTML();
    } else {
      for (const c of CATS.filter((c) => f === 'all' || c.id === f)) {
        const items = hs.filter((h) => h.cat === c.id);
        if (!items.length) continue;
        const d = items.filter((h) => r.done[h.id]).length;
        if (f === 'all') html += `<li class="group-head" data-cat="${c.id}"><span>${c.icon} ${c.label}</span><span class="g-count${d === items.length ? ' full' : ''}">${d}/${items.length}</span></li>`;
        html += items.map((h) => habitHTML(h, r, spotId)).join('');
      }
      if (!html) html = `<li class="empty"><div class="e-big">🗒️</div><b>No habits here</b>Add or show habits in Settings.</li>`;
    }
    const list = $('#habitList');
    list.innerHTML = html;
    $$('.habit', list).forEach((el, i) => { el.style.animationDelay = `${Math.min(i * 22, 450)}ms`; });
    renderFilterChips();
  }
  const emptyHTML = () => `<li class="empty"><div class="e-big">🎉</div><b>Everything is done!</b>You kept every promise today. See you tomorrow.</li>`;

  function updateGroupCounts() {
    const c = filterCounts();
    $$('.group-head').forEach((g) => {
      const v = c[g.dataset.cat]; if (!v) return;
      const el = $('.g-count', g);
      el.textContent = `${v[0]}/${v[1]}`;
      el.classList.toggle('full', v[0] === v[1]);
    });
    renderFilterChips();
  }

  function renderQuote() {
    const k = todayKey();
    const [q, a] = QUOTES[hashStr(k) % QUOTES.length];
    $('#quote').innerHTML = `<div class="q-mark">“</div><p>${esc(q)}</p><span>— ${esc(a)}</span>`;
  }

  function renderToday() {
    renderHeader(); updateHero(); renderBanner(); renderMoods(); renderSpotlight(); renderPriorities(); renderWater(); renderHabits(); renderQuote();
  }

  /* ---------------- checking habits (the core rule) ---------------- */
  // Once checked, a habit is locked for the rest of the day. No unchecking.
  function doCheck(id, { source = 'tap' } = {}) {
    const h = habitById(id);
    if (!h || h.hidden) return false;
    if (h.tool === 'water' && source === 'tap') return false; // water completes only by logging 4 L
    const k = todayKey();
    const r = rec(k, true);
    if (r.done[id]) return false;
    const before = dayStats(k).p;
    const wasGood = isGood(k);
    r.done[id] = Date.now();
    r.t = activeHabits().length;
    if (id === 'h1' && new Date().getHours() < 7) S.stats.early = true;
    save();

    haptic(source === 'tap' ? 22 : [20, 40, 20]);
    sfx.check();

    const li = $(`.habit[data-id="${id}"]`);
    if (li) {
      li.classList.remove('holding');
      li.classList.add('done', 'just');
      const body = $('.h-body', li);
      if (body && !$('.h-time', body)) body.insertAdjacentHTML('beforeend', `<div class="h-time">${lockSvg} Done at ${fmtTime(r.done[id])}</div>`);
      const chip = $('.tool-chip', li);
      if (chip) chip.outerHTML = `<span class="h-emoji">${esc(h.emoji || '')}</span>`;
      setTimeout(() => li.classList.remove('just'), 800);
      if (UI.filter === 'todo') setTimeout(() => collapse(li), 700);
    }
    updateGroupCounts(); updateHero(); renderSpotlight(); renderBanner();

    if (source !== 'tap') toast(`✅ <span><b>#${h.n}</b> ${esc(h.text)}: checked off</span>`);
    const after = dayStats(k).p;
    if (after >= 1 && before < 1) setTimeout(celebrate, 500);
    else if (!wasGood && isGood(k)) setTimeout(() => toast('🔥 <span>Streak secured for today!</span>'), 350);
    checkAchievements();
    return true;
  }

  function collapse(li) {
    li.style.height = li.offsetHeight + 'px';
    void li.offsetHeight;
    li.classList.add('gone');
    setTimeout(() => {
      li.remove();
      if (UI.filter === 'todo' && !$('.habit', $('#habitList'))) $('#habitList').innerHTML = emptyHTML();
    }, 380);
  }

  function celebrate() {
    confetti(200);
    sfx.done();
    haptic([40, 60, 40, 60, 120]);
    toast('🏆 <span><b>Perfect day!</b> All habits complete.</span>', { ms: 4000 });
  }

  function lockedFeedback(li) {
    li.classList.remove('shake'); void li.offsetWidth; li.classList.add('shake');
    sfx.nope(); haptic(8);
    if (Date.now() - UI.lastLockToast > 2500) {
      UI.lastLockToast = Date.now();
      toast('🔒 <span>Already done. Locked until tomorrow.</span>');
    }
  }

  // Tap or hold-to-check interactions on the list
  function bindHabitList() {
    const list = $('#habitList');
    let holdTimer = null, holdLi = null, suppressClick = false;

    const cancelHold = () => {
      clearTimeout(holdTimer); holdTimer = null;
      if (holdLi) holdLi.classList.remove('holding');
      holdLi = null;
    };

    list.addEventListener('pointerdown', (e) => {
      if (!S.settings.hold) return;
      const li = e.target.closest('.habit');
      if (!li || e.target.closest('.tool-chip') || li.classList.contains('done') || isAuto(li.dataset.id)) return;
      holdLi = li;
      li.classList.add('holding');
      holdTimer = setTimeout(() => { suppressClick = true; const id = li.dataset.id; cancelHold(); doCheck(id); }, 550);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => list.addEventListener(ev, cancelHold));
    list.addEventListener('contextmenu', (e) => { if (S.settings.hold && e.target.closest('.habit')) e.preventDefault(); });

    list.addEventListener('click', (e) => {
      const chip = e.target.closest('.tool-chip');
      if (chip) { e.stopPropagation(); openTool(chip.dataset.tool); return; }
      const li = e.target.closest('.habit');
      if (!li) return;
      if (suppressClick) { suppressClick = false; return; }
      if (li.classList.contains('done')) { lockedFeedback(li); return; }
      if (isAuto(li.dataset.id)) { openTool('water'); return; }
      if (S.settings.hold) {
        if (Date.now() - UI.lastLockToast > 2500) { UI.lastLockToast = Date.now(); toast('👆 <span>Press and hold to check</span>'); }
        return;
      }
      doCheck(li.dataset.id);
    });
  }

  const isAuto = (id) => { const h = habitById(id); return !!(h && h.tool === 'water'); };

  function openTool(spec) {
    const [tool, arg] = (spec || '').split(':');
    sfx.tap();
    if (tool === 'water') {
      if (UI.view !== 'today') goView('today');
      const c = $('#waterCard');
      setTimeout(() => {
        c.scrollIntoView({ behavior: 'smooth', block: 'center' });
        c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse');
      }, 60);
      if (Date.now() - UI.lastLockToast > 2500) { UI.lastLockToast = Date.now(); toast(`💧 <span>Log your water here. It checks off at ${fmtL(WATER_GOAL)}.</span>`); }
      return;
    }
    if (tool === 'timer') { selectMode(arg); goView('tools', '#timerCard'); }
    else if (tool === 'breathe') { goView('tools'); setTimeout(startBreath, 250); }
    else if (tool === 'shield') goView('tools', '#noCard');
    else if (tool === 'journal') goView('journal', '#' + arg);
    else if (tool === 'stats') goView('stats');
    else if (tool === 'priorities') {
      const inp = $$('.pr-input').find((i) => !i.value.trim()) || $('.pr-input');
      $('#prCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => inp && inp.focus(), 350);
    }
  }

  /* ---------------- water tracker (#31) ---------------- */
  function waterSub(r) {
    const ml = (r && r.water) || 0;
    return `${fmtL(Math.min(ml, 99999))} of ${fmtL(WATER_GOAL)}<span class="h-wbar"><i style="width:${Math.min(100, (ml / WATER_GOAL) * 100)}%"></i></span>`;
  }

  // Expected intake by now, spread evenly from 7 AM to 9 PM.
  function waterPace(ml) {
    if (ml >= WATER_GOAL) return { txt: 'Goal reached. Beautifully hydrated.', cls: 'ok' };
    const now = new Date();
    const h = now.getHours() + now.getMinutes() / 60;
    const left = WATER_GOAL - ml;
    const glasses = Math.ceil(left / 250);
    if (h < 7) return { txt: `Start your morning with a glass · ${glasses} glasses to go`, cls: '' };
    const expected = clamp((h - 7) / 14, 0, 1) * WATER_GOAL;
    const behind = Math.round((expected - ml) / 50) * 50;
    if (behind <= 125) return { txt: `On pace · ${glasses} glass${glasses === 1 ? '' : 'es'} to go`, cls: 'ok' };
    return { txt: `${fmtL(behind)} behind pace · have a glass now`, cls: 'warn' };
  }

  function renderWater() {
    const card = $('#waterCard');
    const h = habitById('h31');
    card.hidden = !h || h.hidden;
    if (card.hidden) return;
    const r = S.days[todayKey()] || {};
    const ml = r.water || 0;
    animateNumber($('#wAmt'), Math.round(ml / 10), 500);
    $('#wTag').textContent = `#${h.n}${r.done && r.done.h31 ? ' · done' : ''}`;
    card.classList.toggle('full', ml >= WATER_GOAL);
    const cells = WATER_GOAL / 250;
    $('#wGlasses').innerHTML = Array.from({ length: cells }, (_, i) => {
      const fill = clamp((ml - i * 250) / 250, 0, 1);
      return `<span class="wg"><i style="height:${fill * 100}%"></i></span>`;
    }).join('');
    const pace = waterPace(ml);
    const pe = $('#wPace');
    pe.textContent = pace.txt; pe.className = 'w-pace ' + pace.cls;
    $('#wUndo').disabled = !(r.wlog && r.wlog.length);
    const sub = $('.habit[data-id="h31"] .h-sub');
    if (sub) sub.innerHTML = waterSub(r);
  }

  function addWater(ml) {
    const r = rec(todayKey(), true);
    r.water = clamp((r.water || 0) + ml, 0, 20000);
    r.wlog = (r.wlog || []).concat(ml).slice(-60);
    save();
    haptic(12);
    if (S.settings.sound) { tone(880, .08, 'sine', .05); tone(1320, .12, 'sine', .04, .06); }
    renderWater();
    if (r.water >= WATER_GOAL && !r.done.h31) doCheck('h31', { source: 'tool' });
    checkAchievements();
  }

  function undoWater() {
    const r = S.days[todayKey()];
    if (!r || !r.wlog || !r.wlog.length) return;
    const last = r.wlog.pop();
    r.water = Math.max(0, (r.water || 0) - last);
    save(); sfx.tap(); renderWater();
    // The habit itself stays locked if it was already checked: checks are permanent for the day.
    toast(`↺ <span>Removed ${last >= 1000 ? fmtL(last) : last + ' ml'}</span>`);
  }

  function bindWater() {
    $('#waterCard').addEventListener('click', (e) => {
      const b = e.target.closest('[data-water]');
      if (b) { addWater(+b.dataset.water); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); return; }
      if (e.target.closest('#wUndo')) undoWater();
    });
  }

  /* ---------------- priorities ---------------- */
  function bindPriorities() {
    const box = $('#prList');
    const saveSoon = debounce(save, 400);
    box.addEventListener('input', (e) => {
      const inp = e.target.closest('.pr-input'); if (!inp) return;
      const i = +inp.closest('.pr-row').dataset.i;
      const r = rec(todayKey(), true);
      r.pr = r.pr || ['', '', ''];
      r.prd = r.prd || [false, false, false];
      if (r.prd[i]) return;
      r.pr[i] = inp.value;
      $('.pr-check', inp.closest('.pr-row')).disabled = !inp.value.trim();
      saveSoon();
    });
    box.addEventListener('change', (e) => {
      if (!e.target.closest('.pr-input')) return;
      save();
      const r = S.days[todayKey()];
      if (r && r.pr && r.pr.every((x) => (x || '').trim())) doCheck('h7', { source: 'tool' });
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('.pr-check'); if (!b || b.disabled) return;
      const row = b.closest('.pr-row'); const i = +row.dataset.i;
      const r = rec(todayKey(), true);
      r.pr = r.pr || ['', '', '']; r.prd = r.prd || [false, false, false];
      if (!(r.pr[i] || '').trim() || r.prd[i]) return;
      r.prd[i] = true; save();
      row.classList.add('done'); b.disabled = true; $('.pr-input', row).readOnly = true;
      haptic(20); sfx.check();
      $('#prTag').textContent = `${r.prd.filter(Boolean).length}/3 done`;
      if (r.prd.every(Boolean)) { toast('🎯 <span>All 3 priorities crushed!</span>'); confetti(70); }
    });
  }

  /* =========================================================
     TOOLS: timer
     ========================================================= */
  const T = { mode: 'focus', mins: Object.fromEntries(Object.entries(MODES).map(([k, v]) => [k, v.min])), remain: null, end: null, running: false, iv: null };
  const TR_C = 552.92;
  const tTotal = () => T.mins[T.mode] * 60;

  function persistTimer() {
    if (T.running) localStorage.setItem(TIMER_KEY, JSON.stringify({ mode: T.mode, mins: T.mins[T.mode], end: T.end }));
    else localStorage.removeItem(TIMER_KEY);
  }

  function renderModeChips() {
    $('#modeChips').innerHTML = Object.entries(MODES).map(([k, m]) => `<button class="chip${T.mode === k ? ' on' : ''}" data-mode="${k}" ${T.running || (T.remain != null && T.mode !== k) ? 'disabled' : ''}>${m.icon} ${m.label}</button>`).join('');
  }
  function updateTimerUI() {
    const total = tTotal();
    const remain = T.remain == null ? total : T.remain;
    $('#tTime').textContent = fmtClock(remain);
    $('#tLabel').textContent = T.running ? `${MODES[T.mode].label} · in progress` : T.remain != null ? 'Paused' : MODES[T.mode].label;
    $('#trFg').style.strokeDashoffset = String(TR_C * (1 - remain / total));
    $('#tMin').textContent = `${T.mins[T.mode]} min`;
    const idle = T.remain == null;
    $('#tMinus').disabled = !idle; $('#tPlus').disabled = !idle;
    $('#tStart').textContent = T.running ? 'Pause' : T.remain != null ? 'Resume' : 'Start';
    $('#tReset').disabled = idle;
    $('#timerCard').classList.toggle('running', T.running);
    const m = MODES[T.mode];
    const habitDone = m.habit && S.days[todayKey()] && S.days[todayKey()].done[m.habit];
    const hb = m.habit && habitById(m.habit);
    $('#tHint').textContent = habitDone && hb ? `✓ #${hb.n} ${hb.text} is already done today. Minutes still count.` : m.note;
  }
  function renderTimer() { renderModeChips(); updateTimerUI(); }

  function selectMode(k) {
    if (!MODES[k] || T.running || T.remain != null) return;
    T.mode = k; renderTimer();
  }

  function tStartPause() {
    if (T.running) {
      T.remain = Math.max(0, (T.end - Date.now()) / 1000);
      T.running = false; clearInterval(T.iv); keepAwake(false);
    } else {
      if (T.remain == null) T.remain = tTotal();
      T.end = Date.now() + T.remain * 1000;
      T.running = true;
      clearInterval(T.iv); T.iv = setInterval(tTick, 250);
      keepAwake(true); sfx.soft(660); haptic(15);
    }
    persistTimer(); renderTimer();
  }
  function tReset() {
    T.running = false; T.remain = null; T.end = null; clearInterval(T.iv); keepAwake(false);
    persistTimer(); renderTimer();
  }
  function tTick() {
    if (!T.running) return;
    T.remain = Math.max(0, (T.end - Date.now()) / 1000);
    if (T.remain <= 0) tComplete(); else updateTimerUI();
  }
  function tComplete(mins = T.mins[T.mode], mode = T.mode) {
    clearInterval(T.iv);
    T.running = false; T.remain = null; T.end = null;
    keepAwake(false); persistTimer();
    const m = MODES[mode];
    S.stats.timerMin += mins;
    if (mode === 'focus') S.stats.focusSessions++;
    const r = rec(todayKey(), true);
    r.focus = (r.focus || 0) + mins;
    save();
    sfx.chime(); haptic([200, 100, 200, 100, 300]);
    renderTimer();
    let checked = false;
    if (m.habit && mins >= m.req) checked = doCheck(m.habit, { source: 'tool' });
    if (!checked) confetti(80);
    openSheet(`
      <div class="big-emoji">${m.icon}</div>
      <h3 class="center">${m.label} session complete!</h3>
      <p class="s-sub center">${mins} minutes of pure discipline. ${mode === 'focus' ? 'Take a 5-minute break and stretch.' : 'Well done.'}</p>
      <div class="btn-row"><button class="btn primary" data-close>Nice!</button></div>`);
    checkAchievements();
  }

  function restoreTimer() {
    try {
      const t = JSON.parse(localStorage.getItem(TIMER_KEY) || 'null');
      if (!t || !MODES[t.mode]) return;
      T.mode = t.mode; T.mins[t.mode] = t.mins;
      if (t.end <= Date.now()) { setTimeout(() => tComplete(t.mins, t.mode), 600); return; }
      T.end = t.end; T.remain = (t.end - Date.now()) / 1000; T.running = true;
      T.iv = setInterval(tTick, 250);
    } catch (e) { localStorage.removeItem(TIMER_KEY); }
  }

  function bindTimer() {
    $('#modeChips').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) { selectMode(b.dataset.mode); sfx.tap(); } });
    $('#tStart').onclick = tStartPause;
    $('#tReset').onclick = tReset;
    const step = (d) => {
      const cur = T.mins[T.mode];
      const inc = (d > 0 ? cur >= 10 : cur > 10) ? 5 : 1;
      T.mins[T.mode] = clamp(cur + d * inc, 1, 120); sfx.tap(); updateTimerUI();
    };
    $('#tMinus').onclick = () => step(-1);
    $('#tPlus').onclick = () => step(1);
  }

  /* ---------------- breathing ---------------- */
  const B = { pattern: 'box', len: 3, running: false, timer: null, elapsed: 0, phase: 0, left: 0, credited: false };

  function renderBreathOptions() {
    $('#bPattern').innerHTML = Object.entries(BREATH).map(([k, p]) => `<button class="chip${B.pattern === k ? ' on' : ''}" data-bp="${k}">${p.label}</button>`).join('');
    $('#bLen').innerHTML = [1, 3, 5, 10].map((n) => `<button class="chip${B.len === n ? ' on' : ''}" data-bl="${n}">${n} min</button>`).join('');
  }

  function setPhase(i) {
    const ph = BREATH[B.pattern].phases[i];
    B.phase = i; B.left = ph[1];
    const orb = $('#bOrb');
    orb.style.transitionDuration = `${ph[1]}s`;
    if (ph[2] === 'in') { orb.style.transform = 'scale(1)'; orb.classList.add('big'); }
    else if (ph[2] === 'out') { orb.style.transform = 'scale(.45)'; orb.classList.remove('big'); }
    const pEl = $('#bPhase');
    pEl.textContent = ph[0];
    pEl.style.animation = 'none'; void pEl.offsetWidth; pEl.style.animation = '';
    $('#bCount').textContent = B.left;
    sfx.soft(ph[2] === 'in' ? 528 : ph[2] === 'out' ? 396 : 440);
    haptic(ph[2] === 'hold' ? 8 : 25);
  }

  function startBreath() {
    if (B.running) return;
    B.running = true; B.elapsed = 0; B.credited = false;
    const ov = $('#breath');
    ov.classList.add('open'); ov.setAttribute('aria-hidden', 'false');
    pushOverlay('breath');
    keepAwake(true);
    const orb = $('#bOrb');
    orb.style.transitionDuration = '1s'; orb.style.transform = 'scale(.45)'; orb.classList.remove('big');
    const total = B.len * 60;
    $('#bMeta').textContent = `0:00 / ${B.len}:00 · ${BREATH[B.pattern].label}`;
    $('#bBar').style.width = '0%';
    let pre = 3;
    $('#bPhase').textContent = 'Get comfortable…';
    $('#bCount').textContent = pre;
    clearInterval(B.timer);
    B.timer = setInterval(() => {
      if (pre > 0) {
        pre--;
        if (pre > 0) { $('#bCount').textContent = pre; return; }
        setPhase(0); return;
      }
      B.elapsed++;
      B.left--;
      $('#bMeta').textContent = `${Math.floor(B.elapsed / 60)}:${pad(B.elapsed % 60)} / ${B.len}:00 · ${BREATH[B.pattern].label}`;
      $('#bBar').style.width = `${Math.min(100, (B.elapsed / total) * 100)}%`;
      if (B.elapsed >= total) { finishBreath(true); return; }
      if (B.left <= 0) setPhase((B.phase + 1) % BREATH[B.pattern].phases.length);
      else $('#bCount').textContent = B.left;
    }, 1000);
  }

  function finishBreath(completed) {
    if (!B.running) return;
    clearInterval(B.timer); B.running = false; keepAwake(false);
    const ov = $('#breath');
    ov.classList.remove('open'); ov.setAttribute('aria-hidden', 'true');
    if (UI.overlay === 'breath') popOverlay();
    if (B.elapsed >= 60) {
      S.stats.breathSessions++;
      const r = rec(todayKey(), true);
      r.breath = (r.breath || 0) + 1;
      save();
      const c1 = doCheck('h18', { source: 'tool' });
      const hr = new Date().getHours();
      if (hr >= 20 || hr < 4) doCheck('h29', { source: 'tool' });
      if (completed) {
        sfx.chime();
        if (!c1) confetti(60);
        setTimeout(() => openSheet(`<div class="big-emoji">🌿</div><h3 class="center">Session complete</h3><p class="s-sub center">${Math.round(B.elapsed / 60)} minute${B.elapsed >= 120 ? 's' : ''} of calm. Notice how you feel right now.</p><div class="btn-row"><button class="btn primary" data-close>Done</button></div>`), 400);
      }
      checkAchievements();
    } else if (!completed) {
      toast('🌬️ <span>Stay 1 minute or more for it to count.</span>');
    }
  }

  function bindBreath() {
    $('#bPattern').addEventListener('click', (e) => { const b = e.target.closest('[data-bp]'); if (b) { B.pattern = b.dataset.bp; renderBreathOptions(); sfx.tap(); } });
    $('#bLen').addEventListener('click', (e) => { const b = e.target.closest('[data-bl]'); if (b) { B.len = +b.dataset.bl; renderBreathOptions(); sfx.tap(); } });
    $('#bStart').onclick = startBreath;
    $('#bClose').onclick = () => finishBreath(false);
  }

  /* ---------------- distraction shield ---------------- */
  function renderShield() {
    const r = S.days[todayKey()];
    const n = (r && r.no) || 0;
    animateNumber($('#noNum'), n, 300);
    $('#noTotal').textContent = `${S.stats.noTotal} distractions resisted in total`;
  }
  function bindShield() {
    $('#noBtn').addEventListener('click', (e) => {
      const r = rec(todayKey(), true);
      r.no = (r.no || 0) + 1;
      S.stats.noTotal++;
      save();
      const btn = $('#noBtn');
      const rect = btn.getBoundingClientRect();
      const b = document.createElement('span');
      b.className = 'burst';
      b.style.left = `${(e.clientX || rect.left + rect.width / 2) - rect.left}px`;
      b.style.top = `${(e.clientY || rect.top + rect.height / 2) - rect.top}px`;
      btn.appendChild(b); setTimeout(() => b.remove(), 650);
      btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit');
      haptic(30); tone(300, .1, 'triangle', .06); tone(450, .15, 'triangle', .05, .06);
      renderShield();
      if (r.no === 1) doCheck('h14', { source: 'tool' });
      else if ([5, 10, 20].includes(r.no)) toast(`🛡️ <span><b>${r.no}</b> distractions blocked today. Strong!</span>`);
      checkAchievements();
    });
  }

  /* =========================================================
     JOURNAL
     ========================================================= */
  function renderJournal() {
    const k = todayKey();
    const r = S.days[k] || {};
    const j = r.j || {};
    $('#jDate').textContent = fmtDate(k);
    $$('.j-g').forEach((inp) => { inp.value = (j.g || [])[+inp.dataset.i] || ''; });
    $('#jLearnTxt').value = j.learn || '';
    $('#jTextTxt').value = j.text || '';
    $('#jPrompt').textContent = PROMPTS[hashStr(k + 'p') % PROMPTS.length];
    const tom = S.days[addDays(k, 1)];
    $$('.j-p').forEach((inp) => {
      const i = +inp.dataset.i;
      inp.value = (tom && tom.pr && tom.pr[i]) || '';
      inp.readOnly = !!(tom && tom.prd && tom.prd[i]);
    });
    updateWordCount();
    renderMoods();
    renderPast();
  }

  function updateWordCount() {
    const n = words($('#jTextTxt').value);
    $('#jWords').textContent = n;
    $('.word-count').classList.toggle('ok', n >= 25);
  }

  function renderPast() {
    const t = todayKey();
    const keys = Object.keys(S.days).filter((k) => k < t).sort().reverse().filter((k) => {
      const r = S.days[k];
      return typeof r.mood === 'number' || (r.j && (r.j.text || r.j.learn || (r.j.g || []).some(Boolean)));
    }).slice(0, 60);
    $('#pastEntries').innerHTML = keys.length ? keys.map((k) => {
      const r = S.days[k]; const j = r.j || {};
      const g = (j.g || []).filter((x) => (x || '').trim());
      const snippet = j.text || j.learn || g.join(', ') || 'Mood only';
      return `<details class="past">
        <summary><span class="p-m">${typeof r.mood === 'number' ? MOODS[r.mood][0] : '📄'}</span>
          <div><div class="p-d">${esc(fmtDate(k, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${Math.round(dayStats(k).p * 100)}%</div><div class="p-s">${esc(snippet.slice(0, 90))}</div></div>
          <span class="p-arrow">›</span></summary>
        <div class="p-body">${g.length ? `<h4>Grateful for</h4>${g.map((x) => '• ' + esc(x)).join('\n')}` : ''}${j.learn ? `<h4>Learned</h4>${esc(j.learn)}` : ''}${j.text ? `<h4>Journal</h4>${esc(j.text)}` : ''}${!g.length && !j.learn && !j.text ? '<span class="muted">No written entry this day.</span>' : ''}</div>
      </details>`;
    }).join('') : `<div class="empty"><div class="e-big">📔</div><b>No past entries yet</b>Your journal history will appear here.</div>`;
  }

  function bindJournal() {
    const getJ = () => { const r = rec(todayKey(), true); r.j = r.j || { g: ['', '', ''], learn: '', text: '' }; r.j.g = r.j.g || ['', '', '']; return r.j; };
    const saveSoon = debounce(save, 500);
    $$('.j-g').forEach((inp) => {
      inp.addEventListener('input', () => { getJ().g[+inp.dataset.i] = inp.value; saveSoon(); });
      inp.addEventListener('change', () => { save(); if (getJ().g.every((x) => (x || '').trim())) doCheck('h15', { source: 'tool' }); checkAchievements(); });
    });
    $('#jLearnTxt').addEventListener('input', (e) => { getJ().learn = e.target.value; saveSoon(); });
    $('#jLearnTxt').addEventListener('change', (e) => { save(); if (e.target.value.trim().length >= 3) doCheck('h26', { source: 'tool' }); checkAchievements(); });
    $('#jTextTxt').addEventListener('input', (e) => { getJ().text = e.target.value; updateWordCount(); saveSoon(); });
    $('#jTextTxt').addEventListener('change', (e) => { save(); if (words(e.target.value) >= 25) doCheck('h17', { source: 'tool' }); checkAchievements(); });
    $$('.j-p').forEach((inp) => {
      inp.addEventListener('input', () => {
        if (inp.readOnly) return;
        const tr = rec(addDays(todayKey(), 1), true);
        tr.pr = tr.pr || ['', '', '']; tr.prd = tr.prd || [false, false, false];
        tr.pr[+inp.dataset.i] = inp.value; saveSoon();
      });
      inp.addEventListener('change', () => {
        save();
        const tr = S.days[addDays(todayKey(), 1)];
        if (tr && tr.pr && tr.pr.every((x) => (x || '').trim())) doCheck('h16', { source: 'tool' });
      });
    });
  }

  /* =========================================================
     STATS
     ========================================================= */
  function renderStats() {
    const t = todayKey();
    // 30-day average
    const span = Math.min(30, diffDays(S.firstDay, t) + 1);
    let sum = 0;
    for (let i = 0; i < span; i++) sum += dayStats(addDays(t, -i)).p;
    const avg = span ? Math.round((sum / span) * 100) : 0;
    const tiles = [
      ['🔥', currentStreak(), 'Current streak'],
      ['🏅', bestStreak(), 'Best streak'],
      ['💎', perfectDays(), 'Perfect days'],
      ['✅', totalChecks(), 'Total checks'],
      ['📈', avg + '%', '30-day average'],
      ['⏱️', S.stats.timerMin, 'Timer minutes'],
    ];
    $('#tiles').innerHTML = tiles.map(([i, v, l], n) => `<div class="tile" style="animation-delay:${n * 50}ms"><div class="t-i">${i}</div><div class="t-v">${v}</div><div class="t-l">${l}</div></div>`).join('');

    // challenge grid
    const cd = challengeDay();
    $('#chalRound').textContent = `Round ${S.round} · started ${fmtDate(S.start, { month: 'short', day: 'numeric' })}`;
    $('#chalGrid').innerHTML = Array.from({ length: 30 }, (_, i) => {
      const k = addDays(S.start, i);
      const s = dayStats(k);
      const fut = i + 1 > cd;
      const lvl = fut ? '' : s.p >= 1 ? 'l4' : s.p >= .7 ? 'l3' : s.p >= .4 ? 'l2' : s.p > 0 ? 'l1' : '';
      const missed = !fut && k !== t && s.done === 0;
      return `<button class="cg ${lvl}${fut ? ' future' : ''}${k === t ? ' today' : ''}${missed ? ' missed' : ''}" data-day="${k}" ${fut ? 'disabled' : ''} style="animation-delay:${i * 15}ms">${s.p >= 1 && !fut ? '★' : i + 1}</button>`;
    }).join('');

    // last 7 days
    $('#weekBars').innerHTML = Array.from({ length: 7 }, (_, i) => {
      const k = addDays(t, i - 6);
      const p = dayStats(k).p;
      return `<div class="wb${k === t ? ' today' : ''}"><span class="wb-v">${Math.round(p * 100)}%</span><div class="wb-track"><div class="wb-fill" data-h="${p * 100}"></div></div><span class="wb-l">${parseKey(k).toLocaleDateString([], { weekday: 'narrow' })}</span></div>`;
    }).join('');
    requestAnimationFrame(() => requestAnimationFrame(() => $$('.wb-fill').forEach((el) => { el.style.height = el.dataset.h + '%'; })));

    // heatmap: 18 weeks, columns = weeks (Sun→Sat)
    const weeks = 18;
    const dow = parseKey(t).getDay();
    const startK = addDays(t, -((weeks - 1) * 7 + dow));
    let cells = '';
    for (let i = 0; i < weeks * 7; i++) {
      const k = addDays(startK, i);
      if (k > t) { cells += '<i class="fut"></i>'; continue; }
      const p = dayStats(k).p;
      const lvl = p >= 1 ? 'l4' : p >= .7 ? 'l3' : p >= .4 ? 'l2' : p > 0 ? 'l1' : '';
      cells += `<i class="${lvl}${k === t ? ' today' : ''}" data-day="${k}" title="${k}"></i>`;
    }
    $('#heatmap').innerHTML = cells;

    // habit strength
    const a = activeHabits();
    const rows = a.map((h) => {
      let d = 0;
      for (let i = 0; i < span; i++) { const r = S.days[addDays(t, -i)]; if (r && r.done && r.done[h.id]) d++; }
      return { h, p: span ? d / span : 0 };
    }).sort((x, y) => y.p - x.p || x.h.n - y.h.n);
    const row = ({ h, p }) => `<div class="st-row"><span class="st-e">${esc(h.emoji || '•')}</span><div><div class="st-t">#${h.n} ${esc(h.text)}</div><div class="bar"><i data-w="${p * 100}"></i></div></div><span class="st-p">${Math.round(p * 100)}%</span></div>`;
    const strong = rows.filter((x) => x.p >= .5), weak = rows.filter((x) => x.p < .5);
    $('#strength').innerHTML = rows.length
      ? `${strong.length ? `<div class="st-sep">💪 Strong (50%+)</div>${strong.map(row).join('')}` : ''}${weak.length ? `<div class="st-sep">🌱 Needs work</div>${weak.map(row).join('')}` : ''}`
      : '<p class="muted">No habits.</p>';
    requestAnimationFrame(() => requestAnimationFrame(() => $$('#strength .bar i').forEach((el) => { el.style.width = el.dataset.w + '%'; })));

    // achievements
    const got = Object.keys(S.ach).length;
    $('#achCount').textContent = `${got}/${ACH.length}`;
    $('#achGrid').innerHTML = ACH.map((x) => `<button class="ach${S.ach[x.id] ? '' : ' locked'}${UI.newAch && UI.newAch.has(x.id) ? ' new' : ''}" data-ach="${x.id}"><span class="a-i">${x.icon}</span><span class="a-n">${esc(x.name)}</span></button>`).join('');
    UI.newAch = null;
  }

  function showDay(k) {
    const r = S.days[k] || { done: {} };
    const s = dayStats(k);
    const hs = k === todayKey() ? activeHabits() : S.habits.slice().sort((a, b) => a.n - b.n).filter((h) => r.done[h.id] || !h.hidden);
    const done = hs.filter((h) => r.done[h.id]).sort((a, b) => r.done[a.id] - r.done[b.id]);
    const notDone = hs.filter((h) => !r.done[h.id]);
    const pr = (r.pr || []).filter((x) => (x || '').trim());
    openSheet(`
      <h3>${esc(fmtDate(k))}</h3>
      <p class="s-sub">${s.done} of ${s.total || activeHabits().length} habits · ${Math.round(s.p * 100)}%${typeof r.mood === 'number' ? ` · ${MOODS[r.mood][0]} ${MOODS[r.mood][1]}` : ''}${r.water ? ` · 💧 ${fmtL(r.water)}` : ''}${r.focus ? ` · ⏱️ ${r.focus} min` : ''}${r.no ? ` · 🛡️ ${r.no}` : ''}</p>
      ${pr.length ? `<label>Priorities</label><ul class="dd-list">${(r.pr || []).map((x, i) => (x || '').trim() ? `<li class="${r.prd && r.prd[i] ? '' : 'no'}">${r.prd && r.prd[i] ? '✅' : '⬜'} ${esc(x)}</li>` : '').join('')}</ul>` : ''}
      <label>Completed</label>
      <ul class="dd-list">${done.length ? done.map((h) => `<li>${esc(h.emoji || '✓')} ${esc(h.text)}<span class="dd-t">${fmtTime(r.done[h.id])}</span></li>`).join('') : '<li class="no">Nothing checked this day</li>'}</ul>
      ${notDone.length && s.done ? `<label>Missed</label><ul class="dd-list">${notDone.map((h) => `<li class="no">${esc(h.emoji || '•')} ${esc(h.text)}</li>`).join('')}</ul>` : ''}
      <div class="btn-row"><button class="btn ghost" data-close>Close</button></div>`);
  }

  function bindStats() {
    $('#view-stats').addEventListener('click', (e) => {
      const d = e.target.closest('[data-day]');
      if (d && !d.disabled) { showDay(d.dataset.day); return; }
      const a = e.target.closest('[data-ach]');
      if (a) {
        const x = ACH.find((y) => y.id === a.dataset.ach);
        toast(`${x.icon} <span><b>${esc(x.name)}</b>: ${esc(x.desc)}${S.ach[x.id] ? ` · unlocked ${esc(fmtDate(S.ach[x.id], { month: 'short', day: 'numeric' }))}` : ' · locked'}</span>`, { ms: 3200 });
      }
    });
  }

  /* =========================================================
     SETTINGS
     ========================================================= */
  let deferredInstall = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; if (UI.view === 'settings') renderSettings(); });
  window.addEventListener('appinstalled', () => { deferredInstall = null; toast('📲 <span>App installed!</span>'); });

  const sw = (key, label, sub) => `<div class="set-row"><div class="s-l"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div><label class="switch"><input type="checkbox" data-set="${key}" ${S.settings[key] ? 'checked' : ''}><span></span></label></div>`;

  function renderSettings() {
    const st = S.settings;
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(st[key]) === String(v) ? 'on' : ''}" data-seg="${key}" data-val="${v}">${l}</button>`).join('')}</div>`;
    const habits = S.habits.slice().sort((a, b) => a.n - b.n);
    $('#settingsBody').innerHTML = `
      ${deferredInstall ? `<div class="banner"><span class="b-ico">📲</span><div><b>Install the app</b>Add Discipline to your home screen for a full-screen, offline experience.</div><button class="btn small primary" id="installBtn">Install</button></div>` : ''}
      <div class="set-group"><h4>Profile</h4><div class="set-card">
        <div class="set-row"><div class="s-l"><b>Your name</b><small>Used in the greeting</small></div><input class="set-input" id="setName" maxlength="20" placeholder="Name" value="${esc(st.name)}"></div>
      </div></div>

      <div class="set-group"><h4>Appearance</h4><div class="set-card">
        <div class="set-row"><div class="s-l"><b>Theme</b></div>${seg('theme', [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']])}</div>
        <div class="set-row"><div class="s-l"><b>Accent</b></div><div class="swatches">${Object.entries(ACCENTS).map(([k, [a, b]]) => `<button class="swatch${st.accent === k ? ' on' : ''}" data-accent="${k}" style="background:linear-gradient(135deg,${a},${b})" aria-label="${k}"></button>`).join('')}</div></div>
      </div></div>

      <div class="set-group"><h4>Discipline rules</h4><div class="set-card">
        <div class="set-row"><div class="s-l"><b>Streak goal</b><small>Min. % of habits per day to keep your streak</small></div>
          <select class="set-input" id="setThreshold">${[50, 60, 70, 80, 90, 100].map((v) => `<option value="${v}" ${st.threshold === v ? 'selected' : ''}>${v}%</option>`).join('')}</select></div>
        <div class="set-row"><div class="s-l"><b>New day starts at</b><small>For night owls: your list resets at this hour</small></div>
          <select class="set-input" id="setDayStart">${[0, 1, 2, 3, 4, 5].map((v) => `<option value="${v}" ${st.dayStart === v ? 'selected' : ''}>${v === 0 ? '12:00 AM' : v + ':00 AM'}</option>`).join('')}</select></div>
        ${sw('hold', 'Hold to check', 'Press and hold to check a habit, which stops accidental taps')}
      </div></div>

      <div class="set-group"><h4>Feedback</h4><div class="set-card">
        ${sw('sound', 'Sounds', 'Soft tones on check, timers and breathing')}
        ${sw('haptics', 'Vibration', 'Haptic feedback (Android)')}
      </div></div>

      <div class="set-group"><h4>Habits (${activeHabits().length} active)</h4><div class="set-card" id="hmList">
        ${habits.map((h) => `<div class="hm-row${h.hidden ? ' off' : ''}" data-hid="${h.id}"><span class="hm-e">${esc(h.emoji || '•')}</span><div class="hm-t">#${h.n} ${esc(h.text)}<small>${CATS.find((c) => c.id === h.cat)?.label || ''}${h.custom ? ' · custom' : ''}</small></div><button class="icon-btn" data-edit="${h.id}" aria-label="Edit">✏️</button><label class="switch"><input type="checkbox" data-vis="${h.id}" ${h.hidden ? '' : 'checked'}><span></span></label></div>`).join('')}
        <div class="set-row btnrow" id="addHabit"><span class="s-ico">➕</span><div class="s-l"><b>Add a custom habit</b></div></div>
      </div></div>

      <div class="set-group"><h4>Challenge</h4><div class="set-card">
        <div class="set-row"><div class="s-l"><b>Round ${S.round}</b><small>Started ${esc(fmtDate(S.start, { month: 'long', day: 'numeric', year: 'numeric' }))} · day ${challengeDay()}</small></div></div>
        <div class="set-row btnrow" id="restartChal"><span class="s-ico">🔄</span><div class="s-l"><b>Start a new 30-day round</b><small>Keeps your history, streaks and achievements</small></div></div>
      </div></div>

      <div class="set-group"><h4>Your data</h4><div class="set-card">
        <div class="set-row btnrow" id="exportBtn"><span class="s-ico">📤</span><div class="s-l"><b>Export backup</b><small>Save a .json file of all your progress</small></div></div>
        <div class="set-row btnrow" id="importBtn"><span class="s-ico">📥</span><div class="s-l"><b>Import backup</b><small>Restore from a .json file</small></div></div>
        <div class="set-row btnrow" id="resetBtn"><span class="s-ico">🗑️</span><div class="s-l"><b style="color:var(--bad)">Reset everything</b><small>Permanently delete all data on this device</small></div></div>
      </div></div>
      <input type="file" id="importFile" accept="application/json,.json" hidden>

      <div class="about"><b>Discipline · 30 Days</b><br>Small steps, done daily, create big changes.<br>Your data stays on this device. No account, no tracking.</div>`;
  }

  function habitEditor(h) {
    const isNew = !h;
    h = h || { emoji: '⭐', text: '', sub: '', cat: 'day' };
    openSheet(`
      <h3>${isNew ? 'New habit' : 'Edit habit'}</h3>
      <p class="s-sub">${isNew ? 'Add a habit of your own to the daily checklist.' : `Habit #${h.n}. Edits don't change today's check status.`}</p>
      <label>Emoji</label><input class="field" id="eEmoji" maxlength="8" value="${esc(h.emoji)}">
      <label>Habit</label><input class="field" id="eText" maxlength="80" placeholder="e.g. Practice guitar 15 min" value="${esc(h.text)}">
      <label>Detail (optional)</label><input class="field" id="eSub" maxlength="60" value="${esc(h.sub || '')}">
      <label>Time of day</label><div class="chips small" id="eCat">${CATS.map((c) => `<button class="chip${h.cat === c.id ? ' on' : ''}" data-cat="${c.id}">${c.icon} ${c.label}</button>`).join('')}</div>
      <div class="btn-row">${!isNew && h.custom ? '<button class="btn danger" id="eDel">Delete</button>' : '<button class="btn ghost" data-close>Cancel</button>'}<button class="btn primary" id="eSave">Save</button></div>`, (body) => {
      let cat = h.cat;
      $('#eCat', body).addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; cat = b.dataset.cat; $$('#eCat .chip', body).forEach((x) => x.classList.toggle('on', x === b)); });
      $('#eSave', body).onclick = () => {
        const text = $('#eText', body).value.trim();
        if (!text) { $('#eText', body).focus(); return; }
        const emoji = $('#eEmoji', body).value.trim() || '⭐';
        const sub = $('#eSub', body).value.trim();
        if (isNew) {
          const n = S.nextNum++;
          S.habits.push({ id: 'c' + n + '_' + Date.now().toString(36), n, text, sub, emoji, cat, tool: null, hidden: false, custom: true });
          toast('➕ <span>Habit added</span>');
        } else {
          Object.assign(habitById(h.id), { text, sub, emoji, cat });
          toast('✏️ <span>Habit updated</span>');
        }
        syncTodayTotal(); save(); closeSheet(); renderSettings(); renderToday();
      };
      const del = $('#eDel', body);
      if (del) del.onclick = () => {
        S.habits = S.habits.filter((x) => x.id !== h.id);
        syncTodayTotal(); save(); closeSheet(); renderSettings(); renderToday();
        toast('🗑️ <span>Habit deleted</span>');
      };
    });
  }

  function syncTodayTotal() { const r = S.days[todayKey()]; if (r) r.t = activeHabits().length; }

  function exportData() {
    const blob = new Blob([JSON.stringify({ app: 'discipline30', exported: new Date().toISOString(), data: S }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `discipline-backup-${todayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('📤 <span>Backup exported</span>');
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const data = parsed && parsed.data ? parsed.data : parsed;
        if (!data || !Array.isArray(data.habits) || typeof data.days !== 'object') throw new Error('bad');
        openSheet(`<div class="big-emoji">📥</div><h3 class="center">Restore this backup?</h3><p class="s-sub center">${Object.keys(data.days).length} days of history. This replaces the data currently on this device.</p><div class="btn-row"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="doImport">Restore</button></div>`, (body) => {
          $('#doImport', body).onclick = () => {
            S = normalize(data); save(); closeSheet(); applyTheme(); renderAll(); renderSettings();
            toast('✅ <span>Backup restored</span>');
          };
        });
      } catch (e) { toast('⚠️ <span>That file is not a valid backup.</span>'); }
    };
    reader.readAsText(file);
  }

  function bindSettings() {
    const root = $('#settingsBody');
    root.addEventListener('click', (e) => {
      const t = e.target;
      const segB = t.closest('[data-seg]');
      if (segB) { S.settings[segB.dataset.seg] = segB.dataset.val; save(); applyTheme(); renderSettings(); sfx.tap(); return; }
      const ac = t.closest('[data-accent]');
      if (ac) { S.settings.accent = ac.dataset.accent; save(); applyTheme(); renderSettings(); sfx.tap(); return; }
      const ed = t.closest('[data-edit]');
      if (ed) { habitEditor(habitById(ed.dataset.edit)); return; }
      if (t.closest('#addHabit')) { habitEditor(null); return; }
      if (t.closest('#installBtn') && deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; renderSettings(); }); return; }
      if (t.closest('#exportBtn')) { exportData(); return; }
      if (t.closest('#importBtn')) { $('#importFile').click(); return; }
      if (t.closest('#restartChal')) {
        openSheet(`<div class="big-emoji">🔄</div><h3 class="center">Start round ${S.round + 1}?</h3><p class="s-sub center">Day 1 becomes today. Your history, streaks, XP and achievements are kept.</p><div class="btn-row"><button class="btn ghost" data-close>Cancel</button><button class="btn primary" id="doRestart">Start</button></div>`, (body) => {
          $('#doRestart', body).onclick = () => { S.start = todayKey(); S.round++; save(); closeSheet(); renderAll(); renderSettings(); toast('🚀 <span>New round started. Day 1!</span>'); };
        });
        return;
      }
      if (t.closest('#resetBtn')) {
        openSheet(`<div class="big-emoji">⚠️</div><h3 class="center">Reset everything?</h3><p class="s-sub center">This permanently deletes all your habits, history and achievements. Type <b>RESET</b> to confirm.</p><input class="field" id="resetTxt" placeholder="RESET" autocomplete="off"><div class="btn-row"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="doReset" disabled>Delete all</button></div>`, (body) => {
          const inp = $('#resetTxt', body), b = $('#doReset', body);
          inp.oninput = () => { b.disabled = inp.value.trim().toUpperCase() !== 'RESET'; };
          b.onclick = () => {
            localStorage.removeItem(KEY); localStorage.removeItem(TIMER_KEY);
            S = defaultState(); S.start = S.firstDay = todayKey(); save();
            tReset(); closeSheet(); applyTheme(); renderAll(); renderSettings(); toast('🧹 <span>All data reset. Fresh start!</span>');
          };
        });
      }
    });
    root.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.set) { S.settings[t.dataset.set] = t.checked; save(); if (t.dataset.set === 'hold') toast(t.checked ? '👆 <span>Hold to check is on</span>' : '👆 <span>Tap to check is on</span>'); return; }
      if (t.dataset.vis) {
        const h = habitById(t.dataset.vis); h.hidden = !t.checked;
        syncTodayTotal(); save();
        renderSettings(); renderToday();
        return;
      }
      if (t.id === 'setThreshold') { S.settings.threshold = +t.value; save(); return; }
      if (t.id === 'setDayStart') { S.settings.dayStart = +t.value; save(); UI.curKey = todayKey(); renderToday(); return; }
      if (t.id === 'importFile' && t.files[0]) { importData(t.files[0]); t.value = ''; }
    });
    root.addEventListener('input', debounce((e) => {
      if (e.target.id === 'setName') { S.settings.name = e.target.value.trim(); save(); renderHeader(); }
    }, 300));
  }

  /* =========================================================
     NAVIGATION, SHEETS, OVERLAYS
     ========================================================= */
  const VIEWS = ['today', 'tools', 'journal', 'stats', 'settings'];

  function goView(v, target, { fromPop = false } = {}) {
    if (!VIEWS.includes(v)) v = 'today';
    const prev = UI.view;
    if (!fromPop) {
      if (prev === 'today' && v !== 'today') history.pushState({ view: v }, '');
      else if (v === 'today' && prev !== 'today' && history.state && history.state.view) { UI.ignorePop = true; history.back(); }
      else if (v !== 'today') history.replaceState({ view: v }, '');
    }
    UI.view = v;
    $$('.view').forEach((s) => s.classList.toggle('active', s.dataset.view === v));
    $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.go === v));
    $('#tabInd').style.transform = `translateX(${VIEWS.indexOf(v) * 100}%)`;
    if (v === 'today') renderToday();
    if (v === 'tools') { renderTimer(); renderBreathOptions(); renderShield(); }
    if (v === 'journal') renderJournal();
    if (v === 'stats') renderStats();
    if (v === 'settings') renderSettings();
    if (target) setTimeout(() => { const el = $(target); el && el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
    else if (prev !== v) window.scrollTo({ top: 0 });
  }

  function pushOverlay(name) { UI.overlay = name; history.pushState({ overlay: name, view: UI.view }, ''); }
  function popOverlay() {
    const had = UI.overlay; UI.overlay = null;
    if (had && history.state && history.state.overlay) { UI.ignorePop = true; history.back(); }
  }

  function openSheet(html, onMount) {
    const wrap = $('#sheet');
    $('#sheetBody').innerHTML = html;
    wrap.classList.add('open'); wrap.setAttribute('aria-hidden', 'false');
    if (UI.overlay !== 'sheet') pushOverlay('sheet');
    onMount && onMount($('#sheetBody'));
  }
  function closeSheet(fromPop) {
    const wrap = $('#sheet');
    if (!wrap.classList.contains('open')) return;
    wrap.classList.remove('open'); wrap.setAttribute('aria-hidden', 'true');
    if (!fromPop && UI.overlay === 'sheet') popOverlay(); else if (fromPop) UI.overlay = null;
  }

  window.addEventListener('popstate', (e) => {
    if (UI.ignorePop) { UI.ignorePop = false; return; }
    if (UI.overlay === 'sheet') { closeSheet(true); return; }
    if (UI.overlay === 'breath') { UI.overlay = null; finishBreath(false); return; }
    const v = (e.state && e.state.view) || 'today';
    goView(v, null, { fromPop: true });
  });

  /* =========================================================
     GLOBAL BINDINGS
     ========================================================= */
  function bindGlobal() {
    $('#tabbar').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { goView(b.dataset.go); haptic(6); } });
    $('#filterChips').addEventListener('click', (e) => { const b = e.target.closest('[data-filter]'); if (b) { UI.filter = b.dataset.filter; renderHabits(); sfx.tap(); } });
    $('#sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet' || e.target.closest('[data-close]')) closeSheet(); });
    $('#lvlChip').onclick = () => {
      const lv = levelInfo();
      openSheet(`<div class="big-emoji">⭐</div><h3 class="center">Level ${lv.L} · ${lv.title}</h3><p class="s-sub center">${lv.xp} XP total · ${lv.next - lv.xp} XP to level ${lv.L + 1}</p>
        <ul class="dd-list"><li>✅ Each habit checked<span class="dd-t">+10 XP</span></li><li>💎 Each perfect day<span class="dd-t">+50 XP</span></li><li>🎯 Each focus session<span class="dd-t">+20 XP</span></li><li>🌬️ Each breathing session<span class="dd-t">+10 XP</span></li><li>🏆 Each achievement<span class="dd-t">+25 XP</span></li></ul>
        <div class="btn-row"><button class="btn primary" data-close>Got it</button></div>`);
    };
    document.addEventListener('click', (e) => {
      const m = e.target.closest('[data-mood]');
      if (m) {
        const r = rec(todayKey(), true);
        const v = +m.dataset.mood;
        r.mood = r.mood === v ? null : v;
        save(); renderMoods(); haptic(10); sfx.tap();
        return;
      }
      const d = e.target.closest('[data-dismiss]');
      if (d) { S.dismissed[d.dataset.dismiss] = true; save(); renderBanner(); }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { checkNewDay(); if (T.running) tTick(); }
    });
  }

  function checkNewDay() {
    const k = todayKey();
    if (UI.curKey && k !== UI.curKey) {
      UI.curKey = k;
      UI.filter = 'all';
      renderAll();
      toast('🌅 <span><b>New day!</b> Your checklist has been reset.</span>', { ms: 3500 });
      checkAchievements();
    }
    UI.curKey = k;
  }

  function renderAll() {
    renderToday();
    if (UI.view === 'tools') { renderTimer(); renderShield(); }
    if (UI.view === 'journal') renderJournal();
    if (UI.view === 'stats') renderStats();
  }

  /* =========================================================
     INIT
     ========================================================= */
  function init() {
    if (fresh) { S.start = S.firstDay = todayKey(); save(); }
    applyTheme();
    UI.curKey = todayKey();
    syncTodayTotal(); save();
    checkAchievements(true);
    UI.lastLevel = levelInfo().L;
    restoreTimer();
    bindGlobal(); bindHabitList(); bindPriorities(); bindWater(); bindTimer(); bindBreath(); bindShield(); bindJournal(); bindStats(); bindSettings();
    history.replaceState({ view: 'today' }, '');
    renderToday();
    renderBreathOptions();
    const go = new URLSearchParams(location.search).get('go');
    if (go && VIEWS.includes(go) && go !== 'today') goView(go);
    setInterval(checkNewDay, 15000);
    setInterval(renderHeader, 60000);

    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          nw && nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && navigator.serviceWorker.controller) {
              toast('✨ <span>A new version is ready</span>', { action: 'Update', ms: 10000, onAction: () => location.reload() });
            }
          });
        });
      }).catch(() => {});
    }
  }

  init();
})();
