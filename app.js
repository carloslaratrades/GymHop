'use strict';
{
// ---------- helpers ----------
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-5);
const LB = 0.45359237;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmtDate = (t) => { const d = new Date(t); return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); };
const fmtDur = (min) => min >= 60 ? Math.floor(min / 60) + 'h ' + Math.round(min % 60) + 'm' : Math.round(min) + 'm';
const fmtClock = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtN = (n) => Number(n).toLocaleString('en-US');
const MUSCLES = ['Upper chest', 'Middle chest', 'Lower chest', 'Front delts', 'Side delts', 'Rear delts', 'Biceps', 'Brachialis', 'Forearm flexors', 'Forearm extensors', 'Triceps long head', 'Triceps lateral head', 'Upper traps', 'Middle back', 'Lats', 'Lower back', 'Upper abs', 'Lower abs', 'Obliques', 'Serratus', 'Hip flexors', 'Glute max', 'Glute med', 'Outer thigh', 'Inner thigh', 'Outer quad', 'Center quad', 'Inner quad (teardrop)', 'Outer hamstrings', 'Inner hamstrings', 'Calves (gastrocnemius)', 'Calves (soleus)', 'Shins', 'Full body', 'Other'];
const EQUIP = ['Barbell', 'Dumbbell', 'Kettlebell', 'Bodyweight', 'Machine', 'Cable', 'Smith machine'];
const FREE = ['Barbell', 'Dumbbell', 'Kettlebell', 'Bodyweight'];
const ICON = {
  home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  hist: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  prog: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  ex: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  down: '<path d="M6 9l6 6 6-6"/>', right: '<path d="M9 6l6 6-6 6"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', dots: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'
};
const svg = (n, s = 20, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

// ---------- storage ----------
const DB = {
  db: null, mem: {},
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('liftlog', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      });
    } catch (e) { this.db = null; }
  },
  async get(k) {
    if (!this.db) return this.mem[k];
    return new Promise((res) => { try { const q = this.db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(this.mem[k]); } catch (e) { res(this.mem[k]); } });
  },
  async set(k, v) {
    this.mem[k] = v;
    if (!this.db) return;
    return new Promise((res) => { try { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } });
  }
};

// ---------- state ----------
const S = { gyms: [], exercises: [], workouts: [], routines: [], settings: {}, active: null, tab: 'home', idx: new Map(), exFilter: 'all', exQuery: '', layer: null, rest: null };
const DEFAULT_GYMS = [
  { id: 'wg', name: 'World Gym', city: 'Playa del Carmen', unit: 'lb', bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
  { id: 'pf', name: 'Planet Fitness', city: 'Atlanta', unit: 'lb', bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
  { id: 'ap', name: 'Apartment Gym', city: 'Playa del Carmen', unit: 'kg', bar: 20, plates: [20, 10, 5, 2.5, 1.25] },
  { id: 'ot', name: 'Other / travel', city: '', unit: 'lb', bar: 45, plates: [45, 35, 25, 10, 5, 2.5] }
];
const save = (k) => DB.set(k, S[k]);
const gym = (id) => S.gyms.find((g) => g.id === (id || S.settings.gym)) || S.gyms[0];
const exById = (id) => S.exercises.find((e) => e.id === id);
const unit = () => gym().unit;
const exUnit = (exId, gymId) => { const e = exById(exId); const g = gym(gymId); return (e && e.units && e.units[g.id]) || g.unit; };
const toDisp = (kg, u = unit()) => { if (kg == null || kg === '') return ''; const v = u === 'lb' ? kg / LB : kg; const step = u === 'lb' ? 0.5 : 0.25; return String(Math.round(v / step) * step); };
const toKg = (v, u = unit()) => { const n = parseFloat(String(v).replace(',', '.')); if (isNaN(n)) return null; return u === 'lb' ? n * LB : n; };

function seedExercises() {
  return SEED.ex.map(([name, primary, secondary, equip, scope]) => ({ id: uid(), name, primary, secondary, equip, scope, rest: null }));
}
function buildIndex() {
  S.idx = new Map(); S.cnt = new Map(); S.sess = new Map();
  S.workouts.sort((a, b) => b.start - a.start);
  S.workouts.forEach((w, wi) => w.ex.forEach((en) => {
    if (!S.idx.has(en.e)) S.idx.set(en.e, []);
    const l = S.idx.get(en.e); if (l[l.length - 1] !== wi) l.push(wi);
    S.cnt.set(en.e, (S.cnt.get(en.e) || 0) + en.s.length);
  }));
}
const setsCount = (exId) => S.cnt.get(exId) || 0;
const lastUsed = (exId) => { const l = S.idx.get(exId); return l && l.length ? S.workouts[l[0]].start : 0; };
function previousSets(exId, gymId) {
  const ex = exById(exId); const list = S.idx.get(exId) || [];
  let wi = list.find((i) => ex && ex.scope === 'shared' ? true : S.workouts[i].gym === gymId);
  let other = false;
  if (wi === undefined && list.length) { wi = list[0]; other = true; }
  if (wi === undefined) return null;
  const en = S.workouts[wi].ex.find((x) => x.e === exId);
  return { sets: en.s, other, gym: S.workouts[wi].gym };
}

async function load() {
  await DB.open();
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* */ }
  S.settings = (await DB.get('settings')) || { gym: 'wg', rest: 60, wake: 'workout' };
  S.gyms = (await DB.get('gyms')) || DEFAULT_GYMS.map((g) => ({ ...g }));
  S.exercises = (await DB.get('exercises')) || seedExercises();
  S.workouts = (await DB.get('workouts')) || [];
  S.routines = (await DB.get('routines')) || [];
  S.active = (await DB.get('active')) || null;
  S.body = (await DB.get('body')) || [];
  S.rest = S.active && S.active.rest && S.active.rest.end > Date.now() - 20000 ? S.active.rest : null;
  buildIndex();
  if (!(await DB.get('exercises'))) { save('exercises'); save('gyms'); save('settings'); }
  render();
  setTimeout(checkForgotten, 400);
}

// ---------- wake lock ----------
let wakeLock = null;
async function updateWake() {
  const want = S.settings.wake === 'always' || (S.settings.wake === 'workout' && S.active);
  try {
    if (want && !wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { updateWake(); tickRest(); } });

// ---------- rest timer ----------
let audioCtx = null;
function ctx() { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); return audioCtx; }
function strike(c, out, t, vol) {
  // original synthesized boxing-ring style bell: inharmonic partials with long decay
  [[1, 1], [2.32, 0.55], [4.25, 0.35], [6.63, 0.22], [9.38, 0.12]].forEach(([ratio, amp], i) => {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = 'sine'; o.frequency.value = 820 * ratio;
    const dur = 2.2 / (1 + i * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp * vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  });
}
function playSound(kind) {
  const snd = kind || S.settings.sound || 'bell'; if (snd === 'off') return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'transient';
    const c = ctx(); const vol = (S.settings.volume ?? 100) / 100;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -6; comp.ratio.value = 4;
    const master = c.createGain(); master.gain.value = 1.6 * vol; master.connect(comp); comp.connect(c.destination);
    const now = c.currentTime + 0.02;
    if (snd === 'bell') [0, 0.32, 0.64].forEach((d) => strike(c, master, now + d, 0.9));
    else if (snd === 'single') strike(c, master, now, 1);
    else [0, 0.22, 0.44].forEach((d) => { const o = c.createOscillator(); const g = c.createGain(); o.type = 'square'; o.frequency.value = 1000; g.gain.setValueAtTime(0.25, now + d); g.gain.setValueAtTime(0, now + d + 0.14); o.connect(g); g.connect(master); o.start(now + d); o.stop(now + d + 0.15); });
  } catch (e) { /* no audio */ }
}
function beep() {
  playSound();
  try { document.body.animate([{ background: '#2DD4BF' }, { background: '#0B1117' }], { duration: 700, iterations: 2 }); } catch (e) { /* */ }
}
function startRest(sec, label) {
  if (!sec) return;
  try { ctx(); } catch (e) { /* */ }
  S.rest = { end: Date.now() + sec * 1000, total: sec, label, beeped: false };
  persistRest(); schedulePush();
  tickRest();
}
// ---------- background rest alerts (Web Push via the GymHop alert server) ----------
const pushUrl = () => (S.settings.pushUrl || '').trim().replace(/\/+$/, '');
const pushOn = () => !!(pushUrl() && S.settings.pushSub);
function pushCall(path, body) {
  if (!pushOn()) return;
  try { fetch(pushUrl() + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).catch(() => {}); } catch (e) { /* offline */ }
}
function schedulePush() { if (S.rest) pushCall('/schedule', { sub: S.settings.pushSub, at: S.rest.end, title: 'Rest is over' }); }
function cancelPush() { if (S.settings.pushSub) pushCall('/cancel', { endpoint: S.settings.pushSub.endpoint }); }
function persistRest() { if (S.active) { S.active.rest = S.rest; save('active'); } }
const b64uToBytes = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
async function enablePush() {
  const st = $('#push-status'); const say = (t) => { if (st) st.textContent = t; };
  try {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) { say('Notifications only work in GymHop opened from its Home Screen icon.'); return; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { say('Notifications are not allowed. Turn them on in iPhone Settings → Notifications → GymHop.'); return; }
    const url = pushUrl(); if (!url) { say('Enter the alert server address first.'); return; }
    say('Connecting…');
    const reg = await navigator.serviceWorker.ready;
    const { publicKey } = await (await fetch(url + '/vapid')).json();
    let sub = await reg.pushManager.getSubscription();
    if (sub) { try { await sub.unsubscribe(); } catch (e) { /* */ } }
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(publicKey) });
    S.settings.pushSub = sub.toJSON(); save('settings');
    say('Background alerts are on. Try "Send test alert".');
    openSettings();
  } catch (e) { say('Could not turn on alerts: ' + (e && e.message ? e.message : e)); }
}
function tickRest() {
  const el = $('#rest');
  if (!S.rest || !S.active) { if (el.firstChild) el.innerHTML = ''; return; }
  const left = (S.rest.end - Date.now()) / 1000;
  if (left <= 0 && !S.rest.beeped) { S.rest.beeped = true; persistRest(); if (document.visibilityState === 'visible') beep(); }
  if (left < -20) { S.rest = null; persistRest(); el.innerHTML = ''; return; }
  if (!el.querySelector('.restbar')) {
    el.innerHTML = `<div class="restbar"><div class="row"><div style="flex:1;min-width:0"><div class="sub ell" id="rest-l"></div><div class="num" id="rest-t" style="font-size:28px;font-weight:800"></div></div>
    <button class="btn sm sec" data-a="rest-adj" data-v="-15">−15</button><button class="btn sm sec" data-a="rest-adj" data-v="15">+15</button><button class="btn sm pri" data-a="rest-skip">Skip</button></div>
    <div class="prog"><i id="rest-p"></i></div></div>`;
  }
  const pct = Math.max(0, Math.min(100, (left / S.rest.total) * 100));
  el.firstChild.classList.toggle('over', left <= 0);
  $('#rest-l').textContent = (left <= 0 ? 'Rest over' : 'Rest') + ' · ' + S.rest.label;
  $('#rest-t').textContent = left <= 0 ? 'Go!' : fmtClock(left);
  $('#rest-p').style.width = pct + '%';
}
setInterval(() => { if (S.rest || $('#rest').firstChild) tickRest(); if (S.active && S.tab === 'workout') { const t = $('#elapsed'); if (t) t.textContent = fmtClock((Date.now() - S.active.start) / 1000) + ' elapsed'; } }, 500);

// ---------- rendering ----------
const TABS = [['home', 'Home', 'home'], ['history', 'History', 'hist'], ['progress', 'Progress', 'prog'], ['exercises', 'Exercises', 'ex']];
function render() {
  const tab = S.tab;
  $('#tabs').innerHTML = TABS.map(([k, l, i]) => `<button data-a="tab" data-v="${k}" ${(tab === k || (tab === 'workout' && k === 'home')) ? 'aria-current="page"' : ''}>${svg(i, 22)}${l}</button>`).join('');
  const v = $('#view');
  const keep = S.lastTab === tab ? v.scrollTop : 0; S.lastTab = tab;
  v.classList.toggle('pad-rest', !!S.active);
  v.innerHTML = tab === 'home' ? viewHome() : tab === 'workout' ? viewWorkout() : tab === 'history' ? viewHistory() : tab === 'progress' ? viewProgress() : tab === 'exercises' ? viewExercises() : '';
  v.scrollTop = keep;
  if (S.kp && (tab !== 'workout' || !S.active || !S.active.ex[S.kp.ei] || !S.active.ex[S.kp.ei].s[S.kp.si])) kpClose();
  tickRest(); updateWake(); if (tab === 'progress') drawChart();
}

const IS_PREVIEW = /claude\.ai$/.test(location.hostname) || window.self !== window.top;
function weekStart(t) { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
function dashboard() {
  if (!S.workouts.length) return '';
  const goal = S.settings.weekGoal || 3; const thisWk = weekStart(Date.now()); const W = 8;
  const weeks = Array.from({ length: W }, (_, i) => ({ t: thisWk - (W - 1 - i) * 7 * 864e5, n: 0, sets: 0, vol: 0 }));
  for (const w of S.workouts) {
    const ws = weekStart(w.start); const idx = W - 1 - Math.round((thisWk - ws) / (7 * 864e5)); if (idx < 0) break; if (idx >= W) continue;
    weeks[idx].n++; w.ex.forEach((en) => en.s.forEach(([kg, r]) => { weeks[idx].sets++; weeks[idx].vol += (kg || 0) * (r || 0); }));
  }
  let streak = 0; for (let i = W - 2; i >= 0; i--) { if (weeks[i].n >= goal) streak++; else break; } if (weeks[W - 1].n >= goal) streak++;
  const max = Math.max(goal + 1, ...weeks.map((x) => x.n));
  const bw = 100 / W; const H = 120;
  const bars = weeks.map((x, i) => { const h = (x.n / max) * H; const d = new Date(x.t); return `<rect x="${i * bw + bw * 0.22}%" y="${H - h}" width="${bw * 0.56}%" height="${Math.max(h, x.n ? 2 : 0)}" rx="4" fill="${i === W - 1 ? '#5EEAD4' : '#2DD4BF'}"/><text x="${i * bw + bw / 2}%" y="${H + 16}" text-anchor="middle" font-size="10" fill="#8B98A8">${d.getMonth() + 1}/${d.getDate()}</text>`; }).join('');
  const gy = H - (goal / max) * H; const tw = weeks[W - 1]; const u = gym().unit;
  return `<div class="row" style="justify-content:space-between;margin-top:8px"><h2>Dashboard</h2></div>
  <div class="card"><div class="row" style="justify-content:space-between"><div><div style="font-weight:700">Workouts per week</div><div class="sub" style="font-size:12px">Goal ${goal} a week${streak ? ` · ${streak}-week streak` : ''}</div></div><button class="btn sm sec" data-a="goal-menu">Goal</button></div>
  <svg width="100%" height="${H + 22}" style="display:block;margin-top:10px;overflow:visible" role="img" aria-label="Workouts per week for the last 8 weeks">${bars}<line x1="0" x2="100%" y1="${gy}" y2="${gy}" stroke="#FBBF24" stroke-dasharray="4 4" stroke-width="1.5"/><text x="100%" y="${gy - 4}" text-anchor="end" font-size="10" fill="#FBBF24">goal ${goal}</text></svg></div>
  <div class="card row" style="justify-content:space-around;text-align:center"><div><div class="num" style="font-size:22px;font-weight:800">${tw.n}</div><div class="sub" style="font-size:12px">workouts this week</div></div><div><div class="num" style="font-size:22px;font-weight:800">${tw.sets}</div><div class="sub" style="font-size:12px">sets</div></div><div><div class="num" style="font-size:22px;font-weight:800">${fmtN(Math.round(Number(toDisp(tw.vol, u))))}</div><div class="sub" style="font-size:12px">${u} lifted</div></div></div>`;
}
function viewHome() {
  const g = gym(); const d = new Date();
  const stale = S.active && (Date.now() - (S.active.lastTouch || S.active.start)) > 3 * 3600e3;
  return `<div class="stack" style="gap:18px">
  <div class="row" style="justify-content:space-between"><div><div class="sub" style="font-weight:500">${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}</div><h1>${S.active ? 'Workout in progress' : 'Ready to train'}</h1></div>
  <button class="icon" data-a="settings" aria-label="Settings">${svg('gear')}</button></div>
  <div class="stack" style="gap:6px"><button class="gymcard" data-a="pick-gym" aria-label="Change gym"><span class="pin">${svg('pin', 22)}</span>
  <span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="sub" style="font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.06em">Training at</span><span style="font-size:18px;font-weight:700">${esc(g.name)}</span><span class="sub">${esc(g.city || 'No city set')} · ${g.unit === 'kg' ? 'Kilograms' : 'Pounds'}</span></span>
  <span style="color:var(--mute)">${svg('down')}</span></button><span class="sub" style="padding-left:4px;font-size:12px">Tap to switch gyms</span></div>
  ${stale ? `<div class="card" style="border-color:var(--amber)"><div style="font-weight:700">Still training?</div><div class="sub">Your workout has been open for ${fmtDur((Date.now() - S.active.start) / 60000)}.</div><div class="row" style="margin-top:10px"><button class="btn sm pri" data-a="finish">Finish it</button><button class="btn sm sec" data-a="tab" data-v="workout">Resume</button></div></div>` : ''}
  ${S.active ? `<button class="btn pri big" data-a="tab" data-v="workout">Resume workout · <span class="num">${fmtClock((Date.now() - S.active.start) / 1000)}</span></button><button class="btn danger" data-a="cancel-workout">Cancel workout</button>` : `<button class="btn pri big" data-a="start">${svg('plus', 20, 2.5)} Start empty workout</button>`}
  ${IS_PREVIEW ? '<div class="card" style="border-color:var(--amber)"><div style="font-weight:700">Preview only</div><div class="sub">Data you enter here is not kept. Use your GymHop Home Screen app to log and import.</div></div>' : ''}
  ${!DB.db && !IS_PREVIEW ? '<div class="card" style="border-color:var(--amber)"><div style="font-weight:700">Storage is off</div><div class="sub">This browser is not letting GymHop save data. Turn off Private Browsing and reopen.</div></div>' : ''}
  ${S.workouts.length ? '' : `<div class="card stack" style="gap:8px"><h2>Bring your Strong history</h2><div class="sub">Import your Strong CSV export to see previous weights, history and progress.</div><button class="btn sec" data-a="settings">Open import</button></div>`}
  <div class="stack" style="gap:10px"><div class="row" style="justify-content:space-between"><h2>Routines</h2></div>
  ${S.routines.length ? S.routines.map((r) => `<div class="list-btn"><span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-weight:700">${esc(r.name)}</span><span class="sub ell">${esc(r.ex.map((x) => (exById(x.e) || {}).name).filter(Boolean).join(', '))}</span></span><button class="btn sm sec" data-a="start-routine" data-v="${r.id}">Start</button><button class="icon" style="width:38px;height:38px" data-a="routine-menu" data-v="${r.id}" aria-label="Routine options">${svg('dots', 18)}</button></div>`).join('') : '<div class="empty">No routines yet. When you finish a workout, you can save it as a routine.</div>'}
  </div>${dashboard()}</div>`;
}

function viewWorkout() {
  const w = S.active; if (!w) { S.tab = 'home'; return viewHome(); }
  const g = gym(w.gym);
  const cards = w.ex.map((en, ei) => {
    const ex = exById(en.e) || { name: 'Deleted exercise', scope: 'gym' };
    const u = exUnit(en.e, w.gym);
    const prev = previousSets(en.e, w.gym);
    const restVal = ex.rest == null ? '' : String(ex.rest);
    const restOpts = ['', 30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((s) => `<option value="${s}" ${String(s) === restVal ? 'selected' : ''}>${s === '' ? 'Rest ' + fmtClock(S.settings.rest) + ' · default' : 'Rest ' + fmtClock(s)}</option>`).join('');
    const rows = en.s.map((st, si) => {
      const p = prev && prev.sets[si];
      const ptxt = p ? (p[0] != null ? toDisp(p[0], u) + ' × ' + p[1] : p[1] + ' reps') : '—';
      return `<div class="sw setsw" data-w="80"><div class="acts"><button class="d" data-a="set-del" data-v="${ei}:${si}">Delete</button></div><div class="fg grid setrow ${st.d ? 'done' : ''}"><button class="setn" data-a="set-menu" data-v="${ei}:${si}" aria-label="Set ${si + 1} options">${si + 1}</button>
      <button class="prev" data-a="use-prev" data-v="${ei}:${si}" ${p ? '' : 'disabled'}>${esc(ptxt)}</button>
      ${cellHtml(ei, si, 'w', st, p, u)}${cellHtml(ei, si, 'r', st, p, u)}
      <button class="chk" data-a="toggle-set" data-v="${ei}:${si}" aria-label="Complete set ${si + 1}" aria-pressed="${st.d ? 'true' : 'false'}">${svg('check', 16, 3)}</button></div></div>`;
    }).join('');
    return `<section class="ex"><div class="row" style="align-items:flex-start"><div style="flex:1;display:flex;flex-direction:column;gap:6px"><h2 style="font-size:16px">${esc(ex.name)}</h2>
    <div class="row" style="gap:6px;flex-wrap:wrap">${ex.scope === 'shared' ? '<span class="tag shared">SHARED · ALL GYMS</span>' : '<span class="tag gym">THIS GYM ONLY</span>'}</div>
    ${prev && prev.other ? `<span class="sub" style="font-size:12px">Previous is from ${esc(gym(prev.gym).name)}</span>` : ''}</div>
    <button class="icon" style="width:38px;height:38px" data-a="ex-menu" data-v="${ei}" aria-label="Exercise options">${svg('dots', 18)}</button></div>
    <div class="row" style="justify-content:flex-end;gap:6px"><select class="inline" data-f="rest" data-v="${ei}" aria-label="Rest timer for this exercise">${restOpts}</select><span class="useg" role="group" aria-label="Weight unit for this exercise"><button data-a="ex-unit" data-v="${ei}:kg" aria-pressed="${u === 'kg'}">kg</button><button data-a="ex-unit" data-v="${ei}:lb" aria-pressed="${u === 'lb'}">lb</button></span></div>
    <div class="grid h"><span>SET</span><span>PREVIOUS</span><span style="text-align:center">${u.toUpperCase()}</span><span style="text-align:center">REPS</span><span></span></div>
    ${rows}<button class="btn sm sec" data-a="add-set" data-v="${ei}">+ Add set</button></section>`;
  }).join('');
  return `<div class="whead"><div class="row"><div style="flex:1"><input class="wname" data-f="wname" value="${esc(w.name)}" aria-label="Workout name"><div class="sub num" id="elapsed">${fmtClock((Date.now() - w.start) / 1000)} elapsed</div></div>
  <button class="btn sm ghost" data-a="cancel-workout">Cancel</button><button class="btn sm pri" data-a="finish">Finish</button></div>
  <button class="tag plain" style="margin-top:8px;height:30px;display:inline-flex;align-items:center;gap:6px" data-a="pick-gym">${svg('pin', 14)}${esc(g.name)}</button></div>
  <div class="stack">${cards || '<div class="empty">Add your first exercise.</div>'}
</div>
  <div class="thumbbar"><button class="btn sec" style="flex:1" data-a="add-ex">${svg('plus', 18)} Add exercise</button><button class="btn pri" style="flex:1" data-a="finish">Finish</button></div>`;
}

function workoutSummary(w) {
  const g = gym(w.gym); let sets = 0, vol = 0;
  w.ex.forEach((en) => en.s.forEach((s) => { sets++; vol += (s[0] || 0) * (s[1] || 0); }));
  return { g, sets, vol };
}
function viewHistoryList() {
  if (!S.workouts.length) return `<h1>History</h1><div class="empty">No workouts yet. Finish a workout or import your Strong history from Settings.</div>`;
  const shown = S.workouts.slice(0, S.histLimit || 60); let last = '';
  return `<div class="stack" style="gap:8px">` + shown.map((w) => {
    const d = new Date(w.start); const m = MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    const { g, sets, vol } = workoutSummary(w);
    const head = m !== last ? `<div class="sect">${m}</div>` : ''; last = m;
    return head + `<button class="list-btn" data-a="open-workout" data-v="${w.id}"><span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-weight:700">${esc(w.name)}</span><span class="sub">${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} · ${esc(g.name)} · ${fmtDur(w.dur)} · ${sets} sets · <span style="white-space:nowrap">${fmtN(Math.round(Number(toDisp(vol, g.unit))))} ${g.unit}</span></span></span><span style="color:var(--mute)">${svg('right', 18)}</span></button>`;
  }).join('') + (S.workouts.length > shown.length ? `<button class="btn sec" data-a="more-history">Show more (${fmtN(S.workouts.length - shown.length)} older)</button>` : '') + '</div>';
}

function histHeader() {
  return `<h1 style="margin-bottom:12px">History</h1><div class="seg" style="margin-bottom:14px">${[['list', 'List'], ['cal', 'Calendar']].map(([k, l]) => `<button data-a="hist-mode" data-v="${k}" aria-pressed="${(S.histMode || 'cal') === k}">${l}</button>`).join('')}</div>`;
}
function viewHistory() {
  if (!S.workouts.length) return `<h1>History</h1><div class="empty">No workouts yet. Finish a workout or import your Strong history from Settings.</div>`;
  if ((S.histMode || 'cal') === 'list') return histHeader() + viewHistoryList();
  const now = new Date();
  if (!S.cal) S.cal = { y: now.getFullYear(), m: now.getMonth(), sel: null };
  const { y, m } = S.cal;
  const byDay = {};
  for (const w of S.workouts) { const d = new Date(w.start); if (d.getFullYear() === y && d.getMonth() === m) (byDay[d.getDate()] = byDay[d.getDate()] || []).push(w); }
  const first = new Date(y, m, 1).getDay(); const days = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push('<button class="out" tabindex="-1" aria-hidden="true"></button>');
  for (let d = 1; d <= days; d++) {
    const n = (byDay[d] || []).length; const isToday = d === now.getDate() && m === now.getMonth() && y === now.getFullYear();
    cells.push(`<button class="${n ? 'has' : ''} ${isToday ? 'today' : ''} ${S.cal.sel === d ? 'sel' : ''}" data-a="cal-day" data-v="${d}" aria-label="${MONTHS[m]} ${d}${n ? ', ' + n + ' workout' + (n > 1 ? 's' : '') : ''}">${d}${n > 1 ? `<i>${n}</i>` : ''}</button>`);
  }
  const count = Object.values(byDay).reduce((t, l) => t + l.length, 0);
  const sel = S.cal.sel && byDay[S.cal.sel] ? byDay[S.cal.sel] : null;
  const list = (sel || Object.keys(byDay).sort((a2, b2) => b2 - a2).flatMap((d) => byDay[d])).map((w) => {
    const g = gym(w.gym); const d = new Date(w.start); let sets = 0; w.ex.forEach((en) => { sets += en.s.length; });
    return `<button class="list-btn" data-a="open-workout" data-v="${w.id}"><span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-weight:700">${esc(w.name)}</span><span class="sub">${DAYS[d.getDay()].slice(0, 3)} ${MONTHS[d.getMonth()]} ${d.getDate()} · ${esc(g.name)} · ${fmtDur(w.dur)} · ${sets} sets</span></span><span style="color:var(--mute)">${svg('right', 18)}</span></button>`;
  }).join('');
  return histHeader() + `<div class="card stack" style="gap:10px">
  <div class="row" style="justify-content:space-between"><button class="icon" data-a="cal-move" data-v="-1" aria-label="Previous month" style="transform:scaleX(-1)">${svg('right', 18)}</button>
  <div style="text-align:center"><div style="font-weight:800;font-size:18px">${MONTHS[m]} ${y}</div><div class="sub" style="font-size:12px">${count} workout${count === 1 ? '' : 's'}</div></div>
  <button class="icon" data-a="cal-move" data-v="1" aria-label="Next month">${svg('right', 18)}</button></div>
  <div class="cal">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<span class="dow">${x}</span>`).join('')}${cells.join('')}</div></div>
  <div class="sect">${sel ? `${MONTHS[m]} ${S.cal.sel}` : `All of ${MONTHS[m]}`}</div><div class="stack" style="gap:8px">${list || '<div class="empty">No workouts this month.</div>'}</div>`;
}

function exerciseRows(mode) {
  const q = S.exQuery.trim().toLowerCase();
  const sixMo = Date.now() - 182 * 864e5;
  let list = S.exercises.map((e) => ({ e, n: setsCount(e.id), last: lastUsed(e.id) }));
  if (q) list = list.filter((x) => x.e.name.toLowerCase().includes(q) || (x.e.primary || '').toLowerCase().split(/[\s()]+/).some((wd) => wd.startsWith(q)));
  const mf = mode === 'browse' && !S.exQuery ? muscleFilter() : null;
  if (mf) list = list.filter((x) => mf.includes(x.e.primary));
  if (S.exFilter === 'stale') list = list.filter((x) => x.last < sixMo);
  if (S.exFilter === 'low') list = list.filter((x) => x.n < 100);
  list.sort((a, b) => b.n - a.n || a.e.name.localeCompare(b.e.name));
  const sel = S.cleanup ? S.sel || [] : null;
  const rows = list.map(({ e, n, last }) => `<div class="sw" data-id="${e.id}"><div class="acts"><button class="m" data-a="ex-merge" data-v="${e.id}">Merge</button><button class="d" data-a="ex-delete" data-v="${e.id}">Delete</button></div>
    <button class="fg" data-a="${sel ? 'ex-select' : mode === 'add' ? 'ex-add' : 'ex-open'}" data-v="${e.id}">${sel ? `<span class="ck ${sel.includes(e.id) ? 'on' : ''}">${sel.includes(e.id) ? svg('check', 14, 3.5) : ''}</span>` : ''}
    <span style="flex:1;display:flex;flex-direction:column;gap:3px"><span style="font-weight:600">${esc(e.name)}</span><span class="sub" style="font-size:12px">${esc(e.primary || 'No muscle set')} · ${fmtN(n)} sets${last ? ' · last ' + MONTHS[new Date(last).getMonth()] + ' ' + new Date(last).getFullYear() : ''}</span></span>
    ${last && last < sixMo ? '<span class="tag amber">UNUSED</span>' : ''}</button></div>`).join('');
  const qRaw = S.exQuery.trim();
  const create = qRaw && !S.exercises.some((e) => e.name.toLowerCase() === q) ? `<button class="list-btn" data-a="ex-create"><span class="pin" style="width:36px;height:36px">${svg('plus', 18)}</span><span>Create “${esc(qRaw)}”</span></button>` : '';
  return { html: rows + create, count: list.length };
}
function exerciseListBlock(mode) {
  const { html, count } = exerciseRows(mode);
  const n = S.cleanup ? (S.sel || []).length : 0;
  return `<label class="row search" style="padding:0 12px">${svg('search', 18)}<input id="exq" class="search" style="border:none;flex:1;padding:0;height:44px;background:none" type="search" placeholder="Search exercises or muscles" value="${esc(S.exQuery)}" aria-label="Search exercises"></label>
  <div class="chips">${[['all', 'All'], ['stale', 'Unused 6+ months'], ['low', 'Under 100 sets']].map(([k, l]) => `<button class="chip" data-a="ex-filter" data-v="${k}" aria-pressed="${S.exFilter === k}">${l}</button>`).join('')}</div>
  <div class="row" style="justify-content:space-between"><span class="sub" style="font-size:12px">${S.cleanup ? 'Tap exercises to select them.' : 'Swipe left on an exercise to merge or delete it.'} ${count} shown</span><button class="btn sm sec" style="white-space:nowrap;flex-shrink:0" data-a="cleanup">${S.cleanup ? 'Done' : 'Clean up'}</button></div>
  <div class="stack" id="exlist" style="gap:8px">${html || '<div class="empty">No exercises match.</div>'}</div>
  ${S.cleanup && n ? `<div class="row" style="position:sticky;bottom:0;padding:10px 0;background:var(--s1)"><button class="btn" style="flex:1;background:#2C5C8F" data-a="bulk-merge">Merge ${n}</button><button class="btn" style="flex:1;background:var(--red);color:#fff" data-a="bulk-delete">Delete ${n}</button></div>` : ''}`;
}
function viewExercises() {
  const mf = muscleFilter();
  const label = S.bm.group ? (S.bm.sub === 'all' ? BM_GROUPS[S.bm.group].name : BM_NAMES[S.bm.sub]) : '';
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px"><h1>Exercises</h1><button class="icon" data-a="settings" aria-label="Settings">${svg('gear')}</button></div><div class="stack">${S.exQuery ? '' : bodyMap()}
  ${mf ? `<div class="row" style="justify-content:space-between"><h2>${esc(label)}</h2><button class="btn sm ghost" data-a="bm-clear">Show all</button></div>` : ''}${exerciseListBlock('browse')}</div>`;
}

// ---------- body map ----------
const BM_NAMES = { upperchest: 'Upper chest', midchest: 'Middle chest', lowerchest: 'Lower chest', frontdelts: 'Front delts', sidedelts: 'Side delts', reardelts: 'Rear delts', biceps: 'Biceps', brachialis: 'Brachialis', flexors: 'Forearm flexors', extensors: 'Forearm extensors', upperabs: 'Upper abs', lowerabs: 'Lower abs', obliques: 'Obliques', serratus: 'Serratus', hipflexors: 'Hip flexors', outerthigh: 'Outer thigh', outerquad: 'Outer quad', centerquad: 'Center quad', innerquad: 'Inner quad (teardrop)', innerthigh: 'Inner thigh', shins: 'Shins', gastroc: 'Calves (gastrocnemius)', soleus: 'Calves (soleus)', uppertraps: 'Upper traps', midback: 'Middle back', lats: 'Lats', lowerback: 'Lower back', tricepslong: 'Triceps long head', tricepslateral: 'Triceps lateral head', glutemax: 'Glute max', glutemed: 'Glute med', hamsouter: 'Outer hamstrings', hamsinner: 'Inner hamstrings' };
const BM_GROUPS = {
  chest: { view: 'front', name: 'Chest', box: '60 60 80 66', subs: ['upperchest', 'midchest', 'lowerchest'] },
  fshoulders: { view: 'front', name: 'Shoulders', box: '40 58 120 56', subs: ['frontdelts', 'sidedelts', 'uppertraps'] },
  farms: { view: 'front', name: 'Biceps & forearms', box: '30 96 140 150', subs: ['biceps', 'brachialis', 'flexors', 'extensors'] },
  core: { view: 'front', name: 'Core', box: '60 96 80 110', subs: ['upperabs', 'lowerabs', 'obliques', 'serratus'] },
  flegs: { view: 'front', name: 'Front legs', box: '56 172 88 226', subs: ['hipflexors', 'outerthigh', 'outerquad', 'centerquad', 'innerquad', 'innerthigh', 'shins', 'gastroc'] },
  back: { view: 'back', name: 'Back', box: '56 46 88 150', subs: ['uppertraps', 'midback', 'lats', 'lowerback'] },
  bshoulders: { view: 'back', name: 'Rear shoulders', box: '40 58 120 56', subs: ['reardelts'] },
  barms: { view: 'back', name: 'Triceps & forearms', box: '30 96 140 150', subs: ['tricepslong', 'tricepslateral', 'extensors'] },
  glutes: { view: 'back', name: 'Glutes', box: '60 160 80 76', subs: ['glutemed', 'glutemax'] },
  blegs: { view: 'back', name: 'Back legs', box: '56 220 88 160', subs: ['hamsouter', 'hamsinner', 'gastroc', 'soleus'] }
};
const mir = (pts) => pts.split(' ').map((p) => { const xy = p.split(','); return (200 - Number(xy[0])) + ',' + xy[1]; }).join(' ');
const LR = (sub, pts) => [{ sub, points: pts }, { sub, points: mir(pts) }];
const BM_FRONT = [].concat(
  LR('uppertraps', '91,56 91,66 72,69 82,62'), LR('sidedelts', '64,70 60,92 54,108 48,90 55,74'), LR('frontdelts', '72,68 80,74 76,86 72,100 54,108 60,92 64,70'),
  LR('upperchest', '100,70 80,74 76,86 100,86'), LR('midchest', '100,86 76,86 72,100 100,102'), LR('lowerchest', '100,102 72,100 78,113 90,119 100,117'),
  LR('brachialis', '49,108 55,112 53,128 56,144 50,146 47,128'), LR('biceps', '55,112 66,104 70,114 68,134 62,146 56,144 53,128'),
  LR('flexors', '60,148 68,150 64,176 56,210 50,212 54,180'), LR('extensors', '48,148 60,148 54,180 50,212 44,210 44,176'),
  LR('serratus', '72,100 78,113 80,124 74,140 70,118'), LR('obliques', '80,124 86,124 86,176 80,184 76,170 74,140'),
  LR('upperabs', '100,118 90,119 86,124 86,150 99,150'), LR('lowerabs', '99,151 86,151 86,176 92,192 99,198'),
  LR('outerthigh', '76,178 80,184 76,214 70,226 68,204 71,190'), LR('hipflexors', '80,184 86,178 92,194 92,206 82,200'),
  LR('outerquad', '70,226 76,214 78,240 80,280 76,284 68,262 66,240'), LR('centerquad', '76,214 82,200 92,206 90,240 86,276 80,280 78,240'),
  LR('innerthigh', '92,206 94,212 99,218 96,240 90,240'), LR('innerquad', '90,240 96,240 94,270 90,284 84,284 86,276'),
  LR('gastroc', '88,300 94,304 94,330 88,350 86,320'), LR('shins', '76,298 84,302 86,320 84,360 78,364 74,330'));
const BM_BACK = [].concat(
  LR('uppertraps', '100,50 92,54 88,62 70,70 86,76 100,76'), LR('midback', '100,76 86,76 80,90 88,108 100,126'), LR('midback', '72,84 86,76 80,90 78,104 64,100'),
  LR('reardelts', '70,70 72,84 64,100 53,106 48,90 55,75'), LR('lats', '64,100 78,104 88,108 92,130 88,162 80,170 72,150 68,124'),
  LR('lowerback', '100,128 92,130 88,162 86,184 100,190'), LR('tricepslateral', '53,106 60,108 58,130 54,146 48,140 47,120'),
  LR('tricepslong', '60,108 68,104 70,120 66,146 54,146 58,130'), LR('extensors', '48,148 58,148 52,180 46,210 43,180'), LR('extensors', '58,148 68,150 62,176 54,210 46,210 52,180'),
  LR('glutemed', '76,170 88,166 86,184 72,196 70,186'), LR('glutemax', '72,196 86,184 100,192 100,222 90,230 76,226 70,210'),
  LR('hamsouter', '76,226 84,230 84,270 80,284 72,270 67,246'), LR('hamsinner', '84,230 90,230 99,226 96,256 90,282 84,270'),
  LR('soleus', '72,320 80,340 88,340 94,320 92,356 84,366 76,356'), LR('gastroc', '76,298 92,298 94,320 88,340 80,340 72,320'));
const BM_OUTLINE = (() => { const l = '100,50 91,54 70,68 55,72 48,88 46,110 46,146 42,178 42,212 56,212 62,180 68,150 70,124 72,150 76,176 70,196 66,226 66,250 70,282 74,300 72,330 74,364 92,364 95,330 95,300 94,284 98,240 100,220'; return l + ' ' + mir(l).split(' ').reverse().join(' '); })();
const BM_BASE = [[BM_OUTLINE, '#13202A'], ['100,8 112,12 117,24 116,38 110,48 100,53 90,48 84,38 83,24 88,12', '#2A3846'], ['91,48 109,48 109,60 91,60', '#2A3846']]
  .concat(LR('h', '44,212 56,212 58,226 54,240 46,240 42,226').map((s) => [s.points, '#2A3846']))
  .concat(LR('k', '76,284 90,284 92,298 84,302 76,296').map((s) => [s.points, '#1A2A36']))
  .concat(LR('f', '76,364 90,364 92,380 94,392 76,392 74,380').map((s) => [s.points, '#2A3846']));
S.bm = { group: null, sub: 'all', zoomed: false };
function muscleVolume() {
  const since = Date.now() - 90 * 864e5; const vol = {};
  const prim = new Map(S.exercises.map((e) => [e.id, e.primary]));
  for (const w of S.workouts) { if (w.start < since) break; for (const en of w.ex) { const m = prim.get(en.e); if (m) vol[m] = (vol[m] || 0) + en.s.length; } }
  return vol;
}
function bodyMap() {
  const vol = muscleVolume(); const max = Math.max(1, ...Object.values(vol));
  const heat = (sub) => { const v = vol[BM_NAMES[sub]] || 0; if (!v) return '#1C3A3E'; const t = Math.sqrt(v / max); const lo = [21, 94, 88], hi = [45, 228, 200]; return 'rgb(' + lo.map((c, i) => Math.round(c + (hi[i] - c) * t)).join(',') + ')'; };
  const { group, sub, zoomed } = S.bm;
  const gsubs = group ? BM_GROUPS[group].subs : [];
  const poly = (list, view) => list.map((s) => {
    const g = Object.keys(BM_GROUPS).find((k) => BM_GROUPS[k].view === view && BM_GROUPS[k].subs.includes(s.sub));
    const sel = g === group && (sub === 'all' || s.sub === sub);
    return `<polygon points="${s.points}" fill="${heat(s.sub)}" stroke="${sel ? '#F0FDFA' : '#0B1117'}" stroke-width="${sel ? 2 : 1.2}" stroke-linejoin="round" vector-effect="non-scaling-stroke" data-a="bm-pick" data-v="${g}:${s.sub}" style="cursor:pointer"><title>${esc(BM_NAMES[s.sub])}: ${vol[BM_NAMES[s.sub]] || 0} sets in 90 days</title></polygon>`;
  }).join('');
  const base = BM_BASE.map(([p, f]) => `<polygon points="${p}" fill="${f}" stroke="#0B1117" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join('');
  let vb = '0 0 400 400';
  if (zoomed && group) { const b = BM_GROUPS[group].box.split(' ').map(Number); if (BM_GROUPS[group].view === 'back') b[0] += 200; vb = b.join(' '); }
  const chips = zoomed && group
    ? [`<button class="chip" data-a="bm-sub" data-v="all" aria-pressed="${sub === 'all'}">All ${esc(BM_GROUPS[group].name.toLowerCase())}</button>`].concat(gsubs.map((s) => `<button class="chip" data-a="bm-sub" data-v="${s}" aria-pressed="${sub === s}">${esc(BM_NAMES[s])}</button>`)).join('')
    : Object.keys(BM_GROUPS).map((g) => `<button class="chip" data-a="bm-group" data-v="${g}" aria-pressed="${g === group}">${esc(BM_GROUPS[g].name)}</button>`).join('');
  return `<div class="card" style="padding:10px 8px;position:relative">
  ${zoomed ? `<button class="btn sm sec" style="position:absolute;top:8px;left:8px;z-index:1" data-a="bm-out">${svg('search', 16)} Whole body</button>` : '<div class="row" style="justify-content:space-around;font-size:11px;font-weight:700;letter-spacing:.14em;color:var(--mute)"><span>FRONT</span><span>BACK</span></div>'}
  <svg viewBox="${vb}" preserveAspectRatio="xMidYMid meet" style="width:100%;height:300px;display:block" role="img" aria-label="Body map, tap a muscle"><g>${base}${poly(BM_FRONT, 'front')}</g><g transform="translate(200 0)">${base}${poly(BM_BACK, 'back')}</g></svg>
  <div class="sub" style="text-align:center;font-size:12px">${zoomed ? 'Tap a muscle for its exercises' : 'Tap any muscle to zoom in'}</div>
  <div class="row" style="gap:8px;font-size:11px;color:var(--mute);padding:6px 8px 0"><span>Light</span><span style="flex:1;height:6px;border-radius:3px;background:linear-gradient(90deg,#155E58,#2DE4C8)"></span><span>Heavy · last 90 days</span></div></div>
  <div class="chips">${chips}</div>`;
}
function muscleFilter() {
  const { group, sub } = S.bm; if (!group) return null;
  return (sub === 'all' ? BM_GROUPS[group].subs : [sub]).map((s) => BM_NAMES[s]);
}

// ---------- progress ----------
S.prog = { ex: null, range: '3m', metric: 'e1rm' };
const e1rm = (kg, r) => (kg || 0) * (r <= 1 ? 1 : 1 + r / 30);
function sessionsFor(exId) {
  if (S.sess.has(exId)) return S.sess.get(exId);
  const res = (S.idx.get(exId) || []).map((wi) => {
    const w = S.workouts[wi]; let best = 0, bestSet = null, vol = 0, top = 0;
    w.ex.filter((x) => x.e === exId).forEach((x) => x.s.forEach(([kg, r]) => { const v = e1rm(kg, r); if (v > best) { best = v; bestSet = [kg, r]; } vol += (kg || 0) * r; if ((kg || 0) > top) top = kg; }));
    return { t: w.start, best, bestSet, vol, top, gym: w.gym };
  }).filter((s) => s.best > 0).sort((a, b) => a.t - b.t);
  S.sess.set(exId, res); return res;
}
function prList() {
  const out = [];
  for (const e of S.exercises) {
    const ss = sessionsFor(e.id); if (ss.length < 3) continue;
    let run = 0, pr = null;
    for (const s of ss) if (s.best > run) { run = s.best; pr = s; }
    out.push({ e, pr });
  }
  return out.sort((a, b) => b.pr.t - a.pr.t);
}
function viewProgress() {
  const withHist = S.exercises.filter((e) => (S.idx.get(e.id) || []).length).sort((a, b) => setsCount(b.id) - setsCount(a.id));
  if (!withHist.length) return `<h1>Progress</h1><div class="empty">Log a few workouts or import your Strong history to see progress.</div>`;
  if (!S.prog.ex || !exById(S.prog.ex)) S.prog.ex = (withHist.find((e) => /^bench press/i.test(e.name)) || withHist[0]).id;
  const ex = exById(S.prog.ex); const u = exUnit(ex.id, S.settings.gym);
  const days = { '3m': 92, '1y': 366, all: 1e5 }[S.prog.range];
  const ss = sessionsFor(ex.id).filter((s) => s.t >= Date.now() - days * 864e5);
  const val = (s) => S.prog.metric === 'e1rm' ? s.best : s.vol;
  const first = ss[0], last = ss[ss.length - 1];
  const dv = (kg) => Number(toDisp(kg, u));
  const head = last ? `<div class="card row" style="justify-content:space-around;text-align:center;gap:4px">
    <div><div class="num" style="font-size:24px;font-weight:800">${fmtN(Math.round(dv(val(last))))}</div><div class="sub" style="font-size:12px">${S.prog.metric === 'e1rm' ? 'e1RM' : 'volume'} (${u})</div></div>
    <div><div class="num" style="font-size:24px;font-weight:800;color:${val(last) >= val(first) ? 'var(--acc)' : '#F87171'}">${val(last) >= val(first) ? '+' : ''}${fmtN(Math.round(dv(val(last)) - dv(val(first))))}</div><div class="sub" style="font-size:12px">vs first in range</div></div>
    <div><div class="num" style="font-size:24px;font-weight:800">${ss.length}</div><div class="sub" style="font-size:12px">sessions</div></div></div>` : '';
  S.chart = { pts: ss.map((s) => [s.t, dv(val(s))]), unit: u };
  const prs = prList();
  const best = sessionsFor(ex.id).reduce((m, s) => (s.best > (m ? m.best : 0) ? s : m), null);
  return `<div class="row" style="justify-content:space-between;margin-bottom:12px"><h1>Progress</h1><button class="icon" data-a="settings" aria-label="Settings">${svg('gear')}</button></div>
  <div class="stack">
  <label class="field">Exercise<select id="prog-ex">${withHist.slice(0, 120).map((e) => `<option value="${e.id}" ${e.id === ex.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></label>
  <div class="row" style="gap:8px"><div class="seg" style="flex:1">${[['3m', '3M'], ['1y', 'Year'], ['all', 'All']].map(([k, l]) => `<button data-a="prog-range" data-v="${k}" aria-pressed="${S.prog.range === k}">${l}</button>`).join('')}</div>
  <div class="seg" style="flex:1">${[['e1rm', 'Strength'], ['vol', 'Volume']].map(([k, l]) => `<button data-a="prog-metric" data-v="${k}" aria-pressed="${S.prog.metric === k}">${l}</button>`).join('')}</div></div>
  ${head}
  <div class="card"><div class="sub" style="font-size:12px;margin-bottom:6px">${S.prog.metric === 'e1rm' ? 'Estimated 1-rep max from your best set each session' : 'Total weight × reps each session'}</div>
  ${ss.length > 1 ? '<div class="fig" id="chart" style="position:relative;height:220px"><svg style="position:absolute;inset:0;width:100%;height:100%"></svg></div>' : '<div class="empty">Not enough sessions in this range.</div>'}
  ${best ? `<div class="row" style="justify-content:space-between;margin-top:8px;font-size:13px"><span class="sub">All-time best set</span><span class="num" style="font-weight:700">${esc(toDisp(best.bestSet[0], u))} ${u} × ${best.bestSet[1]} · ${fmtDate(best.t)}</span></div>` : ''}</div>
  <h2 style="margin-top:8px">Personal records</h2><div class="sub" style="margin-top:-6px">Most recent PRs first, by estimated 1RM</div>
  <div class="stack" style="gap:8px">${prs.slice(0, S.prLimit || 12).map(({ e, pr }) => { const uu = exUnit(e.id, pr.gym); return `<button class="list-btn" data-a="prog-pick" data-v="${e.id}"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-weight:600">${esc(e.name)}</span><span class="sub num" style="font-size:12px">${esc(toDisp(pr.bestSet[0], uu))} ${uu} × ${pr.bestSet[1]} · ~${fmtN(Math.round(Number(toDisp(pr.best, uu))))} e1RM</span></span><span class="sub" style="font-size:12px;white-space:nowrap">${fmtDate(pr.t)}</span></button>`; }).join('')}
  ${prs.length > (S.prLimit || 12) ? `<button class="btn sec" data-a="pr-more">Show all ${prs.length}</button>` : ''}</div>
  ${bodyWeightCard()}</div>`;
}
function bodyWeightCard() {
  const bu = S.settings.bodyUnit || 'lb'; const list = (S.body || []).slice().sort((a, b) => b.t - a.t);
  return `<h2 style="margin-top:8px">Body weight</h2><div class="card stack" style="gap:10px">
  <div class="row"><input id="bw" class="search" style="flex:1" inputmode="decimal" placeholder="Today's weight" aria-label="Body weight"><span class="useg"><button data-a="bw-unit" data-v="kg" aria-pressed="${bu === 'kg'}">kg</button><button data-a="bw-unit" data-v="lb" aria-pressed="${bu === 'lb'}">lb</button></span><button class="btn sm pri" data-a="bw-add">Log</button></div>
  ${list.length ? `<table class="set-table num">${list.slice(0, 8).map((b) => `<tr><td>${fmtDate(b.t)}</td><td>${esc(toDisp(b.kg, bu))} ${bu}</td><td><button class="sub" data-a="bw-del" data-v="${b.t}" aria-label="Delete entry">Delete</button></td></tr>`).join('')}</table>` : '<div class="sub">No entries yet.</div>'}</div>`;
}
function drawChart() {
  const fig = $('#chart'); if (!fig || !S.chart) return;
  const s = fig.querySelector('svg'); const pts = S.chart.pts;
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight; if (!W) return;
    const pl = 38, pr = 10, pt = 10, pb = 22;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs); let y0 = Math.min(...ys), y1 = Math.max(...ys);
    const pad = (y1 - y0) * 0.12 || y1 * 0.05 || 1; y0 -= pad; y1 += pad;
    const X = (x) => pl + (W - pl - pr) * (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0));
    const Y = (y) => pt + (H - pt - pb) * (1 - (y - y0) / (y1 - y0));
    const ticks = [0, 1, 2, 3].map((i) => y0 + (y1 - y0) * i / 3);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('');
    const lbl = (t) => { const dd = new Date(t); return MONTHS[dd.getMonth()] + (W > 360 ? ' ' + dd.getFullYear() : ''); };
    s.innerHTML = ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#18222C"/><text x="${pl - 6}" y="${Y(v) + 4}" fill="#8B98A8" font-size="11" text-anchor="end">${Math.round(v)}</text>`).join('')
      + `<path d="${d}" fill="none" stroke="#2DD4BF" stroke-width="2.5" stroke-linejoin="round"/>`
      + (pts.length <= 60 ? pts.map((p) => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3" fill="#2DD4BF"/>`).join('') : '')
      + `<text x="${pl}" y="${H - 4}" fill="#8B98A8" font-size="11">${lbl(x0)}</text><text x="${W - pr}" y="${H - 4}" fill="#8B98A8" font-size="11" text-anchor="end">${lbl(x1)}</text>`;
  };
  draw(); if (S.chartRO) S.chartRO.disconnect(); S.chartRO = new ResizeObserver(draw); S.chartRO.observe(s);
}

// ---------- layer (sheets) ----------
function openLayer(html, full) { if (S.kp) kpClose(); $('#layer').innerHTML = `<div class="scrim" data-a="scrim"><div class="sheet ${full ? 'full' : ''}" role="dialog" aria-modal="true"><span class="grab"></span>${html}</div></div>`; }
function closeLayer() { $('#layer').innerHTML = ''; S.layer = null; S.cleanup = false; S.sel = []; S.replaceIdx = null; }
function refreshLayer() { if (S.layer === 'picker') openPicker(true); }
function openPicker(keep) {
  S.layer = 'picker'; if (!keep) { S.exQuery = ''; S.exFilter = 'all'; }
  const pos = keep && $('#exlist') ? $('.sheet').scrollTop : 0;
  openLayer(`<div class="row" style="justify-content:space-between"><button class="btn sm ghost" data-a="close">Cancel</button><h2>${S.replaceIdx != null ? 'Replace exercise' : 'Add exercise'}</h2><span style="width:70px"></span></div>${exerciseListBlock('add')}`, true);
  $('.sheet').scrollTop = pos;
  if (!keep) setTimeout(() => { const i = $('#exq'); i && i.focus(); }, 50);
}
let toastTimer = null; let undoSnap = null;
function toast(text, snap) {
  undoSnap = snap || null;
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; $('#app').appendChild(el); }
  el.className = 'toast'; el.innerHTML = `<span style="flex:1">${esc(text)}</span>${snap ? '<button data-a="undo">Undo</button>' : ''}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.remove(); undoSnap = null; }, 6000);
}
const snapshot = () => JSON.stringify({ exercises: S.exercises, workouts: S.workouts, routines: S.routines, active: S.active });
function restore(snap) { const o = JSON.parse(snap); Object.assign(S, o); buildIndex(); ['exercises', 'workouts', 'routines', 'active'].forEach(save); }

// ---------- actions ----------
function newWorkout(name, ex) {
  S.active = { id: uid(), name: name || defaultName(), start: Date.now(), gym: S.settings.gym, ex: ex || [], lastTouch: Date.now() };
  save('active'); S.tab = 'workout'; render();
}
function defaultName() { const h = new Date().getHours(); return h < 12 ? 'Morning Workout' : h < 17 ? 'Afternoon Workout' : 'Evening Workout'; }
function addExerciseToWorkout(exId) {
  const prev = previousSets(exId, S.active.gym);
  const n = prev ? Math.max(1, prev.sets.length) : 3;
  S.active.ex.push({ e: exId, s: Array.from({ length: n }, () => ({ w: null, r: null, d: false })) });
  touch();
}
let touchTimer = null;
function touch(now) { S.active.lastTouch = Date.now(); clearTimeout(touchTimer); if (now === false) { touchTimer = setTimeout(() => save('active'), 400); } else save('active'); }
const clock = (t) => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const dayClock = (t) => { const d = new Date(t), n = new Date(); const same = d.toDateString() === n.toDateString(); const y = new Date(n - 864e5).toDateString() === d.toDateString(); return (same ? 'today' : y ? 'yesterday' : MONTHS[d.getMonth()] + ' ' + d.getDate()) + ' at ' + clock(t); };
function lastSetTime(w) { return w.lastSet || w.lastTouch || w.start; }
function checkForgotten() {
  const w = S.active; if (!w || S.layer) return;
  const last = lastSetTime(w); if (Date.now() - last < 90 * 60e3) return;
  const done = w.ex.reduce((t, en) => t + en.s.filter((x) => x.d).length, 0);
  const endAt = Math.max(w.start + 60e3, last + 5 * 60e3);
  S.layer = 'forgot';
  openLayer(`<h2>Forgot to finish?</h2><p class="sub" style="margin:0;font-size:15px">“${esc(w.name)}” started ${dayClock(w.start)} and is still open.${done ? ` Your last set was ${dayClock(last)}.` : ' No sets were checked off.'}</p>
  ${done ? `<button class="btn pri" data-a="forgot-finish" data-v="${endAt}">Finish it at ${clock(endAt)} · ${fmtDur((endAt - w.start) / 60000)}</button>` : ''}
  <button class="btn sec" data-a="forgot-resume">I'm still training</button>
  <button class="btn danger" data-a="cancel-ok">Discard workout</button>`);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(checkForgotten, 300); });
function finishWorkout(saveRoutine, endAt) {
  const w = S.active;
  const ex = w.ex.map((en) => ({ e: en.e, s: en.s.filter((s) => s.d).map((s) => [s.w == null ? null : Math.round(s.w * 1000) / 1000, Number(s.r) || 0]) })).filter((en) => en.s.length);
  if (ex.length) {
    const end = endAt || (w.lastTouch && w.lastTouch > w.start ? Math.min(Date.now(), w.lastTouch + 5 * 60e3) : Date.now());
    S.workouts.push({ id: w.id, name: w.name, start: w.start, dur: (end - w.start) / 60000, gym: w.gym, ex });
    buildIndex(); save('workouts');
  }
  if (saveRoutine) { S.routines.push({ id: uid(), name: w.name, ex: w.ex.map((en) => ({ e: en.e, n: en.s.length })) }); save('routines'); }
  cancelPush(); S.active = null; S.rest = null; save('active'); S.tab = 'home'; closeLayer(); render();
  toast(ex.length ? 'Workout saved' : 'Nothing completed, so nothing was saved');
}
function mergeExercises(fromIds, toId) {
  const snap = snapshot(); let moved = 0;
  S.workouts.forEach((w) => {
    const target = w.ex.find((en) => en.e === toId);
    w.ex = w.ex.filter((en) => {
      if (!fromIds.includes(en.e)) return true;
      moved += en.s.length;
      if (target) { target.s = target.s.concat(en.s); return false; }
      en.e = toId; return true;
    });
  });
  S.routines.forEach((r) => r.ex.forEach((x) => { if (fromIds.includes(x.e)) x.e = toId; }));
  if (S.active) S.active.ex.forEach((x) => { if (fromIds.includes(x.e)) x.e = toId; });
  S.exercises = S.exercises.filter((e) => !fromIds.includes(e.id));
  buildIndex(); ['exercises', 'workouts', 'routines', 'active'].forEach(save);
  toast(`Merged ${fmtN(moved)} sets into ${exById(toId).name}`, snap);
}
function deleteExercises(ids) {
  const snap = snapshot();
  S.workouts.forEach((w) => { w.ex = w.ex.filter((en) => !ids.includes(en.e)); });
  S.workouts = S.workouts.filter((w) => w.ex.length);
  S.routines.forEach((r) => { r.ex = r.ex.filter((x) => !ids.includes(x.e)); });
  if (S.active) S.active.ex = S.active.ex.filter((x) => !ids.includes(x.e));
  const names = S.exercises.filter((e) => ids.includes(e.id)).map((e) => e.name);
  S.exercises = S.exercises.filter((e) => !ids.includes(e.id));
  buildIndex(); ['exercises', 'workouts', 'routines', 'active'].forEach(save);
  toast(ids.length === 1 ? `Deleted ${names[0]}` : `Deleted ${ids.length} exercises`, snap);
}
function afterExChange() { if (S.layer === 'picker') openPicker(true); else { closeLayer(); render(); } }

function askDelete(ids) {
  const n = ids.reduce((t, id) => t + setsCount(id), 0);
  const label = ids.length === 1 ? `“${exById(ids[0]).name}”` : `${ids.length} exercises`;
  if (!n) { deleteExercises(ids); S.sel = []; afterExChange(); return; }
  S.pending = ids; const keepPicker = S.layer === 'picker'; S.returnTo = keepPicker ? 'picker' : null;
  openLayer(`<h2>Delete ${esc(label)}?</h2><p class="sub" style="margin:0;font-size:14px">You have ${fmtN(n)} sets logged with ${ids.length === 1 ? 'it' : 'them'}. Merge them into another exercise to keep your history, or delete everything.</p>
  <button class="btn pri" data-a="go-merge">Merge history into another exercise</button><button class="btn danger" data-a="confirm-delete">Delete exercise and its history</button><button class="btn sm ghost" data-a="back">Cancel</button>`);
}
function askMerge(ids, q = '') {
  S.pending = ids; S.returnTo = S.returnTo || (S.layer === 'picker' ? 'picker' : null);
  const n = ids.reduce((t, id) => t + setsCount(id), 0);
  const label = ids.length === 1 ? `“${exById(ids[0]).name}”` : `${ids.length} exercises`;
  const primary = (exById(ids[0]) || {}).primary;
  const cands = S.exercises.filter((e) => !ids.includes(e.id) && (q ? e.name.toLowerCase().includes(q.toLowerCase()) : e.primary === primary)).map((e) => ({ e, n: setsCount(e.id) })).sort((a, b) => b.n - a.n).slice(0, 30);
  S.layer = 'merge';
  openLayer(`<h2>Merge ${esc(label)} into…</h2><p class="sub" style="margin:0;font-size:14px">Its ${fmtN(n)} logged sets move to the exercise you pick, and it disappears from your list.</p>
  <input id="mergeq" class="search" type="search" placeholder="Search all exercises" value="${esc(q)}" aria-label="Search merge target">
  <div class="stack" style="gap:8px">${cands.map(({ e, n: c }) => `<button class="list-btn" data-a="merge-into" data-v="${e.id}"><span style="flex:1">${esc(e.name)}</span><span class="sub">${fmtN(c)} sets</span></button>`).join('') || '<div class="empty">No match.</div>'}</div>
  <button class="btn sm ghost" data-a="back">Cancel</button>`, true);
}
function back() { const r = S.returnTo; S.returnTo = null; if (r === 'picker') openPicker(true); else { closeLayer(); render(); } }

function openExercise(id) {
  const e = exById(id); if (!e) return;
  const list = (S.idx.get(id) || []).slice(0, 6);
  let best = 0, bestTxt = '';
  (S.idx.get(id) || []).forEach((wi) => { const w = S.workouts[wi]; w.ex.filter((x) => x.e === id).forEach((x) => x.s.forEach(([kg, r]) => { const e1 = (kg || 0) * (1 + r / 30); if (e1 > best) { best = e1; const uu = exUnit(id, w.gym); bestTxt = toDisp(kg, uu) + ' ' + uu + ' × ' + r; } })); });
  S.layer = 'exercise';
  openLayer(`<div class="row" style="justify-content:space-between"><h2>${esc(e.name)}</h2><button class="btn sm ghost" data-a="close">Close</button></div>
  <div class="row" style="gap:6px;flex-wrap:wrap"><span class="tag plain">${esc(e.primary || 'No muscle set')}</span>${e.secondary ? `<span class="tag plain">${esc(e.secondary)}</span>` : ''}<span class="tag plain">${esc(e.equip)}</span>${e.scope === 'shared' ? '<span class="tag shared">SHARED</span>' : '<span class="tag gym">PER GYM</span>'}</div>
  <div class="card row" style="justify-content:space-around;text-align:center"><div><div class="num" style="font-size:22px;font-weight:800">${fmtN(setsCount(id))}</div><div class="sub">sets</div></div><div><div class="num" style="font-size:22px;font-weight:800">${bestTxt ? esc(bestTxt) : '—'}</div><div class="sub">best set</div></div></div>
  <div class="sect">Recent sessions</div>${list.map((wi) => { const w = S.workouts[wi]; const g = gym(w.gym); const uu = exUnit(id, w.gym); return `<div class="card" style="padding:10px 14px"><div class="row" style="justify-content:space-between"><span style="font-weight:600">${fmtDate(w.start)}</span><span class="sub">${esc(g.name)}</span></div><div class="sub num" style="margin-top:4px">${w.ex.filter((x) => x.e === id).flatMap((x) => x.s).map(([kg, r]) => (kg != null ? toDisp(kg, uu) + '×' : '') + r).join('  ·  ')} ${uu}</div></div>`; }).join('') || '<div class="empty">Not done yet.</div>'}
  <button class="btn sec" data-a="ex-edit" data-v="${id}">Edit exercise</button>`, true);
}
function editExercise(id, name) {
  const e = id ? exById(id) : { name: name || '', primary: '', secondary: '', equip: 'Machine', scope: 'gym', rest: null };
  S.layer = 'edit';
  openLayer(`<h2>${id ? 'Edit exercise' : 'New exercise'}</h2>
  <label class="field">Name<input id="f-name" value="${esc(e.name)}"></label>
  <label class="field">Primary muscle<select id="f-prim">${MUSCLES.map((m) => `<option ${m === e.primary ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
  <label class="field">Equipment<select id="f-eq">${EQUIP.map((m) => `<option ${m === e.equip ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
  <div class="sub" style="font-size:12px">Barbell, dumbbell, kettlebell and bodyweight history is shared across gyms. Machine, cable and Smith history stays with each gym.</div>
  <button class="btn pri" data-a="ex-save" data-v="${id || ''}">Save</button><button class="btn sm ghost" data-a="close">Cancel</button>`);
}

function openGymPicker() {
  S.layer = 'gyms';
  openLayer(`<h2>Where are you training?</h2><div class="stack" style="gap:8px">${S.gyms.map((g) => `<button class="list-btn" style="${g.id === (S.active ? S.active.gym : S.settings.gym) ? 'border-color:var(--acc);background:rgba(45,212,191,.08)' : ''}" data-a="set-gym" data-v="${g.id}"><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span style="font-weight:700">${esc(g.name)}</span><span class="sub">${esc(g.city || '—')} · ${g.unit}</span></span>${g.id === (S.active ? S.active.gym : S.settings.gym) ? `<span style="color:var(--acc)">${svg('check', 22, 2.5)}</span>` : ''}</button>`).join('')}</div>
  <div class="row"><button class="btn sec" style="flex:1" data-a="gym-edit" data-v="">+ Add a gym</button><button class="btn ghost" style="flex:1" data-a="settings">Edit gyms</button></div>`);
}
function editGym(id) {
  const g = id ? gym(id) : { name: '', city: '', unit: 'lb', bar: 45, plates: [45, 35, 25, 10, 5, 2.5] };
  S.layer = 'gym-edit'; S.draftUnit = g.unit;
  openLayer(`<h2>${id ? 'Edit gym' : 'New gym'}</h2>
  <label class="field">Gym name<input id="g-name" value="${esc(g.name)}"></label><label class="field">City<input id="g-city" value="${esc(g.city)}"></label>
  <div class="field">Default unit for this gym (each exercise can switch)<div class="seg" id="g-unit"><button data-a="g-unit" data-v="kg" aria-pressed="${g.unit === 'kg'}">kg</button><button data-a="g-unit" data-v="lb" aria-pressed="${g.unit === 'lb'}">lb</button></div></div>
  <label class="field">Barbell weight (in this gym's unit)<input id="g-bar" inputmode="decimal" value="${esc(g.bar)}"></label>
  <label class="field">Plates available, comma separated<input id="g-plates" value="${esc(g.plates.join(', '))}"></label>
  <button class="btn pri" data-a="gym-save" data-v="${id || ''}">Save gym</button><button class="btn sm ghost" data-a="settings">Back</button>`);
}
function openSettings() {
  S.layer = 'settings'; const st = S.settings;
  const restOpts = [30, 45, 60, 75, 90, 120, 150, 180].map((s) => `<option value="${s}" ${s === st.rest ? 'selected' : ''}>${fmtClock(s)}</option>`).join('');
  openLayer(`<div class="row" style="justify-content:space-between"><h2>Settings</h2><button class="btn sm ghost" data-a="close">Done</button></div>
  <div class="sect">Gyms</div><div class="stack" style="gap:8px">${S.gyms.map((g) => `<button class="list-btn" data-a="gym-edit" data-v="${g.id}"><span style="flex:1">${esc(g.name)} <span class="sub">· ${g.unit}</span></span>${svg('right', 18)}</button>`).join('')}<button class="btn sec" data-a="gym-edit" data-v="">+ Add a gym</button></div>
  <div class="sect">Workout</div>
  <label class="field">Default rest timer<select id="s-rest">${restOpts}</select></label>
  <div class="field">Keep screen awake<div class="seg">${[['workout', 'During workouts'], ['always', 'Always'], ['off', 'Off']].map(([k, l]) => `<button data-a="s-wake" data-v="${k}" aria-pressed="${st.wake === k}">${l}</button>`).join('')}</div></div>
  <div class="field">Rest timer sound<div class="seg">${[['bell', 'Ring bell'], ['single', 'Single bell'], ['beep', 'Beep'], ['off', 'Off']].map(([k, l]) => `<button data-a="s-sound" data-v="${k}" aria-pressed="${(st.sound || 'bell') === k}">${l}</button>`).join('')}</div></div>
  <label class="field">Volume <input id="s-vol" type="range" min="20" max="100" step="5" value="${st.volume ?? 100}" style="height:44px;accent-color:#2DD4BF"></label>
  <button class="btn sec" data-a="s-test">Test sound</button>
  <div class="sect">Your data</div>
  <div class="card stack" style="gap:8px"><div style="font-weight:700">Import from Strong</div><div class="sub">Pick the CSV you exported from Strong. Exercise names are cleaned up and matched to your gyms. Importing again replaces the earlier import.</div>
  <div class="field">Weights in the file are in<div class="seg"><button data-a="imp-unit" data-v="lb" aria-pressed="${(S.impUnit || 'lb') === 'lb'}">lb</button><button data-a="imp-unit" data-v="kg" aria-pressed="${S.impUnit === 'kg'}">kg</button></div></div>
  <label class="btn pri" style="cursor:pointer">Choose Strong CSV<input type="file" accept=".csv,text/csv" id="imp-file" hidden></label><div class="sub" id="imp-status"></div></div>
  <div class="card stack" style="gap:8px"><div style="font-weight:700">Backup</div><div class="sub">${fmtN(S.workouts.length)} workouts and ${fmtN(S.exercises.length)} exercises are stored on this phone only.</div>
  <div class="row"><button class="btn sec" style="flex:1" data-a="export">Export backup</button><label class="btn ghost" style="flex:1;cursor:pointer">Restore<input type="file" accept=".json,application/json" id="restore-file" hidden></label></div></div>`, true);
}

// ---------- Strong import ----------
function parseCSV(text) {
  const first = text.slice(0, text.indexOf('\n') > 0 ? text.indexOf('\n') : text.length);
  const cnt = (ch) => first.split(ch).length - 1;
  const D = [',', ';', '\t'].sort((a, b) => cnt(b) - cnt(a))[0];
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === D) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const parseDur = (s) => { let m = 0; const h = /(\d+)h/.exec(s); const mm = /(\d+)m/.exec(s); if (h) m += 60 * +h[1]; if (mm) m += +mm[1]; return m || 45; };
function importStrong(text, fileUnit) {
  const rows = parseCSV(text.replace(/^﻿/, ''));
  const head = (rows.shift() || []).map((h) => h.trim().replace(/^"|"$/g, ''));
  const ci = (n) => head.findIndex((h) => h.toLowerCase() === n.toLowerCase());
  const [cD, cW, cDur, cE, cSO, cWt, cR] = ['Date', 'Workout Name', 'Duration', 'Exercise Name', 'Set Order', 'Weight', 'Reps'].map(ci);
  if (cD < 0 || cE < 0) throw new Error('This does not look like a Strong export. First line read: ' + head.slice(0, 6).join(' | '));
  const byName = new Map(S.exercises.map((e) => [e.name.toLowerCase(), e]));
  const groups = new Map(); let skipped = 0, sets = 0; const created = [];
  for (const r of rows) {
    if (r.length < head.length - 2) continue;
    const name = r[cE]; if (!name) continue;
    if (/\bhiit\b/i.test(name)) { skipped++; continue; }
    if (!/^\d+$/.test(String(r[cSO]).trim())) continue;
    const m = SEED.map[name];
    const clean = m ? m[0] : name.trim();
    let ex = byName.get(clean.toLowerCase());
    if (!ex) { const sd = SEED.ex.find((x) => x[0].toLowerCase() === clean.toLowerCase()); ex = sd ? { id: uid(), name: sd[0], primary: sd[1], secondary: sd[2], equip: sd[3], scope: sd[4], rest: null } : { id: uid(), name: clean, primary: '', secondary: '', equip: 'Machine', scope: 'gym', rest: null }; S.exercises.push(ex); byName.set(clean.toLowerCase(), ex); if (!sd) created.push(clean); }
    const key = r[cD] + '|' + r[cW];
    if (!groups.has(key)) groups.set(key, { date: r[cD], name: r[cW], dur: parseDur(r[cDur] || ''), gyms: {}, ex: new Map() });
    const g = groups.get(key);
    if (m && m[1]) g.gyms[m[1]] = (g.gyms[m[1]] || 0) + 1;
    if (!g.ex.has(ex.id)) g.ex.set(ex.id, []);
    const wt = parseFloat(r[cWt]); const reps = parseFloat(r[cR]);
    g.ex.get(ex.id).push([(isNaN(wt) || (wt === 0 && ex.equip === 'Bodyweight')) ? null : (fileUnit === 'lb' ? wt * LB : wt), isNaN(reps) ? 0 : reps]);
    sets++;
  }
  const workouts = [];
  for (const [, g] of groups) {
    const gymId = Object.entries(g.gyms).sort((a, b) => b[1] - a[1])[0];
    const m2 = /(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(g.date);
    const t = m2 ? new Date(+m2[1], +m2[2] - 1, +m2[3], +m2[4], +m2[5], +(m2[6] || 0)).getTime() : new Date(g.date).getTime();
    if (isNaN(t)) continue;
    workouts.push({ id: uid(), name: g.name, start: t, dur: g.dur, gym: gymId ? gymId[0] : 'ot', ex: [...g.ex].map(([e, s]) => ({ e, s })), src: 'strong' });
  }
  S.workouts = S.workouts.filter((w) => w.src !== 'strong').concat(workouts);
  buildIndex();
  return { workouts: workouts.length, sets, skipped, created: created.length, rows: rows.length };
}

// ---------- events ----------
const pair = (v) => v.split(':').map(Number);
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('[data-a]'); if (!t) return;
  const fe = document.activeElement; if (fe && fe.tagName === 'INPUT' && fe.dataset && (fe.dataset.f === 'w' || fe.dataset.f === 'r') && t !== fe) fe.blur();
  if (t.dataset.a === 'scrim' && ev.target !== t) return;
  if (S.swipeJust) { S.swipeJust = false; return; }
  const a = t.dataset.a, v = t.dataset.v;
  const w = S.active;
  switch (a) {
    case 'cell': { const [ei, si, f] = v.split(':'); kpOpen(+ei, +si, f); break; }
    case 'hist-mode': S.histMode = v; render(); break;
    case 'cal-move': { const d = new Date(S.cal.y, S.cal.m + +v, 1); S.cal = { y: d.getFullYear(), m: d.getMonth(), sel: null }; render(); break; }
    case 'cal-day': S.cal.sel = S.cal.sel === +v ? null : +v; render(); break;
    case 'goal-set': S.settings.weekGoal = +v; save('settings'); closeLayer(); render(); break;
    case 'goal-menu': S.layer = 'goal'; openLayer(`<h2>Weekly workout goal</h2><div class="seg">${[2, 3, 4, 5, 6].map((n) => `<button data-a="goal-set" data-v="${n}" aria-pressed="${(S.settings.weekGoal || 3) === n}">${n}</button>`).join('')}</div><button class="btn sm ghost" data-a="close">Close</button>`); break;
    case 'tab': kpClose(); S.lastTab = null; S.tab = v === 'home' && S.active && S.tab !== 'workout' ? 'workout' : v; S.cleanup = false; render(); $('#view').scrollTop = 0; break;
    case 'scrim': case 'close': closeLayer(); render(); break;
    case 'start': newWorkout(); break;
    case 'start-routine': { if (S.active) { toast('Finish or cancel your current workout first'); break; } const r = S.routines.find((x) => x.id === v); newWorkout(r.name, r.ex.filter((x) => exById(x.e)).map((x) => ({ e: x.e, s: Array.from({ length: x.n || 3 }, () => ({ w: null, r: null, d: false })) }))); break; }
    case 'routine-menu': S.layer = 'routine'; openLayer(`<h2>Routine</h2><label class="field">Name<input id="r-name" value="${esc(S.routines.find((x) => x.id === v).name)}" enterkeyhint="done"></label><button class="btn pri" data-a="routine-rename" data-v="${v}">Save name</button><button class="btn danger" data-a="routine-del" data-v="${v}">Delete routine</button><button class="btn sm ghost" data-a="close">Cancel</button>`); setTimeout(() => { const i = $('#r-name'); i && i.select(); }, 50); break;
    case 'routine-rename': { const nm = $('#r-name').value.trim(); if (!nm) break; S.routines.find((x) => x.id === v).name = nm; save('routines'); closeLayer(); render(); toast('Routine renamed'); break; }
    case 'routine-del': S.routines = S.routines.filter((x) => x.id !== v); save('routines'); closeLayer(); render(); break;
    case 'pick-gym': openGymPicker(); break;
    case 'set-gym': if (S.active) { S.active.gym = v; touch(); } S.settings.gym = v; save('settings'); closeLayer(); render(); break;
    case 'add-ex': S.cleanup = false; openPicker(); break;
    case 'ex-add': if (S.replaceIdx != null && w && w.ex[S.replaceIdx]) {
      const idx = S.replaceIdx; const n = Math.max(1, w.ex[idx].s.length); const old = (exById(w.ex[idx].e) || {}).name;
      w.ex[idx] = { e: v, s: Array.from({ length: n }, () => ({ w: null, r: null, d: false })) }; touch(); closeLayer(); render();
      toast(`Replaced ${old || 'exercise'} with ${exById(v).name}`); break;
    } else { addExerciseToWorkout(v); closeLayer(); render(); const cards = document.querySelectorAll('#view .ex'); const card = cards[cards.length - 1]; const view = $('#view'); const head = $('.whead'); if (card) view.scrollTop = Math.max(0, card.offsetTop - (head ? head.offsetHeight : 0) - 12); break; }
    case 'ex-open': openExercise(v); break;
    case 'ex-edit': editExercise(v); break;
    case 'ex-create': editExercise(null, S.exQuery.trim()); break;
    case 'ex-save': {
      const name = $('#f-name').value.trim(); if (!name) break;
      const equip = $('#f-eq').value; const e = v ? exById(v) : { id: uid(), rest: null, secondary: '' };
      Object.assign(e, { name, primary: $('#f-prim').value, equip, scope: FREE.includes(equip) ? 'shared' : 'gym' });
      if (!v) { S.exercises.push(e); if (S.active && S.layer === 'edit' && S.tab === 'workout') addExerciseToWorkout(e.id); }
      save('exercises'); closeLayer(); render(); break;
    }
    case 'ex-filter': S.exFilter = v; S.layer === 'picker' ? openPicker(true) : render(); break;
    case 'cleanup': S.cleanup = !S.cleanup; S.sel = []; S.layer === 'picker' ? openPicker(true) : render(); break;
    case 'ex-select': S.sel = S.sel.includes(v) ? S.sel.filter((x) => x !== v) : S.sel.concat([v]); S.layer === 'picker' ? openPicker(true) : render(); break;
    case 'ex-delete': askDelete([v]); break;
    case 'ex-merge': askMerge([v]); break;
    case 'bulk-delete': askDelete(S.sel.slice()); break;
    case 'bulk-merge': askMerge(S.sel.slice()); break;
    case 'go-merge': askMerge(S.pending); break;
    case 'confirm-delete': deleteExercises(S.pending); S.sel = []; S.cleanup = false; back(); break;
    case 'merge-into': mergeExercises(S.pending, v); S.sel = []; S.cleanup = false; back(); break;
    case 'back': back(); break;
    case 'undo': if (undoSnap) { restore(undoSnap); undoSnap = null; $('#toast') && $('#toast').remove(); S.layer === 'picker' ? openPicker(true) : render(); } break;
    case 'toggle-set': {
      const [ei, si] = pair(v); const st = w.ex[ei].s[si];
      const prev = previousSets(w.ex[ei].e, w.gym); const p = prev && prev.sets[si];
      if (!st.d) { if (st.w == null && p && p[0] != null) st.w = p[0]; if ((st.r == null || st.r === '') && p) st.r = p[1]; }
      if (S.kp) kpClose();
      st.d = !st.d; if (st.d) w.lastSet = Date.now(); touch();
      if (st.d) { const ex = exById(w.ex[ei].e); startRest(ex && ex.rest != null ? ex.rest : S.settings.rest, ex ? ex.name : ''); }
      render(); break;
    }
    case 'use-prev': { const [ei, si] = pair(v); const p = previousSets(w.ex[ei].e, w.gym).sets[si]; Object.assign(w.ex[ei].s[si], { w: p[0], r: p[1] }); touch(); render(); break; }
    case 'add-set': { const ei = +v; const s = w.ex[ei].s; const last = s[s.length - 1]; s.push({ w: last ? last.w : null, r: last ? last.r : null, d: false }); touch(); render(); break; }
    case 'set-menu': { const [ei, si] = pair(v); S.layer = 'set'; openLayer(`<h2>Set ${si + 1}</h2><button class="btn danger" data-a="set-del" data-v="${v}">Remove set</button><button class="btn sm ghost" data-a="close">Cancel</button>`); break; }
    case 'set-del': { const [ei, si] = pair(v); const snap = snapshot(); w.ex[ei].s.splice(si, 1); touch(); closeLayer(); render(); toast(`Set ${si + 1} deleted`, snap); break; }
    case 'ex-menu': { const ei = +v; S.layer = 'exm'; openLayer(`<h2>${esc((exById(w.ex[ei].e) || {}).name)}</h2>${ei > 0 ? `<button class="btn sec" data-a="ex-move" data-v="${ei}:-1">Move up</button>` : ''}${ei < w.ex.length - 1 ? `<button class="btn sec" data-a="ex-move" data-v="${ei}:1">Move down</button>` : ''}<button class="btn sec" data-a="ex-replace" data-v="${ei}">Replace exercise</button><button class="btn danger" data-a="ex-remove" data-v="${ei}">Remove from workout</button><button class="btn sm ghost" data-a="close">Cancel</button>`); break; }
    case 'ex-replace': { const ei = +v; closeLayer(); S.replaceIdx = ei; openPicker(); break; }
    case 'ex-move': { const [ei, d] = pair(v); const x = w.ex.splice(ei, 1)[0]; w.ex.splice(ei + d, 0, x); touch(); closeLayer(); render(); break; }
    case 'ex-remove': w.ex.splice(+v, 1); touch(); closeLayer(); render(); break;
    case 'ex-unit': {
      const [ei, nu] = v.split(':'); const ex = exById(w.ex[+ei].e);
      if (!ex || nu === exUnit(ex.id, w.gym)) break;
      ex.units = { ...(ex.units || {}), [w.gym]: nu }; save('exercises'); render(); break;
    }
    case 'bm-pick': { const [g, sub] = v.split(':'); S.bm = { group: g, sub, zoomed: true }; render(); break; }
    case 'bm-group': S.bm = { group: v, sub: 'all', zoomed: true }; render(); break;
    case 'bm-sub': S.bm.sub = v; render(); break;
    case 'bm-out': S.bm.zoomed = false; render(); break;
    case 'bm-clear': S.bm = { group: null, sub: 'all', zoomed: false }; render(); break;
    case 'prog-range': S.prog.range = v; render(); break;
    case 'prog-metric': S.prog.metric = v; render(); break;
    case 'prog-pick': S.prog.ex = v; render(); $('#view').scrollTop = 0; break;
    case 'pr-more': S.prLimit = 1e4; render(); break;
    case 'bw-unit': S.settings.bodyUnit = v; save('settings'); render(); break;
    case 'bw-add': { const val = toKg($('#bw').value, S.settings.bodyUnit || 'lb'); if (val == null) break; S.body.push({ t: Date.now(), kg: val }); save('body'); render(); break; }
    case 'bw-del': S.body = S.body.filter((b) => String(b.t) !== v); save('body'); render(); break;
    case 'rest-adj': if (S.rest) { S.rest.end += +v * 1000; S.rest.total = Math.max(S.rest.total + +v, 1); S.rest.beeped = S.rest.end <= Date.now(); persistRest(); if (S.rest.end > Date.now()) schedulePush(); else cancelPush(); tickRest(); } break;
    case 'rest-skip': S.rest = null; persistRest(); cancelPush(); tickRest(); break;
    case 'finish': {
      const done = S.active.ex.reduce((t, en) => t + en.s.filter((s) => s.d).length, 0);
      S.layer = 'finish'; openLayer(`<h2>Finish workout?</h2><p class="sub" style="margin:0;font-size:14px">${done} completed set${done === 1 ? '' : 's'} will be saved. Unchecked sets are dropped.</p>
      <label class="row" style="gap:10px;font-size:15px"><input type="checkbox" id="as-routine" style="width:22px;height:22px;accent-color:#2DD4BF"> Save as a routine</label>
      <button class="btn pri" data-a="finish-ok">Finish</button><button class="btn sm ghost" data-a="close">Keep training</button>`); break;
    }
    case 'forgot-finish': finishWorkout(false, +v); break;
    case 'forgot-resume': S.active.lastTouch = Date.now(); S.active.lastSet = Date.now(); save('active'); closeLayer(); S.tab = 'workout'; render(); break;
    case 'wo-edit': {
      const wo = S.workouts.find((x) => x.id === v); const d = new Date(wo.start); const pad = (n) => String(n).padStart(2, '0');
      const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      S.layer = 'wo-edit';
      openLayer(`<h2>Edit workout</h2><label class="field">Name<input id="we-name" value="${esc(wo.name)}"></label>
      <label class="field">Started<input id="we-start" type="datetime-local" value="${local}"></label>
      <label class="field">Duration (minutes)<input id="we-dur" inputmode="numeric" value="${Math.round(wo.dur)}"></label>
      <label class="field">Gym<select id="we-gym">${S.gyms.map((g) => `<option value="${g.id}" ${g.id === wo.gym ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
      <button class="btn pri" data-a="wo-save" data-v="${wo.id}">Save</button><button class="btn sm ghost" data-a="open-workout" data-v="${wo.id}">Cancel</button>`); break;
    }
    case 'wo-save': {
      const wo = S.workouts.find((x) => x.id === v); const st = new Date($('#we-start').value).getTime(); const dur = parseInt($('#we-dur').value, 10);
      if ($('#we-name').value.trim()) wo.name = $('#we-name').value.trim();
      if (!isNaN(st)) wo.start = st; if (!isNaN(dur) && dur > 0 && dur < 24 * 60) wo.dur = dur;
      wo.gym = $('#we-gym').value; buildIndex(); save('workouts'); closeLayer(); render(); toast('Workout updated'); break;
    }
    case 'finish-ok': finishWorkout($('#as-routine') && $('#as-routine').checked); break;
    case 'cancel-workout': S.layer = 'cancel'; openLayer(`<h2>Cancel this workout?</h2><p class="sub" style="margin:0">Nothing from it will be saved.</p><button class="btn danger" data-a="cancel-ok">Cancel workout</button><button class="btn sm ghost" data-a="close">Keep training</button>`); break;
    case 'cancel-ok': cancelPush(); S.active = null; S.rest = null; save('active'); S.tab = 'home'; closeLayer(); render(); break;
    case 'more-history': S.histLimit = (S.histLimit || 60) + 120; render(); break;
    case 'open-workout': {
      const wo = S.workouts.find((x) => x.id === v); const g = gym(wo.gym); S.layer = 'wo';
      openLayer(`<div class="row" style="justify-content:space-between"><h2>${esc(wo.name)}</h2><button class="btn sm ghost" data-a="close">Close</button></div><div class="sub">${fmtDate(wo.start)} · ${esc(g.name)} · ${fmtDur(wo.dur)}</div>
      ${wo.ex.map((en) => { const uu = exUnit(en.e, wo.gym); return `<div class="card" style="padding:10px 14px"><div style="font-weight:700;margin-bottom:4px">${esc((exById(en.e) || {}).name || 'Deleted exercise')}</div><table class="set-table num">${en.s.map(([kg, r], i) => `<tr><td>${i + 1}</td><td>${kg != null ? esc(toDisp(kg, uu)) + ' ' + uu + ' × ' : ''}${r}</td><td>${kg ? '~' + Math.round(Number(toDisp(kg * (1 + r / 30), uu))) + ' e1RM' : ''}</td></tr>`).join('')}</table></div>`; }).join('')}
      <button class="btn sec" data-a="wo-edit" data-v="${wo.id}">Edit name, date or duration</button><button class="btn pri" data-a="repeat" data-v="${wo.id}">Repeat this workout</button><button class="btn sec" data-a="wo-routine" data-v="${wo.id}">Save as routine</button><button class="btn danger" data-a="wo-del" data-v="${wo.id}">Delete workout</button>`, true); break;
    }
    case 'repeat': { if (S.active) { toast('Finish or cancel your current workout first'); break; } const wo = S.workouts.find((x) => x.id === v); closeLayer(); newWorkout(wo.name, wo.ex.filter((en) => exById(en.e)).map((en) => ({ e: en.e, s: en.s.map(() => ({ w: null, r: null, d: false })) }))); break; }
    case 'wo-routine': { const wo = S.workouts.find((x) => x.id === v); S.routines.push({ id: uid(), name: wo.name, ex: wo.ex.map((en) => ({ e: en.e, n: en.s.length })) }); save('routines'); closeLayer(); toast('Saved as a routine'); render(); break; }
    case 'wo-del': { const snap = snapshot(); S.workouts = S.workouts.filter((x) => x.id !== v); buildIndex(); save('workouts'); closeLayer(); render(); toast('Workout deleted', snap); break; }
    case 'settings': openSettings(); break;
    case 'gym-edit': editGym(v); break;
    case 'g-unit': S.draftUnit = v; document.querySelectorAll('#g-unit button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); break;
    case 'gym-save': {
      const name = $('#g-name').value.trim(); if (!name) break;
      const data = { name, city: $('#g-city').value.trim(), unit: S.draftUnit, bar: parseFloat($('#g-bar').value) || 0, plates: $('#g-plates').value.split(',').map((x) => parseFloat(x)).filter((x) => !isNaN(x)) };
      if (v) Object.assign(gym(v), data); else S.gyms.push({ id: uid(), ...data });
      save('gyms'); openSettings(); render(); break;
    }
    case 'push-on': S.settings.pushUrl = ($('#s-push') || {}).value || S.settings.pushUrl; save('settings'); enablePush(); break;
    case 'push-test': pushCall('/schedule', { sub: S.settings.pushSub, at: Date.now() + 5000, title: 'Test alert' }); $('#push-status').textContent = 'Test sent. Switch to another app; the alert arrives in about 5 seconds.'; break;
    case 's-sound': S.settings.sound = v; save('settings'); openSettings(); playSound(v); break;
    case 's-test': playSound(); break;
    case 's-wake': S.settings.wake = v; save('settings'); openSettings(); updateWake(); break;
    case 'imp-unit': S.impUnit = v; openSettings(); break;
    case 'export': {
      const blob = new Blob([JSON.stringify({ v: 1, gyms: S.gyms, exercises: S.exercises, workouts: S.workouts, routines: S.routines, settings: S.settings })], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = 'gymhop-backup-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      break;
    }
  }
});
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.id === 'exq') { S.exQuery = t.value; const pos = t.selectionStart; if (S.layer === 'picker') openPicker(true); else render(); const n = $('#exq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.id === 'mergeq') { const pos = t.selectionStart; askMerge(S.pending, t.value); const n = $('#mergeq'); n.focus(); n.setSelectionRange(pos, pos); return; }
  if (!t.dataset.f || !S.active) return;
  const w = S.active;
  if (t.dataset.f === 'wname') { w.name = t.value; touch(false); return; }
  if (t.dataset.f === 'w' || t.dataset.f === 'r') {
    const [ei, si] = pair(t.dataset.v); const sets = w.ex[ei].s; const st = sets[si]; const f = t.dataset.f; const u = exUnit(w.ex[ei].e, w.gym);
    if (f === 'w') st.w = t.value === '' ? null : toKg(t.value, u); else st.r = t.value === '' ? null : parseInt(t.value, 10);
    st.edited = true;
    if (t.value !== '') for (let j = si + 1; j < sets.length; j++) {
      const n = sets[j]; if (n.d || n.edited) continue;
      n[f] = st[f];
      const inp = document.querySelector(`input[data-f="${f}"][data-v="${ei}:${j}"]`); if (inp) inp.value = f === 'w' ? toDisp(n.w, u) : String(n.r);
    }
    touch(false);
  }
});
document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.f === 'rest') { const ex = exById(S.active.ex[+t.dataset.v].e); ex.rest = t.value === '' ? null : +t.value; save('exercises'); return; }
  if (t.id === 'prog-ex') { S.prog.ex = t.value; render(); return; }
  if (t.id === 's-push') { S.settings.pushUrl = t.value.trim(); save('settings'); return; }
  if (t.id === 's-vol') { S.settings.volume = +t.value; save('settings'); playSound(); return; }
  if (t.id === 's-rest') { S.settings.rest = +t.value; save('settings'); return; }
  if (t.id === 'imp-file' && t.files[0]) {
    const st = $('#imp-status'); st.textContent = 'Importing…';
    try {
      const r = importStrong(await t.files[0].text(), S.impUnit || 'lb');
      if (!r.workouts) { st.textContent = `No workouts found in that file (${fmtN(r.rows)} lines read). Make sure it is the CSV from Strong's Export Data.`; return; }
      await save('workouts'); await save('exercises');
      const back = await DB.get('workouts'); const ok = !!(DB.db && back && back.length === S.workouts.length);
      S.settings.lastImport = { t: Date.now(), workouts: r.workouts, sets: r.sets, saved: ok }; save('settings');
      st.textContent = `Imported ${fmtN(r.workouts)} workouts and ${fmtN(r.sets)} sets. Skipped ${fmtN(r.skipped)} HIIT sets.${r.created ? ' ' + r.created + ' new exercise names were added.' : ''} ` + (ok ? 'Saved on this phone.' : 'WARNING: this browser did not save it. Open GymHop from its Home Screen icon or Safari link and import again.');
      render();
    } catch (e) { st.textContent = 'Import failed: ' + (e && e.message ? e.message : e); }
  }
  if (t.id === 'restore-file' && t.files[0]) {
    try { const o = JSON.parse(await t.files[0].text()); ['gyms', 'exercises', 'workouts', 'routines', 'settings'].forEach((k) => { if (o[k]) { S[k] = o[k]; save(k); } }); buildIndex(); closeLayer(); render(); toast('Backup restored'); }
    catch (e) { toast('That file is not a GymHop backup'); }
  }
});

document.addEventListener('keydown', (ev) => {
  const t = ev.target; if (ev.key !== 'Enter' || !t.dataset || !t.dataset.f) return;
  if (t.dataset.f === 'w') { ev.preventDefault(); const r = t.parentElement.querySelector('input[data-f=r]'); r && r.focus(); }
  else if (t.dataset.f === 'r') { ev.preventDefault(); t.blur(); const c = t.parentElement.querySelector('[data-a=toggle-set]'); if (c && c.getAttribute('aria-pressed') !== 'true') c.click(); }
});

// ---------- GymHop number pad (replaces the iPhone keyboard, so the page never jumps) ----------
S.kp = null; // { ei, si, f, fresh }
function cellText(st, f, p, u) {
  const v = f === 'w' ? (st.w == null ? null : toDisp(st.w, u)) : (st.r == null || st.r === '' ? null : String(st.r));
  if (v != null) return { t: v, ph: false };
  const pv = p ? (f === 'w' ? (p[0] != null ? toDisp(p[0], u) : '') : String(p[1])) : '';
  return { t: pv, ph: true };
}
function cellHtml(ei, si, f, st, p, u) {
  const c = cellText(st, f, p, u); const on = S.kp && S.kp.ei === ei && S.kp.si === si && S.kp.f === f;
  return `<button class="cell ${c.ph ? 'ph' : ''} ${on ? 'on' : ''}" data-a="cell" data-v="${ei}:${si}:${f}" aria-label="${f === 'w' ? 'Weight' : 'Reps'} for set ${si + 1}">${esc(c.t)}</button>`;
}
const kpEl = () => $('#kp');
function kpRefreshCell(ei, si, f) {
  const w = S.active; const btn = $(`[data-a=cell][data-v="${ei}:${si}:${f}"]`); if (!btn || !w || !w.ex[ei]) return;
  const prev = previousSets(w.ex[ei].e, w.gym); const p = prev && prev.sets[si];
  const c = cellText(w.ex[ei].s[si], f, p, exUnit(w.ex[ei].e, w.gym));
  btn.textContent = c.t; btn.classList.toggle('ph', c.ph);
  btn.classList.toggle('on', !!(S.kp && S.kp.ei === ei && S.kp.si === si && S.kp.f === f));
}
function kpOpen(ei, si, f) {
  const old = S.kp; S.kp = { ei, si, f, fresh: true };
  if (old) kpRefreshCell(old.ei, old.si, old.f);
  kpRefreshCell(ei, si, f);
  const k = kpEl(); k.hidden = false; $('#app').classList.add('kp-open');
  const w = S.active; const u = exUnit(w.ex[ei].e, w.gym);
  $('#kp-unit').textContent = f === 'w' ? u : 'reps';
  $('#kp-next').textContent = f === 'w' ? 'Next' : (si + 1 < w.ex[ei].s.length ? 'Next set' : 'Next');
  // one controlled scroll, only if the cell is hidden
  requestAnimationFrame(() => {
    const btn = $(`[data-a=cell][data-v="${ei}:${si}:${f}"]`); const view = $('#view'); if (!btn) return;
    const r = btn.getBoundingClientRect(); const kTop = k.getBoundingClientRect().top; const head = $('.whead'); const hb = head ? head.getBoundingClientRect().bottom : 0;
    if (r.bottom > kTop - 12) view.scrollTop += r.bottom - kTop + 24;
    else if (r.top < hb + 8) view.scrollTop -= hb + 8 - r.top;
  });
}
function kpClose() {
  const old = S.kp; S.kp = null; const k = kpEl(); if (k) k.hidden = true; $('#app').classList.remove('kp-open');
  if (old) kpRefreshCell(old.ei, old.si, old.f);
}
function kpSet(str) {
  const w = S.active; const { ei, si, f } = S.kp; const sets = w.ex[ei].s; const st = sets[si]; const u = exUnit(w.ex[ei].e, w.gym);
  if (f === 'w') st.w = str === '' || str === '.' ? null : toKg(str, u); else st.r = str === '' ? null : parseInt(str, 10);
  st.edited = true; kpRefreshCell(ei, si, f);
  if (str !== '' && str !== '.') for (let j = si + 1; j < sets.length; j++) { const n = sets[j]; if (n.d || n.edited) continue; n[f] = st[f]; kpRefreshCell(ei, j, f); }
  touch(false);
}
function kpKey(k) {
  const w = S.active; if (!w || !S.kp) return;
  const { ei, si, f } = S.kp; const st = w.ex[ei].s[si]; const u = exUnit(w.ex[ei].e, w.gym);
  const curStr = f === 'w' ? (st.w == null ? '' : toDisp(st.w, u)) : (st.r == null ? '' : String(st.r));
  if (/^[0-9]$/.test(k) || k === '.') {
    if (k === '.' && f === 'r') return;
    let str = S.kp.fresh ? '' : curStr;
    if (k === '.' && str.includes('.')) return;
    if (str.replace('.', '').length >= 5) return;
    str = (str === '0' && k !== '.') ? k : str + k;
    S.kp.fresh = false; kpSet(str);
  } else if (k === 'back') {
    const str = S.kp.fresh ? '' : curStr.slice(0, -1); S.kp.fresh = false; kpSet(str);
  } else if (k === 'minus' || k === 'plus') {
    const prev = previousSets(w.ex[ei].e, w.gym); const p = prev && prev.sets[si];
    let base = Number(curStr || (p ? (f === 'w' ? (p[0] != null ? toDisp(p[0], u) : 0) : p[1]) : 0)) || 0;
    const step = f === 'w' ? (u === 'lb' ? 5 : 2.5) : 1;
    base = Math.max(0, base + (k === 'plus' ? step : -step));
    S.kp.fresh = true; kpSet(String(base));
  } else if (k === 'next') {
    if (f === 'w') kpOpen(ei, si, 'r');
    else if (si + 1 < w.ex[ei].s.length) kpOpen(ei, si + 1, 'w');
    else if (ei + 1 < w.ex.length && w.ex[ei + 1].s.length) kpOpen(ei + 1, 0, 'w');
    else kpClose();
  } else if (k === 'log') {
    kpClose(); const c = $(`[data-a=toggle-set][data-v="${ei}:${si}"]`); if (c && c.getAttribute('aria-pressed') !== 'true') c.click();
  } else if (k === 'hide') kpClose();
}
(function buildKp() {
  const k = document.createElement('div'); k.id = 'kp'; k.className = 'kp'; k.hidden = true; k.setAttribute('role', 'group'); k.setAttribute('aria-label', 'Number pad');
  const key = (v, label, cls = '') => `<button type="button" class="${cls}" data-k="${v}" aria-label="${v}">${label}</button>`;
  k.innerHTML = `<div class="kp-grid">
  ${key('1', '1')}${key('2', '2')}${key('3', '3')}${key('hide', '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="11" rx="2"/><path d="M7 8h.01M11 8h.01M15 8h.01M8 12h8M9 19l3 2 3-2"/></svg>', 'fn')}
  ${key('4', '4')}${key('5', '5')}${key('6', '6')}${key('log', 'Log set', 'fn')}
  ${key('7', '7')}${key('8', '8')}${key('9', '9')}<div class="pm">${key('minus', '−', 'fn')}${key('plus', '+', 'fn')}</div>
  ${key('.', '.')}${key('0', '0')}${key('back', '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H8l-6 7 6 7h13z"/><path d="M17 9l-6 6M11 9l6 6"/></svg>')}<button type="button" class="next" data-k="next" id="kp-next">Next</button>
  </div><div class="kp-unit" id="kp-unit"></div>`;
  $('#app').appendChild(k);
  k.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('[data-k]'); if (!b) return; ev.preventDefault(); b.classList.add('down'); kpKey(b.dataset.k); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => k.addEventListener(t, () => k.querySelectorAll('.down').forEach((x) => x.classList.remove('down'))));
})();

// swipe-to-reveal on exercise rows (touch and mouse)
let sw = null;
document.addEventListener('pointerdown', (ev) => {
  const fg = ev.target.closest('.sw .fg'); if (!fg || (S.cleanup && !fg.closest('.setsw'))) return;
  document.querySelectorAll('.sw .fg').forEach((o) => { if (o !== fg) o.style.transform = ''; });
  const W = parseInt(fg.closest('.sw').dataset.w || '152', 10); const open = fg.style.transform.includes('-' + W + 'px');
  sw = { fg, W, x: ev.clientX, y: ev.clientY, base: open ? -W : 0, dx: 0, active: false };
});
document.addEventListener('pointermove', (ev) => {
  if (!sw) return;
  const dx = ev.clientX - sw.x, dy = ev.clientY - sw.y;
  if (!sw.active) { if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(dy) * 1.5) { sw.active = true; sw.fg.classList.add('drag'); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } else if (Math.abs(dy) > 14) { sw = null; return; } else return; }
  sw.dx = dx; const x = Math.max(-sw.W - 28, Math.min(0, sw.base + dx)); sw.fg.style.transform = `translateX(${x}px)`;
});
document.addEventListener('pointerup', () => {
  if (!sw) return;
  const { fg, base, dx, active, W } = sw; sw = null;
  fg.classList.remove('drag');
  if (!active) { if (base) { fg.style.transform = ''; S.swipeJust = true; setTimeout(() => { S.swipeJust = false; }, 300); } return; }
  fg.style.transform = base + dx < -Math.min(70, W * 0.6) ? `translateX(-${W}px)` : '';
  S.swipeJust = true; setTimeout(() => { S.swipeJust = false; }, 300);
});
document.addEventListener('pointercancel', () => { if (sw) { sw.fg.classList.remove('drag'); sw.fg.style.transform = ''; sw = null; } });

if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
load();
}
