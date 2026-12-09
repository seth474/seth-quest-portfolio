// TruckHouse client build page, version 5.
// Welcome gate, compact header, step ticks with previous/next arrows,
// full-screen process modal, and the orange timeline.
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
  return 'Coming up';
}
const LOCK_ICON = '<svg class="lock-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><rect x="3.5" y="7" width="9" height="7" rx="1.2" fill="currentColor"/><path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
function isLocked(p) {
  return !!(p && App.d && !App.d.delivered && p.id > App.d.current.id);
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
    // Sample page: steps before the snapshot are done. The snapshot step is not
    // marked current, so no process gets the Now highlight.
    P = snap;
    for (const p of procs) {
      if (P >= 25 || p.id < P) p.eff = 'complete';
      else p.eff = 'upcoming';
    }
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
// Placeholder captions only. Used when a process has no real photo or video in build.json.
const PROCESS_PLACEHOLDERS = {
  1: { video: 'Video of the AEV Prospector XL leaving for the drive to Reno.', photos: ['The truck after the AEV build-out, front three-quarter view.', 'The sample VIN plate, recorded at purchase.'] },
  2: { video: 'Video of the chassis arriving in the Reno yard.', photos: ['The chassis in the yard in Reno, on its 40 inch tires.', 'The subframe rails on the metal fab fixture table.'] },
  3: { video: 'Video of the CNC machining the foam core kit.', photos: ["Your shell's foam core on the vacuum fixture table.", 'The foam core stacked and ready for the mold.'] },
  4: { video: 'Video of the CNC cutting hard-point panels for this shell.', photos: ['Hard points set into your core, ready for infusion.', 'The CNC cutting a hard-point panel for this shell.'] },
  5: { video: 'Video of dry carbon being laid over the foam core in the mold.', photos: ['Dry carbon laid over your foam core in the mold.', 'A close view of the twill stack before bagging.'] },
  6: { video: 'Video of resin moving through the bagged shell during infusion.', photos: ['The bagged shell on the infusion table.', 'The infused panel coming off the table.'] },
  7: { video: 'Video of the carbon fiber shell coming out of the mold.', photos: ['Your raw shell, out of the mold.', 'Trim and post-cure on the raw shell.'] },
  8: { video: 'Video of the shell in the paint booth for its first coat.', photos: ['Your shell out of the booth in your color, first coat.', 'Glass and hatches dry-fitted on the painted shell.'] },
  9: { video: 'Video of the shell halves being bonded together.', photos: ['Cabinet bulkheads bonded into the shell.', 'An upper cabinet going in, light enough to lift by the top rail.'] },
  10: { video: 'Video of the shell being set on the chassis with the Torsion-Free System.', photos: ['Carbon floor reinforcement before the mount.', 'The shell on the frame, mounts tight.'] },
  11: { video: 'Video of water lines being run inside the insulated envelope.', photos: ['Rough-in plumbing in the chases.', 'Internal tank locations before the finish work.'] },
  12: { video: 'Video of the 48-volt harness being pulled through the chases.', photos: ['Electrical rough-in at the main chase.', 'Cable runs for the 48-volt architecture.'] },
  13: { video: 'Video of the Victron 48-volt battery bank being installed.', photos: ['Solar wiring at the roof penetrations.', 'The battery and inverter bay before close-up.'] },
  14: { video: 'Video of the fresh and gray tanks being set inside the shell.', photos: ['The hidden fills before the finish work.', 'The toilet location roughed in.'] },
  15: { video: 'Video of the climate system being commissioned in the shop.', photos: ['The hydronic heat and AC unit in place.', 'Vent runs before the interior close-up.'] },
  16: { video: 'Video of cove and down lighting being tested in the shop.', photos: ['Cove lighting around the roofline, unlit.', 'Under-cabinet lights during a test.'] },
  17: { video: 'Video of the 10-inch control screen being commissioned.', photos: ['The Garmin touch screen in the panel.', 'Digital switching at first power-on.'] },
  18: { video: 'Video of the wet bath being finished, shower and fixtures.', photos: ['The shower and toilet after the finish work.', 'The filtered drinking tap and wet-bath hardware.'] },
  19: { video: 'Video of the fridge drawers and oven going in.', photos: ['The galley appliances in place.', 'Electronics installed in the cabinet bay.'] },
  20: { video: 'Video of racks and exterior protection being mounted.', photos: ['Steel racks and swing-outs on the shop floor.', 'The production stairs fitted to the shell.'] },
  21: { video: 'Video of cabinet doors and ash veneer going on.', photos: ['Cabinet faces before the hardware.', 'The countertop set and seamed.'] },
  22: { video: 'Video of the cabover bed and dinette cushions being fitted.', photos: ['The cabover king bed, unfinished frame.', 'The rear dinette cushions in place.'] },
  23: { video: 'Video of quality-control testing on the finished systems.', photos: ['A systems test on the shop floor.', 'The QC ledger at sign-off.'] },
  24: { video: 'Video of the handover walkthrough on delivery day.', photos: ['Final inspection and polish inside the cabin.', 'The finished truck, ready to leave the shop.'] },
};
// Two real TruckHouse BCRs parked together. Official homepage photo.
// Source: https://www.truckhouse.co/ (Instagram could not be fetched).
// Image: https://static.wixstatic.com/media/8c90fe_39daaa662e584fd499aa2b88836dbc26~mv2.jpg
const MEETUP_PHOTO = {
  src: 'media/meetup/truckhouse-two-bcrs.webp',
  alt: 'Two TruckHouse BCR campers parked side by side on a beach.',
};
const MEETUPS = [
  { at: 3, name: 'Owner Demo Day', text: 'Owner Demo Day is a meetup for owners.' },
  { at: 9, name: 'Build Camp Weekend', text: 'Build Camp Weekend is a meetup for owners.' },
  { at: 15, name: 'Owner Gathering', text: 'Owner Gathering is a meetup for owners.' },
  { at: 21, name: 'Camping Trip', text: 'Camping Trip is a meetup for owners.' },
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
function stepSummary(p) {
  return (p && (p.summary || stepBlurb(p))) || '';
}
const STEP_BULLETS = {
  1: ['Brand new AEV Prospector XL Ram 3500 cab-chassis.', 'Your $50,000 deposit and signed purchasing agreement opened this page.', '60 inch cab to axle; any trim, gas or diesel, regular or crew cab.'],
  2: ['The chassis was made in Detroit, then checked in at Reno.', 'The AEV Prospector XL build-out is complete when it arrives.', 'Subframe rails are welded in house.'],
  3: ['Aerospace-grade foam core, CNC machined to net shape.', 'Over 200 hours of machining go into one core kit.', 'The foam is both the insulation and the structural web.'],
  4: ['288 fasteners on the outside of the shell.', 'None of them passes through the foam, so there is no thermal bridge.', 'Stainless hard points are set in before infusion.'],
  5: ['Dry carbon and foam are stacked in the mold as a quad laminate.', 'TruckHouse controls the laminate schedule in house.', 'Extra reinforcement goes in the floor and the cabover.'],
  6: ['The bagged shell is vacuum-infused as one piece.', 'Degassed epoxy flows through the dry stack, never hitting the air.', 'About 14 PSI over the part, with the inserts already in.'],
  7: ['The shell comes out of the mold with openings already formed.', 'It is trimmed, then post-cured for 24 hours before bodywork.', 'This is your raw carbon house.'],
  8: ['Primer, sanding, and paint in the color you approved.', 'Custom colors; the shell is not bedlined.', 'Windows, skylight, and carbon hatches follow.'],
  9: ['Composite cabinets are bonded into the shell as structural ribbing.', 'An upper cabinet weighs about 10 to 15 lb.', 'Lighting chases are built into the shell interior.'],
  10: ['The house mounts through the carbon Torsion-Free System.', 'Chassis flex is isolated from the rigid carbon house.', 'Floor carbon removes the need for a heavy steel subframe.'],
  11: ['Water lines run inside the insulated envelope.', 'All tanks are internal; nothing is external.'],
  12: ['48-volt wiring is pulled through the chases.', 'Higher voltage means fewer, smaller cables than 12 volts.'],
  13: ['Victron 48-volt lithium battery bank goes in the subfloor.', 'The 48-volt alternator can charge at about 8,000 watts at idle.', 'Roof solar goes on if ordered.'],
  14: ['Internal fresh and gray tanks go in.', 'The toilet you chose, plus the hidden fills.'],
  15: ['Hydronic heat: a diesel burner, hot air, and hot water.', 'No propane, and no diesel heater in the cabin.', 'Heated floors and 48-volt AC go in if ordered.'],
  16: ['Cove, down, and cabinet lighting are fitted in the chases.', 'All of it dims.'],
  17: ['10-inch Garmin touch screen, phone control, and digital switching.', 'The truck can high-idle to charge.'],
  18: ['The wet bath is finished: shower, toilet, and a filtered drinking tap.', 'Hot water comes from the hydronic system.'],
  19: ['Italian two-drawer fridge that can switch between fridge and freezer.', 'Bosch oven, plus the rest of the galley and electronics.'],
  20: ['Exterior protection and the accessories you confirmed go on.', 'Swing-outs and steel racks are built in house.', 'Production stairs are TIG-welded aluminum.'],
  21: ['Cabinet doors, drawers, and wood finishes go on.', 'Thermally modified ash veneer on the real-wood touch points.', 'Stainless, soft-close drawers; the floor gets its finish.'],
  22: ['Cabover king bed and rear dinette with custom cushions.', 'The cushions flip to make a flat bed.', 'The table pivots and slides.'],
  23: ['Every system is tested; nothing new goes in.', 'Power, water, climate, controls, seals, plus a road and trail test.'],
  24: ['Final detail, inspection, and your walkthrough.', 'Delivery; the line in Reno ends with a polish of the appliances.'],
};
function stepBullets(p) {
  const list = STEP_BULLETS[p && p.id] || [];
  if (list.length) return list;
  const text = stepBlurb(p);
  return text ? [text] : [];
}
function stepBulletHtml(p) {
  return stepBullets(p).map((b) => `<li>${esc(b)}</li>`).join('');
}
function measureBulletSlot() {
  const list = document.getElementById('step-bullets');
  const title = document.getElementById('step-title');
  if (!list || !title || !App.d) return;
  const listWidth = list.getBoundingClientRect().width;
  const titleWidth = title.getBoundingClientRect().width;
  if (listWidth < 8 || titleWidth < 8) return;
  const probe = document.createElement('ul');
  probe.className = 'step-bullets step-bullets--probe';
  probe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(probe);
  probe.style.width = listWidth + 'px';
  let maxBullets = 0;
  App.d.procs.forEach((p) => {
    probe.innerHTML = stepBulletHtml(p);
    maxBullets = Math.max(maxBullets, probe.offsetHeight);
  });
  probe.remove();
  const titleProbe = document.createElement('h2');
  titleProbe.className = 'step-title step-title--probe';
  titleProbe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(titleProbe);
  titleProbe.style.width = titleWidth + 'px';
  let maxTitle = 0;
  App.d.procs.forEach((p) => {
    titleProbe.textContent = p.title || '';
    maxTitle = Math.max(maxTitle, titleProbe.offsetHeight);
  });
  titleProbe.remove();
  const line = parseFloat(getComputedStyle(title).lineHeight) || 0;
  if (line) maxTitle = Math.max(maxTitle, Math.ceil(line * 2 + 4));
  document.documentElement.style.setProperty('--step-bullets-min', Math.ceil(maxBullets) + 'px');
  document.documentElement.style.setProperty('--step-title-min', Math.ceil(maxTitle) + 'px');
}
/* Per-step media: set process.update to a single { type: 'photo'|'video', src, alt?, poster? }
   field when a new shot is ready. If update is missing, the first video or photo in
   artifacts is used. If neither exists, a same-size placeholder is shown.
   Paint step photos (media/proof/p08-paint-booth-wide.webp and
   p08-paint-booth-wheel.webp), the foam stack (p03-foam-core-stack.webp),
   the vacuum-infusion panel (p06-vacuum-infusion.webp, Autodesk logo cropped
   off the bottom), the raw shell interior (p07-raw-shell-interior.webp), and
   the CNC mill (p04-cnc-aluminum.webp, lead on process 4) were supplied by Seth
   as real TruckHouse shop photos. They have no public source URL. Process 3
   leads with the CNC video of the number 67 (p04-etched-67.mp4); the foam
   stack is the next photo on that step. */
function stepUpdate(p) {
  if (p && p.update && p.update.src) {
    const u = p.update;
    return {
      type: u.type === 'video' ? 'video' : 'photo',
      src: u.src,
      poster: u.poster,
      alt: u.alt || u.caption || p.title,
      caption: u.caption || u.alt || p.title,
      sample: !!u.sample,
    };
  }
  const arts = (p && p.artifacts) || [];
  const video = arts.find((a) => a.type === 'video' && a.src);
  if (video) {
    return {
      type: 'video',
      src: video.src,
      poster: video.poster,
      alt: video.alt || video.caption || (p && p.title) || 'Process video',
      caption: video.caption || video.alt || (p && p.title),
      sample: !!video.sample,
    };
  }
  const photo = arts.find((a) => (a.type === 'photo' || !a.type) && a.src);
  if (photo) {
    return {
      type: 'photo',
      src: photo.src,
      alt: photo.alt || photo.caption || (p && p.title) || 'Process photo',
      caption: photo.caption || photo.alt || (p && p.title),
      sample: !!photo.sample,
    };
  }
  return null;
}
const MEDIA_PLACEHOLDER_LABEL = 'Photo or video update coming';
const MEDIA_PLACEHOLDER_ICON = '<svg class="step-media-icon" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><rect x="6" y="12" width="36" height="26" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="25" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M28 12l3.2-5h7.6L42 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M29 22l12 7-12 7v-14z" fill="currentColor"/></svg>';
function stepMediaHtml(p) {
  const u = stepUpdate(p);
  if (u && u.type === 'video' && u.src) {
    const poster = u.poster ? ` poster="${esc(M(u.poster))}"` : '';
    return `<div class="step-media-frame"><video controls preload="metadata" src="${esc(M(u.src))}"${poster} playsinline></video></div>`;
  }
  if (u && u.src) {
    return `<div class="step-media-frame"><img src="${esc(M(u.src))}" alt="${esc(u.alt)}"></div>`;
  }
  return `<div class="step-media-frame step-media-frame--placeholder" role="img" aria-label="${MEDIA_PLACEHOLDER_LABEL}">${MEDIA_PLACEHOLDER_ICON}<span class="step-media-label">${MEDIA_PLACEHOLDER_LABEL}</span></div>`;
}
function stepDone(p) { return !!(p && p.eff === 'complete'); }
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
    const locked = isLocked(p);
    const cls = ['tick', 'tick--' + statusClass(p.eff)];
    if (p.id === viewed) cls.push('tick--view');
    if (reader && p.id < reader) cls.push('tick--read');
    if (reader && p.id > reader) cls.push('tick--ahead');
    if (locked) cls.push('tick--locked');
    const label = 'Step ' + p.id + ', ' + p.title + (locked ? ', locked, coming up' : '');
    return `<button type="button" class="${cls.join(' ')}" data-jump="${p.id}" ${p.id === viewed ? 'aria-current="step"' : ''} aria-label="${esc(label)}"><span class="tick-bar"></span><span class="tick-n">${pad2(p.id)}</span>${locked ? LOCK_ICON : ''}</button>`;
  }).join('');
  const stepLabel = viewed ? 'Showing step ' + viewed + '.' : 'Steps.';
  const atStart = !viewed || viewed <= 1;
  const atEnd = viewed >= 24;
  return `<header class="topbar"><div class="topbar-row"><a class="wordmark" href="${homeUrl()}"><span class="wordmark-line">TRUCK</span><span class="wordmark-line">HOUSE</span></a><p class="build-title"><span class="build-who">Matt's build</span><span class="build-no">No. <span class="build-num">${esc(App.data.buildNumber)}</span></span></p></div><div class="tick-row"><button type="button" class="tick-arrow tick-arrow--prev${atStart ? ' is-reserved' : ''}" id="tick-prev" data-step-dir="-1" aria-label="Previous step"${atStart ? ' aria-hidden="true" tabindex="-1"' : ''}>${TICK_ARROW_PREV}</button><nav class="ticks" aria-label="${stepLabel}">${ticks}</nav><button type="button" class="tick-arrow tick-arrow--next" id="tick-next" data-step-dir="1" aria-label="Next step"${atEnd ? ' disabled aria-disabled="true"' : ''}>${TICK_ARROW_NEXT}</button></div></header>`;
}
const TICK_ARROW_PREV = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M10 3.5L5.5 8 10 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TICK_ARROW_NEXT = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function foot() {
  return `<footer class="byline"><nav class="foot"><a href="${ROOT}/#tour">Letter from the shop</a><a href="${ROOT}/#specification">Your specification</a><a href="${ROOT}/#materials">Studio</a><a href="${ROOT}/#letters">Earlier letters</a><a href="${ROOT}/email">Sample weekly email</a><a href="${homeUrl('timeline')}">The timeline</a></nav><p>Concept prepared by Seth Quest for TruckHouse. Sample build. Photos, names, the VIN, and dates are placeholders.</p></footer>`;
}

function displayState(state) {
  if (state === 'locked' || state === 'locked_in' || state === 'confirmed') return 'Confirmed';
  if (state === 'open' || state === 'scheduled') return 'Open';
  if (state === 'revised') return 'Revised';
  return state || '';
}
function nextCheckIn() {
  const list = App.data.decisions || [];
  const here = App.d.current.id;
  return list.find((x) => (x.placeBefore || 0) > here)
    || list.find((x) => (x.placeBefore || 0) === here)
    || null;
}
function renderCheckInCard() {
  const d = nextCheckIn();
  if (!d) {
    return '<p class="quiet">No upcoming check-ins. We will still contact you if a preference needs another look.</p>';
  }
  const body = d.consequence
    || "We'll confirm this with you just before or during the work, and you can still change your mind then.";
  return `<aside class="checkin-card" id="check-in"><p class="checkin-k">Check-in</p><h2 class="checkin-title">${esc(d.title)}</h2><p class="checkin-body">${esc(body)}</p></aside>`;
}
function renderHome() {
  const d = App.d;
  const first = d.byId[1];
  const poster = posterFor(1);
  const chips = CHIPS.map((chip) => {
    const st = chipState(chip);
    const label = st === 'done' ? 'Done' : st === 'current' ? 'Current' : 'Upcoming';
    return `<button type="button" class="phase phase--${st}" data-jump="${chipTarget(chip)}"><span class="phase-k">${esc(chip.label)}</span><span class="phase-s">${label}</span></button>`;
  }).join('');
  const decision = renderCheckInCard();
  const invite = tourSeen() ? '' : `<p class="tour-invite" id="tour-invite">First visit. <a href="${ROOT}/#tour">Read Sam's letter</a><button type="button" data-skip-tour>Skip</button></p>`;
  return `<section class="journey" id="journey" style="--steps:24" aria-label="Build processes, step 1 of 24">
    <div class="journey-sticky">
      <div class="hero stage-slot" data-slot="stage" tabindex="0" aria-label="Your truck. Drag to turn.">
        <img class="stage-poster" src="${esc(M(poster))}" alt="Placeholder render of the truck.">
        <span class="ph-tag">PLACEHOLDER 3D MODEL</span>
        <p class="hero-hint">Drag to turn</p>
      </div>
      <div class="step-panel" id="step-panel">
        <h2 id="step-title" class="step-title">${esc(first.title)}</h2>
        <p class="step-desc" id="step-desc">${esc(stepSummary(first))}</p>
        <ul class="step-bullets" id="step-bullets">${stepBulletHtml(first)}</ul>
        <div class="step-media" id="step-media">${stepMediaHtml(first)}</div>
      </div>
    </div>
  </section>
  <div class="below"><div class="phases">${chips}</div>${decision}${invite}</div>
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
  const here = App.d.current.id;
  for (let i = 1; i <= 24; i++) {
    const p = App.d.byId[i];
    const side = i % 2 === 1 ? 'left' : 'right';
    const now = !App.d.delivered && p.eff === 'in_progress';
    const done = stepDone(p);
    const locked = isLocked(p);
    const st = now ? 'now' : done ? 'done' : locked ? 'locked' : 'upcoming';
    const nowMark = now ? '<span class="tl-now">Now</span>' : '';
    const label = 'Process ' + i + ', ' + p.title + (now ? ', where your truck is now' : locked ? ', locked, coming up' : '');
    const lockSlot = locked ? `<span class="tl-go" aria-hidden="true">${LOCK_ICON}</span>` : '';
    rows.push(`<div class="tl-row tl-step tl-row--${side} tl-row--${st}"><div class="tl-main"><button type="button" class="tl-card" data-pop="step" data-id="${i}" aria-expanded="false" aria-label="${esc(label)}"><span class="tl-num">${pad2(i)}</span><span class="tl-rule" aria-hidden="true"></span><span class="tl-copy"><span class="tl-k">Process ${i}</span><span class="tl-name">${esc(p.title)}${nowMark}</span></span>${lockSlot}</button></div></div>`);
    if (i % 6 === 3) {
      const m = MEETUPS.find((x) => x.at === i);
      const meetLocked = i > here && !App.d.delivered;
      rows.push(`<div class="tl-row tl-meet${meetLocked ? ' tl-row--locked' : ''}"><button type="button" class="tl-meet-card" data-pop="meet" data-id="${i}" aria-expanded="false" aria-label="${esc(m.name)}"><span class="tl-ms-k">Meetup</span><span class="tl-meet-name">${esc(m.name)}</span></button></div>`);
    }
    if (i % 6 === 0) {
      const n = i / 6;
      const msLocked = i > here && !App.d.delivered;
      const msDone = i < here || App.d.delivered;
      const title = n === 1 ? 'Shell complete' : ((p && p.title) || ('Milestone ' + n));
      rows.push(`<div class="tl-row tl-ms${msLocked ? ' tl-row--locked' : ''}${msDone ? ' tl-row--done' : ''}"><button type="button" class="tl-ms-card" data-pop="ms" data-id="${n}" aria-expanded="false" aria-label="Milestone ${n}"><span class="tl-ms-k">Milestone ${n}</span><span class="tl-ms-name">${esc(title)}</span></button></div>`);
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

function gateAnimMode() {
  const q = new URLSearchParams(location.search).get('anim');
  if (q === 'fade') return 'fade';
  return 'blade';
}
function wrapGateWords(el) {
  if (!el || el.querySelector('.gate-word')) return;
  const parts = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  parts.forEach((word, i) => {
    const span = document.createElement('span');
    span.className = 'gate-word';
    span.style.setProperty('--i', String(i));
    span.textContent = word;
    el.appendChild(span);
    if (i < parts.length - 1) el.appendChild(document.createTextNode(' '));
  });
}
function syncGateViewport() {
  const gate = document.getElementById('gate');
  if (!gate) return;
  const vv = window.visualViewport;
  const small = window.matchMedia('(max-width: 900px)').matches;
  if (!vv) return;
  const offsetTop = Math.max(0, vv.offsetTop);
  const visible = Math.max(0, Math.round(vv.height));
  const keyboard = window.innerHeight - visible - offsetTop > 80;
  gate.classList.toggle('is-keyboard', !!(small && keyboard));
  if (small || keyboard) {
    gate.style.top = offsetTop + 'px';
    gate.style.height = visible + 'px';
    gate.style.bottom = 'auto';
    gate.style.justifyContent = 'flex-start';
  } else {
    gate.style.top = '';
    gate.style.height = '';
    gate.style.bottom = '';
    gate.style.justifyContent = '';
  }
  if (document.activeElement && document.activeElement.id === 'gate-pass') {
    requestAnimationFrame(liftGateField);
  }
}
function liftGateField() {
  const input = document.getElementById('gate-pass');
  const button = document.querySelector('#gate-form button[type="submit"]');
  const card = document.querySelector('.gate-card');
  if (!input || !card) return;
  const vv = window.visualViewport;
  const topLimit = (vv ? vv.offsetTop : 0) + 8;
  const bottomLimit = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 8;
  const target = button || input;
  const targetBottom = target.getBoundingClientRect().bottom;
  if (targetBottom > bottomLimit) card.scrollTop += targetBottom - bottomLimit;
  const inputTop = input.getBoundingClientRect().top;
  if (inputTop < topLimit) card.scrollTop -= topLimit - inputTop;
  const again = input.getBoundingClientRect();
  if (again.top < topLimit || again.bottom > bottomLimit) {
    input.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
}
function onGateScrollGuard(e) {
  if (!document.body.classList.contains('is-gated')) return;
  const card = e.target && e.target.closest && e.target.closest('.gate-card');
  if (card && card.scrollHeight > card.clientHeight + 1) return;
  e.preventDefault();
}
function lockPageScroll() {
  if (App.scrollLocked) return;
  App.scrollLocked = true;
  App.gateScrollY = window.scrollY || document.documentElement.scrollTop || 0;
  document.documentElement.classList.add('is-gated');
  document.body.classList.add('is-gated');
  document.body.style.top = '-' + App.gateScrollY + 'px';
  if (!App.gateScrollGuardBound) {
    App.gateScrollGuardBound = true;
    document.addEventListener('touchmove', onGateScrollGuard, { passive: false });
    document.addEventListener('wheel', onGateScrollGuard, { passive: false });
  }
}
function pinScrollTop() {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
}
function settleScrollTop() {
  pinScrollTop();
  requestAnimationFrame(() => {
    pinScrollTop();
    requestAnimationFrame(pinScrollTop);
  });
  if (window.visualViewport) {
    const again = () => pinScrollTop();
    window.visualViewport.addEventListener('resize', again, { once: true });
    window.visualViewport.addEventListener('scroll', again, { once: true });
  }
  setTimeout(pinScrollTop, 60);
  setTimeout(pinScrollTop, 350);
}
function unlockPageScroll() {
  if (!App.scrollLocked) {
    document.documentElement.classList.remove('is-gated');
    document.body.classList.remove('is-gated');
    document.body.style.top = '';
    return;
  }
  const y = App.gateScrollY || 0;
  App.scrollLocked = false;
  App.gateScrollY = 0;
  document.documentElement.classList.remove('is-gated');
  document.body.classList.remove('is-gated');
  document.body.style.top = '';
  window.scrollTo(0, y);
}
function prepareGateAnim() {
  const gate = document.getElementById('gate');
  if (!gate) return;
  const mode = REDUCED.matches ? 'none' : gateAnimMode();
  gate.dataset.anim = mode;
  wrapGateWords(document.getElementById('gate-hello'));
  syncGateViewport();
  if (mode === 'none') {
    gate.classList.add('is-animated');
    return;
  }
  gate.classList.remove('is-animated');
  requestAnimationFrame(() => {
    requestAnimationFrame(() => gate.classList.add('is-animated'));
  });
}
function renderGate() {
  return `<div class="gate" id="gate" role="dialog" aria-modal="true" aria-labelledby="gate-hello"><div class="gate-card"><p class="wordmark">TRUCKHOUSE</p><h1 class="gate-hello" id="gate-hello">Welcome back, Matt</h1><p class="gate-sub">Build No. <span class="build-num">${esc(App.data.buildNumber)}</span></p><p class="gate-status">currently on step <span class="gate-step">1</span> in the process</p><form id="gate-form"><p class="gate-cta" id="gate-cta">view your build</p><label class="gate-label" for="gate-pass">Password</label><input id="gate-pass" type="password" name="password" autocomplete="off" aria-describedby="gate-cta gate-error"><button type="submit">Enter</button><p class="gate-error" id="gate-error" role="alert" hidden>Incorrect password</p></form></div></div>`;
}

function processMediaBlocks(p) {
  const arts = p.artifacts || [];
  const ph = PROCESS_PLACEHOLDERS[p.id] || {
    video: 'Shop footage of process ' + pad2(p.id) + ', ' + p.title + '.',
    photos: ['A photo from this station.', 'A second photo from this station.'],
  };
  const realVideo = arts.find((a) => a.type === 'video' && a.src);
  let videoHtml;
  if (realVideo) {
    const poster = realVideo.poster ? ` poster="${esc(M(realVideo.poster))}"` : '';
    const cap = realVideo.caption || realVideo.label || 'Process video.';
    const sample = realVideo.sample ? '<span class="ph-tag">Sample video</span>' : '';
    videoHtml = `<figure class="pop-video">${sample}<video controls preload="metadata" src="${esc(M(realVideo.src))}"${poster}></video><figcaption class="note">${esc(cap)}</figcaption></figure>`;
  } else {
    const raw = (VIDEO_SLOTS[p.id] && VIDEO_SLOTS[p.id].label) || ph.video;
    const label = /^video/i.test(raw) ? raw : ('Video: ' + raw);
    videoHtml = `<div class="video-slot pop-video-slot" role="img" aria-label="${esc(label)}"><span class="ph-tag">PLACEHOLDER</span><span class="video-slot-play" aria-hidden="true"></span><span class="video-slot-label">${esc(label)}</span></div><p class="note">${esc(ph.video)}</p>`;
  }
  const photoItems = arts.filter((a) => a.type === 'photo' && a.src).map((a) => ({
    real: true,
    sample: !!a.sample,
    src: a.src,
    alt: a.alt || a.caption || p.title,
    caption: a.caption || a.alt || p.title,
  }));
  const used = new Set(photoItems.map((item) => item.caption.toLowerCase()));
  const minPhotos = p.id >= 1 && p.id <= 8 ? 2 : 2;
  const allowPlaceholders = !(p.id >= 1 && p.id <= 8 && photoItems.length >= 2);
  if (allowPlaceholders) {
    (ph.photos || []).forEach((cap) => {
      if (photoItems.length >= minPhotos) return;
      if (used.has(cap.toLowerCase())) return;
      used.add(cap.toLowerCase());
      photoItems.push({ real: false, caption: cap, alt: 'Placeholder. ' + cap });
    });
    while (photoItems.length < minPhotos) {
      photoItems.push({ real: false, caption: 'A photo from process ' + pad2(p.id) + '.', alt: 'Placeholder photo' });
    }
  }
  const photoItemHtml = (item) => {
    if (item.real) {
      const tag = item.sample ? '<span class="ph-tag">Sample photo</span>' : '';
      return `<figure class="pop-photo">${tag}<img src="${esc(M(item.src))}" alt="${esc(item.alt)}"><figcaption class="note">${esc(item.caption)}</figcaption></figure>`;
    }
    return `<figure class="pop-photo pop-photo--placeholder"><div class="pop-photo-slot" role="img" aria-label="${esc(item.alt)}"><span class="ph-tag">PLACEHOLDER</span><span class="pop-photo-label">${esc(item.caption)}</span></div><figcaption class="note">${esc(item.caption)}</figcaption></figure>`;
  };
  const photoHtml = photoItems.map(photoItemHtml).join('');
  return { videoHtml, photoHtml, photoItems, photoItemHtml };
}
function popShell(inner, extraClass) {
  return `<button type="button" class="tl-backdrop" data-pop-close aria-label="Close"></button><div class="tl-pop${extraClass ? ' ' + extraClass : ''}" role="dialog" aria-modal="true" aria-labelledby="pop-title"><button type="button" class="pop-close" data-pop-close aria-label="Close"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><div class="tl-pop-body">${inner}</div></div>`;
}
function closePop(opts) {
  opts = opts || {};
  const wasOpen = !!App.pop;
  App.pop = null;
  const host = document.getElementById('tl-overlay');
  if (host) { host.hidden = true; host.innerHTML = ''; }
  document.querySelectorAll('[data-pop][aria-expanded="true"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  document.body.classList.remove('is-pop-open');
  document.documentElement.classList.remove('is-pop-open');
  if (App.popFocus && typeof App.popFocus.focus === 'function') {
    try { App.popFocus.focus(); } catch (err) { /* button may be gone */ }
  }
  App.popFocus = null;
  if (wasOpen && App.popPushed && !opts.fromHistory && !opts.keepHistory) {
    App.popClosing = true;
    App.popPushed = false;
    history.back();
  }
}
function bindPopKeys() {
  if (document.documentElement.dataset.popKeys) return;
  document.documentElement.dataset.popKeys = '1';
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !App.pop) return;
    e.preventDefault();
    closePop();
  });
}
function openPop(kind, id) {
  const host = document.getElementById('tl-overlay');
  if (!host) return;
  let html = '';
  if (kind === 'step') {
    const p = App.d.byId[Number(id)];
    if (!p) return;
    const text = p.description || p.craftNote || p.title;
    const media = processMediaBlocks(p);
    const lead = stepUpdate(p);
    const leadSrc = lead && lead.src ? M(lead.src) : '';
    const extraPhotos = (media.photoItems || []).filter((item) => {
      if (!item.real || !item.src) return false;
      return M(item.src) !== leadSrc;
    });
    const photosSection = extraPhotos.length
      ? `<section class="pop-photos" aria-label="More photos"><h3 class="pop-photos-k">More photos</h3><div class="pop-photo-row">${extraPhotos.map((item) => media.photoItemHtml(item)).join('')}</div></section>`
      : '';
    html = popShell(`<p class="kicker">Process ${pad2(p.id)}</p><h2 id="pop-title">${esc(p.title)}</h2><p class="pop-status">${esc(statusWord(p.eff))}</p><p class="craft">${esc(text)}</p><section class="pop-media" aria-label="Photo or video update">${stepMediaHtml(p)}</section>${photosSection}`, 'tl-pop--step');
  } else if (kind === 'ms') {
    const n = Number(id);
    const p = App.d.byId[n * 6];
    const text = (p && (p.description || p.craftNote)) || '';
    const shot = p ? milestoneShot(p) : '';
    const fig = shot
      ? `<figure class="ms-figure"><img src="${esc(M(shot))}" alt="Placeholder image for milestone ${n}."><span class="ph-tag">PLACEHOLDER</span></figure>`
      : `<div class="ms-figure" role="img" aria-label="Placeholder image"><span>PLACEHOLDER</span></div>`;
    const title = n === 1 ? 'Shell complete' : (p ? p.title : 'Milestone ' + n);
    // Shell-complete photo supplied by Seth (no public URL): the raw carbon interior.
    const shellFig = '<section class="pop-media" aria-label="Photo or video update"><div class="step-media-frame"><img src="' + esc(M('media/proof/p07-raw-shell-interior.webp')) + '" alt="Unpainted carbon fiber interior of a TruckHouse camper shell in the shop"></div></section>';
    const milestoneFig = n === 1 ? shellFig : fig;
    html = popShell(`${milestoneFig}<p class="kicker">Milestone ${n}</p><h2 id="pop-title">${esc(title)}</h2><p class="pop-status">${p ? esc(statusWord(p.eff)) : ''}</p><p class="craft">${esc(text)}</p>`, 'tl-pop--milestone');
  } else if (kind === 'meet') {
    const m = MEETUPS.find((x) => String(x.at) === String(id));
    if (!m) return;
    html = popShell(`<p class="kicker">Meetup</p><h2 id="pop-title">${esc(m.name)}</h2><p class="craft">${esc(m.text)}</p><section class="pop-media" aria-label="Photo or video update"><div class="step-media-frame"><img src="${esc(M(MEETUP_PHOTO.src))}" alt="${esc(MEETUP_PHOTO.alt)}"></div></section>`);
  }
  if (!html) return;
  bindPopKeys();
  host.hidden = false;
  host.innerHTML = html;
  App.pop = { kind, id: String(id) };
  const btn = document.querySelector(`[data-pop="${kind}"][data-id="${id}"]`);
  if (btn) btn.setAttribute('aria-expanded', 'true');
  App.popFocus = btn;
  if (host.parentElement !== document.body) document.body.appendChild(host);
  document.documentElement.classList.add('is-pop-open');
  document.body.classList.add('is-pop-open');
  document.documentElement.scrollLeft = 0;
  document.body.scrollLeft = 0;
  const closeBtn = host.querySelector('.pop-close');
  if (closeBtn) closeBtn.focus();
  if (!App.popPushed) {
    App.popPushed = true;
    history.pushState({ ...(history.state || {}), thPop: kind, thPopId: String(id) }, '', location.href);
  }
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
      const value = r.state === 'open' ? 'Open' : (r.choice || displayState(r.state));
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
  return `<article class="room"><p><a class="back" href="${homeUrl()}">Back to home</a></p><h1>Your specification</h1><p class="note">Ordered choices for Build No. <span class="build-num">${esc(App.data.buildNumber)}</span>. <span class="mono">${esc(vin.value)}</span> ${esc(vin.label)}.</p>${openNote}${blocks}<p class="note">Horsepower and torque stay blank until TruckHouse confirms the model year. Preview only. You choose your preferences at kickoff, and we confirm them with you before each relevant step. You can still change your mind then.</p></article>`;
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
  stage.setBuild(welcome ? 1 : step, {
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
  const title = document.getElementById('step-title');
  const desc = document.getElementById('step-desc');
  const bullets = document.getElementById('step-bullets');
  const media = document.getElementById('step-media');
  if (title) title.textContent = proc.title;
  if (desc) desc.textContent = stepSummary(proc);
  if (bullets) bullets.innerHTML = stepBulletHtml(proc);
  if (media) media.innerHTML = stepMediaHtml(proc);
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
    const navLeft = nav.getBoundingClientRect().left;
    const tickLeft = current.getBoundingClientRect().left;
    nav.scrollLeft += tickLeft - navLeft - nav.clientWidth / 2 + current.clientWidth / 2;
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
  const prev = document.getElementById('tick-prev');
  const next = document.getElementById('tick-next');
  const atStart = step <= 1;
  const atEnd = step >= 24;
  if (prev) {
    prev.classList.toggle('is-reserved', atStart);
    if (atStart) {
      prev.setAttribute('aria-hidden', 'true');
      prev.tabIndex = -1;
    } else {
      prev.removeAttribute('aria-hidden');
      prev.tabIndex = 0;
    }
  }
  if (next) {
    next.disabled = atEnd;
    if (atEnd) next.setAttribute('aria-disabled', 'true');
    else next.removeAttribute('aria-disabled');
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
  const journey = document.getElementById('journey');
  const headerH = header ? header.offsetHeight : 0;
  const pastDetail = !!(journey && journey.getBoundingClientRect().bottom < headerH + 16);
  const intoTimeline = !!(tl && tl.getBoundingClientRect().top < window.innerHeight * 0.72);
  document.body.classList.toggle('nav-hidden', pastDetail || intoTimeline);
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
  const navLeft = nav.getBoundingClientRect().left;
  const tickLeft = here.getBoundingClientRect().left;
  nav.scrollLeft += tickLeft - navLeft - nav.clientWidth / 2 + here.clientWidth / 2;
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
  if (route.name !== 'locked' && !App.gateOpen) lockPageScroll();
  else unlockPageScroll();
  if (route.name !== 'locked') document.title = "Matt's build, No. " + App.data.buildNumber;
  if (route.focus) {
    const el = document.getElementById(route.focus);
    if (el) el.scrollIntoView({ block: 'start' });
  } else {
    window.scrollTo(0, 0);
  }
  centerHere();
  syncChrome();
  bindTimeline();
  requestAnimationFrame(measureBulletSlot);
  const pass = document.getElementById('gate-pass');
  if (pass && window.matchMedia('(pointer: fine) and (hover: hover)').matches) pass.focus();
  prepareGateAnim();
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
    else { closePop({ keepHistory: true }); openPop(kind, id); }
    return;
  }
  const stepBtn = e.target.closest('[data-step-dir]');
  if (stepBtn && !stepBtn.disabled && !stepBtn.classList.contains('is-reserved')) {
    const dir = Number(stepBtn.dataset.stepDir) || 0;
    if (parseRoute().name !== 'home') {
      const next = Math.max(1, Math.min(24, (App.viewStep || 1) + dir));
      history.pushState(null, '', ROOT + '/#step-' + next);
      render();
      requestAnimationFrame(() => jumpToStep(next));
    } else goStep(dir);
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
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (err) { /* ignore */ }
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
  document.addEventListener('focusin', (e) => {
    if (!e.target || e.target.id !== 'gate-pass') return;
    syncGateViewport();
    requestAnimationFrame(() => {
      syncGateViewport();
      liftGateField();
    });
  });
  window.addEventListener('popstate', () => {
    if (App.popClosing) { App.popClosing = false; return; }
    if (App.pop) { closePop({ fromHistory: true }); App.popPushed = false; return; }
    render();
  });
  window.addEventListener('scroll', onJourneyScroll, { passive: true });
  window.addEventListener('resize', () => { syncChrome(); syncGateViewport(); measureBulletSlot(); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncGateViewport);
    window.visualViewport.addEventListener('scroll', syncGateViewport);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { syncChrome(); measureBulletSlot(); });
  render();
}

function onGateSubmit(e) {
  if (!e.target || e.target.id !== 'gate-form') return;
  e.preventDefault();
  const input = document.getElementById('gate-pass');
  const err = document.getElementById('gate-error');
  const val = (input && input.value ? input.value : '').trim();
  if (val.toUpperCase() === 'TRUCKHOUSE') {
    if (input) input.blur();
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (err) { /* ignore */ }
    App.gateOpen = true;
    App.spinYaw = 0;
    App.dragYaw = 0;
    App.lastInput = performance.now();
    App.gateScrollY = 0;
    unlockPageScroll();
    const gate = document.getElementById('gate');
    if (gate) gate.remove();
    settleScrollTop();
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
