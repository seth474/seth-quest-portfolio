// TruckHouse client build page. Renders everything from build.json.
// Plain JavaScript, no framework, no build step. Prepared by Seth Quest.

const BASE = (() => {
  const attr = document.body && document.body.dataset.buildBase;
  if (attr) return attr.endsWith('/') ? attr : attr + '/';
  return location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
})();
const M = (p) => (p && !/^(https?:|data:|\/)/.test(p) ? BASE + p : p);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parse = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return { y, m, d }; };
const fmt = (iso, { long = false, year = true } = {}) => {
  if (!iso) return '';
  const { y, m, d } = parse(iso);
  if (!d) return (long ? MONL : MON)[m - 1] + ' ' + y;
  return (long ? MONL : MON)[m - 1] + ' ' + d + (year ? ', ' + y : '');
};
const time = (iso, opts) => (iso ? `<time datetime="${esc(iso)}">${esc(fmt(iso, opts))}</time>` : '');
const pad2 = (n) => String(n).padStart(2, '0');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } },
};

const ICON = {
  check: '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 8.4l2.9 2.8 6.1-6.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ring: '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.2 2"/></svg>',
  hollow: '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  diamond: '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.8l6.2 6.2L8 14.2 1.8 8z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 2.8h8l4 4v14.4H6z M14 2.8v4h4" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.6"/></svg>',
};

const STATUS = {
  complete: { label: 'Signed off', icon: 'check' },
  in_progress: { label: 'On the line', icon: 'ring' },
  next: { label: 'Coming up next', icon: 'next' },
  upcoming: { label: 'Ahead', icon: 'hollow' },
};
const DSTATE = { scheduled: 'Scheduled', open: 'Decision window open', confirmed: 'Confirmed' };

function tag(text, kind = '') { return `<span class="tag ${kind ? 'tag--' + kind : ''}">${esc(text)}</span>`; }
function flagTags(flags = []) {
  const map = { PROPOSAL: ['Proposal: draft', 'proposal'], ASSUMPTION: ['Assumption', 'assumption'], INFERRED: ['Inferred', 'assumption'], SAMPLE: ['Sample', 'sample'], PLACEHOLDER: ['Placeholder', 'sample'] };
  return flags.filter((f) => map[f]).map((f) => tag(map[f][0], map[f][1])).join(' ');
}
function srcLink(url, label = 'Source') {
  return url ? `<a class="src" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}<span class="visually-hidden"> (opens in a new tab)</span></a>` : '';
}

// ------------------------------------------------------------------ derived state
function derive(data, demoPos) {
  const demo = data.demo || {};
  const snap = demo.snapshotPosition || 8;
  const procs = data.processes.map((p) => ({ ...p, artifacts: [...(p.artifacts || [])] }));
  const ownProof = (p) => p.artifacts.some((a) => !a.representative);
  let P;
  const inDemo = demoPos != null;
  if (inDemo) {
    P = demoPos;
    let prevDate = data.access.depositReceivedDate;
    for (const p of procs) {
      const signed = p.signedOffDate || (demo.signedOff || {})[p.id];
      if (P >= 25 || p.id < P) {
        p.eff = 'complete'; p.effDate = (p.id === snap && demo.signedOff && demo.signedOff[p.id]) || signed;
        if (!ownProof(p) || p.id >= snap) p.artifacts = [...(p.id === snap ? p.artifacts : []), ...((demo.proof || {})[p.id] || [])];
        if (p.id === snap) p.revisedHistory = p.revised;
        p.revised = p.id === snap ? p.revised : null;
      } else if (p.id === P) {
        p.eff = 'in_progress'; p.effStarted = p.startedDate || prevDate;
        if (p.id !== snap) { p.artifacts = []; p.revised = null; }
      } else { p.eff = 'upcoming'; p.revised = null; if (p.id < snap || p.id > snap) p.artifacts = p.artifacts.filter((a) => a.representative); if (p.id === snap) p.artifacts = []; }
      if (p.eff === 'complete') prevDate = p.effDate || prevDate;
      p.components = p.components.map((c) => ({ ...c, eff: p.eff === 'complete' ? 'installed' : (p.eff === 'in_progress' && p.id === snap ? c.status : 'upcoming'), effDate: c.date || p.effDate }));
    }
  } else {
    for (const p of procs) {
      if (p.status === 'complete' && ownProof(p)) { p.eff = 'complete'; p.effDate = p.signedOffDate; }
      else if (p.status === 'complete') { p.eff = 'in_progress'; p.awaitingProof = true; p.effStarted = p.startedDate; }
      else if (p.status === 'in_progress') { p.eff = 'in_progress'; p.effStarted = p.startedDate; }
      else p.eff = 'upcoming';
      p.components = p.components.map((c) => ({ ...c, eff: c.status, effDate: c.date }));
    }
    const cur = procs.find((p) => p.eff === 'in_progress') || procs.find((p) => p.eff === 'upcoming');
    P = cur ? cur.id : 25;
  }
  const firstAhead = procs.find((p) => p.eff === 'upcoming');
  if (firstAhead) firstAhead.eff = 'next';

  // QC ledger gates process 23
  let qcRows = (data.qcLedger.rows || []).map((r) => ({ ...r }));
  if (inDemo && P >= 24) qcRows = (demo.qcResults || []).map((r) => ({ ...r }));
  else if (inDemo && P === 23) qcRows = qcRows.map((r, i) => ({ ...r, ...(i < 3 ? demo.qcResults[i] : {}) }));
  const p23 = procs.find((p) => p.id === 23);
  const qcDone = qcRows.length && qcRows.every((r) => r.result === 'passed' || r.result === 'fixed');
  if (p23 && p23.eff === 'complete' && !qcDone) { p23.eff = 'in_progress'; p23.qcBlocked = true; }

  const byId = Object.fromEntries(procs.map((p) => [p.id, p]));
  const phases = data.phases.map((ph) => {
    const list = ph.processes.map((i) => byId[i]);
    const done = list.filter((p) => p.eff === 'complete').length;
    const active = list.some((p) => p.eff === 'in_progress') || (done > 0 && done < list.length);
    return { ...ph, done, total: list.length, effState: done === list.length ? 'complete' : active ? 'in_progress' : 'upcoming' };
  });
  const beats = data.beats.map((b) => {
    let st = b.state;
    if (b.kind === 'gate') st = inDemo ? (P >= 3 ? 'confirmed' : P === 2 ? 'open' : 'scheduled') : b.state;
    else { const list = b.processes.map((i) => byId[i]); const done = list.filter((p) => p.eff === 'complete').length; st = done === list.length ? 'complete' : list.some((p) => p.eff === 'in_progress') ? 'in_progress' : 'upcoming'; b = { ...b, done, total: list.length }; }
    return { ...b, effState: st };
  });
  const decisions = data.decisions.map((d) => {
    let st = d.state;
    if (inDemo) st = d.id === 'kickoff-design-meeting' ? (P >= 2 ? 'confirmed' : 'open') : (P >= 2 ? 'confirmed' : 'scheduled');
    return { ...d, effState: st };
  });
  const visibleByPos = (arr) => arr.filter((x) => !inDemo || (x.position || 0) <= P);
  const letters = visibleByPos([...(data.letters || []), ...(inDemo ? demo.letters || [] : [])]).sort((a, b) => (a.date < b.date ? 1 : -1));
  const weekly = visibleByPos([...(data.weekly || []), ...(inDemo ? demo.weekly || [] : [])]).sort((a, b) => (a.date < b.date ? 1 : -1));
  const delivered = P >= 25;
  const invitation = inDemo && P >= 23 ? demo.handoverInvitation : data.handover.invitation;
  const current = byId[Math.min(P, 24)];
  const currentPhase = phases.find((ph) => ph.processes.includes(current.id)) || null;
  const currentBeat = beats.find((b) => b.kind === 'beat' && b.processes.includes(current.id)) || null;
  const lastComplete = [...procs].reverse().find((p) => p.eff === 'complete');
  return { P, inDemo, procs, byId, phases, beats, decisions, letters, weekly, qcRows, qcDone, delivered, invitation, current, currentPhase, currentBeat, lastComplete,
    deliveredDate: delivered ? (demo.deliveredDate || (byId[24] && byId[24].effDate)) : null };
}

// ------------------------------------------------------------------ app
const App = {
  data: null, d: null, demoPos: null, preview: {}, studio: { mode: 'today', layer: 'all' },
  stage: null, stageMod: null, slots: new Map(), activeCheckin: null,

  async boot() {
    let data;
    try {
      const res = await fetch(BASE + 'build.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('status ' + res.status);
      data = await res.json();
    } catch (e) {
      renderError();
      return;
    }
    this.data = data;
    const q = new URLSearchParams(location.search);
    const unlocked = data.access.depositReceived && data.access.purchaseAgreementSigned && q.get('state') !== 'locked';
    if (!unlocked) { renderLocked(data); return; }
    if (data.isSample && q.has('demo')) {
      const v = parseInt(q.get('demo'), 10);
      if (v >= 1 && v <= 25) this.demoPos = v;
    }
    this.render();
    document.body.classList.remove('is-loading');
    if (data.isSample) window.TruckHouseSample = this; // sample only: lets a demo script drive the page
    this.maybeUnlockMoment();
    store.set('th-' + data.buildNumber + '-last-seen', data.lastUpdated);
  },

  render() {
    const data = this.data;
    this.d = derive(data, this.demoPos);
    this.lastSeen = this.lastSeen === undefined ? store.get('th-' + data.buildNumber + '-last-seen') : this.lastSeen;
    const app = $('#app');
    const keepScroll = window.scrollY;
    app.innerHTML = [
      renderTopbar(data, this.d),
      '<main id="main" tabindex="-1">',
      this.d.delivered ? renderArchiveHead(data, this.d) : '',
      renderLetter(data, this.d),
      renderStory(data, this.d),
      renderSnapshot(data, this.d),
      renderStudio(data, this.d),
      renderSpecification(data, this.d),
      renderMaterials(data, this.d),
      renderLine(data, this.d),
      renderFinale(data, this.d),
      renderNotes(data, this.d),
      '</main>',
      renderFooter(data, this.d),
      data.isSample ? renderDemo(data, this.d, this.demoPos) : '',
      renderLightbox(),
    ].join('');
    if (keepScroll) window.scrollTo(0, keepScroll);
    this.wire();
  },

  setDemo(pos) {
    this.demoPos = pos;
    const url = new URL(location.href);
    if (pos == null) url.searchParams.delete('demo'); else url.searchParams.set('demo', pos);
    history.replaceState(null, '', url);
    this.render();
    this.mountStage();
  },

  // -------------------------------------------------------------- wiring
  wire() {
    wireTopbar(this);
    wireStory(this);
    wireStudioControls(this);
    wireMarkers(this);
    wireChoices(this);
    wireStations(this);
    wireRibbon(this);
    wireNavigator(this);
    wireLightbox(this);
    wireDemo(this);
    wireParallax();
    this.setupStage();
  },

  setupStage() {
    const canUse3D = !REDUCED.matches && this.webgl !== false;
    if (!canUse3D) { document.body.classList.add('no-3d'); setupTurntable(this); return; }
    if (this.stage) { this.registerSlots(); this.mountStage(); return; }
    if (this._loadingStage) return;
    this._loadingStage = true;
    const start = async () => {
      try {
        const mod = await import('./truckhouse-3d.js');
        if (!mod.webglAvailable()) throw new Error('no webgl');
        this.stageMod = mod;
        const stage = new mod.TruckStage({ pixelRatioCap: window.innerWidth < 700 ? 1.5 : 1.75 });
        await stage.load(M(this.data.studio.glb));
        this.stage = stage;
        document.body.classList.add('has-3d');
        this.registerSlots();
        this.mountStage();
      } catch (e) {
        this.webgl = false;
        document.body.classList.add('no-3d');
        setupTurntable(this);
        wireStory(this);
      }
    };
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1200 }); else setTimeout(start, 300);
  },

  registerSlots() {
    this.slots.clear();
    for (const el of $$('.stage-slot')) this.slots.set(el, { name: el.dataset.slot, ratio: 0 });
    if (this._io) this._io.disconnect();
    this._io = new IntersectionObserver((entries) => {
      for (const e of entries) { const s = this.slots.get(e.target); if (s) s.ratio = e.isIntersecting ? e.intersectionRatio : 0; }
      this.mountStage();
    }, { threshold: [0, 0.05, 0.25, 0.5, 0.75, 1] });
    for (const el of this.slots.keys()) this._io.observe(el);
  },

  mountStage() {
    const stage = this.stage; if (!stage) return;
    let best = null, bestScore = 0;
    for (const [el, s] of this.slots) {
      if (!el.isConnected) continue;
      let score = s.ratio;
      if (s.name === 'checkin') score = s.ratio > 0 ? 2 + s.ratio : 0;
      if (score > bestScore) { bestScore = score; best = el; }
    }
    if (!best) { stage.setVisible(false); return; }
    stage.setVisible(true);
    for (const el of this.slots.keys()) el.classList.toggle('has-canvas', el === best);
    stage.attach(best);
    const name = this.slots.get(best).name;
    this.activeSlot = name;
    if (name === 'story') { stage.autoRotate = false; updateStory(this, true); }
    else if (name === 'studio') this.applyStudio();
    else if (name === 'checkin') this.applyCheckin(best.dataset.checkin);
  },

  config() {
    const c = this.data.config;
    const options = { ...c.options, ...(this.preview.options || {}) };
    const paintOpt = this.preview.paint || null;
    return { cab: this.preview.cab || c.cab, engine: this.preview.engine || c.engine, paint: paintOpt || c.paint.hex, options, cabinetFinish: this.preview.cabinetFinish || c.cabinetFinish };
  },

  applyStudio() {
    const stage = this.stage; if (!stage) return;
    const cfg = this.config(); const d = this.d;
    const today = this.studio.mode === 'today';
    const built = d.delivered ? 24 : (d.lastComplete ? d.lastComplete.id : 0);
    const paintDone = d.byId[8].eff === 'complete';
    stage.setState({ cab: cfg.cab, engine: cfg.engine, paint: cfg.paint, options: cfg.options, builtUpTo: today ? built : 24, unbuilt: today ? 'ghost' : 'solid',
      layer: this.studio.layer, finish: today ? (paintDone ? 'paint' : 'carbon') : 'paint', xray: 0, wire: 0, systemsGlow: this.studio.layer === 'systems' ? 1 : 0.25,
      interior: 1, accessories: 1, lightsOn: 0, catMax: null, interiorGhost: 0, xrayScale: 1, shellDrop: 0 }, { animateCab: true });
    if (stage.house) stage.house.visible = true;
    if (!this._studioViewSet) { stage.setView({ yaw: -0.62, elev: 0.15, dist: 15.5, targetY: 1.45, fov: 26 }); this._studioViewSet = true; }
    else stage.setView({ dist: Math.max(stage.view.dist, 8.5) });
    stage.autoRotate = !this._studioTouched;
    stage.bindHotspots(this.data.studio.hotspots, (pts) => placeHotspots(this, pts));
  },

  applyCheckin(id) {
    const stage = this.stage; if (!stage) return;
    const cfg = this.config();
    const presets = {
      'checkin-1': { view: { yaw: -0.18, elev: 0.08, dist: 15.5 }, layer: 'all' },
      'checkin-2': { view: { yaw: 0.55, elev: 0.62, dist: 15.5 }, layer: 'all' },
      'checkin-3': { view: { yaw: -0.82, elev: 0.1, dist: 12.5 }, layer: 'all' },
      'checkin-4': { view: { yaw: 0.35, elev: 0.5, dist: 12.5 }, layer: 'interior' },
      'final-gate': { view: { yaw: -0.62, elev: 0.15, dist: 15.5 }, layer: 'all' },
    };
    const pr = presets[id] || presets['final-gate'];
    stage.autoRotate = false;
    stage.bindHotspots(null, null);
    stage.setState({ cab: cfg.cab, engine: cfg.engine, paint: cfg.paint, options: cfg.options, builtUpTo: 24, unbuilt: 'solid', layer: pr.layer, finish: 'paint',
      xray: 0, wire: 0, systemsGlow: 0.3, catMax: null, interiorGhost: 0, lightsOn: 0, xrayScale: 1 }, { animateCab: true });
    if (stage.house) stage.house.visible = true;
    stage.setView({ ...pr.view, targetY: 1.45, fov: 26 });
  },

  maybeUnlockMoment(force = false) {
    const key = 'th-' + this.data.buildNumber + '-unlock-seen';
    if (!force && store.get(key)) return;
    store.set(key, '1');
    const el = document.createElement('div');
    el.className = 'unlock';
    el.setAttribute('role', 'status');
    el.innerHTML = `<div class="weave" aria-hidden="true"></div><p class="unlock-line">${esc(this.data.access.unlockLine)}</p>`;
    document.body.appendChild(el);
    const done = () => { el.classList.add('is-out'); setTimeout(() => el.remove(), REDUCED.matches ? 0 : 700); window.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') done(); };
    el.addEventListener('click', done);
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(() => el.classList.add('is-in'));
    setTimeout(done, REDUCED.matches ? 1800 : 2600);
  },
};

// ------------------------------------------------------------------ error and locked
function renderError() {
  $('#app').innerHTML = `<main id="main" class="error-wrap"><div class="error-card" role="alert"><p class="wordmark">TRUCKHOUSE</p><h1>Build updates are temporarily unavailable</h1><p>Your build data did not load. Refresh the page in a minute; if it still does not load, contact your Build Concierge.</p></div></main>`;
  document.body.classList.remove('is-loading');
}
function renderLocked(data) {
  const s = data.access.salesContact;
  $('#app').innerHTML = `<main id="main" class="locked" aria-labelledby="locked-title">
    <div class="weave weave--slow" aria-hidden="true"></div>
    <div class="locked-inner">
      <p class="wordmark" aria-label="TruckHouse">TRUCKHOUSE</p>
      ${data.isSample ? '<span class="pill pill--sample">SAMPLE BUILD</span>' : ''}
      <h1 id="locked-title">${esc(data.access.lockedLine)}</h1>
      <p class="locked-contact">Contact sales: <span class="mono">${esc(s.phone)}</span>, <span class="mono">${esc(s.email)}</span></p>
      <p class="locked-src">Deposit and agreement: ${srcLink(data.access.sources[0], 'How to Purchase')}, ${srcLink(data.access.sources[1], 'BCR page')}. Contact: ${srcLink(s.source, 'FAQ')}.</p>
      ${data.isSample ? `<p class="locked-demo"><a href="${esc(location.pathname)}">Preview the unlocked sample page</a></p>` : ''}
      <p class="locked-by">Prepared by ${esc(data.preparedBy)}</p>
    </div></main>`;
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-locked');
}

// ------------------------------------------------------------------ top bar
function renderTopbar(data, d) {
  const c = data.people.concierge;
  const lit = d.procs.filter((p) => p.eff === 'complete').length;
  const ticks = d.procs.map((p) => `<span class="pb-seg pb-seg--${p.eff}"></span>`).join('');
  const readout = d.delivered ? `Delivered ${fmt(d.deliveredDate)}` : `Chapter ${d.P} of 24`;
  return `<header class="topbar" role="banner">
    <div class="topbar-inner">
      <a class="wordmark" href="#main" aria-label="TruckHouse, Build ${data.buildNumber}">TRUCKHOUSE</a>
      <span class="build-no">Build <span class="accent-num">#${data.buildNumber}</span></span>
      <span class="readout" aria-live="polite">${esc(readout)}</span>
      <span class="topbar-spacer"></span>
      <button class="ask" type="button" disabled aria-describedby="ask-note">Ask ${esc(c.firstName)} <span class="tag tag--sample">Sample</span></button>
      <span id="ask-note" class="visually-hidden">${esc(c.replyPromise)} Proposal: TruckHouse has not committed to this. Disabled in the sample.</span>
      ${data.isSample ? '<span class="pill pill--sample" title="Sample build for demonstration">SAMPLE BUILD</span>' : ''}
    </div>
    <div class="progress" role="img" aria-label="${lit} of 24 processes signed off">${ticks}</div>
  </header>`;
}
function wireTopbar() {
  const bar = $('.topbar'); if (!bar) return;
  const onScroll = () => bar.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
}

// ------------------------------------------------------------------ archive head (delivered)
function renderArchiveHead(data, d) {
  return `<section class="archive-head" aria-labelledby="archive-title">
    <div class="wrap">
      <p class="label">Owner's Archive</p>
      <h2 id="archive-title">Build #${data.buildNumber}. Delivered ${time(d.deliveredDate, { long: true })}.</h2>
      <p class="lede">Your build is complete. This page stays here: your specification, every letter, and the full record of your truck being built.</p>
      <p><a class="btn" href="${esc(M(data.handover.buildBook.src))}" target="_blank" rel="noopener">${ICON.doc} Your build book</a> ${tag('Sample document. Placeholder.', 'sample')}</p>
    </div></section>`;
}

// ------------------------------------------------------------------ letter from the shop
function portrait(c, size = 56) {
  return `<span class="portrait" style="--s:${size}px"><img src="${esc(M(c.portrait))}" width="${size}" height="${size}" alt="Sample portrait placeholder for ${esc(c.name)}"></span>`;
}
function renderLetter(data, d) {
  const L = d.letters[0];
  const c = data.people.concierge;
  if (!L) return '';
  const phase = d.currentPhase;
  const where = d.delivered ? 'Delivered' : phase ? `Phase ${phase.number}, ${phase.name}: ${phase.done} of ${phase.total} processes signed off` : (d.currentBeat ? d.currentBeat.name : '');
  return `<section class="letter" id="letter" aria-labelledby="letter-title">
    <div class="wrap letter-grid">
      <div class="letter-meta">
        <h2 id="letter-title" class="label">Letter from the shop</h2>
        <p class="letter-date">${time(L.date, { long: true })}</p>
        <p class="letter-where">${esc(where)}</p>
      </div>
      <div class="letter-body">
        <p>${esc(L.body)}</p>
        <div class="signature">
          ${portrait(c, 48)}
          <span><span class="sig-name">${esc(c.firstName)}</span> <span class="sig-role">${esc(c.name)}, ${esc(c.role)} ${tag('Sample', 'sample')}</span></span>
        </div>
        <p class="letter-links"><a href="#specification">Your Specification</a><a href="#line">The line</a><a href="#letters">Earlier letters</a></p>
      </div>
    </div>
  </section>`;
}

// ------------------------------------------------------------------ story (transformation hero)
function storySteps(data, d) {
  const ph = (id) => d.phases.find((p) => p.id === id);
  const gate = d.beats.find((b) => b.kind === 'gate');
  const th = d.beats.find((b) => b.kind === 'beat');
  const phaseStatus = (p) => (p.effState === 'complete' ? `All ${p.total} processes signed off.` : p.done ? `${p.done} of ${p.total} processes signed off.` : `${p.total} processes ahead.`);
  const onLine = (p) => (d.current && p.processes.includes(d.current.id) && !d.delivered ? ` Process ${d.current.id} is on the line.` : '');
  const rangeTxt = (p) => `Processes ${p.processes[0]} to ${p.processes[p.processes.length - 1]}`;
  const steps = [];
  const c = data.people.concierge;
  steps.push({ kind: 'intro', bg: '67' });
  for (const id of ['phase-1']) { const p = ph(id); steps.push({ kind: 'phase', bg: '1', eyebrow: `Phase 1. ${rangeTxt(p)}`, title: p.name, craft: p.craftNote, sources: p.craftSources, detail: phaseStatus(p) + onLine(p), state: p.effState }); }
  steps.push({ kind: 'gate', bg: 'Sign-off', eyebrow: 'A gate, after process 2', title: gate.name, craft: gate.note, detail: gate.effState === 'confirmed' ? `Signed off ${fmt(gate.date)}.` : DSTATE[gate.effState] + '.', flags: gate.flags, state: gate.effState });
  for (const [i, id] of [[2, 'phase-2'], [3, 'phase-3'], [4, 'phase-4']]) { const p = ph(id); steps.push({ kind: 'phase', bg: String(i), eyebrow: `Phase ${i}. ${rangeTxt(p)}`, title: p.name, craft: p.craftNote, sources: p.craftSources, detail: phaseStatus(p) + onLine(p), state: p.effState }); }
  steps.push({ kind: 'beat', bg: 'Handover', eyebrow: 'The closing beat. Processes 23 and 24', title: th.name, craft: th.craftNote, detail: th.effState === 'complete' ? 'Your truck is delivered.' : th.effState === 'in_progress' ? 'Under way.' : 'Ahead.', flags: th.flags, state: th.effState });
  return steps;
}
function renderStory(data, d) {
  const st = data.story; const c = data.people.concierge;
  const steps = storySteps(data, d);
  const facts = `<dl class="keyfacts">
      <div><dt>Build</dt><dd class="mono">#${data.buildNumber}</dd></div>
      ${data.privacy.showVin ? `<div><dt>VIN</dt><dd><span class="mono">${esc(data.vin.value)}</span> ${tag(data.vin.label, 'sample')}</dd></div>` : ''}
      <div><dt>Base truck</dt><dd>${esc(data.baseTruck.model)}, ${esc(App.config().cab === 'regular' ? 'Regular (2-door)' : data.baseTruck.cab)}, ${esc(App.config().engine === 'gas' ? 'Hemi (Gasoline)' : data.baseTruck.engine)} ${tag('Sample', 'sample')}</dd></div>
      <div><dt>Deposit</dt><dd>Received ${time(data.access.depositReceivedDate)}</dd></div>
      ${data.schedule.showHandoffWindow ? `<div><dt>Target handover</dt><dd>${esc(data.schedule.targetHandoff)} <span class="est">${esc(data.schedule.estimateLabel)}</span></dd></div>` : ''}
    </dl>`;
  const copy = steps.map((s, i) => {
    if (s.kind === 'intro') return `<article class="story-step story-step--intro" data-step="0">
        <h1 class="display" id="story-title"><span class="s-a">${esc(st.headline.split('. ')[0])}.</span> <span class="s-b">${esc(st.headline.split('. ').slice(1).join('. '))}</span></h1>
        <p class="sub s-b">${esc(st.subhead)} ${tag('Sample', 'sample')}</p>
        <p class="sig s-c">${esc(c.line)} <span class="sig-by">${esc(c.firstName)}, ${esc(c.role)}</span></p>
        <div class="s-c">${facts}</div>
        <p class="cue s-c" aria-hidden="true">${esc(st.cue)}</p>
      </article>`;
    return `<article class="story-step story-step--${s.kind}" data-step="${i}" aria-labelledby="story-h-${i}">
        <p class="eyebrow s-a">${esc(s.eyebrow)}</p>
        <h2 id="story-h-${i}" class="s-a">${esc(s.title)} ${s.flags ? flagTags(s.flags) : ''}</h2>
        <p class="craft s-b">${esc(s.craft)} ${(s.sources || []).map((u) => srcLink(u)).join(' ')}</p>
        <p class="detail s-c"><span class="st st--${esc(s.state)}">${statusIcon(s.state)}</span> ${esc(s.detail)}</p>
      </article>`;
  }).join('');
  const stills = data.story.stills;
  const bgWords = steps.map((s, i) => `<span class="bgword" data-step="${i}" style="--fs:${s.bg.length > 3 ? '17vw' : '32vw'}">${esc(s.bg)}</span>`).join('');
  const staticList = steps.map((s, i) => `<figure class="story-still" data-step="${i}"><img src="${esc(M(stills[i]))}" width="1600" height="900" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} alt="${esc(stillAlt(i))}"><span class="ph-tag">PLACEHOLDER</span></figure>`).join('');
  return `<section class="story" id="story" aria-labelledby="story-title" style="--steps:${steps.length}">
    <div class="story-stage">
      <div class="bgwords" aria-hidden="true">${bgWords}</div>
      <div class="stage-slot story-slot" data-slot="story">
        <img class="stage-poster" src="${esc(M(stills[0]))}" width="1600" height="900" alt="" fetchpriority="high">
        <span class="ph-tag">PLACEHOLDER 3D MODEL</span>
      </div>
      <div class="story-copy">${copy}</div>
      <ol class="story-dots" aria-hidden="true">${steps.map((s, i) => `<li data-step="${i}"></li>`).join('')}</ol>
    </div>
    <div class="story-static">${staticList}</div>
  </section>`;
}
function stillAlt(i) {
  return ['The bare AEV Prospector XL Ram 3500 cab-chassis on 40 inch tires, front three-quarter view.',
    'The same truck from the side, the subframe rails on its frame.',
    'A fine line drawing of the carbon house over the truck, the configuration signed off before the shell is built.',
    'The raw carbon fiber shell on the truck, seen from the rear.',
    'The shell shown as glass, with the battery bank and wiring glowing inside.',
    'The painted truck with the shell partly transparent, the cabinetry, beds, and dinette visible inside.',
    'The finished truck from the front, lights on, the house glowing warm through its windows.'][i] || '';
}
function statusIcon(state) {
  const k = state === 'complete' || state === 'confirmed' ? 'check' : state === 'in_progress' || state === 'open' ? 'ring' : state === 'next' ? 'next' : 'hollow';
  return ICON[k];
}
function wireStory(app) {
  const sec = $('.story'); if (!sec) return;
  const isStatic = REDUCED.matches || App.webgl === false;
  sec.classList.toggle('story--static', isStatic);
  if (isStatic) {
    // pair each still with its copy, in reading order
    $$('.story-step', sec).forEach((art) => { const fig = $(`.story-still[data-step="${art.dataset.step}"]`, sec); if (fig) fig.appendChild(art); });
  }
  app._storySteps = $$('.story-step', sec);
  app._storyWords = $$('.bgword', sec);
  app._storyDots = $$('.story-dots li', sec);
  if (app._storyScroll) window.removeEventListener('scroll', app._storyScroll);
  let raf = 0;
  app._storyScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; updateStory(app); }); };
  window.addEventListener('scroll', app._storyScroll, { passive: true });
  window.addEventListener('resize', app._storyScroll, { passive: true });
  updateStory(app, true);
}
function updateStory(app, force) {
  const sec = $('.story'); if (!sec || sec.classList.contains('story--static')) return;
  const r = sec.getBoundingClientRect();
  const vh = window.innerHeight;
  const total = r.height - vh;
  const p = clamp(-r.top / Math.max(1, total));
  const n = app._storySteps.length;
  const x = p * n;
  app._storySteps.forEach((el, i) => {
    let v;
    if (i === 0) v = x < 0.72 ? 1 : clamp(1 - (x - 0.72) / 0.22);
    else if (i === n - 1) v = clamp((x - i + 0.02) / 0.3);
    else v = Math.min(clamp((x - i + 0.02) / 0.3), clamp(1 - (x - i - 0.74) / 0.22));
    el.style.setProperty('--v', v.toFixed(3));
    const on = v > 0.5;
    if (el.classList.contains('is-active') !== on) {
      el.classList.toggle('is-active', on);
      // links in a faded step stay readable but are skipped by the Tab key
      el.querySelectorAll('a').forEach((a) => { if (on) a.removeAttribute('tabindex'); else a.setAttribute('tabindex', '-1'); });
    }
  });
  app._storyWords.forEach((el, i) => {
    const center = i + 0.5; const v = clamp(1 - Math.abs(x - center) / 0.62);
    el.style.opacity = (v * v).toFixed(3);
  });
  const cur = Math.min(n - 1, Math.floor(x));
  app._storyDots.forEach((el, i) => el.classList.toggle('is-on', i === cur));
  if (!app.stage) {
    const poster = $('.story-slot .stage-poster', sec); const stills = app.data.story.stills;
    const want = M(stills[Math.min(stills.length - 1, Math.max(0, Math.round(x - 0.5)))]);
    if (poster && poster.getAttribute('src') !== want) poster.setAttribute('src', want);
  }
  if (app.stage && app.activeSlot === 'story' && (force || r.bottom > 0 && r.top < vh)) {
    app.stage.setStory(p, { paint: app.config().paint });
    app.stage.setState({ cab: app.config().cab, engine: app.config().engine, options: app.config().options });
  }
}

// ------------------------------------------------------------------ snapshot band
function renderSnapshot(data, d) {
  const cur = d.current;
  const ph = d.currentPhase;
  const nextDecision = d.decisions.filter((x) => x.effState !== 'confirmed').sort((a, b) => (a.decideBy < b.decideBy ? -1 : 1))[0];
  const wk = d.weekly[0];
  const phaseLabel = (pid) => { const p = data.phases.find((x) => x.id === pid); return p ? `Phase ${p.number}` : 'Test and handover'; };
  const curTile = d.delivered
    ? `<p class="tile-k">Your truck</p><p class="tile-v">Delivered ${time(d.deliveredDate)}</p><p class="tile-s">All 24 processes signed off.</p>`
    : `<p class="tile-k">Where your truck is</p><p class="tile-v"><span class="mono">${pad2(cur.id)}</span> ${esc(cur.title)}</p><p class="tile-s"><span class="st st--${cur.eff}">${ICON[STATUS[cur.eff].icon]}</span> ${esc(STATUS[cur.eff].label)}${cur.revised ? ' ' + tag('Revised', 'revised') : ''}</p>`;
  const phTile = ph ? `<p class="tile-k">Phase ${ph.number} of 4</p><p class="tile-v">${esc(ph.name)}</p><p class="tile-s">${ph.done} of ${ph.total} processes signed off.</p>`
    : d.currentBeat ? `<p class="tile-k">The closing beat</p><p class="tile-v">${esc(d.currentBeat.name)}</p><p class="tile-s">${d.currentBeat.done || 0} of 2 processes signed off.</p>` : '';
  const decTile = nextDecision
    ? `<p class="tile-k">Next decision</p><p class="tile-v">${esc(nextDecision.title)}</p><p class="tile-s">Decide by ${time(nextDecision.decideBy)}. <span class="est">${esc(data.schedule.estimateLabel)}</span></p>`
    : `<p class="tile-k">Next decision</p><p class="tile-v">None open</p><p class="tile-s">Every decision is confirmed and filed in <a href="#specification">Your Specification</a>.</p>`;
  const handTile = data.schedule.showHandoffWindow
    ? `<p class="tile-k">Target handover</p><p class="tile-v">${d.delivered ? 'Handed over' : esc(data.schedule.targetHandoff)}</p><p class="tile-s">${d.delivered ? time(d.deliveredDate) : `<span class="est">${esc(data.schedule.estimateLabel)}</span>`}</p>` : '';
  const isNew = wk && (!App.lastSeen || wk.date > App.lastSeen);
  return `<section class="snapshot" id="snapshot" aria-labelledby="snapshot-title">
    <div class="wrap">
      <h2 id="snapshot-title" class="visually-hidden">Build snapshot</h2>
      <div class="tiles">
        <div class="tile">${curTile}${d.delivered ? '' : `<p><a class="jump" href="#process-${cur.id}">Jump to process ${cur.id}</a></p>`}</div>
        <div class="tile">${phTile}</div>
        <div class="tile">${decTile}</div>
        <div class="tile">${handTile}</div>
      </div>
      <div class="snap-lower">
        ${wk ? `<div class="weekly-now">
          <h3 class="label">This week ${isNew ? '<span class="new">New since your last visit</span>' : ''}</h3>
          <div class="weekly-row">
            ${wk.photo ? `<button class="thumb" type="button" data-lightbox="${esc(M(wk.photo))}" data-caption="${esc(wk.text)}"><img src="${esc(M(wk.photo))}" width="160" height="100" loading="lazy" alt="Photo for this week's update: ${esc(wk.text)}"><span class="ph-tag">PLACEHOLDER</span></button>` : ''}
            <p><span class="w-date">${time(wk.date)}</span> ${esc(wk.text)} Process ${wk.process}, ${esc(phaseLabel(data.processes[wk.process - 1].phase))}. Next: ${esc(wk.next)} ${tag('Proposal: weekly cadence not published', 'proposal')}</p>
          </div>
        </div>` : ''}
        <div class="place">
          <h3 class="label">Your place in the schedule ${tag('Proposal: draft', 'proposal')}</h3>
          <dl>
            <div><dt>Production slot</dt><dd>Build #${data.buildNumber}</dd></div>
            <div><dt>Shop start</dt><dd>${esc(data.schedule.shopStart)}</dd></div>
            ${data.schedule.showHandoffWindow ? `<div><dt>Estimated handover</dt><dd>${esc(data.schedule.targetHandoff)}</dd></div>` : ''}
            ${data.schedule.showBuildsAhead && data.schedule.buildsAhead != null ? `<div><dt>Builds ahead</dt><dd>${esc(data.schedule.buildsAhead)}</dd></div>` : ''}
          </dl>
          <p class="place-note">Dates reviewed with the shop on ${time(data.schedule.reviewedOn)} by ${esc(data.schedule.reviewedBy)}. <span class="est">${esc(data.schedule.estimateLabel)}</span></p>
          <p class="place-ctx">${data.schedule.context.map((x) => `${esc(x.text)} ${srcLink(x.source)}`).join(' ')}</p>
        </div>
      </div>
    </div>
  </section>`;
}

// ------------------------------------------------------------------ studio
function renderStudio(data, d) {
  const s = data.studio;
  const cfg = App.config();
  const paintRow = data.specification.find((r) => r.item === 'Paint color');
  const paintDone = paintRow && paintRow.state !== 'open';
  const layerBtns = s.layers.map((l) => `<button type="button" role="radio" aria-checked="${App.studio.layer === l.id}" data-layer="${l.id}">${esc(l.label)}</button>`).join('');
  return `<section class="studio" id="studio" aria-labelledby="studio-title">
    <div class="wrap">
      <header class="sec-head">
        <h2 id="studio-title">Your truck, today and at handover</h2>
        <p class="lede">Drag to turn it. Each point shows where a part is fitted on the line, and whether it is signed off yet.</p>
      </header>
    </div>
    <div class="studio-stage" tabindex="0" aria-label="Interactive view of your truck. Arrow keys turn it; plus and minus zoom." aria-describedby="studio-alt">
      <div class="stage-slot studio-slot" data-slot="studio">
        <img class="stage-poster" src="${esc(M(s.turntable.pattern.replace('{nn}', '00')))}" width="1200" height="675" loading="lazy" alt="">
      </div>
      <div class="hotspots" role="group" aria-label="Points on your truck"></div>
      <div class="hs-card" hidden role="dialog" aria-modal="false" aria-labelledby="hs-title"></div>
      <span class="ph-tag ph-tag--model">${esc(s.label)}</span>
      <p class="studio-hint" aria-hidden="true">Drag to rotate</p>
    </div>
    <div class="wrap">
      <div class="studio-controls">
        <div class="seg" role="radiogroup" aria-label="Build state">
          <button type="button" role="radio" aria-checked="${App.studio.mode === 'today'}" data-mode="today">Today</button>
          <button type="button" role="radio" aria-checked="${App.studio.mode === 'handoff'}" data-mode="handoff">At handover</button>
        </div>
        <div class="seg" role="radiogroup" aria-label="Layers">${layerBtns}</div>
        <div class="paint-chip"><span class="swatch" style="--c:${esc(paintDone ? cfg.paint : '#8d8b88')}"></span><span>${paintDone ? `${esc(App.preview.paintName || paintRow.choice)}${App.preview.paint ? ' (preview)' : `, confirmed ${fmt(paintRow.confirmedDate)}`}` : 'Color to be confirmed'}</span></div>
        <div class="zoom" role="group" aria-label="Zoom"><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-zoom="out" aria-label="Zoom out">&minus;</button></div>
      </div>
      <p class="studio-note">${App.studio.mode === 'today' ? `Today shows what is signed off in solid; everything still ahead is shown as glass. Your shell is shown in place; it is mounted at process 10.` : 'At handover shows your truck as specified, with every option you ordered.'} ${esc(s.note)}</p>
      <details class="hs-list" id="studio-alt">
        <summary>All points on your truck, as a list</summary>
        <ul>${s.hotspots.filter((h) => !h.option || cfg.options[h.option]).map((h) => `<li><a href="#process-${h.process}">${esc(h.label)}</a>: ${esc(hotspotStatus(h, d))}</li>`).join('')}</ul>
      </details>
    </div>
  </section>`;
}
function hotspotStatus(h, d) {
  const p = d.byId[h.process];
  if (p.eff === 'complete') { const c = p.components.find((x) => x.effDate) || {}; return `Fitted at process ${h.process}, ${fmt(c.effDate || p.effDate)}.`; }
  if (p.eff === 'in_progress') return `On the line now, process ${h.process}.`;
  return `Ahead, process ${h.process}.`;
}
function placeHotspots(app, pts) {
  const wrap = $('.studio .hotspots'); if (!wrap) return;
  const list = app.data.studio.hotspots;
  const cfg = app.config();
  if (wrap.childElementCount !== list.length) {
    wrap.innerHTML = list.map((h, i) => `<button type="button" class="hotspot" data-hs="${esc(h.id)}" aria-label="${esc(h.label)}. ${esc(hotspotStatus(h, app.d))}"><span>${i + 1}</span></button>`).join('');
    $$('.hotspot', wrap).forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); openHotspot(app, b.dataset.hs, b); }));
  }
  const byId = Object.fromEntries(pts.map((p) => [p.id, p]));
  for (const b of $$('.hotspot', wrap)) {
    const h = list.find((x) => x.id === b.dataset.hs);
    const p = byId[h.id];
    const layerOk = app.studio.layer === 'all' ? ['all', 'shell'].includes(h.layer) : h.layer === app.studio.layer;
    const optOk = !h.option || cfg.options[h.option];
    const show = p && p.front && layerOk && optOk;
    b.hidden = !show;
    if (show) b.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    b.classList.toggle('is-done', app.d.byId[h.process].eff === 'complete');
  }
}
function openHotspot(app, id, btn) {
  const card = $('.studio .hs-card'); const h = app.data.studio.hotspots.find((x) => x.id === id);
  const p = app.d.byId[h.process];
  card.innerHTML = `<button type="button" class="hs-close" aria-label="Close">${ICON.close}</button>
    <p class="label">Process ${h.process}</p><h3 id="hs-title">${esc(h.label)}</h3>
    <p><span class="st st--${p.eff}">${ICON[STATUS[p.eff].icon]}</span> ${esc(hotspotStatus(h, app.d))}</p>
    <p><a href="#process-${h.process}" data-close>See process ${h.process} on the line</a></p>`;
  card.hidden = false;
  const r = btn.getBoundingClientRect(), pr = card.parentElement.getBoundingClientRect();
  const x = Math.min(pr.width - 300, Math.max(12, r.left - pr.left + 18)); const y = Math.min(pr.height - 170, Math.max(12, r.top - pr.top - 20));
  card.style.transform = `translate(${x}px, ${y}px)`;
  const close = () => { card.hidden = true; btn.focus(); };
  $('.hs-close', card).addEventListener('click', close);
  $('[data-close]', card).addEventListener('click', () => { card.hidden = true; });
  card.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  $('.hs-close', card).focus();
}
function wireStudioControls(app) {
  const sec = $('.studio'); if (!sec) return;
  $$('[data-mode]', sec).forEach((b) => b.addEventListener('click', () => { app.studio.mode = b.dataset.mode; rerenderStudio(app); }));
  $$('[data-layer]', sec).forEach((b) => b.addEventListener('click', () => { app.studio.layer = b.dataset.layer; rerenderStudio(app); }));
  for (const grp of $$('.seg', sec)) radioKeys(grp);
  $$('[data-zoom]', sec).forEach((b) => b.addEventListener('click', () => { if (app.stage) { app._studioTouched = true; app.stage.autoRotate = false; app.stage.zoomTo(app.stage.view.dist * (b.dataset.zoom === 'in' ? 0.88 : 1.12)); } else turntableZoom(b.dataset.zoom); }));
  const st = $('.studio-stage', sec);
  if (app.stage && !st._wired) {
    app.stage.enableControls(st, { onInteract: () => { app._studioTouched = true; $('.studio-hint', sec) && $('.studio-hint', sec).classList.add('is-gone'); } });
    st._wired = true;
  }
  st.addEventListener('click', (e) => { const card = $('.hs-card', sec); if (card && !card.contains(e.target) && !e.target.closest('.hotspot')) card.hidden = true; });
}
function rerenderStudio(app) {
  const old = $('.studio'); if (!old) return;
  const canvasSlot = $('.studio-slot', old);
  const hadCanvas = app.stage && canvasSlot && canvasSlot.contains(app.stage.canvas);
  const tmp = document.createElement('div'); tmp.innerHTML = renderStudio(app.data, app.d);
  const fresh = tmp.firstElementChild;
  // keep the live stage element so the canvas and its controls survive
  const keepStage = $('.studio-stage', old);
  $('.studio-stage', fresh).replaceWith(keepStage);
  old.replaceWith(fresh);
  wireStudioControls(app);
  if (app.stage) { app.registerSlots(); if (hadCanvas || app.activeSlot === 'studio') app.applyStudio(); }
  else setupTurntable(app);
  const focusSel = `[data-mode="${app.studio.mode}"]`;
  void focusSel;
}
function radioKeys(group) {
  group.addEventListener('keydown', (e) => {
    const items = $$('[role="radio"]', group); const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    let j = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % items.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + items.length) % items.length;
    else return;
    e.preventDefault(); items[j].focus(); items[j].click();
  });
  const items = $$('[role="radio"]', group);
  items.forEach((b) => b.setAttribute('tabindex', b.getAttribute('aria-checked') === 'true' ? '0' : '-1'));
}

// turntable fallback (no WebGL or reduced motion): drag to scrub 36 frames
function setupTurntable(app) {
  const sec = $('.studio'); if (!sec) return;
  const slot = $('.studio-slot', sec); const tt = app.data.studio.turntable;
  if (!slot || slot._tt) return;
  slot._tt = true;
  const img = $('.stage-poster', slot);
  img.removeAttribute('loading');
  let idx = 0; const src = (i) => M(tt.pattern.replace('{nn}', pad2((i % tt.count + tt.count) % tt.count)));
  const preload = []; for (let i = 0; i < tt.count; i++) { const im = new Image(); im.src = src(i); preload.push(im); }
  const show = () => { img.src = src(idx); };
  const st = $('.studio-stage', sec);
  let drag = null;
  st.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, idx }; st.setPointerCapture(e.pointerId); });
  st.addEventListener('pointermove', (e) => { if (!drag) return; idx = drag.idx - Math.round((e.clientX - drag.x) / 14); show(); });
  st.addEventListener('pointerup', () => { drag = null; }); st.addEventListener('pointercancel', () => { drag = null; });
  st.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { idx--; show(); e.preventDefault(); } else if (e.key === 'ArrowRight') { idx++; show(); e.preventDefault(); } });
  slot.classList.add('is-turntable');
  const note = $('.studio-note', sec);
  if (note && !$('.tt-note', note)) note.insertAdjacentHTML('beforeend', ' <span class="tt-note">You are seeing the 36-frame turntable: drag or use the arrow keys to turn the truck.</span>');
}
function turntableZoom(dir) {
  const img = $('.studio-slot .stage-poster'); if (!img) return;
  const cur = parseFloat(img.dataset.zoom || '1');
  const z = clamp(cur * (dir === 'in' ? 1.12 : 0.9), 1, 1.8);
  img.dataset.zoom = z; img.style.transform = `scale(${z})`;
}

// ------------------------------------------------------------------ specification
function renderSpecification(data, d) {
  const groups = ['Foundation', 'Exterior', 'Interior', 'Systems'];
  const dec = Object.fromEntries(d.decisions.map((x) => [x.id, x]));
  const milestoneLabel = (id) => { const x = dec[id]; if (!x) return ''; return x.kind === 'decision_milestone' ? `Decision milestone ${x.milestone}` : x.title; };
  const previewFor = (item) => {
    const pv = App.preview;
    if (item === 'Cab' && pv.cab) return pv.cab === 'regular' ? 'Regular (2-door)' : 'Crew (4-door)';
    if (item === 'Engine' && pv.engine) return pv.engine === 'gas' ? 'Hemi (Gasoline)' : 'Cummins (Diesel)';
    if (item === 'Paint color' && pv.paintName) return pv.paintName;
    if (item === 'Cabinet finish' && pv.cabinetFinish) return pv.cabinetFinish === 'tan-light-walnut' ? 'Tan interior with light walnut' : 'Tan interior with light oak';
    const optMap = Object.fromEntries((data.checkIns.flatMap((c) => c.groups).flatMap((g) => g.items || [])).map((i) => [i.label, i.option]));
    const o = optMap[item];
    if (o && pv.options && o in pv.options) return pv.options[o] ? 'Ordered' : 'Not ordered';
    if (item === 'Solar: up to 600watts' && pv.options && 'solar600' in pv.options) return pv.options.solar600 ? 'Ordered' : 'Not ordered';
    if (item.startsWith('Toilet') && pv.toilet) return { cassette: 'Cassette', composting: 'Composting', dryflush: 'Dry Flush' }[pv.toilet];
    return null;
  };
  const rows = groups.map((g) => {
    const rs = data.specification.filter((r) => r.group === g);
    if (!rs.length) return '';
    return `<tbody><tr class="group"><th colspan="4" scope="colgroup">${esc(g)}</th></tr>${rs.map((r) => {
      let choice;
      if (r.state === 'open') choice = `<span class="open">To be confirmed${r.decideBy ? ' by ' + time(r.decideBy) : ''}</span>${r.note ? `<span class="row-note">${esc(r.note)}</span>` : ''}`;
      else if (r.state === 'revised') choice = `${(r.history || []).map((h) => `<s>${esc(h.choice)}</s> <span class="row-note">${time(h.date)}</span>`).join(' ')} <span class="now">${esc(r.choice)}</span> ${tag('Revised', 'revised')}`;
      else choice = `${esc(r.choice)}${r.note ? `<span class="row-note">${esc(r.note)}</span>` : ''}`;
      const pv = previewFor(r.item);
      if (pv && pv !== r.choice) choice += `<span class="row-preview">Preview: ${esc(pv)}</span>`;
      const when = r.confirmedDate ? `${time(r.confirmedDate)}<span class="row-note">with ${esc(r.confirmedWith)}</span>` : '<span class="row-note">Not yet confirmed</span>';
      const links = [r.processId ? `<a href="#process-${r.processId}">Process ${r.processId}</a>` : '', r.milestoneId ? `<a href="#decision-${esc(r.milestoneId)}">${esc(milestoneLabel(r.milestoneId))}</a>` : ''].filter(Boolean).join('');
      return `<tr class="r r--${r.state}"><th scope="row">${esc(r.item)} ${flagTags(r.flags)}</th><td>${choice}</td><td>${when}</td><td class="links">${links}</td></tr>`;
    }).join('')}</tbody>`;
  }).join('');
  return `<section class="spec" id="specification" aria-labelledby="spec-title">
    <div class="wrap">
      <header class="sec-head">
        <h2 id="spec-title">Your Specification</h2>
        <p class="lede">Every choice that makes this truck yours: what you chose, when it was confirmed, and who confirmed it with you. Nothing is ever deleted; a revised choice keeps its history.</p>
      </header>
      <div class="ledger-wrap">
        <table class="ledger">
          <caption class="visually-hidden">Your Specification: item, your choice, when it was confirmed, and where it is built</caption>
          <thead><tr><th scope="col">Item</th><th scope="col">Your choice</th><th scope="col">Confirmed</th><th scope="col">Where</th></tr></thead>
          ${rows}
        </table>
      </div>
      <p class="spec-actions"><button class="btn" type="button" disabled aria-describedby="spec-dl-note">${ICON.doc} Download your specification</button> <span id="spec-dl-note">${tag('Sample', 'sample')} The real version is a print-ready page.</span></p>
    </div>
  </section>`;
}

// ------------------------------------------------------------------ materials
function renderMaterials(data, d) {
  const m = data.materials;
  const spec = Object.fromEntries(data.specification.map((r) => [r.item, r]));
  const strip = m.strip.map((t) => {
    const r = spec[t.specItem];
    const val = r && r.state !== 'open' ? `<span class="mt-v">${esc(r.choice)}</span><span class="mt-d">Confirmed ${time(r.confirmedDate)}. From Your Specification.</span>` : `<span class="mt-v">To be confirmed by ${time(r && r.decideBy)}</span>`;
    return `<li class="mtile"><img src="${esc(M(t.image))}" width="320" height="320" loading="lazy" alt="Close-up of ${esc(t.label.toLowerCase())}: ${esc(r ? r.choice : 'to be confirmed')}"><span class="ph-tag">PLACEHOLDER</span><span class="mt-k">${esc(t.label)}</span>${val}</li>`;
  }).join('');
  const panels = m.panels.map((p, i) => `<figure class="mpanel ${i % 2 ? 'mpanel--alt' : ''}">
      <div class="mp-img"><img src="${esc(M(p.image))}" width="1600" height="1000" loading="lazy" alt="${esc(p.title)}: placeholder close-up render." data-parallax><span class="ph-tag">PLACEHOLDER</span></div>
      <figcaption>
        <h3>${esc(p.title)}</h3>
        <p class="mp-cap">${esc(p.caption)}</p>
        <p class="mp-fact">${esc(p.fact)} ${p.sources.map((u) => srcLink(u)).join(' ')}</p>
        <p><a class="mp-where" href="#process-${p.process}">Where this lives in your truck: process ${p.process}</a></p>
      </figcaption>
    </figure>`).join('');
  return `<section class="materials" id="materials" aria-labelledby="materials-title">
    <div class="wrap">
      <header class="sec-head">
        <h2 id="materials-title">What your truck is made of</h2>
        <p class="lede">The materials are the proof. Each one answers the same question: what does it do for you on a cold night, far from a road.</p>
      </header>
      <h3 class="label">Your materials</h3>
      <ul class="mstrip">${strip}</ul>
      ${panels}
      <p class="np">${esc(m.notPublished)}</p>
    </div>
  </section>`;
}
function wireParallax() {
  if (REDUCED.matches || window.innerWidth < 1024) return;
  const imgs = $$('[data-parallax]');
  if (!imgs.length) return;
  let raf = 0;
  const run = () => { raf = 0; const vh = window.innerHeight; for (const im of imgs) { const r = im.parentElement.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue; const t = (r.top + r.height / 2 - vh / 2) / vh; im.style.transform = `translate3d(0, ${(t * -28).toFixed(1)}px, 0) scale(1.08)`; } };
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(run); }, { passive: true });
  run();
}

// ------------------------------------------------------------------ the line
function renderLine(data, d) {
  const band = renderPhaseBand(data, d);
  const nav = renderNavigator(data, d);
  const ribbon = renderRibbon(data, d);
  const items = [];
  const decBefore = (n) => d.decisions.filter((x) => x.placeBefore === n);
  for (const ph of d.phases) {
    items.push(renderPhaseHead(ph, data, d));
    for (const n of ph.processes) {
      for (const dc of decBefore(n)) items.push(renderMarker(dc, data, d));
      items.push(renderStation(d.byId[n], data, d));
      const gate = d.beats.find((b) => b.kind === 'gate' && b.afterProcess === n);
      if (gate) items.push(renderGate(gate, data, d));
    }
  }
  const beat = d.beats.find((b) => b.kind === 'beat');
  items.push(renderBeatHead(beat, data, d));
  for (const n of beat.processes) { for (const dc of decBefore(n)) items.push(renderMarker(dc, data, d)); items.push(renderStation(d.byId[n], data, d)); }
  const litTo = d.delivered ? 24 : d.lastComplete ? d.lastComplete.id : 0;
  return `<section class="line" id="line" aria-labelledby="line-title" style="--lit:${litTo}">
    <div class="wrap">
      <header class="sec-head">
        <h2 id="line-title">The line</h2>
        <p class="lede">Twenty-four processes, numbered in the order your truck is built. Each one is a station on a manufacturing line, and it lights up when its work is done and proven with a photo of your own truck.</p>
      </header>
    </div>
    ${band}
    ${nav}
    <div class="wrap">
      ${ribbon}
      <ol class="line-list${d.delivered ? ' is-delivered' : ''}">${items.join('')}</ol>
      ${renderLetters(data, d)}
    </div>
  </section>`;
}
function renderPhaseBand(data, d) {
  const gate = d.beats.find((b) => b.kind === 'gate'); const beat = d.beats.find((b) => b.kind === 'beat');
  const cur = d.currentPhase ? d.currentPhase.id : d.currentBeat ? d.currentBeat.id : null;
  const seg = (id, num, name, done, total, state, target, kind = 'phase') => `<li class="pb pb--${kind} pb--${state}${cur === id ? ' is-current' : ''}">
      <a href="#${target}">${kind === 'gate' ? `<span class="pb-dia">${ICON.diamond}</span>` : ''}<span class="pb-k">${esc(num)}</span><span class="pb-n">${esc(name)}</span>${total ? `<span class="pb-c">${done} of ${total} signed off${state === 'complete' ? ' ' + ICON.check : ''}</span>` : `<span class="pb-c">${esc(DSTATE[state] || '')}</span>`}</a></li>`;
  const ph = d.phases;
  return `<nav class="phase-band" aria-label="The four phases">
    <ol class="pb-list">
      ${seg('phase-1', 'Phase 1', ph[0].name, ph[0].done, ph[0].total, ph[0].effState, 'phase-1')}
      ${seg('design-signoff', 'Gate', 'Sign-off', 0, 0, gate.effState, 'gate-design-signoff', 'gate')}
      ${seg('phase-2', 'Phase 2', ph[1].name, ph[1].done, ph[1].total, ph[1].effState, 'phase-2')}
      ${seg('phase-3', 'Phase 3', ph[2].name, ph[2].done, ph[2].total, ph[2].effState, 'phase-3')}
      ${seg('phase-4', 'Phase 4', ph[3].name, ph[3].done, ph[3].total, ph[3].effState, 'phase-4')}
      ${seg('test-handover', 'Beat', beat.name, beat.done || 0, 2, beat.effState, 'beat-test-handover', 'beat')}
    </ol>
  </nav>`;
}
function renderNavigator(data, d) {
  const ticks = d.procs.map((p) => `<li><a href="#process-${p.id}" class="nv nv--${p.eff}" data-nv="${p.id}" aria-label="Process ${p.id}, ${esc(p.title)}, ${esc(STATUS[p.eff].label)}"><span class="nv-dot"></span><span class="nv-n">${pad2(p.id)}</span></a></li>`).join('');
  return `<nav class="navigator" aria-label="Processes 1 to 24"><ol>${ticks}</ol></nav>`;
}
function renderRibbon(data, d) {
  const shown = (f) => {
    if (f.process === 25) return d.delivered;
    if (f.process < 2) return false;
    const p = d.byId[f.process];
    return p.eff === 'complete' || (p.eff === 'in_progress' && p.artifacts.some((a) => !a.representative));
  };
  const usable = data.ribbon.frames.filter(shown);
  if (!usable.length) return `<div class="ribbon ribbon--empty"><h3 class="label">Same angle, every station</h3><p>${esc(data.ribbon.emptyText)}</p></div>`;
  const last = usable[usable.length - 1];
  const first = usable.find((f) => f.process >= 2) || usable[0];
  const fl = usable.map((f, i) => `<li><button type="button" class="rb-frame${f === last ? ' is-on' : ''}" data-src="${esc(M(f.src))}" data-p="${f.process}" aria-pressed="${f === last}"><img src="${esc(M(f.src))}" width="192" height="120" loading="lazy" alt=""><span>${f.process === 25 ? 'Delivered' : 'Process ' + f.process}</span></button></li>`).join('');
  const opts = (sel) => usable.map((f) => `<option value="${esc(M(f.src))}"${f === sel ? ' selected' : ''}>${f.process === 25 ? 'Delivered' : 'After process ' + f.process}</option>`).join('');
  return `<div class="ribbon" aria-labelledby="ribbon-title">
    <div class="rb-head"><h3 id="ribbon-title" class="label">Same angle, every station</h3><p class="rb-note">${esc(data.ribbon.note)} ${tag('Proposal: five locked camera angles', 'proposal')}</p></div>
    <div class="rb-view">
      <div class="rb-main"><img class="rb-big" src="${esc(M(last.src))}" width="1200" height="750" loading="lazy" alt="Your truck at the locked front three-quarter angle, ${last.process === 25 ? 'delivered' : 'after process ' + last.process}."><span class="ph-tag">PLACEHOLDER</span></div>
      <div class="rb-compare" hidden>
        <div class="cmp" style="--cut:50%"><img class="cmp-a" src="${esc(M(first.src))}" width="1200" height="750" alt="Before"><img class="cmp-b" src="${esc(M(last.src))}" width="1200" height="750" alt="After"><span class="cmp-line" aria-hidden="true"></span></div>
        <div class="cmp-ctrls">
          <label>Before <select class="cmp-sa">${opts(first)}</select></label>
          <label class="cmp-range">Slide to compare <input type="range" min="0" max="100" value="50" aria-label="Compare before and after"></label>
          <label>After <select class="cmp-sb">${opts(last)}</select></label>
        </div>
      </div>
    </div>
    <div class="rb-bar"><ol class="rb-strip" aria-label="Frames by process">${fl}</ol><button type="button" class="btn btn--quiet rb-toggle" aria-pressed="false">Before and after</button></div>
  </div>`;
}
function wireRibbon() {
  const rb = $('.ribbon'); if (!rb || rb.classList.contains('ribbon--empty')) return;
  const big = $('.rb-big', rb); const frames = $$('.rb-frame', rb);
  const sel = (btn) => { frames.forEach((f) => { f.classList.toggle('is-on', f === btn); f.setAttribute('aria-pressed', f === btn); }); big.src = btn.dataset.src; big.alt = `Your truck at the locked front three-quarter angle, ${btn.textContent.trim().toLowerCase()}.`; };
  frames.forEach((f) => f.addEventListener('click', () => sel(f)));
  $('.rb-strip', rb).addEventListener('keydown', (e) => {
    const i = frames.indexOf(document.activeElement); if (i < 0) return;
    const j = e.key === 'ArrowRight' ? Math.min(frames.length - 1, i + 1) : e.key === 'ArrowLeft' ? Math.max(0, i - 1) : i;
    if (j !== i) { e.preventDefault(); frames[j].focus(); sel(frames[j]); }
  });
  const tg = $('.rb-toggle', rb); const cmpWrap = $('.rb-compare', rb); const main = $('.rb-main', rb);
  tg.addEventListener('click', () => { const on = tg.getAttribute('aria-pressed') !== 'true'; tg.setAttribute('aria-pressed', on); cmpWrap.hidden = !on; main.hidden = on; });
  const cmp = $('.cmp', rb);
  $('input[type=range]', rb).addEventListener('input', (e) => cmp.style.setProperty('--cut', e.target.value + '%'));
  $('.cmp-sa', rb).addEventListener('change', (e) => { $('.cmp-a', rb).src = e.target.value; });
  $('.cmp-sb', rb).addEventListener('change', (e) => { $('.cmp-b', rb).src = e.target.value; });
}
function renderPhaseHead(ph, data, d) {
  const range = `Processes ${ph.processes[0]} to ${ph.processes[ph.processes.length - 1]}`;
  return `<li class="phase-head phase-head--${ph.effState}" id="${ph.id}">
    <div class="ph-node" aria-hidden="true"></div>
    <div class="ph-body">
      <p class="label">Phase ${ph.number} of 4. ${range}</p>
      <h3>${esc(ph.name)}</h3>
      <p class="ph-craft">${esc(ph.craftNote)} ${ph.craftSources.map((u) => srcLink(u)).join(' ')}</p>
      <p class="ph-prog"><span class="st st--${ph.effState}">${statusIcon(ph.effState)}</span> ${ph.done} of ${ph.total} processes signed off</p>
    </div></li>`;
}
function renderBeatHead(b, data, d) {
  return `<li class="phase-head phase-head--beat phase-head--${b.effState}" id="beat-${b.id}">
    <div class="ph-node" aria-hidden="true"></div>
    <div class="ph-body">
      <p class="label">The closing beat, not a fifth phase. Processes 23 and 24</p>
      <h3>${esc(b.name)} ${flagTags(b.flags)}</h3>
      <p class="ph-craft">${esc(b.craftNote)}</p>
      <p class="ph-prog"><span class="st st--${b.effState}">${statusIcon(b.effState)}</span> ${b.done || 0} of 2 processes signed off</p>
    </div></li>`;
}
function renderGate(g, data, d) {
  return `<li class="marker marker--gate marker--${g.effState}" id="gate-${g.id}">
    <div class="dia" aria-hidden="true">${g.effState === 'confirmed' ? ICON.check : ''}</div>
    <div class="mk-card">
      <p class="mk-chips"><span class="chip">Sign-off</span> ${flagTags(g.flags)}</p>
      <h3 class="mk-title">${esc(g.name)}</h3>
      <p class="mk-state"><span class="st st--${g.effState}">${statusIcon(g.effState)}</span> ${g.effState === 'confirmed' ? `Signed off ${time(g.date)}` : esc(DSTATE[g.effState])}</p>
      <p>${esc(g.note)}</p>
      <p class="note note--proposal">${esc(g.proposalNote)} Not counted in the 24 chapters.</p>
    </div></li>`;
}
function renderMarker(dc, data, d) {
  const isMs = dc.kind === 'decision_milestone';
  const chip = isMs ? `Decision milestone ${dc.milestone}` : 'Decision';
  const ci = dc.checkIn ? data.checkIns.find((c) => c.id === dc.checkIn) : null;
  const affects = dc.affects.map((n) => `<a href="#process-${n}">${n}</a>`).join(', ');
  const chosenAt = dc.chosenAt ? d.decisions.find((x) => x.id === dc.chosenAt) : null;
  const stateLine = dc.effState === 'confirmed'
    ? `Confirmed with ${esc(dc.confirmedWith)}, ${time(dc.confirmedDate)}`
    : dc.effState === 'open' ? 'Your decision is due soon. Review your options.' : `Scheduled. Decide by ${time(dc.decideBy)}`;
  const body = `
      <dl class="mk-facts">
        <div><dt>Decide by</dt><dd>${time(dc.decideBy, { long: true })} <span class="est">${esc(data.schedule.estimateLabel)}</span></dd></div>
        <div><dt>What you decide</dt><dd>${esc(dc.decides)}</dd></div>
        <div><dt>Why this date</dt><dd>${esc(dc.why)}</dd></div>
        <div><dt>Affects</dt><dd>Process ${affects}</dd></div>
        ${dc.choice ? `<div><dt>${dc.effState === 'confirmed' ? 'Your choice' : 'Current selection'}</dt><dd>${esc(dc.choice)}${chosenAt ? ` <span class="row-note">Chosen at ${esc(chosenAt.kind === 'decision_milestone' ? 'decision milestone ' + chosenAt.milestone : chosenAt.title)}</span>` : ''}</dd></div>` : ''}
        ${dc.ceremony ? `<div><dt>The meeting</dt><dd>${esc(dc.ceremony.format)}. ${esc(dc.ceremony.attendees)}. ${esc(dc.ceremony.length)}. ${tag('Sample', 'sample')}</dd></div>` : ''}
        ${dc.readBack && dc.effState === 'confirmed' ? `<div><dt>Read-back</dt><dd>Posted ${time(dc.readBack.posted)}: ${esc(dc.readBack.summary)}</dd></div>` : ''}
        ${dc.keepsake ? `<div><dt>Keepsake</dt><dd>${esc(dc.keepsake)} ${tag('Proposal: draft', 'proposal')}</dd></div>` : ''}
      </dl>
      <p class="consequence">${esc(dc.consequence)} ${tag('Proposal: TruckHouse supplies the real consequence', 'proposal')}</p>
      ${ci ? renderCheckin(ci, data, d, dc) : ''}
      ${dc.sources ? `<p class="mk-src">${dc.sources.map((u) => srcLink(u)).join(' ')}</p>` : ''}
      <p class="mk-actions"><button class="btn btn--quiet" type="button" disabled>Add to calendar</button> ${tag('Sample', 'sample')}</p>`;
  return `<li class="marker ${isMs ? 'marker--milestone' : 'marker--decision'} marker--${dc.effState}" id="decision-${esc(dc.id)}">
    <div class="dia" aria-hidden="true">${dc.effState === 'confirmed' ? ICON.check : ''}</div>
    <div class="mk-card">
      <button class="mk-toggle" type="button" aria-expanded="false" aria-controls="mk-${esc(dc.id)}">
        <span class="mk-chips"><span class="chip">${esc(chip)}</span> ${flagTags(dc.flags)}${dc.inferred ? '' : ''}</span>
        <span class="mk-title">${esc(dc.title)}</span>
        <span class="mk-state"><span class="st st--${dc.effState}">${statusIcon(dc.effState)}</span> ${stateLine}${dc.choice && dc.effState === 'confirmed' ? `. ${esc(dc.choice)}` : ''}</span>
        <span class="mk-more" aria-hidden="true"></span>
      </button>
      <div class="mk-body" id="mk-${esc(dc.id)}" hidden>${body}</div>
    </div></li>`;
}
function renderCheckin(ci, data, d, dc) {
  const cfg = App.config();
  const confirmed = data.config;
  const groups = ci.groups.map((g) => {
    if (g.kind === 'info') return `<div class="cg cg--info"><h4>${esc(g.title)}</h4><p>${esc(g.text)} ${srcLink(g.source)}</p></div>`;
    if (g.kind === 'reconfirm') return `<div class="cg cg--reconfirm"><h4>${esc(g.title)}</h4><ul class="recon">${g.items.map((i) => `<li>${ICON.check} ${esc(i)}</li>`).join('')}</ul></div>`;
    if (g.kind === 'compare') {
      const key = g.configKey || g.option;
      const curVal = g.option ? (cfg.options[g.option] ? '600' : 'none') : cfg[key] || confirmed[key];
      const confVal = g.option ? (confirmed.options[g.option] ? '600' : 'none') : confirmed[key];
      const cards = g.options.map((o) => `<label class="ccard${o.image ? ' ccard--img' : ''}">
          <input type="radio" name="${esc(ci.id + '-' + g.id)}" value="${esc(o.id)}" data-group="${esc(g.id)}" data-key="${esc(key)}" data-kind="${g.option ? 'option' : 'config'}" ${curVal === o.id ? 'checked' : ''}>
          <span class="cc-body">
            ${o.image ? `<span class="cc-img"><img src="${esc(M(o.image))}" width="640" height="360" loading="lazy" alt="${esc(o.label)}, placeholder render"><span class="ph-tag">PLACEHOLDER</span></span>` : ''}
            <span class="cc-top"><span class="cc-title">${esc(o.label)}</span>${confVal === o.id ? '<span class="cc-yours">Your confirmed choice</span>' : ''}</span>
            ${o.rows ? `<span class="cc-rows">${o.rows.map((r) => `<span class="cc-row"><span class="cc-k">${esc(r.label)}</span><span class="cc-v">${esc(r.value)}${r.note ? `<span class="cc-n">${esc(r.note)}</span>` : ''}</span></span>`).join('')}</span>` : ''}
            <span class="cc-mark" aria-hidden="true">${ICON.check}</span>
          </span>
        </label>`).join('');
      const srcs = [...new Set(g.options.flatMap((o) => (o.rows || []).map((r) => r.source).filter(Boolean)).concat(g.source ? [g.source] : []))];
      return `<fieldset class="cg cg--compare" data-group="${esc(g.id)}">
        <legend><span class="cg-t">${esc(g.title)}</span>${g.publishedAs ? `<span class="cg-pub">Published as: ${esc(g.publishedAs)}</span>` : ''}${g.due ? `<span class="cg-due">${esc(g.due)}</span>` : ''}</legend>
        <div class="ccards ccards--${g.options.length}">${cards}</div>
        ${g.footnote ? `<p class="cg-foot">${esc(g.footnote)} ${g.footnoteSource ? srcLink(g.footnoteSource) : ''}</p>` : ''}
        ${srcs.length ? `<p class="cg-src">${srcs.map((u, i) => srcLink(u, 'Source ' + (i + 1))).join(' ')}</p>` : ''}
      </fieldset>`;
    }
    if (g.kind === 'binary') {
      const on = !!cfg.options[g.option]; const conf = !!confirmed.options[g.option];
      return `<fieldset class="cg cg--binary" data-group="${esc(g.id)}">
        <legend><span class="cg-t">${esc(g.title)}</span>${g.due ? `<span class="cg-due">${esc(g.due)}</span>` : ''}</legend>
        <div class="ccards ccards--2">${[['yes', 'Yes', true], ['no', 'No', false]].map(([v, l, b]) => `<label class="ccard"><input type="radio" name="${esc(ci.id + '-' + g.id)}" value="${v}" data-key="${esc(g.option)}" data-kind="optbool" ${on === b ? 'checked' : ''}><span class="cc-body"><span class="cc-top"><span class="cc-title">${l}</span>${conf === b ? '<span class="cc-yours">Your confirmed choice</span>' : ''}</span><span class="cc-mark" aria-hidden="true">${ICON.check}</span></span></label>`).join('')}</div>
        <p class="cg-src">${srcLink(g.source)}</p></fieldset>`;
    }
    if (g.kind === 'addons') {
      const items = g.items.map((it) => {
        const on = !!cfg.options[it.option]; const conf = !!confirmed.options[it.option];
        return `<fieldset class="addon"><legend>${esc(it.label)}${it.note ? ` <span class="row-note">${esc(it.note)}</span>` : ''}</legend>
          <div class="ad-opts">${[['on', 'Add', true], ['off', 'Leave off', false]].map(([v, l, b]) => `<label class="pillopt"><input type="radio" name="${esc(ci.id + '-' + it.id)}" value="${v}" data-key="${esc(it.option)}" data-kind="optbool" ${on === b ? 'checked' : ''}><span>${l}${conf === b ? ' <span class="cc-yours">Confirmed</span>' : ''}</span></label>`).join('')}</div></fieldset>`;
      }).join('');
      return `<div class="cg cg--addons" data-group="${esc(g.id)}"><h4>${esc(g.title)}</h4>${g.included ? `<p class="included">${g.included.map((x) => `${esc(x)}: <span class="incl">Included</span>`).join(' ')}</p>` : ''}<div class="addons">${items}</div>${g.footnote ? `<p class="cg-foot">${esc(g.footnote)}</p>` : ''}<p class="cg-src">${srcLink(g.source, 'Source: BCR specification list')} <span class="row-note">An asterisk marks an item TruckHouse lists as optional.</span></p></div>`;
    }
    if (g.kind === 'swatches') {
      const cur = App.preview.paint || confirmed.paint.hex;
      return `<fieldset class="cg cg--swatches" data-group="${esc(g.id)}"><legend><span class="cg-t">${esc(g.title)}</span></legend>
        <p>${esc(g.text)} ${srcLink(g.source)}</p>
        <div class="swatches">${g.options.map((o) => `<label class="sw"><input type="radio" name="${esc(ci.id + '-' + g.id)}" value="${esc(o.note)}" data-name="${esc(o.label)}" data-kind="paint" ${cur === o.note ? 'checked' : ''}><span class="sw-c" style="--c:${esc(o.note)}"></span><span class="sw-l">${esc(o.label)}${o.note === confirmed.paint.hex ? ' <span class="cc-yours">Your confirmed choice</span>' : ''}</span></label>`).join('')}</div>
      </fieldset>`;
    }
    return '';
  }).join('');
  const hasPreview = ['checkin-1', 'checkin-2', 'checkin-3', 'checkin-4'].includes(ci.id);
  return `<div class="checkin" data-checkin="${esc(ci.id)}">
    <h4 class="ci-title">${esc(ci.title)}</h4>
    ${ci.intro ? `<p class="ci-intro">${esc(ci.intro)}</p>` : ''}
    ${hasPreview ? `<div class="stage-slot ci-slot" data-slot="checkin" data-checkin="${esc(ci.id)}"><img class="stage-poster" src="${esc(M(ci.id === 'checkin-4' ? 'media/checkin/interior-oak.webp' : ci.id === 'checkin-1' ? 'media/checkin/cab-crew.webp' : 'media/story/story-6.webp'))}" width="1280" height="720" loading="lazy" alt=""><span class="ph-tag">PLACEHOLDER 3D MODEL</span></div>` : ''}
    ${groups}
    <p class="preview-line" role="status" aria-live="polite">Preview only. Final choices are confirmed at your decision milestone. A choice can be reopened only before its decide-by date, with its history kept.</p>
    <p class="ci-reset" hidden><button class="btn btn--quiet" type="button" data-reset>Back to my confirmed choices</button></p>
  </div>`;
}
function wireMarkers(app) {
  for (const b of $$('.mk-toggle')) {
    b.addEventListener('click', () => toggleMarker(app, b));
    b.parentElement.addEventListener('keydown', (e) => { if (e.key === 'Escape' && b.getAttribute('aria-expanded') === 'true') { toggleMarker(app, b, false); b.focus(); } });
  }
}
function toggleMarker(app, b, force) {
  const open = force === undefined ? b.getAttribute('aria-expanded') !== 'true' : force;
  b.setAttribute('aria-expanded', open);
  const body = document.getElementById(b.getAttribute('aria-controls'));
  body.hidden = !open;
  b.closest('.marker').classList.toggle('is-open', open);
  if (app.stage) { app.registerSlots(); app.mountStage(); }
}
function wireChoices(app) {
  for (const inp of $$('.checkin input[type=radio]')) {
    inp.addEventListener('change', () => {
      const kind = inp.dataset.kind; const key = inp.dataset.key;
      const pv = app.preview; pv.options = pv.options || {};
      let msg = '';
      if (kind === 'config') { pv[key] = inp.value; msg = inp.closest('label').querySelector('.cc-title').textContent; }
      else if (kind === 'option') { pv.options[key] = inp.value !== 'none'; msg = inp.closest('label').querySelector('.cc-title').textContent; }
      else if (kind === 'optbool') { pv.options[key] = inp.value === 'yes' || inp.value === 'on'; msg = `${inp.closest('fieldset').querySelector('legend').firstChild.textContent.trim()}: ${pv.options[key] ? 'add' : 'leave off'}`; }
      else if (kind === 'paint') { pv.paint = inp.value; pv.paintName = inp.dataset.name; msg = inp.dataset.name; }
      // clean preview values that match the confirmed configuration
      const conf = app.data.config;
      for (const k of ['cab', 'engine', 'toilet', 'cabinetFinish']) if (pv[k] === conf[k]) delete pv[k];
      if (pv.paint === conf.paint.hex) { delete pv.paint; delete pv.paintName; }
      for (const k of Object.keys(pv.options)) if (pv.options[k] === !!conf.options[k]) delete pv.options[k];
      const card = inp.closest('.ccard, .sw, .pillopt');
      if (card && !REDUCED.matches) { card.classList.remove('is-locking'); void card.offsetWidth; card.classList.add('is-locking'); }
      const ci = inp.closest('.checkin');
      const changed = Object.keys(pv).filter((k) => k !== 'options' && k !== 'paintName').length + Object.keys(pv.options).length;
      $('.preview-line', ci).textContent = changed ? `Previewing ${msg} on your truck. Nothing is saved. Final choices are confirmed at your decision milestone.` : 'Preview only. Final choices are confirmed at your decision milestone. A choice can be reopened only before its decide-by date, with its history kept.';
      $$('.ci-reset').forEach((r) => { r.hidden = !changed; });
      if (app.stage && app.activeSlot === 'checkin') app.applyCheckin(ci.dataset.checkin);
      else swapCheckinPoster(ci, app);
      refreshPreviewDependents(app);
    });
  }
  for (const r of $$('[data-reset]')) r.addEventListener('click', () => { app.preview = {}; const open = $$('.mk-toggle[aria-expanded="true"]').map((b) => b.getAttribute('aria-controls')); app.render(); open.forEach((id) => { const b = $(`.mk-toggle[aria-controls="${id}"]`); if (b) toggleMarker(app, b, true); }); });
}
function swapCheckinPoster(ci, app) {
  const img = $('.ci-slot .stage-poster', ci); if (!img) return;
  const cfg = app.config();
  if (ci.dataset.checkin === 'checkin-1') img.src = M(cfg.cab === 'regular' ? 'media/checkin/cab-regular.webp' : 'media/checkin/cab-crew.webp');
  if (ci.dataset.checkin === 'checkin-4') img.src = M(cfg.cabinetFinish === 'tan-light-walnut' ? 'media/checkin/interior-walnut.webp' : 'media/checkin/interior-oak.webp');
}
function refreshPreviewDependents(app) {
  // specification ledger and the studio paint chip reflect the preview
  const spec = $('#specification');
  if (spec) { const tmp = document.createElement('div'); tmp.innerHTML = renderSpecification(app.data, app.d); spec.replaceWith(tmp.firstElementChild); }
  const chip = $('.studio .paint-chip');
  if (chip) { const cfg = app.config(); const row = app.data.specification.find((r) => r.item === 'Paint color'); chip.innerHTML = `<span class="swatch" style="--c:${esc(cfg.paint)}"></span><span>${esc(app.preview.paintName || row.choice)}${app.preview.paint ? ' (preview)' : `, confirmed ${fmt(row.confirmedDate)}`}</span>`; }
}

// stations
function renderStation(p, data, d) {
  const st = STATUS[p.eff];
  const phase = data.phases.find((x) => x.id === p.phase);
  const phaseName = phase ? `Phase ${phase.number}, ${phase.name}` : 'Test and handover';
  const cfg = data.config;
  const comps = p.components.filter((c) => !c.optional || cfg.options[c.option]);
  const lastSeen = App.lastSeen;
  const newest = d.weekly[0];
  const dateLine = p.eff === 'complete' ? `Signed off ${time(p.effDate, { long: true })}`
    : p.eff === 'in_progress' ? (p.awaitingProof ? 'Work done; awaiting a photo of your own truck before sign-off' : p.qcBlocked ? 'Testing under way' : `On the line since ${time(p.effStarted)}`) : '';
  const fitted = comps.map((c) => {
    const isNew = c.effDate && newest && c.effDate === newest.date && (!lastSeen || c.effDate > lastSeen);
    const state = c.eff === 'installed' ? `Fitted ${fmt(c.effDate, { year: false })}` : c.eff === 'in_progress' ? 'On the line' : c.included ? 'Included' : 'Not yet fitted';
    return `<li class="fit fit--${c.eff}${isNew ? ' is-new' : ''}"><span class="fit-n">${esc(c.name)}${c.choice ? `<span class="fit-choice">${esc(c.choice)}</span>` : ''}${c.note ? `<span class="fit-note">${esc(c.note)}</span>` : ''}</span><span class="fit-s">${c.eff === 'installed' ? ICON.check : ''}${esc(state)}${isNew ? ' <span class="new">New since your last visit</span>' : ''}</span>${srcLink(c.source)}</li>`;
  }).join('');
  const own = p.artifacts.filter((a) => !a.representative);
  const gallery = own.length ? renderGallery(own) : '';
  const rep = (p.eff === 'next' || p.eff === 'upcoming') && p.representative ? `<figure class="rep"><button type="button" class="media" data-lightbox="${esc(M(p.representative.src))}" data-caption="${esc(p.representative.caption)} ${esc(p.representative.label)}"><img src="${esc(M(p.representative.src))}" width="1200" height="750" loading="lazy" alt="${esc(p.representative.alt)}"><span class="ph-tag">PLACEHOLDER</span></button><figcaption>${esc(p.representative.caption)} <strong>${esc(p.representative.label)}</strong></figcaption></figure>` : '';
  const weeks = d.weekly.filter((w) => w.process === p.id);
  const phNum = phase ? `Phase ${phase.number}` : 'Test and handover';
  const weekly = weeks.length ? `<div class="wk"><h4 class="label">Weekly updates ${tag('Proposal: weekly cadence', 'proposal')}</h4><ul>${weeks.map((w) => `<li>${time(w.date)} ${esc(w.text)} Process ${w.process}, ${esc(phNum)}. Next: ${esc(w.next)}</li>`).join('')}</ul></div>` : '';
  const revised = p.revised ? `<div class="revised" role="note"><p class="label">${tag('Revised', 'revised')} Note from ${esc(p.revised.author)}, ${time(p.revised.date)}</p><p>${esc(p.revised.what)} ${esc(p.revised.why)} <s>${esc(p.revised.oldWindow)}</s>. ${esc(p.revised.newWindow)}. ${esc(p.revised.downstream)} ${p.revised.estimate ? `<span class="est">${esc(data.schedule.estimateLabel)}</span>` : ''}</p></div>` : '';
  const qc = p.qc ? renderQC(p, data, d) : '';
  const hand = p.handover ? renderHandoverBlock(p, data, d) : '';
  const collapsed = p.eff === 'upcoming';
  const details = `
      ${revised}
      ${p.rawShellMoment && p.eff === 'complete' ? '' : gallery}
      ${rep}
      ${qc}${hand}
      <div class="fitted"><h4 class="label">${p.eff === 'complete' ? 'Fitted at this station' : 'What goes into your truck here'}</h4><ul>${fitted}</ul></div>
      ${weekly}
      ${p.craftNote ? `<p class="craft-note">${esc(p.craftNote)} ${(p.sourceIds || ['tour']).slice(0, 2).map((id) => srcLink((data.sources.find((s) => s.id === id) || {}).url)).join(' ')}</p>` : ''}
      ${p.testDrive && p.eff !== 'complete' ? `<p class="craft-note">${esc(p.testDrive.text)} ${srcLink(p.testDrive.source)}</p>` : ''}
      ${p.notFound ? `<p class="nf">Not published: ${esc(p.notFound)}</p>` : ''}
      <p class="closes"><span class="label">This station signs off when</span> ${esc(p.closesWhen)}</p>
      ${p.assumptionNote ? `<p class="note note--assumption">${flagTags(p.flags.filter((f) => f !== 'PROPOSAL'))} ${esc(p.assumptionNote)}</p>` : ''}`;
  const raw = p.rawShellMoment && p.eff === 'complete' && own[0] ? `<figure class="raw-moment"><button type="button" class="media" data-lightbox="${esc(M(own[0].src))}" data-caption="${esc(own[0].caption)} Photographed by ${esc(own[0].photographer)}, ${esc(fmt(own[0].date))}."><img src="${esc(M(own[0].src))}" width="1600" height="1000" loading="lazy" alt="${esc(own[0].alt)}"><span class="ph-tag">PLACEHOLDER</span><span class="raw-67" aria-hidden="true">67</span></button><figcaption>${esc(own[0].caption)} <span class="credit">Photographed by ${esc(own[0].photographer)}, ${time(own[0].date)}. Posted ${time(own[0].posted)}.</span></figcaption></figure>` : '';
  return `<li class="station station--${p.eff}${p.rawShellMoment ? ' station--raw' : ''}${p.revised ? ' is-revised' : ''}" id="process-${p.id}" data-process="${p.id}">
    <div class="node" aria-hidden="true">${p.eff === 'complete' ? ICON.check : ''}</div>
    <article class="card" aria-labelledby="p-title-${p.id}">
      <header class="card-head">
        <p class="num" aria-hidden="true">${pad2(p.id)}</p>
        <div class="card-titles">
          <h3 id="p-title-${p.id}"><span class="visually-hidden">Process ${p.id}: </span>${esc(p.title)}</h3>
          <p class="card-meta"><span class="status status--${p.eff}">${ICON[st.icon]}${esc(st.label)}</span>${p.revised ? tag('Revised', 'revised') : ''}<span class="phase-name">${esc(phaseName)}</span></p>
          ${dateLine ? `<p class="date-line">${dateLine}</p>` : ''}
        </div>
      </header>
      <p class="desc">${esc(p.description)}</p>
      ${raw}
      ${collapsed ? `<button class="more" type="button" aria-expanded="false" aria-controls="pd-${p.id}">Show what goes in</button><div class="card-details" id="pd-${p.id}" hidden>${details}</div>` : `<div class="card-details">${details}</div>`}
    </article>
  </li>`;
}
function renderGallery(arts) {
  const show = arts.slice(0, 4); const extra = arts.length - show.length;
  const items = show.map((a, i) => {
    const credit = `Photographed by ${a.photographer}, ${fmt(a.date)}. Posted ${fmt(a.posted)}.`;
    if (a.type === 'video') {
      return `<figure class="gi gi--video"><div class="media media--video">
        <video muted playsinline preload="none" poster="${esc(M(a.poster))}" width="1280" height="720" aria-label="${esc(a.alt)}" data-autoplay controls><source src="${esc(M(a.src))}" type="video/mp4"></video>
        <span class="ph-tag">PLACEHOLDER</span>${a.label ? `<span class="demo-label">${esc(a.label)}</span>` : ''}</div>
        <figcaption>${esc(a.caption)} <span class="credit">${a.duration ? esc(a.duration) + '. ' : ''}${esc(credit)}</span></figcaption></figure>`;
    }
    return `<figure class="gi"><button type="button" class="media" data-lightbox="${esc(M(a.src))}" data-caption="${esc(a.caption)} ${esc(credit)}"><img src="${esc(M(a.src))}" width="1200" height="750" loading="lazy" alt="${esc(a.alt)}"><span class="ph-tag">PLACEHOLDER</span></button>
      <figcaption>${esc(a.caption)} <span class="credit">${esc(credit)}</span></figcaption></figure>`;
  }).join('');
  return `<div class="gallery gallery--${Math.min(show.length, 4)}">${items}${extra > 0 ? `<p class="more-n">+${extra} more</p>` : ''}</div>`;
}
function renderQC(p, data, d) {
  const L = data.qcLedger;
  const label = { passed: 'Passed', fixed: 'Fixed and retested', pending: 'Pending' };
  const rows = d.qcRows.map((r) => `<tr class="qc qc--${r.result}"><th scope="row">${esc(r.system)}</th><td><span class="st st--${r.result === 'pending' ? 'upcoming' : 'complete'}">${r.result === 'pending' ? ICON.hollow : ICON.check}</span> ${esc(label[r.result])}${r.note ? `<span class="row-note">${esc(r.note)}</span>` : ''}</td><td>${r.date ? time(r.date) : '<span class="row-note">Not yet</span>'}</td><td>${r.testedBy ? esc(r.testedBy) + ' ' + tag('Sample', 'sample') : ''}</td><td>${r.evidence ? `<button type="button" class="thumb thumb--s" data-lightbox="${esc(M(r.evidence))}" data-caption="${esc(r.system)}: evidence photo. Placeholder."><img src="${esc(M(r.evidence))}" width="96" height="60" loading="lazy" alt="Evidence photo for ${esc(r.system.toLowerCase())}"></button>` : ''}</td></tr>`).join('');
  return `<div class="qc-ledger">
    <h4 class="label">Test ledger ${flagTags(L.flags)}</h4>
    <p class="qc-intro">You see every test and its result. Anything that failed the first time shows what was fixed and the retest. This station lights only when every row is Passed or Fixed and retested. Ask your concierge about any row.</p>
    <div class="ledger-wrap"><table class="qc-table"><caption class="visually-hidden">Quality control test ledger</caption><thead><tr><th scope="col">System</th><th scope="col">Result</th><th scope="col">Date</th><th scope="col">Tested by</th><th scope="col">Evidence</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note note--proposal">${esc(L.note)} ${srcLink(L.patternSource, 'Public pattern')}</p>
    <p><a class="doc" href="${esc(M('media/docs/qc-ledger-sample.pdf'))}" target="_blank" rel="noopener">${ICON.doc} Test ledger summary (PDF)</a> ${tag('Sample document. Placeholder.', 'sample')}</p>
  </div>`;
}
function renderHandoverBlock(p, data, d) {
  const h = data.handover; const inv = d.invitation;
  const done = d.delivered;
  return `<div class="handover-block">
    <h4 class="label">Your handover ${flagTags(h.flags)}</h4>
    ${inv ? `<div class="invite"><p class="inv-k">Handover invitation, posted ${time(inv.posted)}</p><p class="inv-v">${time(inv.date, { long: true })}, ${esc(inv.time)}. ${esc(inv.place)}.</p><p>${esc(inv.who)}. ${esc(inv.length)}. ${tag('Sample', 'sample')}</p></div>` : `<p class="inv-rule">${esc(h.invitationRule)}</p>`}
    <h4 class="label">Walkthrough</h4>
    <ul class="walk">${h.walkthrough.map((w) => `<li class="${done ? 'is-done' : ''}"><span class="st st--${done ? 'complete' : 'upcoming'}">${done ? ICON.check : ICON.hollow}</span> ${esc(w.item)}${done ? ' <span class="row-note">Shown to you</span>' : ''}</li>`).join('')}</ul>
    <p class="note note--proposal">${esc(h.note)}</p>
  </div>`;
}
function wireStations(app) {
  for (const b of $$('.station .more')) b.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', open); document.getElementById(b.getAttribute('aria-controls')).hidden = !open; b.textContent = open ? 'Hide details' : 'Show what goes in'; });
  // reveal: cards fade and rise slightly as they enter
  if (!REDUCED.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.line-list > li').forEach((li) => { li.classList.add('will-reveal'); io.observe(li); });
    const raw = $('.station--raw'); if (raw) { const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { raw.classList.add('is-wide'); io2.disconnect(); } }), { threshold: 0.25 }); io2.observe(raw); }
  } else { $$('.station--raw').forEach((r) => r.classList.add('is-wide')); }
  // videos play muted when in view, unless reduced motion
  const vids = $$('video[data-autoplay]');
  if (!REDUCED.matches && 'IntersectionObserver' in window) {
    const vio = new IntersectionObserver((es) => es.forEach((e) => { const v = e.target; if (e.isIntersecting) { v.preload = 'auto'; v.play().catch(() => {}); } else v.pause(); }), { threshold: 0.6 });
    vids.forEach((v) => vio.observe(v));
  }
  // spine light follows the reader down to the current station
  const list = $('.line-list'); if (!list) return;
  const cur = $('.station--in_progress, .station--next', list) || $$('.station--complete', list).pop();
  const update = () => {
    const lr = list.getBoundingClientRect();
    const litEnd = app.d.delivered ? lr.height : (() => { const last = $$('.station--complete', list).pop(); return last ? last.getBoundingClientRect().top - lr.top + 22 : 0; })();
    const curY = cur ? cur.getBoundingClientRect().top - lr.top + 22 : litEnd;
    list.style.setProperty('--lit-h', Math.max(0, litEnd) + 'px');
    const reader = clamp(window.innerHeight * 0.55 - lr.top, 0, curY);
    list.style.setProperty('--scan', reader + 'px');
    list.style.setProperty('--cur', curY + 'px');
  };
  let raf = 0; const on = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); };
  window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on); update();
  setTimeout(update, 600);
}
function wireNavigator(app) {
  const nav = $('.navigator'); const line = $('.line'); if (!nav || !line) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => nav.classList.toggle('is-visible', e.isIntersecting)), { rootMargin: '-30% 0px -30% 0px' });
  io.observe($('.line-list'));
  const links = $$('a', nav);
  const sio = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) { const n = e.target.dataset.process; links.forEach((a) => { const on = a.dataset.nv === n; a.classList.toggle('is-view', on); if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }); } });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('.station').forEach((s) => sio.observe(s));
  // smooth in-page jumps offset by the sticky bars
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute('href').slice(1); const t = id && document.getElementById(id); if (!t) return;
    e.preventDefault();
    const det = t.closest('details'); if (det) det.open = true;
    const top = t.getBoundingClientRect().top + window.scrollY - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--sticky')) || 132);
    window.scrollTo({ top, behavior: REDUCED.matches ? 'auto' : 'smooth' });
    t.classList.add('is-target'); setTimeout(() => t.classList.remove('is-target'), 1600);
    const focusable = t.matches('li, section') ? t : null; if (focusable) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
  });
}
function renderLetters(data, d) {
  const older = d.letters.slice(1);
  const c = data.people.concierge;
  return `<section class="letters" id="letters" aria-labelledby="letters-title">
    <h3 id="letters-title">Letters</h3>
    <p class="lede-s">Every letter from the shop, newest first. The current letter is at the top of the page. The sample shows a selection.</p>
    <ol>${older.map((L) => `<li><article><p class="l-date">${time(L.date, { long: true })}</p><p>${esc(L.body)}</p><p class="l-sig">${esc(c.firstName)}, ${esc(L.author)} ${tag('Sample', 'sample')}</p></article></li>`).join('') || '<li><p>No earlier letters yet.</p></li>'}</ol>
  </section>`;
}

// ------------------------------------------------------------------ finale, notes, footer
function renderFinale(data, d) {
  const f = data.finale; const h = data.handover;
  return `<section class="finale" id="handover" aria-labelledby="finale-title">
    <div class="finale-img"><img src="${esc(M(f.image))}" width="2400" height="1200" loading="lazy" alt="${esc(f.alt)}"><span class="ph-tag">PLACEHOLDER</span></div>
    <div class="wrap finale-body">
      <h2 id="finale-title">${esc(f.title)}</h2>
      <div class="finale-grid">
        <div>
          <h3 class="label">The handover ${flagTags(h.flags)}</h3>
          ${d.invitation ? `<p class="inv-v">${time(d.invitation.date, { long: true })}, ${esc(d.invitation.time)}. ${esc(d.invitation.place)}.</p><p>${esc(d.invitation.who)}. ${esc(d.invitation.length)}. ${tag('Sample', 'sample')}</p>` : `<p>${esc(h.invitationRule)}</p>`}
          <p>${esc(h.first90)}</p>
        </div>
        <div>
          <h3 class="label">Walkthrough</h3>
          <ul class="walk">${h.walkthrough.map((w) => `<li class="${d.delivered ? 'is-done' : ''}"><span class="st st--${d.delivered ? 'complete' : 'upcoming'}">${d.delivered ? ICON.check : ICON.hollow}</span> ${esc(w.item)}</li>`).join('')}</ul>
        </div>
        <div>
          <h3 class="label">Owner's Archive</h3>
          <p>After handover this page stays at the same address as your Owner's Archive: read-only, with your specification, the letters, and the full photographic record.</p>
          <p><a class="doc" href="${esc(M(h.buildBook.src))}" target="_blank" rel="noopener">${ICON.doc} ${esc(h.buildBook.title)}</a> ${tag('Sample document. Placeholder.', 'sample')}</p>
          <p class="row-note">${esc(h.buildBook.note)} ${tag('Inference', 'assumption')}</p>
        </div>
      </div>
      <p class="note note--proposal">${esc(h.note)} Public patterns: ${h.patternSources.map((u, i) => srcLink(u, i ? 'Bugatti' : 'Pardo')).join(', ')}.</p>
    </div>
  </section>`;
}
function renderNotes(data, d) {
  const reg = data.mediaRegister.map((r) => `<tr><th scope="row">${esc(r.where)}</th><td class="mono-s">${esc(r.file)}</td><td>${esc(r.label)}</td><td>${esc(r.status)}</td><td>${esc(r.suggestedReplacement || '')}</td><td>${esc(r.rights)}</td></tr>`).join('');
  const inv = data.truckhousePhotoInventory.map((x) => `<tr><th scope="row">${srcLink(x.page, x.title)}</th><td>${x.video ? 'Video' : x.count}</td><td>${esc(x.credit || '')}</td><td>${esc(x.items.join('; '))}${x.note ? ` <span class="row-note">${esc(x.note)}</span>` : ''}</td><td>${esc(x.rights || '')}</td></tr>`).join('');
  const total = data.truckhousePhotoInventory.reduce((a, x) => a + (x.count || 0), 0);
  return `<section class="notes" id="notes" aria-labelledby="notes-title">
    <div class="wrap">
      <h2 id="notes-title" class="label">Sources and notes for this sample</h2>
      <details><summary>Sources</summary><ul class="src-list">${data.sources.map((s) => `<li>${srcLink(s.url, s.title)}</li>`).join('')}</ul></details>
      <details><summary>Placeholder media register</summary><div class="ledger-wrap"><table class="reg"><caption class="visually-hidden">Placeholder media register</caption><thead><tr><th scope="col">Where</th><th scope="col">File</th><th scope="col">Label on page</th><th scope="col">Status</th><th scope="col">Suggested real replacement</th><th scope="col">Rights</th></tr></thead><tbody>${reg}</tbody></table></div></details>
      <details><summary>TruckHouse photography found online (${total} photos, 4 videos)</summary>
        <p>Inventoried for replacement only. None is shown on this page: usage rights must be confirmed with TruckHouse first, and the page makes no third-party image requests. Until confirmed, each is labeled "TruckHouse photo, rights pending" and "Representative, not your truck."</p>
        <div class="ledger-wrap"><table class="reg"><caption class="visually-hidden">TruckHouse photography inventory</caption><thead><tr><th scope="col">Page</th><th scope="col">Photos</th><th scope="col">Credit</th><th scope="col">Items</th><th scope="col">Rights</th></tr></thead><tbody>${inv}</tbody></table></div></details>
      <details><summary>About this sample</summary>
        <ul class="about">
          <li>Truck 67, the name Alex, the VIN, the people, and every date are sample data. The timeline is a manufacturing line, not a calendar; status comes from the data file, never from today's date.</li>
          <li>Items marked Proposal are not TruckHouse practice: the Build Concierge and floor photographer roles, the weekly cadence, the design-and-engineering sign-off, the test ledger, and the handover plan.</li>
          <li>Decide-by dates are sample assumptions; TruckHouse does not publish decision deadlines.</li>
          <li>${esc(data.privacy.note)}</li>
          <li>${esc(data.price.text)}. ${srcLink(data.price.source)}</li>
        </ul></details>
    </div>
  </section>`;
}
function renderFooter(data, d) {
  const c = data.people.concierge;
  return `<footer class="footer" role="contentinfo">
    <div class="wrap footer-grid">
      <div class="f-who">${portrait(c, 64)}<div><p class="f-line">Your Build Concierge. Ask anything.</p><p class="f-name">${esc(c.name)} ${tag('Sample', 'sample')}</p><p class="f-contact"><span class="mono">${esc(c.phone)}</span> <span class="mono">${esc(c.email)}</span></p><p class="row-note">${esc(c.replyPromise)} ${tag('Proposal: draft', 'proposal')}</p></div></div>
      <div class="f-meta">
        <p>Last posted ${time(data.lastUpdated)} by ${esc(data.lastPostedBy)}</p>
        <p class="disclosure">Sample build for demonstration. Photos, videos, documents, VIN, names, and dates are placeholders.</p>
        <p>Concept prepared by ${esc(data.preparedBy)} for TruckHouse.</p>
      </div>
    </div>
  </footer>`;
}

// ------------------------------------------------------------------ lightbox
function renderLightbox() {
  return `<div class="lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" hidden>
    <button type="button" class="lb-close" aria-label="Close">${ICON.close}</button>
    <button type="button" class="lb-prev" aria-label="Previous photo">&#8249;</button>
    <figure><img alt=""><figcaption></figcaption></figure>
    <button type="button" class="lb-next" aria-label="Next photo">&#8250;</button>
  </div>`;
}
function wireLightbox() {
  const lb = $('.lightbox'); if (!lb) return;
  let items = [], i = 0, opener = null;
  const show = () => { const it = items[i]; $('img', lb).src = it.dataset.lightbox; $('img', lb).alt = (it.querySelector('img') || {}).alt || ''; $('figcaption', lb).textContent = it.dataset.caption || ''; };
  const open = (btn) => { items = $$('[data-lightbox]'); i = items.indexOf(btn); opener = btn; lb.hidden = false; document.body.classList.add('lb-open'); show(); $('.lb-close', lb).focus(); };
  const close = () => { lb.hidden = true; document.body.classList.remove('lb-open'); if (opener) opener.focus(); };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-lightbox]'); if (b) { e.preventDefault(); open(b); } });
  $('.lb-close', lb).addEventListener('click', close);
  $('.lb-prev', lb).addEventListener('click', () => { i = (i - 1 + items.length) % items.length; show(); });
  $('.lb-next', lb).addEventListener('click', () => { i = (i + 1) % items.length; show(); });
  lb.addEventListener('click', (e) => { if (e.target === lb) close(); });
  lb.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') { i = (i + 1) % items.length; show(); }
    else if (e.key === 'ArrowLeft') { i = (i - 1 + items.length) % items.length; show(); }
    else if (e.key === 'Tab') { const f = $$('button', lb); const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
  });
  let sx = null;
  lb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) { i = (i + (dx < 0 ? 1 : -1) + items.length) % items.length; show(); } sx = null; });
}

// ------------------------------------------------------------------ sample controls
function renderDemo(data, d, pos) {
  const v = pos == null ? d.P : pos;
  const lab = (n) => (n >= 25 ? 'Delivered' : `Process ${n} on the line`);
  return `<div class="demo">
    <button class="demo-toggle" type="button" aria-expanded="false" aria-controls="demo-panel">Sample controls</button>
    <div class="demo-panel" id="demo-panel" hidden>
      <p class="demo-note">${esc(data.demo.note)}</p>
      <label class="demo-range"><span>Line position: <strong class="demo-v">${esc(lab(v))}</strong>${pos == null ? ' (the sample today)' : ''}</span>
        <input type="range" min="1" max="25" step="1" value="${v}" aria-valuetext="${esc(lab(v))}"></label>
      <div class="demo-quick">
        <button type="button" data-pos="">Today in the sample</button>
        <button type="button" data-pos="1">Kickoff</button>
        <button type="button" data-pos="7">Raw shell</button>
        <button type="button" data-pos="14">Systems</button>
        <button type="button" data-pos="23">Testing</button>
        <button type="button" data-pos="25">Delivered</button>
      </div>
      <div class="demo-links">
        <a href="?state=locked">Preview the locked state</a>
        <button type="button" data-unlock>Replay the unlock moment</button>
      </div>
    </div>
  </div>`;
}
function wireDemo(app) {
  const root = $('.demo'); if (!root) return;
  const tg = $('.demo-toggle', root); const panel = $('.demo-panel', root);
  tg.addEventListener('click', () => { const open = tg.getAttribute('aria-expanded') !== 'true'; tg.setAttribute('aria-expanded', open); panel.hidden = !open; });
  const range = $('input[type=range]', root);
  range.addEventListener('input', () => { const n = +range.value; $('.demo-v', root).textContent = n >= 25 ? 'Delivered' : `Process ${n} on the line`; });
  range.addEventListener('change', () => { app.setDemo(+range.value); reopenDemo(); });
  $$('[data-pos]', root).forEach((b) => b.addEventListener('click', () => { app.setDemo(b.dataset.pos ? +b.dataset.pos : null); reopenDemo(); }));
  $('[data-unlock]', root).addEventListener('click', () => app.maybeUnlockMoment(true));
  function reopenDemo() { const t = $('.demo-toggle'); if (t) { t.setAttribute('aria-expanded', 'true'); $('.demo-panel').hidden = false; } }
}

// ------------------------------------------------------------------ go
REDUCED.addEventListener && REDUCED.addEventListener('change', () => { if (App.data) location.reload(); });
App.boot();
