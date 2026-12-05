// TruckHouse client build page, version 5.
// Welcome gate, step ticks, previous/next step buttons, and the orange timeline.
// Renders from build.json. Plain JavaScript. Prepared by Seth Quest.

const ROOT = '/truckhouse/67';
const BASE = (() => {
  const attr = document.body && document.body.dataset.buildBase;
  if (attr) return attr.endsWith('/') ? attr : attr + '/';
  return ROOT + '/';
})();
const M = (p) => (p && !/^(https?:|data:|\/)/.test(p) ? BASE + p : p);
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n) => String(n).padStart(2, '0');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage off */ } },
};
const CHIPS = [
  { label: 'Truck sourced', processes: [1] },
  { label: 'Off-road retrofit', processes: [2] },
  { label: 'Shell', processes: [3, 4, 5, 6, 7, 8, 9, 10] },
  { label: 'Interior and systems', processes: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24] },
];

function fmt(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!m) return String(iso);
  return MON[m - 1] + (d ? ' ' + d + ', ' : ' ') + y;
}
function firstSentence(s) {
  const t = String(s || '').trim();
  const m = t.match(/^[\s\S]*?[.!?](?:\s|$)/);
  return (m ? m[0] : t).trim();
}
function statusWord(eff) {
  if (eff === 'complete') return 'Done';
  if (eff === 'in_progress') return 'In progress';
  return 'Not started';
}
function statusClass(eff) {
  if (eff === 'complete') return 'done';
  if (eff === 'in_progress') return 'progress';
  return 'upcoming';
}
function flagTags(flags = []) {
  const map = { PROPOSAL: ['Proposal: draft', 'proposal'], ASSUMPTION: ['Assumption', 'assumption'], INFERRED: ['Inferred', 'assumption'], SAMPLE: ['Sample', 'sample'] };
  return flags.filter((f) => map[f]).map((f) => `<span class="tag tag--${map[f][1]}">${esc(map[f][0])}</span>`).join(' ');
}
function srcLink(url, label = 'Source') {
  return url ? `<a class="src" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>` : '';
}

function derive(data, demoPos) {
  const demo = data.demo || {};
  const snap = demo.snapshotPosition || 8;
  const procs = data.processes.map((p) => ({ ...p, artifacts: [...(p.artifacts || [])] }));
  const ownProof = (p) => p.artifacts.some((a) => !a.representative);
  let P;
  const inDemo = demoPos != null;
  if (inDemo) {
    P = demoPos;
    for (const p of procs) {
      if (P >= 25 || p.id < P) p.eff = 'complete';
      else if (p.id === P) p.eff = 'in_progress';
      else p.eff = 'upcoming';
    }
  } else {
    for (const p of procs) {
      if (p.status === 'complete' && ownProof(p)) p.eff = 'complete';
      else if (p.status === 'complete' || p.status === 'in_progress') p.eff = 'in_progress';
      else p.eff = 'upcoming';
    }
    const cur = procs.find((p) => p.eff === 'in_progress') || procs.find((p) => p.eff === 'upcoming');
    P = cur ? cur.id : 25;
  }
  const firstAhead = procs.find((p) => p.eff === 'upcoming');
  if (firstAhead && firstAhead.eff === 'upcoming') firstAhead.eff = 'next';
  const byId = Object.fromEntries(procs.map((p) => [p.id, p]));
  const delivered = P >= 25;
  const current = byId[Math.min(P, 24)];
  const letters = [...(data.letters || [])].sort((a, b) => (a.date < b.date ? 1 : -1));
  const weekly = [...(data.weekly || [])].sort((a, b) => (a.date < b.date ? 1 : -1)).filter((w) => !w.process || w.process <= P);
  return { P, procs, byId, current, letters, weekly, delivered };
}

const VIDEO_SLOTS = {
  4: { id: 'cnc-panels', label: 'Video: CNC machining the panels' },
  7: { id: 'shell-demold', label: 'Video: Carbon fiber popping out of the molds' },
  9: { id: 'bond-shell', label: 'Video: Bonding the shell together' },
};
const MEETUPS = [
  { at: 3, name: 'Owner Demo Day', text: 'Placeholder. Owner Demo Day is a meetup for owners. Details are not set.' },
  { at: 9, name: 'Build Camp Weekend', text: 'Placeholder. Build Camp Weekend is a meetup for owners. Details are not set.' },
  { at: 15, name: 'Owner Gathering', text: 'Placeholder. Owner Gathering is a meetup for owners. Details are not set.' },
  { at: 21, name: 'Camping Trip', text: 'Placeholder. Camping Trip is a meetup for owners. Details are not set.' },
];

const App = {
  data: null, d: null, stage: null, webgl: null, loading: false, storyToken: 0, mode: 'today', layer: 'all',
  viewStep: 1, storyYaw: -0.75, spinYaw: 0, dragYaw: 0, shellPlaying: false, dragging: false, lastInput: 0, spinning: false,
  gateOpen: false, pop: null,
};
window.App = App;

function tourKey() { return 'th-' + App.data.buildNumber + '-tour-seen'; }
function seenKey() { return 'th-' + App.data.buildNumber + '-last-seen'; }
function tourSeen() { return store.get(tourKey()) === '1'; }
function markTourSeen() { store.set(tourKey(), '1'); }

function normalizePath(pathname) {
  let p = pathname || '/';
  if (p.endsWith('/index.html')) p = p.slice(0, -'/index.html'.length);
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}
function clampId(n) { return n >= 1 && n <= 24 ? n : 0; }
function parseRoute() {
  const q = new URLSearchParams(location.search);
  if (q.get('state') === 'locked') return { name: 'locked' };
  const hash = (location.hash || '').replace(/^#/, '');
  const hm = hash.match(/^process-(\d+)$/);
  if (hm) return { name: 'process', id: clampId(Number(hm[1])) || -1 };
  if (hash === 'tour' || hash === 'letter') return { name: 'tour' };
  if (hash === 'specification' || hash === 'spec') return { name: 'spec' };
  if (hash === 'materials' || hash === 'studio') return { name: 'materials' };
  if (hash === 'letters') return { name: 'letters' };
  if (hash === 'line' || hash === 'timeline') return { name: 'home', focus: 'timeline' };
  if (hash === 'whats-new') return { name: 'home', focus: 'whats-new' };
  const pm = normalizePath(location.pathname).match(/\/process\/(\d+)(?:\.html)?$/);
  if (pm) return { name: 'process', id: clampId(Number(pm[1])) || -1 };
  return { name: 'home' };
}
function homeUrl(focus) {
  if (focus === 'line' || focus === 'timeline') return ROOT + '/#timeline';
  if (focus === 'whats-new') return ROOT + '/#whats-new';
  return ROOT + '/';
}
function processUrl(id) { return ROOT + '/process/' + id; }

function config() {
  const c = App.data.config || {};
  return { cab: c.cab || 'crew', engine: c.engine || 'diesel', paint: (c.paint && c.paint.hex) || '#6a7076', options: { ...(c.options || {}) } };
}
function storyProgress(id) {
  if (id <= 2) return 1.15 / 7;
  if (id <= 7) return 3.45 / 7;
  if (id === 8) return 5.65 / 7;
  if (id <= 10) return 3.7 / 7;
  if (id <= 19) return 4.45 / 7;
  if (id <= 22) return 5.55 / 7;
  return 6.55 / 7;
}
function posterFor(id) {
  const stills = (App.data.story && App.data.story.stills) || [];
  const idx = id <= 2 ? 0 : id <= 7 ? 3 : id === 8 ? 5 : 6;
  return stills[idx] || stills[0] || 'media/turntable/tt-00.webp';
}
function milestoneShot(p) {
  const photo = (p.artifacts || []).find((a) => a.type !== 'video' && a.src);
  if (photo) return photo.src;
  const clip = (p.artifacts || []).find((a) => a.type === 'video' && (a.poster || a.src));
  if (clip && clip.poster) return clip.poster;
  const frame = ((App.data.ribbon && App.data.ribbon.frames) || []).find((f) => f.process === p.id);
  return frame ? frame.src : '';
}
function processImage(p) {
  const photo = (p.artifacts || []).find((a) => a.type !== 'video' && a.src);
  if (photo) return photo;
  const frame = ((App.data.ribbon && App.data.ribbon.frames) || []).find((f) => f.process === p.id);
  if (frame) return { src: frame.src, alt: p.title + '. Placeholder render.', caption: 'Placeholder render of this station.', placeholder: true };
  return { src: posterFor(p.id), alt: 'Placeholder render for process ' + p.id + '.', caption: 'Placeholder render.', placeholder: true };
}
function chipState(chip) {
  const list = chip.processes.map((id) => App.d.byId[id]).filter(Boolean);
  if (list.length && list.every((p) => p.eff === 'complete')) return 'done';
  if (list.some((p) => p.eff === 'in_progress' || p.eff === 'complete')) return 'current';
  return 'upcoming';
}
function chipTarget(chip) {
  const list = chip.processes.map((id) => App.d.byId[id]).filter(Boolean);
  const live = list.find((p) => p.eff === 'in_progress') || list[0];
  return live ? live.id : chip.processes[0];
}
function shortStatus() {
  const d = App.d;
  if (d.delivered) return 'Your truck is delivered.';
  const p = d.current;
  const tail = p.eff === 'in_progress' ? 'On the line.' : p.eff === 'complete' ? 'Signed off.' : 'Not started.';
  return 'Your truck is in Process ' + p.id + '. ' + tail;
}
function stepBlurb(p) {
  return firstSentence(p.craftNote || p.description || '');
}
function stepDone(p) { return !!(p && p.eff === 'complete'); }
function eyebrowFor(step) {
  const phases = (App.data && App.data.phases) || [];
  const phase = phases.find((p) => (p.processes || []).includes(step));
  if (phase) {
    const a = phase.processes[0];
    const b = phase.processes[phase.processes.length - 1];
    return 'Phase ' + phase.number + '. Processes ' + a + ' to ' + b;
  }
  return 'The closing beat. Processes 23 and 24';
}
function buildAtNow() { return App.d.delivered ? 24 : App.d.current.id; }
const SOURCE_LABEL = {
  bcr: 'BCR page', faq: 'FAQ', purchase: 'How to purchase', about: 'About',
  home: 'TruckHouse', downloads: 'Downloads', tour: 'Shop tour', rnr: 'Reno News',
  tca: 'Truck Camper Adventure', ram: 'RAM', galati: 'Galati', pardo: 'Pardo',
  bugatti: 'Bugatti', bugattiPress: 'Bugatti', autoexpress: 'Auto Express',
  prn2023: 'PR Newswire', prn2024: 'PR Newswire', gjInterior: 'GearJunkie',
  gjMoab: 'GearJunkie', fourwd: '4wdTalk', ytExterior: 'Exterior film',
  ytInterior: 'Interior film', ytOE2024: 'Overland Expo film',
};
function sourceById(id) {
  return (App.data.sources || []).find((s) => s.id === id);
}
function sourceLabel(id) {
  return SOURCE_LABEL[id] || 'Source';
}

function shell(inner) {
  return tracker() + '<div class="view" id="main">' + inner + foot() + '</div>';
}
function tracker() {
  const d = App.d;
  const route = parseRoute();
  const viewed = route.name === 'home' ? (App.viewStep || 1) : (route.name === 'process' ? route.id : 0);
  const reader = route.name === 'home' ? (App.viewStep || 1) : 0;
  const ticks = d.procs.map((p) => {
    const cls = ['tick', 'tick--' + statusClass(p.eff)];
    if (p.id === viewed) cls.push('tick--view');
    if (reader && p.id < reader) cls.push('tick--read');
    if (reader && p.id > reader) cls.push('tick--ahead');
    return `<button type="button" class="${cls.join(' ')}" data-jump="${p.id}" ${p.id === viewed ? 'aria-current="step"' : ''} aria-label="Step ${p.id}, ${esc(p.title)}"><span class="tick-bar"></span><span class="tick-n">${pad2(p.id)}</span></button>`;
  }).join('');
  const stepLabel = viewed ? 'Showing step ' + viewed + '.' : 'Steps.';
  return `<header class="topbar"><div class="topbar-row"><a class="wordmark" href="${homeUrl()}">TRUCKHOUSE</a><p class="build-title"><span class="build-who">Matt</span> <span class="build-no">Build No. <span class="build-num">${esc(App.data.buildNumber)}</span></span></p><span class="sample-label">SAMPLE BUILD</span></div><nav class="ticks" aria-label="${stepLabel}">${ticks}</nav></header>`;
}
function foot() {
  return `<footer class="byline"><nav class="foot"><a href="${ROOT}/#tour">Letter from the shop</a><a href="${ROOT}/#specification">Your specification</a><a href="${ROOT}/#materials">Studio</a><a href="${ROOT}/#letters">Earlier letters</a><a href="${ROOT}/email">Sample weekly email</a><a href="${homeUrl('timeline')}">The timeline</a></nav><p>Concept prepared by Seth Quest for TruckHouse. Sample build. Photos, names, the VIN, and dates are placeholders.</p></footer>`;
}

function renderHome() {
  const d = App.d;
  const data = App.data;
  const first = d.byId[1];
  const poster = posterFor(1);
  const chips = CHIPS.map((chip) => {
    const st = chipState(chip);
    const label = st === 'done' ? 'Done' : st === 'current' ? 'Current' : 'Upcoming';
    return `<button type="button" class="phase phase--${st}" data-jump="${chipTarget(chip)}"><span class="phase-k">${esc(chip.label)}</span><span class="phase-s">${label}</span></button>`;
  }).join('');
  const w = d.weekly[0];
  let card = '';
  if (w) {
    const seen = store.get(seenKey());
    const isNew = !seen || w.date > seen;
    store.set(seenKey(), data.lastUpdated || w.date);
    const proc = d.byId[w.process];
    let src = w.photo;
    let alt = w.text;
    if (!src && proc) {
      const art = (proc.artifacts || []).find((a) => a.type !== 'video' && a.src);
      if (art) { src = art.src; alt = art.alt || w.text; }
    }
    if (!src) src = poster;
    card = `<a class="whats" id="whats-new" href="${processUrl(w.process)}"><span class="whats-img"><img src="${esc(M(src))}" alt="${esc(alt)}"><span class="ph-tag">PLACEHOLDER</span></span><span><span class="whats-k">What's new${isNew ? '<span class="new">New</span>' : ''}</span><p>${esc(w.text)}</p></span></a>`;
  }
  const open = (data.decisions || []).filter((x) => x.state === 'open' || x.state === 'scheduled');
  const decision = open.length
    ? `<p class="quiet">Decision open: ${esc(open[0].title)}${open[0].decideBy ? '. Decide by ' + esc(fmt(open[0].decideBy)) + '.' : ''}</p>`
    : '<p class="quiet">No decisions are waiting on you.</p>';
  const invite = tourSeen() ? '' : `<p class="tour-invite" id="tour-invite">First visit. <a href="${ROOT}/#tour">Read Sam's letter</a><button type="button" data-skip-tour>Skip</button></p>`;
  return `<section class="journey" id="journey" style="--steps:24" aria-label="Build processes, step 1 of 24">
    <div class="journey-sticky">
      <div class="hero stage-slot" data-slot="stage" tabindex="0" aria-label="Your truck. Drag to turn.">
        <img class="stage-poster" src="${esc(M(poster))}" alt="Placeholder render of the truck.">
        <span class="ph-tag">PLACEHOLDER 3D MODEL</span>
        <p class="hero-hint">Drag to turn</p>
      </div>
      <div class="step-panel" id="step-panel">
        <p class="step-phase" id="step-phase">${esc(eyebrowFor(1))}</p>
        <h2 id="step-title">${esc(first.title)}</h2>
        <p class="step-line" id="step-line">${esc(stepBlurb(first))}</p>
        <p class="step-cue" id="step-cue">Step 1 of 24</p>
        <div class="step-nav" id="step-nav">
          <button type="button" class="step-nav-btn" id="step-prev" data-step-dir="-1" disabled>Previous step</button>
          <button type="button" class="step-nav-btn" id="step-next" data-step-dir="1">Next step</button>
        </div>
        <div id="step-video">${videoSlot(1)}</div>
      </div>
    </div>
  </section>
  <div class="below"><div class="phases">${chips}</div>${card}${decision}${invite}</div>
  ${renderTimeline()}
  ${renderClosing()}`;
}

function videoSlot(step) {
  const slot = VIDEO_SLOTS[step];
  if (!slot) return '';
  return `<div class="video-slot" data-video-slot="${esc(slot.id)}" data-video-label="${esc(slot.label)}" role="img" aria-label="${esc(slot.label)}"><!-- future clip: set data-video-src on this slot --><span class="video-slot-play" aria-hidden="true"></span><span class="video-slot-label">${esc(slot.label)}</span></div>`;
}

function renderTimeline() {
  const rows = [];
  for (let i = 1; i <= 24; i++) {
    const p = App.d.byId[i];
    const side = i % 2 === 1 ? 'left' : 'right';
    const now = !App.d.delivered && i === App.d.current.id;
    const nowMark = now ? '<span class="tl-now">Now</span>' : '';
    rows.push(`<div class="tl-row tl-step tl-row--${side}${now ? ' tl-row--now' : ''}"><div class="tl-main"><div class="tl-copy"><span class="tl-num">${pad2(i)}</span><span class="tl-name">${esc(p.title)}${nowMark}</span></div><button type="button" class="tl-plus" data-pop="step" data-id="${i}" aria-expanded="false" aria-label="Step ${i}, ${esc(p.title)}${now ? ', where your truck is now' : ''}">+</button></div></div>`);
    if (i % 6 === 3) {
      const m = MEETUPS.find((x) => x.at === i);
      rows.push(`<div class="tl-row tl-meet"><button type="button" class="tl-meet-btn" data-pop="meet" data-id="${i}" aria-expanded="false" aria-label="${esc(m.name)}"><span class="tl-meet-node" aria-hidden="true"></span><span class="tl-meet-name">${esc(m.name)}</span></button></div>`);
    }
    if (i % 6 === 0) {
      rows.push(`<div class="tl-row tl-ms"><button type="button" class="tl-ms-btn" data-pop="ms" data-id="${i / 6}" aria-expanded="false" aria-label="Milestone ${i / 6}"><span class="tl-ms-k">Milestone</span><span class="tl-ms-node" aria-hidden="true"><span>${i / 6}</span></span></button></div>`);
    }
  }
  return `<section id="timeline" class="timeline" aria-label="Build timeline"><div class="tl-track"><div class="tl-line" aria-hidden="true"></div>${rows.join('')}</div><div id="tl-overlay" hidden></div></section>`;
}

function renderClosing() {
  const n = buildAtNow();
  const p = App.d.byId[n];
  const word = p.eff === 'complete' ? 'complete' : p.eff === 'in_progress' ? 'in progress' : 'not started';
  const s = App.data.access.salesContact;
  return `<section class="closing" id="closing" aria-labelledby="closing-title"><span class="sample-label">SAMPLE BUILD</span><h2 id="closing-title">24 processes, then the keys</h2><p>The sample above walks the whole build. On the floor, step ${n} (${esc(p.title)}) is ${word}.</p><p class="closing-links"><a href="${ROOT}/#timeline">The timeline</a><a href="${ROOT}/#tour">Letter from the shop</a><a href="${ROOT}/email">Sample weekly email</a></p><p class="note">Contact sales: <span class="mono">${esc(s.phone)}</span>, <span class="mono">${esc(s.email)}</span></p></section>`;
}

function renderGate() {
  return `<div class="gate" id="gate" role="dialog" aria-modal="true" aria-labelledby="gate-hello"><div class="gate-card"><p class="wordmark">TRUCKHOUSE</p><h1 id="gate-hello">Welcome back, Matt</h1><p class="gate-sub">Build No. <span class="build-num">${esc(App.data.buildNumber)}</span></p><p class="gate-status">currently on step <span class="gate-step">${(App.d && App.d.current && App.d.current.id) || 1}</span> in the process</p><form id="gate-form"><p class="gate-cta" id="gate-cta">view your build</p><label class="gate-label" for="gate-pass">Password</label><input id="gate-pass" type="password" name="password" autocomplete="off" aria-describedby="gate-cta gate-error"><button type="submit">Enter</button><p class="gate-error" id="gate-error" role="alert" hidden>Incorrect password</p></form></div></div>`;
}

function closePop() {
  App.pop = null;
  const host = document.getElementById('tl-overlay');
  if (host) { host.hidden = true; host.innerHTML = ''; }
  document.querySelectorAll('[data-pop][aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}

function openPop(kind, id) {
  const host = document.getElementById('tl-overlay');
  if (!host) return;
  let html = '';
  if (kind === 'step') {
    const p = App.d.byId[Number(id)];
    if (!p) return;
    const text = p.description || p.craftNote || p.title;
    html = `<button type="button" class="tl-backdrop" data-pop-close aria-label="Close"></button><div class="tl-pop" role="dialog" aria-modal="true" aria-labelledby="pop-title"><p class="kicker">Process ${pad2(p.id)}</p><h2 id="pop-title">${esc(p.title)}</h2><p class="pop-status">${stepDone(p) ? 'Completed' : 'Not completed'}</p><p class="craft">${esc(text)}</p>${videoSlot(p.id)}<button type="button" class="text-btn" data-pop-close>Close</button></div>`;
  } else if (kind === 'ms') {
    const n = Number(id);
    const p = App.d.byId[n * 6];
    const text = (p && (p.description || p.craftNote)) || '';
    const shot = p ? milestoneShot(p) : '';
    const fig = shot
      ? `<figure class="ms-figure"><img src="${esc(M(shot))}" alt="Placeholder image for milestone ${n}."><span class="ph-tag">PLACEHOLDER</span></figure>`
      : `<div class="ms-figure" role="img" aria-label="Placeholder image"><span>PLACEHOLDER</span></div>`;
    const title = p ? p.title : 'Milestone ' + n;
    html = `<button type="button" class="tl-backdrop" data-pop-close aria-label="Close"></button><div class="tl-pop tl-pop--milestone" role="dialog" aria-modal="true" aria-labelledby="pop-title">${fig}<p class="kicker">Milestone ${n}</p><h2 id="pop-title">${esc(title)}</h2><p class="pop-status">${stepDone(p) ? 'Completed' : 'Not completed'}</p><p class="craft">${esc(text)}</p><button type="button" class="text-btn" data-pop-close>Close</button></div>`;
  } else if (kind === 'meet') {
    const m = MEETUPS.find((x) => String(x.at) === String(id));
    if (!m) return;
    html = `<button type="button" class="tl-backdrop" data-pop-close aria-label="Close"></button><div class="tl-pop" role="dialog" aria-modal="true" aria-labelledby="pop-title"><p class="kicker">Placeholder</p><h2 id="pop-title">${esc(m.name)}</h2><p class="craft">${esc(m.text)}</p><button type="button" class="text-btn" data-pop-close>Close</button></div>`;
  }
  host.hidden = false;
  host.innerHTML = html;
  App.pop = { kind, id: String(id) };
  const btn = document.querySelector(`[data-pop="${kind}"][data-id="${id}"]`);
  if (btn) btn.setAttribute('aria-expanded', 'true');
}

function renderProcess(id) {
  if (!id || id < 1) {
    return `<p class="back"><a href="${homeUrl()}">Back to home</a></p><h1>That process is not on this build.</h1>`;
  }
  const p = App.d.byId[id];
  const here = App.d.current.id;
  const img = processImage(p);
  const word = statusWord(p.eff);
  const cls = statusClass(p.eff);
  const craft = firstSentence(p.craftNote || p.description || '');
  const looking = id === here
    ? `<p class="looking">You are looking at <strong>Process ${id}</strong>. This is where your truck is.</p>`
    : `<p class="looking">You are looking at <strong>Process ${id}</strong>. Your truck is in <strong>Process ${here}</strong>.</p>`;
  const revised = p.revised ? `<p class="note">${esc(p.revised.why)} ${esc(p.revised.downstream || '')}</p>` : '';
  const weekly = (App.d.weekly || []).find((w) => w.process === id);
  const week = weekly ? `<p class="note">${esc(fmt(weekly.date))}. ${esc(weekly.text)}</p>` : '';
  const parts = (p.components || []).map((c) => `<li><span>${esc(c.name)}</span><span class="pi-st">${esc(c.status === 'installed' ? 'Done' : c.status === 'in_progress' ? 'In progress' : 'Not started')}</span></li>`).join('');
  const partsBlock = parts ? `<details class="reveal"><summary>What goes in</summary><ul class="fit">${parts}</ul></details>` : '';
  const more = p.description && p.description !== craft ? `<details class="reveal"><summary>About this station</summary><p class="craft">${esc(p.description)}</p>${p.assumptionNote ? `<p class="note">${esc(p.assumptionNote)} ${flagTags(p.flags)}</p>` : ''}</details>` : (p.flags && p.flags.length ? `<p class="note">${flagTags(p.flags)}</p>` : '');
  const sources = (p.sourceIds || []).slice(0, 2).map((sid) => { const s = sourceById(sid); return s ? srcLink(s.url, sourceLabel(sid)) : ''; }).join(' ');
  const clips = (p.artifacts || []).filter((a) => a.type === 'video' && a.src).map((a) => {
    const poster = a.poster ? ` poster="${esc(M(a.poster))}"` : '';
    const cap = a.caption || a.label || 'Placeholder video.';
    return `<figure class="video-fig"><video controls preload="metadata" src="${esc(M(a.src))}"${poster}></video><span class="ph-tag">PLACEHOLDER</span><figcaption class="note">${esc(cap)}</figcaption></figure>`;
  }).join('');
  const hand = p.handover ? handoverBlock() : '';
  let ledger = '';
  if (p.qc && App.data.qcLedger) {
    const q = App.data.qcLedger;
    const rows = (q.rows || []).map((r) => `<tr><th scope="row">${esc(r.system)}</th><td>${esc(r.result === 'passed' || r.result === 'fixed' ? 'Done' : 'Not started')}</td><td>${esc(r.date ? fmt(r.date) : 'Not yet')}</td><td>${esc(r.testedBy || 'Not yet')}</td><td>${r.evidence ? 'Photo on file' : 'Not yet'}</td></tr>`).join('');
    ledger = `<section class="reveal"><h2>Test ledger ${flagTags(q.flags)}</h2><p class="note">${esc(q.note)}</p><table class="ledger"><thead><tr><th scope="col">System</th><th scope="col">Result</th><th scope="col">Date</th><th scope="col">Tested by</th><th scope="col">Photo</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }
  return `<article class="proc"><p><a class="back" href="${homeUrl()}">Back to home</a></p>${looking}<figure class="proc-fig"><img src="${esc(M(img.src))}" alt="${esc(img.alt || p.title)}"><span class="ph-tag">PLACEHOLDER</span></figure>${clips}<p class="kicker">Process ${pad2(id)}</p><h1>${esc(p.title)}</h1><p class="status-word status-word--${cls}">${word}</p><p class="craft">${esc(craft)} ${sources}</p>${revised}${week}${partsBlock}${more}${ledger}${hand}</article>`;
}

function handoverBlock() {
  const h = App.data.handover || {};
  const rows = (h.walkthrough || []).map((w) => `<li><span>${esc(w.item)}</span><span class="pi-st">${w.done ? 'Done' : 'Not yet'}</span></li>`).join('');
  const book = h.buildBook && h.buildBook.src
    ? `<p class="note"><a href="${esc(M(h.buildBook.src))}">${esc(h.buildBook.title || "Owner's build book")}</a> <span class="tag">Placeholder</span>. ${esc(h.buildBook.note || '')}</p>`
    : '';
  return `<section class="handover"><h2>Handover plan <span class="tag">Draft</span></h2><p class="note">${esc(h.note || '')}</p><ul class="fit">${rows}</ul><p class="note">${esc(h.invitationRule || '')}</p>${book}<p class="note">${esc(h.first90 || '')}</p></section>`;
}

function renderTour() {
  markTourSeen();
  const letter = App.d.letters[0];
  const c = App.data.people.concierge;
  const body = letter ? letter.body : '';
  const poster = posterFor(1);
  return `<article class="room"><p><a class="back" href="${homeUrl()}">Back to your truck</a> <button type="button" class="text-btn" data-skip-tour>Skip</button></p><h1>Letter from the shop</h1><div class="studio-stage stage-slot" data-slot="stage" tabindex="0" aria-label="Watch the build, from the bare truck to where it is now."><img class="stage-poster" src="${esc(M(poster))}" alt="Placeholder render of the bare truck, before the shell."><span class="ph-tag">PLACEHOLDER 3D MODEL</span></div><p class="letter">${esc(body)}</p><p class="sig">${esc(c.firstName)}, ${esc(c.name)} <span class="tag">Sample</span></p><p class="note"><a href="${homeUrl('timeline')}">The timeline</a> lists all 24 processes. Photos of this truck are on each process page, not under this letter.</p></article>`;
}

function renderLetters() {
  const c = App.data.people.concierge;
  const items = App.d.letters.map((L) => `<li><p class="kicker">${esc(fmt(L.date))}</p><p class="letter">${esc(L.body)}</p><p class="sig">${esc(c.firstName)} <span class="tag">Sample</span></p></li>`).join('');
  return `<article class="room"><p><a class="back" href="${homeUrl()}">Back to home</a></p><h1>Letters</h1><p class="note">A letter on the first of the month. Each one stays between 60 and 120 words.</p><ol class="letter-list">${items}</ol></article>`;
}

function renderSpec() {
  const rows = App.data.specification || [];
  const groups = [];
  const seen = new Set();
  for (const r of rows) {
    if (!seen.has(r.group)) { seen.add(r.group); groups.push(r.group); }
  }
  const blocks = groups.map((g) => {
    const body = rows.filter((r) => r.group === g).map((r) => {
      const value = r.state === 'open' ? 'Open' : (r.choice || r.state);
      const extra = r.item === 'Engine'
        ? `<div class="spec-row spec-row--placeholder"><span>Horsepower and torque</span><span>Placeholder. Confirm with TruckHouse.</span></div>`
        : '';
      return `<div class="spec-row"><span>${esc(r.item)}</span><span>${esc(value)}</span></div>${extra}`;
    }).join('');
    return `<section class="spec-group"><h2>${esc(g)}</h2>${body}</section>`;
  }).join('');
  const open = rows.filter((r) => r.state === 'open');
  const openNote = open.length
    ? `<p class="open-note">Still open: ${open.map((r) => esc(r.item) + (r.note ? '. ' + esc(r.note) : '')).join(' ')}</p>`
    : '';
  const vin = App.data.vin;
  return `<article class="room"><p><a class="back" href="${homeUrl()}">Back to home</a></p><h1>Your specification</h1><p class="note">Ordered choices for Build No. <span class="build-num">${esc(App.data.buildNumber)}</span>. <span class="mono">${esc(vin.value)}</span> ${esc(vin.label)}.</p>${openNote}${blocks}<p class="note">Horsepower and torque stay blank until TruckHouse confirms the model year. Preview only. Final choices are confirmed at your decision milestone.</p></article>`;
}

function renderMaterials() {
  const m = App.data.materials || { panels: [], strip: [] };
  const paint = App.data.config.paint || {};
  const cards = (m.panels || []).map((p) => `<figure class="m-card"><img src="${esc(M(p.image))}" alt="${esc(p.title)}. Placeholder."><span class="ph-tag">PLACEHOLDER</span><p><strong>${esc(p.title)}</strong><br>${esc(firstSentence(p.fact || p.caption || ''))}</p></figure>`).join('');
  const strip = (m.strip || []).map((s) => `<figure class="finish-card"><img src="${esc(M(s.image))}" alt="${esc(s.label)}. Placeholder finish."><span class="ph-tag">PLACEHOLDER</span><figcaption>${esc(s.label)}</figcaption></figure>`).join('');
  const layers = ['all', 'shell', 'structure', 'systems', 'interior'];
  const layerBtns = layers.map((id) => `<button type="button" role="radio" data-layer="${id}" aria-checked="${App.layer === id ? 'true' : 'false'}">${esc(id === 'all' ? 'All' : id[0].toUpperCase() + id.slice(1))}</button>`).join('');
  const unpublished = m.notPublished ? `<p class="note">${esc(m.notPublished)}</p>` : '';
  return `<article class="room room--studio"><p><a class="back" href="${homeUrl()}">Back to home</a></p><h1>Your truck, today and at handover</h1><div class="studio-stage stage-slot" data-slot="stage" tabindex="0" aria-label="Studio view of your truck. Drag to turn it."><img class="stage-poster" src="${esc(M(posterFor(App.d.current.id)))}" alt="Placeholder 3D model of your truck."><span class="ph-tag">PLACEHOLDER 3D MODEL</span></div><div class="controls" role="radiogroup" aria-label="Build state"><button type="button" role="radio" data-mode="today" aria-checked="${App.mode === 'today' ? 'true' : 'false'}">Today</button><button type="button" role="radio" data-mode="handoff" aria-checked="${App.mode === 'handoff' ? 'true' : 'false'}">At handover</button></div><div class="controls" role="radiogroup" aria-label="Layers">${layerBtns}</div><p class="swatch"><i style="background:${esc(paint.hex || '#6a7076')}"></i> Paint chip: ${esc(paint.name || 'Sample')} <span class="tag">Placeholder</span></p><p class="craft">${esc(firstSentence((m.panels && m.panels[0] && (m.panels[0].fact || m.panels[0].caption)) || ''))}</p><div class="finish-strip">${strip}</div><div class="m-scroll">${cards}</div><p class="note">Hard points, not holes: nothing bolts through the foam, so no cold bridge reaches inside on a winter night.</p>${unpublished}</article>`;
}

function renderLocked() {
  const data = App.data;
  const s = data.access.salesContact;
  const src = (data.access.sources || []);
  return `<main id="main" class="locked" aria-labelledby="locked-title"><div class="weave" aria-hidden="true"></div><div class="locked-inner"><p class="wordmark">TRUCKHOUSE</p><span class="sample-label">SAMPLE BUILD</span><h1 id="locked-title">${esc(data.access.lockedLine)}</h1><p class="locked-contact">Contact sales: <span class="mono">${esc(s.phone)}</span>, <span class="mono">${esc(s.email)}</span></p><p class="locked-src">Deposit and agreement: ${srcLink(src[0], 'How to Purchase')}, ${srcLink(src[1], 'BCR page')}. Contact: ${srcLink(s.source, 'FAQ')}.</p><p class="locked-demo"><a href="${esc(location.pathname)}">Preview the unlocked sample page</a></p><p class="locked-by">Prepared by Seth Quest</p></div></main>`;
}

function renderRoute(route) {
  if (route.name === 'locked') return renderLocked();
  const gate = App.gateOpen ? '' : renderGate();
  if (route.name === 'process') return gate + shell(renderProcess(route.id));
  if (route.name === 'tour') return gate + shell(renderTour());
  if (route.name === 'letters') return gate + shell(renderLetters());
  if (route.name === 'spec') return gate + shell(renderSpec());
  if (route.name === 'materials') return gate + shell(renderMaterials());
  return gate + shell(renderHome());
}

function parkStage() {
  if (!App.park) {
    App.park = document.createElement('div');
    App.park.hidden = true;
    document.body.appendChild(App.park);
  }
  if (App.stage && App.stage.canvas) App.park.appendChild(App.stage.canvas);
}

function journeyMetrics() {
  const el = document.querySelector('.journey');
  const sticky = el && el.querySelector('.journey-sticky');
  if (!el || !sticky) return null;
  const top = el.getBoundingClientRect().top + window.scrollY;
  const full = Math.max(1, el.offsetHeight - sticky.offsetHeight);
  // Keep the last step inside the sticky range so the stage does not jump.
  const hold = Math.min(240, full * 0.12);
  return { top, travel: Math.max(1, full - hold) };
}
function progressFromScroll() {
  const m = journeyMetrics();
  if (!m) return 0;
  return Math.min(1, Math.max(0, (window.scrollY - m.top) / m.travel));
}
function stepFromProgress(p) {
  return Math.min(24, Math.max(1, Math.round(p * 23) + 1));
}
function yawExtra() {
  return (App.dragYaw || 0) + (REDUCED.matches ? 0 : (App.spinYaw || 0));
}
function applyBuildStep(step) {
  const stage = App.stage;
  if (!stage || !stage.setBuild || App.shellPlaying) return;
  const cfg = config();
  const welcome = !App.gateOpen;
  stage.autoRotate = false;
  stage.onHotspots = null;
  stage.hotspotList = null;
  stage.setBuild(welcome ? 8 : step, {
    present: welcome,
    yawExtra: yawExtra(),
    paint: cfg.paint,
    cab: cfg.cab,
    engine: cfg.engine,
    options: cfg.options,
  });
}
function applyYaw() { applyBuildStep(App.viewStep || 1); }
function paintStep(step) {
  const proc = App.d.byId[step];
  if (!proc) return;
  App.viewStep = step;
  const phase = document.getElementById('step-phase');
  const title = document.getElementById('step-title');
  const line = document.getElementById('step-line');
  const cue = document.getElementById('step-cue');
  const video = document.getElementById('step-video');
  if (phase) phase.textContent = eyebrowFor(step);
  if (title) title.textContent = proc.title;
  if (line) line.textContent = stepBlurb(proc);
  if (cue) cue.textContent = 'Step ' + step + ' of 24';
  if (video) video.innerHTML = videoSlot(step);
  document.querySelectorAll('.tick').forEach((el) => {
    const id = Number(el.dataset.jump);
    const on = id === step;
    el.classList.toggle('tick--view', on);
    el.classList.toggle('tick--read', id < step);
    el.classList.toggle('tick--ahead', id > step);
    if (on) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
  const nav = document.querySelector('.ticks');
  const current = document.querySelector('.tick--view');
  if (current && nav && nav.scrollWidth > nav.clientWidth + 8) {
    nav.scrollLeft = current.offsetLeft - nav.clientWidth / 2 + current.clientWidth / 2;
  }
  applyBuildStep(step);
  updateStepNav(step);
  const journey = document.getElementById('journey');
  if (journey) journey.setAttribute('aria-label', 'Build processes, step ' + step + ' of 24');
  if (parseRoute().name === 'home') {
    const hash = '#step-' + step;
    if (location.hash !== hash) history.replaceState(null, '', ROOT + '/' + hash);
  }
}
function updateStepNav(step) {
  const prev = document.getElementById('step-prev');
  const next = document.getElementById('step-next');
  if (!prev || !next) return;
  const atStart = step <= 1;
  const atEnd = step >= 24;
  prev.disabled = atStart;
  prev.setAttribute('aria-disabled', atStart ? 'true' : 'false');
  next.disabled = false;
  next.removeAttribute('aria-disabled');
  if (atEnd) {
    next.textContent = 'See the timeline';
    next.dataset.stepDir = 'timeline';
  } else {
    next.textContent = 'Next step';
    next.dataset.stepDir = '1';
  }
}
function goStep(dir) {
  if (dir === 'timeline' || dir === 'end') {
    const tl = document.getElementById('timeline');
    if (tl) tl.scrollIntoView({ behavior: REDUCED.matches ? 'auto' : 'smooth', block: 'start' });
    return;
  }
  const next = Math.max(1, Math.min(24, (App.viewStep || 1) + (Number(dir) || 0)));
  if (next !== (App.viewStep || 1)) jumpToStep(next);
}
function syncJourney() {
  if (parseRoute().name !== 'home') return;
  syncChrome();
}
function jumpToStep(n) {
  n = Math.max(1, Math.min(24, n | 0));
  App.storyToken += 1;
  App.shellPlaying = false;
  App.lastInput = performance.now();
  paintStep(n);
  const el = document.getElementById('journey');
  if (el) {
    const top = el.getBoundingClientRect().top;
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 0;
    if (top < header - 8 || top > window.innerHeight * 0.45) {
      el.scrollIntoView({ behavior: REDUCED.matches ? 'auto' : 'smooth', block: 'start' });
    }
  }
}
function bindStepPanel() {
  const panel = document.getElementById('step-panel');
  if (panel && !panel.dataset.swipeBound) {
    panel.dataset.swipeBound = '1';
    let start = null;
    panel.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a')) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    const end = (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      goStep(dx < 0 ? 1 : -1);
    };
    panel.addEventListener('pointerup', end);
    panel.addEventListener('pointercancel', () => { start = null; });
  }
  if (document.documentElement.dataset.stepKeys) return;
  document.documentElement.dataset.stepKeys = '1';
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (parseRoute().name !== 'home' || !App.gateOpen) return;
    const tag = (e.target && e.target.tagName) || '';
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (e.target && e.target.isContentEditable)) return;
    if (e.target && e.target.closest && e.target.closest('[data-slot="stage"]')) return;
    e.preventDefault();
    goStep(e.key === 'ArrowRight' ? 1 : -1);
  });
}
function bindHero(slot) {
  if (slot.dataset.bound) return;
  slot.dataset.bound = '1';
  let g = null;
  slot.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a')) return;
    g = { x: e.clientX, y: e.clientY, t: performance.now(), yaw: App.dragYaw, id: e.pointerId };
    App.dragging = true;
    App.lastInput = performance.now();
    try { slot.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  });
  slot.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    App.dragYaw = g.yaw + (e.clientX - g.x) * 0.01;
    App.lastInput = performance.now();
    applyYaw();
  });
  const end = (e) => {
    if (!g || !e || e.pointerId !== g.id) return;
    App.dragging = false;
    App.lastInput = performance.now();
    g = null;
  };
  slot.addEventListener('pointerup', end);
  slot.addEventListener('pointercancel', end);
}
function ensureSpin() {
  if (App.spinning) return;
  App.spinning = true;
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const home = parseRoute().name === 'home';
    const spinningOk = App.stage && home && !App.shellPlaying && !App.dragging && !REDUCED.matches && (App.gateOpen ? now - App.lastInput > 700 : true);
    if (spinningOk) {
      App.spinYaw += dt * 0.11;
      applyYaw();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function syncChrome() {
  const header = document.querySelector('.topbar');
  if (header) document.documentElement.style.setProperty('--top', header.offsetHeight + 'px');
  const tl = document.getElementById('timeline');
  document.body.classList.toggle('nav-hidden', !!(tl && tl.getBoundingClientRect().top < 64));
}
function onJourneyScroll() {
  if (App.scrollRaf) return;
  App.scrollRaf = requestAnimationFrame(() => { App.scrollRaf = 0; syncChrome(); });
}

function applyLook() {
  const stage = App.stage;
  if (!stage) return;
  const route = parseRoute();
  const cfg = config();
  const id = App.d.current.id;
  const handoff = route.name === 'materials' && App.mode === 'handoff';
  const built = handoff ? 24 : id;
  const paintDone = App.d.byId[8] && App.d.byId[8].eff === 'complete';
  if (stage.clearSequence) stage.clearSequence();
  stage.onHotspots = null;
  stage.hotspotList = null;
  stage.autoRotate = false;
  if (stage.model) stage.model.position.y = 0;
  if (stage.factory) stage.factory.visible = false;
  if (stage.model) stage.model.visible = true;
  stage.setState({
    cab: cfg.cab, engine: cfg.engine, paint: cfg.paint, options: cfg.options,
    builtUpTo: built, unbuilt: handoff ? 'solid' : 'ghost',
    finish: handoff || paintDone || id >= 8 ? 'paint' : 'carbon',
    layer: route.name === 'materials' ? App.layer : 'all',
    xray: route.name === 'materials' && App.layer === 'structure' ? 0.45 : 0,
    wire: 0, systemsGlow: App.layer === 'systems' ? 1 : (id >= 11 ? 0.7 : 0.2),
    interior: built >= 11 ? 1 : 0, accessories: built >= 20 ? 1 : 0,
    lightsOn: built >= 23 ? 1 : 0, shellDrop: 0, interiorGhost: 0, xrayScale: 1, catMax: null,
  });
  if (stage.house) stage.house.visible = built >= 3;
  const houseOn = stage.house && stage.house.visible;
  if (stage.realTruck) {
    stage.setView({ yaw: -0.62, elev: 0.16, dist: houseOn ? 10.8 : 10.0, targetY: houseOn ? 1.58 : 1.12, fov: 27, span: houseOn ? 4.6 : 4.4 });
  } else {
    stage.setView({ yaw: -0.62, elev: 0.16, dist: 13.8, targetY: 1.42, fov: 27, span: 4.5 });
  }
}

function playStory(token) {
  const stage = App.stage;
  if (!stage || REDUCED.matches) { applyLook(); return; }
  const target = storyProgress(App.d.current.id);
  const t0 = performance.now();
  const dur = 7200;
  const step = (now) => {
    if (token !== App.storyToken || parseRoute().name !== 'tour') return;
    const t = Math.min(1, (now - t0) / dur);
    const e = t * t * (3 - 2 * t);
    stage.setStory(e * target, { paint: config().paint });
    if (t < 1) requestAnimationFrame(step);
  };
  stage.setStory(0, { paint: config().paint });
  requestAnimationFrame(step);
}

function mountStage() {
  const stage = App.stage;
  if (!stage || REDUCED.matches) return;
  const route = parseRoute();
  const slot = document.querySelector('[data-slot="stage"]');
  if (!slot) return;
  stage._buildSig = '';
  stage.attach(slot);
  stage.setVisible(true);
  slot.classList.add('has-canvas');
  if (route.name === 'home') {
    const hero = document.querySelector('.hero');
    if (hero) bindHero(hero);
    bindStepPanel();
    ensureSpin();
    const stepHash = (location.hash || '').match(/^#step-(\d+)$/);
    const start = stepHash ? Math.max(1, Math.min(24, Number(stepHash[1]))) : (App.viewStep || 1);
    paintStep(start);
    return;
  }
  if (!slot.dataset.controls) {
    slot.tabIndex = 0;
    stage.enableControls(slot, {});
    slot.dataset.controls = '1';
  }
  if (route.name === 'tour') playStory(App.storyToken);
  else applyLook();
}

function bindTimeline() {
  const tl = document.getElementById('timeline');
  if (!tl || tl.dataset.bound) return;
  tl.dataset.bound = '1';
  const rows = tl.querySelectorAll('.tl-row');
  if (REDUCED.matches || !('IntersectionObserver' in window)) {
    rows.forEach((r) => r.classList.add('is-in'));
    return;
  }
  tl.classList.add('is-animated');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.35, rootMargin: '0px 0px -8% 0px' });
  rows.forEach((r) => io.observe(r));
}
function centerHere() {
  const here = document.querySelector('.tick--view');
  const nav = document.querySelector('.ticks');
  if (!here || !nav || nav.scrollWidth <= nav.clientWidth + 8) return;
  nav.scrollLeft = here.offsetLeft - nav.clientWidth / 2 + here.clientWidth / 2;
}

async function ensureStage() {
  if (App.stage || App.webgl === false || REDUCED.matches) { mountStage(); return; }
  if (App.loading) return;
  App.loading = true;
  try {
    const mod = await import('./truckhouse-3d.js');
    if (!mod.webglAvailable()) throw new Error('no webgl');
    const stage = new mod.TruckStage({ pixelRatioCap: window.innerWidth < 700 ? 1.35 : 1.6 });
    const root = document.documentElement;
    const total = (App.data.studio && App.data.studio.glbBytes) || 0;
    document.body.classList.add('is-3d-loading');
    root.style.setProperty('--th-load', '0.04');
    await stage.load(M(App.data.studio.glb), (e) => {
      const t = (e && e.lengthComputable && e.total) || total;
      if (t) root.style.setProperty('--th-load', String(Math.max(0.04, Math.min(1, e.loaded / t))));
    });
    App.stage = stage;
    document.body.classList.add('has-3d');
    mountStage();
  } catch (e) {
    App.webgl = false;
    document.body.classList.add('no-3d');
  } finally {
    App.loading = false;
    document.body.classList.remove('is-3d-loading');
  }
}

function render() {
  App.storyToken += 1;
  const route = parseRoute();
  parkStage();
  const app = document.getElementById('app');
  app.innerHTML = renderRoute(route);
  document.body.classList.remove('is-loading');
  document.body.classList.toggle('is-locked', route.name === 'locked');
  document.body.classList.toggle('is-gated', route.name !== 'locked' && !App.gateOpen);
  if (route.name !== 'locked') document.title = 'Matt, Build No. ' + App.data.buildNumber;
  if (route.focus) {
    const el = document.getElementById(route.focus);
    if (el) el.scrollIntoView({ block: 'start' });
  } else {
    window.scrollTo(0, 0);
  }
  centerHere();
  syncChrome();
  bindTimeline();
  const pass = document.getElementById('gate-pass');
  if (pass) pass.focus();
  if (route.name !== 'locked') ensureStage();
  if (route.name === 'home') {
    const stepHash = (location.hash || '').match(/^#step-(\d+)$/);
    if (stepHash) requestAnimationFrame(() => jumpToStep(Number(stepHash[1])));
  }
}

function onClick(e) {
  const skip = e.target.closest('[data-skip-tour]');
  if (skip) {
    markTourSeen();
    const invite = document.getElementById('tour-invite');
    if (invite) invite.remove();
    if (parseRoute().name === 'tour') {
      history.pushState(null, '', homeUrl());
      render();
    }
    return;
  }
  const toggle = e.target.closest('[data-layer-toggle]');
  if (toggle) {
    const key = toggle.dataset.layerToggle;
    const on = toggle.getAttribute('aria-pressed') !== 'false';
    toggle.setAttribute('aria-pressed', on ? 'false' : 'true');
    const tl = document.getElementById('timeline');
    if (tl) tl.classList.toggle('is-off-' + key, on);
    return;
  }
  if (e.target.closest('[data-pop-close]')) { closePop(); return; }
  const popBtn = e.target.closest('[data-pop]');
  if (popBtn) {
    const kind = popBtn.dataset.pop;
    const id = String(popBtn.dataset.id);
    if (App.pop && App.pop.kind === kind && App.pop.id === id) closePop();
    else { closePop(); openPop(kind, id); }
    return;
  }
  const stepBtn = e.target.closest('[data-step-dir]');
  if (stepBtn) {
    goStep(stepBtn.dataset.stepDir);
    return;
  }
  const jump = e.target.closest('[data-jump]');
  if (jump) {
    const n = Number(jump.dataset.jump);
    if (parseRoute().name !== 'home') {
      history.pushState(null, '', ROOT + '/#step-' + n);
      render();
      requestAnimationFrame(() => jumpToStep(n));
    } else jumpToStep(n);
    return;
  }
  const mode = e.target.closest('[data-mode]');
  if (mode) { App.mode = mode.dataset.mode; render(); return; }
  const layer = e.target.closest('[data-layer]');
  if (layer) { App.layer = layer.dataset.layer; render(); return; }
  const a = e.target.closest('a');
  if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
  const raw = a.getAttribute('href') || '';
  if (!raw || raw.startsWith('mailto:') || raw.startsWith('http')) return;
  const url = new URL(a.href, location.origin);
  if (url.origin !== location.origin) return;
  if (!url.pathname.startsWith(ROOT)) return;
  if (url.pathname.startsWith(ROOT + '/email')) return;
  if (url.pathname.includes('/media/') || url.pathname.endsWith('.pdf') || url.pathname.endsWith('build.json')) return;
  e.preventDefault();
  const next = url.pathname + url.search + url.hash;
  if (next !== location.pathname + location.search + location.hash) history.pushState(null, '', next);
  render();
}

function boot(data) {
  App.data = data;
  const q = new URLSearchParams(location.search);
  const demo = q.get('demo');
  const demoPos = demo && Number(demo) >= 1 && Number(demo) <= 25 ? Number(demo) : null;
  App.d = derive(data, demoPos);
  if (REDUCED.matches) document.body.classList.add('no-3d');
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onGateSubmit);
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'gate-pass') {
      const err = document.getElementById('gate-error');
      if (err) err.hidden = true;
    }
  });
  window.addEventListener('popstate', render);
  window.addEventListener('scroll', onJourneyScroll, { passive: true });
  window.addEventListener('resize', syncChrome);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncChrome);
  render();
}

function onGateSubmit(e) {
  if (!e.target || e.target.id !== 'gate-form') return;
  e.preventDefault();
  const input = document.getElementById('gate-pass');
  const err = document.getElementById('gate-error');
  const val = (input && input.value ? input.value : '').trim();
  if (val.toUpperCase() === 'TRUCKHOUSE') {
    App.gateOpen = true;
    App.spinYaw = 0;
    App.dragYaw = 0;
    App.lastInput = performance.now();
    document.body.classList.remove('is-gated');
    const gate = document.getElementById('gate');
    if (gate) gate.remove();
    window.scrollTo(0, 0);
    if (parseRoute().name === 'home') {
      App.viewStep = 0;
      paintStep(1);
    }
    mountStage();
    syncChrome();
  } else if (err) err.hidden = false;
}

function fail() {
  const app = document.getElementById('app');
  app.innerHTML = '<main id="main" class="error-wrap"><div class="error-card"><p class="wordmark">TRUCKHOUSE</p><h1>Build updates are temporarily unavailable</h1><p>Your build data did not load. Refresh the page in a minute. Prepared by Seth Quest.</p></div></main>';
  document.body.classList.remove('is-loading');
}

const params = new URLSearchParams(location.search);
if (params.get('state') === 'locked') {
  fetch(BASE + 'build.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('status'); return r.json(); }).then(boot).catch(fail);
} else {
  fetch(BASE + 'build.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('status'); return r.json(); }).then(boot).catch(fail);
}
