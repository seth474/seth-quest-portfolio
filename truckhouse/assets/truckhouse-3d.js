// TruckHouse build page: 3D stage (three.js, self-hosted).
// Loads the placeholder GLB, upgrades its materials by name, and exposes one stage
// that can move between page slots (scroll story, studio, check-in preview).
// Prepared by Seth Quest. PLACEHOLDER 3D MODEL until TruckHouse supplies a real one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ textures
function canvasTex(w, h, draw, { repeat = 1, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 2x2 twill carbon weave. tile = 8 tows.
export function drawWeave(g, w, h, { tows = 8, base = '#111114', hi = '#45454c', mid = '#1f1f23' } = {}) {
  const s = w / tows;
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < tows; i++) {
    for (let j = 0; j < tows; j++) {
      const warpUp = ((i + j) % 4) < 2;
      const x = i * s, y = j * s;
      const grad = warpUp ? g.createLinearGradient(x, 0, x + s, 0) : g.createLinearGradient(0, y, 0, y + s);
      grad.addColorStop(0, base); grad.addColorStop(0.18, mid); grad.addColorStop(0.5, hi);
      grad.addColorStop(0.82, mid); grad.addColorStop(1, base);
      g.fillStyle = grad;
      g.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
      // fibre lines along the tow
      g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
      for (let k = 1; k < 6; k++) {
        g.beginPath();
        if (warpUp) { g.moveTo(x + k * s / 6, y + 1); g.lineTo(x + k * s / 6, y + s - 1); }
        else { g.moveTo(x + 1, y + k * s / 6); g.lineTo(x + s - 1, y + k * s / 6); }
        g.stroke();
      }
    }
  }
}
export function drawAsh(g, w, h, { base = '#a5825d', dark = '#7a5c3e', light = '#c4a37c', seed = 7 } = {}) {
  let r = seed; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const y0 = rnd() * h, amp = 2 + rnd() * 10, freq = 0.002 + rnd() * 0.01, ph = rnd() * 6.28;
    g.strokeStyle = rnd() < 0.55 ? dark : light;
    g.globalAlpha = 0.05 + rnd() * 0.18; g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const y = y0 + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 3.1 + ph) * amp * 0.25;
      x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}
function drawWoven(g, w, h) {
  g.fillStyle = '#4f4740'; g.fillRect(0, 0, w, h);
  const s = w / 32;
  for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) {
    const up = (i + j) % 2 === 0;
    g.fillStyle = up ? '#5d544b' : '#463f38';
    g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
  }
}
function drawFloorGlow(g, w, h) {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(244,242,238,0.20)');
  grd.addColorStop(0.45, 'rgba(244,242,238,0.07)');
  grd.addColorStop(1, 'rgba(244,242,238,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}
function drawSolar(g, w, h) {
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h);
  const cols = 6, rows = 10; const cw = w / cols, ch = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const grd = g.createLinearGradient(i * cw, j * ch, (i + 1) * cw, (j + 1) * ch);
    grd.addColorStop(0, '#16233a'); grd.addColorStop(1, '#0c1526');
    g.fillStyle = grd; g.fillRect(i * cw + 2, j * ch + 2, cw - 4, ch - 4);
  }
}
function badgeTexture(text) {
  return canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#1b1b1e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9d7d2';
    g.font = '600 56px "Mona Sans Variable", system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 2);
  });
}

// ------------------------------------------------------------------ environment
// A dark studio with softboxes: long strip highlights on paint and glass.
function studioEnvironment() {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x050506);
  const box = (w, h, color, intensity, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); if (rot) m.rotation.set(...rot); env.add(m); return m;
  };
  box(18, 6, 0xfff6ea, 3.2, [0, 9, 0], [Math.PI / 2, 0, 0]);          // overhead softbox
  box(14, 1.2, 0xffffff, 4.0, [0, 4.5, 9], [0, Math.PI, 0]);          // front strip
  box(14, 1.0, 0xffffff, 2.6, [0, 2.0, -9], [0, 0, 0]);               // back strip
  box(1.2, 6, 0xffe9d2, 2.4, [10, 3.5, 2], [0, -Math.PI / 2, 0]);     // warm side strip
  box(1.2, 6, 0xdfe8ff, 2.0, [-10, 3.5, -2], [0, Math.PI / 2, 0]);    // cool side strip
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x0c0c0e }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; env.add(floor);
  // soft horizon band so glass and paint carry a gradient instead of flat black
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d'); const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#050506'); grd.addColorStop(0.42, '#1d1d21'); grd.addColorStop(0.5, '#3a3a40'); grd.addColorStop(0.56, '#1a1a1d'); grd.addColorStop(1, '#070708');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 14, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide }));
  wall.position.y = 3; env.add(wall);
  return env;
}

// ------------------------------------------------------------------ shaders
function ghostMaterial(color, rim = 0.85, base = 0.05) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 }, uRim: { value: rim }, uBase: { value: base } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uRim; uniform float uBase; varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4); float a = (uBase + f*uRim) * uOpacity; gl_FragColor = vec4(uColor*(0.45+0.8*f), a); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

// ------------------------------------------------------------------ materials
function makeMaterials() {
  const weave = canvasTex(512, 512, (g, w, h) => drawWeave(g, w, h), { repeat: 21 });
  const weaveDry = canvasTex(512, 512, (g, w, h) => drawWeave(g, w, h, { base: '#26262a', hi: '#77777f', mid: '#3c3c42' }), { repeat: 21 });
  const ash = canvasTex(1024, 512, (g, w, h) => drawAsh(g, w, h), { repeat: 1.4 });
  const woven = canvasTex(256, 256, drawWoven, { repeat: 9 });
  const solar = canvasTex(256, 384, drawSolar, { repeat: 1 });
  const P = (o) => new THREE.MeshPhysicalMaterial(o);
  const S = (o) => new THREE.MeshStandardMaterial(o);
  const mats = {
    Paint: P({ color: 0x8d8b88, roughness: 0.34, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    ShellSkin: P({ color: 0xffffff, map: weave, roughness: 0.3, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.1 }),
    Carbon: P({ color: 0xffffff, map: weave, roughness: 0.3, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 }),
    Glass: P({ color: 0x06070a, roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }),
    HouseGlass: P({ color: 0x07080b, roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, emissive: 0xfff0dc, emissiveIntensity: 0 }),
    Trim: S({ color: 0x1a1a1c, roughness: 0.8 }),
    Tire: S({ color: 0x141414, roughness: 0.95 }),
    Rim: P({ color: 0x24252a, roughness: 0.35, metalness: 0.8, clearcoat: 0.5 }),
    Chassis: S({ color: 0x0f0f11, roughness: 0.6, metalness: 0.4 }),
    Steel: S({ color: 0x313137, roughness: 0.45, metalness: 0.85 }),
    Stainless: S({ color: 0xd6d6d6, roughness: 0.2, metalness: 1 }),
    Aluminum: S({ color: 0xa2a2a6, roughness: 0.3, metalness: 1 }),
    Isolator: S({ color: 0x3b352f, roughness: 0.6 }),
    Grille: S({ color: 0x0b0b0c, roughness: 0.45, metalness: 0.3 }),
    HeadLight: S({ color: 0xf4f2ee, roughness: 0.1, emissive: 0xf4f2ee, emissiveIntensity: 0.5 }),
    TailLight: S({ color: 0x3a0909, roughness: 0.2, emissive: 0x7a1010, emissiveIntensity: 0.3 }),
    Marker: S({ color: 0x5a3e06, roughness: 0.25, emissive: 0x9a6a06, emissiveIntensity: 0.25 }),
    SystemsGlow: S({ color: 0xffcf01, roughness: 0.4, emissive: 0xffcf01, emissiveIntensity: 0.6 }),
    SystemsBody: S({ color: 0x2b2b30, roughness: 0.5, metalness: 0.4 }),
    WaterLine: S({ color: 0xe9e4da, roughness: 0.4, emissive: 0xe9e4da, emissiveIntensity: 0.35 }),
    Ash: S({ color: 0xffffff, map: ash, roughness: 0.55 }),
    Cabinet: S({ color: 0xd9d3c7, roughness: 0.5 }),
    Cushion: S({ color: 0xb49f82, roughness: 0.9 }),
    Mattress: S({ color: 0xebe6dc, roughness: 0.92 }),
    Countertop: P({ color: 0xd6cfc2, roughness: 0.3, clearcoat: 0.3 }),
    Floor: S({ color: 0xffffff, map: woven, roughness: 0.9 }),
    BlackGlass: P({ color: 0x040405, roughness: 0.08, metalness: 0.3, clearcoat: 1 }),
    Screen: S({ color: 0x0b0d10, roughness: 0.2, emissive: 0xa9bfd3, emissiveIntensity: 0.35 }),
    Solar: P({ color: 0xffffff, map: solar, roughness: 0.2, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.04 }),
    LED: S({ color: 0xfff1d6, emissive: 0xffe2a8, emissiveIntensity: 0.8 }),
    FoamCore: S({ color: 0xe7dfc8, roughness: 0.92 }),
    Badge: S({ color: 0xffffff, roughness: 0.35, metalness: 0.6 }),
    SmokedDome: P({ color: 0x15161a, roughness: 0.12, metalness: 0.1, clearcoat: 1 }),
    Rubber: S({ color: 0x0b0b0b, roughness: 0.95 }),
  };
  for (const [k, m] of Object.entries(mats)) m.name = k;
  return { mats, tex: { weave, weaveDry, ash, woven, solar } };
}

// Shell finishes for the build story and the Today view.
const FINISH = {
  foam: { map: null, color: 0xe7dfc8, roughness: 0.92, metalness: 0, clearcoat: 0 },
  dry: { map: 'weaveDry', color: 0xffffff, roughness: 0.85, metalness: 0, clearcoat: 0 },
  infused: { map: 'weave', color: 0xffffff, roughness: 0.35, metalness: 0.1, clearcoat: 0.7 },
  carbon: { map: 'weave', color: 0xffffff, roughness: 0.28, metalness: 0.12, clearcoat: 1 },
  paint: { map: null, color: null, roughness: 0.34, metalness: 0, clearcoat: 1 },
};

const LAYERS = ['all', 'shell', 'structure', 'systems', 'interior'];

export class TruckStage {
  constructor({ pixelRatioCap = 1.75, preserveDrawingBuffer = false, shadows = false } = {}) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'th-stage-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(studioEnvironment(), 0.035).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 1.0;

    this.camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.1, 200);
    this.target = new THREE.Vector3(0, 1.45, 0);

    // lights
    this.key = new THREE.DirectionalLight(0xfff4e6, 1.25);
    this.key.position.set(6, 9, 7);
    this.key.castShadow = shadows;
    this.key.shadow.mapSize.set(2048, 2048);
    const sc = this.key.shadow.camera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 1; sc.far = 30;
    this.key.shadow.bias = -0.0004; this.key.shadow.normalBias = 0.02; this.key.shadow.radius = 5;
    this.rim = new THREE.DirectionalLight(0xdfe6ff, 1.1); this.rim.position.set(-8, 5, -6);
    this.fill = new THREE.HemisphereLight(0xf4f2ee, 0x1a1a1d, 0.18);
    this.scene.add(this.key, this.key.target, this.rim, this.fill);

    // floor
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.45 }));
    this.floor.visible = shadows;
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, drawFloorGlow), transparent: true, depthWrite: false }));
    this.glow.rotation.x = -Math.PI / 2; this.glow.position.y = 0.002;
    this.scene.add(this.floor, this.glow);

    this.pivot = new THREE.Group(); this.scene.add(this.pivot);

    this.view = { yaw: -35 * D2R, elev: 10 * D2R, dist: 15.5, fov: 26, targetY: 1.45, offsetX: 0, span: 4.5 };
    this.state = {
      cab: 'crew', engine: 'diesel', paint: null, options: {},
      builtUpTo: 24, unbuilt: 'ghost', layer: 'all', finish: 'paint',
      xray: 0, systemsGlow: 0.25, interior: 1, accessories: 1, lightsOn: 0, wire: 0, shellDrop: 0,
      truckGhost: 0,
    };
    this.dirty = true; this.animating = new Set();
    this.slot = null; this.size = { w: 1, h: 1 };
    this.hotspotEls = []; this.onHotspots = null;
    this._raf = null; this._last = performance.now();
    this.autoRotate = false; this.autoRotateSpeed = 6 * D2R;
    this._tweens = [];
    this._ro = new ResizeObserver(() => this._resize());
  }

  async load(url, onProgress) {
    const { mats, tex } = makeMaterials();
    this.mats = mats; this.tex = tex;
    const gltf = await new GLTFLoader().loadAsync(url, onProgress);
    this.model = gltf.scene;
    this.model.position.x = -0.05;
    this.pivot.add(this.model);
    this.ghost = {
      unbuilt: ghostMaterial(0xa7a5aa, 0.55, 0.03),
      context: ghostMaterial(0xa7a5aa, 0.35, 0.015),
      xray: ghostMaterial(0xf4f2ee, 0.62, 0.03),
    };
    this.wireMat = new THREE.LineBasicMaterial({ color: 0xf4f2ee, transparent: true, opacity: 0, depthWrite: false });
    this.meshes = []; this.hotspots = {}; this.nodes = {};
    const catMats = new Map();
    const matFor = (name, cat) => {
      const key = name + '|' + cat;
      if (!catMats.has(key)) {
        const base = this.mats[name] || this.mats.Trim;
        const m = (name === 'ShellSkin' || name === 'Paint') ? base : base.clone();
        catMats.set(key, m);
      }
      return catMats.get(key);
    };
    this.model.traverse((o) => {
      if (o.name) this.nodes[o.name] = o;
      if (o.userData && o.userData.hotspot) this.hotspots[o.userData.hotspot] = o;
      if (!o.isMesh) return;
      const t = o.userData || {};
      const cat = t.layer || 'truck';
      const name = (o.material && o.material.name) || 'Trim';
      o.userData.cat = cat;
      o.userData.matName = name;
      o.material = matFor(name, cat);
      o.userData.solid = o.material;
      o.castShadow = !['interior', 'systems'].includes(cat) && name !== 'HouseGlass' && name !== 'Glass';
      o.receiveShadow = true;
      this.meshes.push(o);
    });
    this.catMats = catMats;
    // x-ray overlay and blueprint lines for the shell
    this.overlays = []; this.wires = [];
    for (const m of this.meshes) {
      if (m.userData.cat !== 'shell') continue;
      const ov = new THREE.Mesh(m.geometry, this.ghost.xray);
      ov.visible = false; ov.renderOrder = 5; ov.userData.overlayOf = m;
      m.add(ov); this.overlays.push(ov);
      if (m.userData.shellSkin || m.name === 'HiPR_Foil') {
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), this.wireMat);
        e.visible = false; e.renderOrder = 6; m.add(e); this.wires.push(e);
      }
    }
    this.badgeTex = { diesel: badgeTexture('6.7 L DIESEL'), gas: badgeTexture('6.4 L GAS') };
    this.house = this.nodes.House; this.rear = this.nodes.RearAssembly;
    this.regularShift = (this.rear && this.rear.userData.regularShift) || 0.735;
    this._rearX = 0;
    this._indexPackage();
    this._buildFactory();
    this.applyState();
    this.buildShadows();
    return this;
  }

  // ---------------------------------------------------------------- contact shadow
  // Soft studio shadow: the model is rendered from below with darkness by height,
  // blurred on the CPU once, and the result rides on a plane that turns with the truck.
  _captureShadow(houseVisible) {
    const size = 256, half = 5;
    const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType });
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.0, 3.6);
    cam.position.set(0, -0.001, 0); cam.up.set(0, 0, 1); cam.lookAt(0, 1, 0);
    const mat = new THREE.ShaderMaterial({
      vertexShader: 'varying float vH; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vH = w.y; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'varying float vH; void main(){ float a = clamp(1.0 - vH/2.2, 0.0, 1.0); gl_FragColor = vec4(a, a, a, 1.0); }',
      side: THREE.DoubleSide,
    });
    const prevYaw = this.pivot.rotation.y; this.pivot.rotation.y = 0;
    const hidden = [this.floor, this.glow, this.shadowPlane].filter(Boolean);
    hidden.forEach((o) => { o.userData._v = o.visible; o.visible = false; });
    const houseV = this.house ? this.house.visible : true;
    if (this.house) this.house.visible = houseVisible;
    const prevBg = this.scene.background; this.scene.background = null;
    this.scene.overrideMaterial = mat;
    const prevClear = this.renderer.getClearAlpha();
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.setRenderTarget(rt); this.renderer.clear(); this.renderer.render(this.scene, cam);
    const buf = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, buf);
    this.renderer.setRenderTarget(null); this.renderer.setClearColor(0x000000, prevClear);
    this.scene.overrideMaterial = null; this.scene.background = prevBg;
    if (this.house) this.house.visible = houseV;
    hidden.forEach((o) => { o.visible = o.userData._v; });
    this.pivot.rotation.y = prevYaw;
    rt.dispose(); mat.dispose();
    const a = new Float32Array(size * size);
    for (let i = 0; i < size * size; i++) a[i] = buf[i * 4] / 255;
    const blur = (src, r) => {
      const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
      for (let pass = 0; pass < 2; pass++) {
        const from = pass === 0 ? src : out;
        for (let y = 0; y < size; y++) { let acc = 0; for (let x = -r; x <= r; x++) acc += from[y * size + Math.min(size - 1, Math.max(0, x))];
          for (let x = 0; x < size; x++) { tmp[y * size + x] = acc / (2 * r + 1); const xa = Math.min(size - 1, x + r + 1), xr = Math.max(0, x - r); acc += from[y * size + xa] - from[y * size + xr]; } }
        for (let x = 0; x < size; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += tmp[Math.min(size - 1, Math.max(0, y)) * size + x];
          for (let y = 0; y < size; y++) { out[y * size + x] = acc / (2 * r + 1); const ya = Math.min(size - 1, y + r + 1), yr = Math.max(0, y - r); acc += tmp[ya * size + x] - tmp[yr * size + x]; } }
      }
      return out;
    };
    const near = blur(a, 3), far = blur(a, 12);
    const px = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const v = Math.min(1, near[i] * near[i] * 0.85 + far[i] * 0.55);
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = 0; px[i * 4 + 3] = Math.round(v * 255);
    }
    const tex = new THREE.DataTexture(px, size, size, THREE.RGBAFormat);
    tex.needsUpdate = true; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
    return tex;
  }
  buildShadows() {
    if (!this.model) return;
    if (!this.shadowPlane) {
      this.shadowMat = new THREE.ShaderMaterial({
        uniforms: { tA: { value: null }, tB: { value: null }, uMix: { value: 1 }, uOpacity: { value: 0.92 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; uniform float uOpacity; varying vec2 vUv; void main(){ float a = mix(texture2D(tA, vUv).a, texture2D(tB, vUv).a, uMix); gl_FragColor = vec4(0.0, 0.0, 0.0, a*uOpacity); }',
        transparent: true, depthWrite: false,
      });
      this.shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), this.shadowMat);
      this.shadowPlane.rotation.x = -Math.PI / 2; this.shadowPlane.position.y = 0.004; this.shadowPlane.renderOrder = -1;
      this.pivot.add(this.shadowPlane);
    }
    const old = [this.shadowMat.uniforms.tA.value, this.shadowMat.uniforms.tB.value];
    this.shadowMat.uniforms.tA.value = this._captureShadow(false);
    this.shadowMat.uniforms.tB.value = this._captureShadow(true);
    old.forEach((t) => t && t.dispose());
    this.requestRender();
  }

  // ---------------------------------------------------------------- slots
  attach(slotEl) {
    if (this.slot === slotEl) return;
    if (this.slot) this._ro.unobserve(this.slot);
    this.slot = slotEl;
    slotEl.appendChild(this.canvas);
    this._ro.observe(slotEl);
    this._resize();
    this.requestRender();
  }
  _resize() {
    if (!this.slot) return;
    const r = this.slot.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = '100%'; this.canvas.style.height = '100%';
    this.requestRender();
  }
  setSize(w, h, pixelRatio = 1) {
    this.renderer.setPixelRatio(pixelRatio);
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.requestRender();
  }

  // ---------------------------------------------------------------- state
  setState(patch, { animateCab = false } = {}) {
    const prevCab = this.state.cab;
    this.state = { ...this.state, ...patch, options: { ...this.state.options, ...(patch.options || {}) } };
    if (animateCab && patch.cab && patch.cab !== prevCab) this._tweenCab();
    this.applyState();
  }
  _tweenCab() {
    const from = this._rearX, to = this.state.cab === 'regular' ? this.regularShift : 0;
    const t0 = performance.now(), dur = 650;
    this._tweens.push((now) => {
      const t = clamp((now - t0) / dur); this._rearX = lerp(from, to, 1 - Math.pow(1 - t, 3));
      if (this.rear) this.rear.position.x = this._rearX;
      if (t >= 1) this.buildShadows();
      return t < 1;
    });
    this.requestRender();
  }
  applyState() {
    if (!this.model) return;
    const s = this.state;
    // cab variant
    if (this.nodes.Cab_Crew) this.nodes.Cab_Crew.visible = s.cab !== 'regular';
    if (this.nodes.Cab_Regular) this.nodes.Cab_Regular.visible = s.cab === 'regular';
    if (!this._tweens.length) { this._rearX = s.cab === 'regular' ? this.regularShift : 0; if (this.rear) this.rear.position.x = this._rearX; }
    // paint
    const paintColor = new THREE.Color(s.paint || '#8d8b88');
    this.mats.Paint.color.copy(paintColor);
    // shell finish
    const f = FINISH[s.finish] || FINISH.paint;
    const sk = this.mats.ShellSkin;
    sk.map = f.map ? this.tex[f.map] : null;
    sk.color.copy(f.color == null ? paintColor : new THREE.Color(f.color));
    sk.roughness = f.roughness; sk.metalness = f.metalness; sk.clearcoat = f.clearcoat; sk.clearcoatRoughness = s.finish === 'paint' ? 0.06 : 0.1;
    sk.needsUpdate = true;
    // engine badge
    for (const m of this.meshes) if (m.userData.part === 'engine-badge') { m.material.map = this.badgeTex[s.engine === 'gas' ? 'gas' : 'diesel']; m.material.needsUpdate = true; }
    // glow and lights
    const glow = clamp(s.systemsGlow);
    for (const [k, m] of this.catMats) {
      const name = k.split('|')[0];
      if (name === 'SystemsGlow') m.emissiveIntensity = 0.25 + 1.6 * glow;
      if (name === 'WaterLine') m.emissiveIntensity = 0.15 + 0.9 * glow;
      if (name === 'LED') m.emissiveIntensity = 0.3 + 2.2 * clamp(s.lightsOn);
      if (name === 'HouseGlass') m.emissiveIntensity = 0.055 * clamp(s.lightsOn);
      if (name === 'HeadLight') m.emissiveIntensity = 0.45 + 2.4 * clamp(s.lightsOn);
    }
    // per mesh visibility and material
    const xr = clamp(s.xray);
    for (const m of this.meshes) {
      const t = m.userData;
      let vis = true;
      if (t.option && !s.options[t.option]) vis = false;
      const lim = s.catMax ? s.catMax[t.cat] : undefined;
      const built = (s.builtUpTo == null || t.process == null || t.process <= s.builtUpTo) && (lim == null || t.process == null || t.process <= lim);
      let mode = 'solid';
      if (!built) mode = s.unbuilt; // ghost | hide | solid
      if (mode === 'solid' && t.cat === 'interior' && s.interiorGhost > 0.5) mode = 'context';
      if (s.layer !== 'all' && mode !== 'hide') {
        const inLayer = t.cat === s.layer || (s.layer === 'structure' && t.part === 'frame');
        if (!inLayer) mode = 'context';
      }
      if (t.cat === 'interior' && s.interior <= 0.01 && s.layer === 'all') vis = false;
      if (t.cat === 'accessory' && s.accessories <= 0.01 && s.layer === 'all') vis = false;
      if (mode === 'hide') vis = false;
      m.visible = vis;
      if (!vis) continue;
      let mat = t.solid;
      if (mode === 'ghost') mat = this.ghost.unbuilt;
      else if (mode === 'context') mat = this.ghost.context;
      m.material = mat;
      // shell x-ray crossfade
      if (t.cat === 'shell' && mode === 'solid') {
        const solidOpacity = 1 - xr;
        const sm = t.solid;
        if (sm !== this.mats.ShellSkin && sm !== this.mats.Paint) {
          sm.transparent = solidOpacity < 0.999; sm.opacity = solidOpacity; sm.depthWrite = solidOpacity > 0.6;
        }
      }
      if (t.cat === 'truck' && mode === 'solid' && s.truckGhost > 0.5) m.material = this.ghost.context;
    }
    // ShellSkin is shared, so its opacity follows x-ray for the shell
    const sk2 = this.mats.ShellSkin;
    sk2.transparent = xr > 0.001; sk2.opacity = 1 - xr; sk2.depthWrite = xr < 0.4;
    const shellVisible = (m) => m.visible;
    for (const ov of this.overlays) {
      const host = ov.userData.overlayOf;
      ov.visible = xr > 0.01 && shellVisible(host) && host.material === host.userData.solid;
      ov.material = this.ghost.xray;
    }
    this.ghost.xray.uniforms.uOpacity.value = xr * (s.xrayScale == null ? 1 : s.xrayScale);
    this.wireMat.opacity = clamp(s.wire) * 0.55;
    for (const w of this.wires) w.visible = s.wire > 0.01;
    if (s.wire > 0.01) for (const w of this.wires) w.parent.visible = true;
    // shell drop (Phase 2 reveal)
    if (this.house) this.house.position.y = s.shellDrop * 1.6;
    this.requestRender();
  }

  // ---------------------------------------------------------------- view
  setView(patch) { Object.assign(this.view, patch); this.requestRender(); }
  _applyCamera() {
    const v = this.view;
    this.pivot.rotation.y = v.yaw;
    this.camera.fov = v.fov;
    this.camera.aspect = this.size.w / this.size.h;
    // keep the whole truck in frame on narrow screens
    const aspect = this.camera.aspect;
    const hf = Math.atan(Math.tan(v.fov / 2 * D2R) * aspect);
    const d = Math.max(v.dist, (v.span || 4.5) / Math.tan(hf));
    const tgt = this.target.set(v.offsetX || 0, v.targetY, 0);
    this.camera.position.set(tgt.x, tgt.y + Math.sin(v.elev) * d, tgt.z + Math.cos(v.elev) * d);
    this.camera.lookAt(tgt);
    if (v.shiftY) { this.camera.setViewOffset(this.size.w, this.size.h, 0, -v.shiftY * this.size.h, this.size.w, this.size.h); }
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- render loop
  requestRender() { this.dirty = true; this._kick(); }
  _kick() { if (!this._raf) this._raf = requestAnimationFrame((t) => this._frame(t)); }
  _frame(now) {
    this._raf = null;
    const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    let keep = false;
    if (this.autoRotate && this.slot && this._visible !== false) { this.view.yaw += this.autoRotateSpeed * dt; this.dirty = true; keep = true; }
    if (this._tweens.length) { this._tweens = this._tweens.filter((fn) => fn(now)); this.dirty = true; keep = true; }
    if (this.dirty) { this.renderNow(); this.dirty = false; }
    if (keep) this._kick();
  }
  renderNow() {
    if (!this.model) return;
    if (this.shadowMat) this.shadowMat.uniforms.uMix.value = this.house && this.house.visible ? 1 : 0;
    this._applyCamera();
    this.renderer.render(this.scene, this.camera);
    this._updateHotspots();
  }
  setVisible(v) { this._visible = v; if (v) this.requestRender(); }

  // ---------------------------------------------------------------- hotspots
  bindHotspots(list, onUpdate) { this.hotspotList = list; this.onHotspots = onUpdate; this.requestRender(); }
  _updateHotspots() {
    if (!this.onHotspots || !this.hotspotList) return;
    const out = [];
    const camDir = new THREE.Vector3(); this.camera.getWorldDirection(camDir);
    const center = new THREE.Vector3(); this.pivot.getWorldPosition(center);
    const tmp = new THREE.Vector3();
    for (const h of this.hotspotList) {
      const o = this.hotspots[h.id]; if (!o) continue;
      o.getWorldPosition(tmp);
      const toCam = this.camera.position.clone().sub(tmp).normalize();
      const radial = tmp.clone().sub(center); radial.y = 0;
      const facing = radial.length() < 0.6 ? 1 : radial.normalize().dot(new THREE.Vector3(toCam.x, 0, toCam.z).normalize());
      const p = tmp.clone().project(this.camera);
      out.push({ id: h.id, x: (p.x + 1) / 2 * this.size.w, y: (1 - p.y) / 2 * this.size.h, front: facing > -0.15 && p.z < 1 });
    }
    this.onHotspots(out);
  }

  // ---------------------------------------------------------------- interaction (studio)
  enableControls(el, { onInteract } = {}) {
    const v = this.view;
    let drag = null; const pts = new Map(); let pinch0 = 0, dist0 = v.dist;
    const down = (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, yaw: v.yaw, elev: v.elev };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = v.dist; drag = null; }
      this.autoRotate = false; onInteract && onInteract();
    };
    const move = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0) this.zoomTo(dist0 * pinch0 / d);
        return;
      }
      if (!drag) return;
      v.yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
      v.elev = clamp(drag.elev + (e.clientY - drag.y) * 0.004, 2 * D2R, 38 * D2R);
      this.requestRender();
    };
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (!pts.size) drag = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    el.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !el.matches(':focus-within')) return; // never hijack page scroll
      e.preventDefault(); this.zoomTo(v.dist * (1 + Math.sign(e.deltaY) * 0.08));
    }, { passive: false });
    el.addEventListener('keydown', (e) => {
      const k = e.key;
      if (k === 'ArrowLeft') { v.yaw -= 10 * D2R; } else if (k === 'ArrowRight') { v.yaw += 10 * D2R; }
      else if (k === 'ArrowUp') { v.elev = clamp(v.elev + 3 * D2R, 2 * D2R, 38 * D2R); } else if (k === 'ArrowDown') { v.elev = clamp(v.elev - 3 * D2R, 2 * D2R, 38 * D2R); }
      else if (k === '+' || k === '=') { this.zoomTo(v.dist * 0.9); } else if (k === '-') { this.zoomTo(v.dist * 1.1); }
      else return;
      e.preventDefault(); this.autoRotate = false; this.requestRender(); onInteract && onInteract();
    });
  }
  zoomTo(d) { this.view.dist = clamp(d, 8.5, 19); this.requestRender(); }

  // ---------------------------------------------------------------- scroll story
  // p in [0, 1] across the story; steps: hero, phase 1, sign-off, phase 2, phase 3, phase 4, test and handover
  setStory(p, { paint } = {}) {
    this.clearSequence();
    const n = 7; const x = clamp(p) * n;
    const k = (a, b, lo, hi) => lerp(a, b, ease(clamp((x - lo) / (hi - lo))));
    const KY = [[0, -38], [1.5, -14], [2.45, 0], [3.35, 38], [4.35, 112], [5.35, 162], [6.55, 214], [7, 220]];
    let yaw = KY[0][1];
    for (let i = 0; i < KY.length - 1; i++) { const [x0, y0] = KY[i], [x1, y1] = KY[i + 1]; if (x >= x0 && x <= x1) { yaw = lerp(y0, y1, ease((x - x0) / (x1 - x0))); break; } }
    if (x > KY[KY.length - 1][0]) yaw = KY[KY.length - 1][1];
    const elev = 9 + k(0, 4, 1, 2.6) + k(0, 10, 3.6, 4.4) - k(0, 9, 5.2, 6.2);
    const dist = 15.5 - k(0, 0.8, 0.4, 1.4) + k(0, 1.0, 2, 3) - k(0, 0.6, 5.4, 6.6);
    const houseOn = x >= 1.75;
    const wire = houseOn ? k(0, 1, 1.75, 2.3) - k(0, 1, 2.85, 3.35) : 0;
    let xray = 0;
    if (houseOn) xray = (x < 2.95 ? 1 : 1 - k(0, 1, 2.95, 3.6)) + k(0, 1, 3.75, 4.25) - k(0, 0.45, 4.85, 5.3) - k(0, 0.55, 5.6, 6.1);
    const glow = k(0.2, 1, 3.8, 4.3) - k(0, 0.7, 5.0, 5.5);
    const lights = k(0, 1, 6.05, 6.6);
    const builtUpTo = !houseOn ? 2 : x < 3.75 ? 10 : x < 4.9 ? 19 : 24;
    const gate = houseOn && x < 2.95;
    const catMax = x < 3.75 ? { interior: 0, systems: 0, accessory: 0, structure: gate ? 2 : 10 } : x < 4.9 ? { accessory: 0 } : {};
    this.setView({ yaw: yaw * D2R, elev: elev * D2R, dist, targetY: 1.45, span: 4.5 });
    this.setState({
      builtUpTo, unbuilt: 'hide', finish: x > 5.45 ? 'paint' : 'carbon',
      wire: Math.max(0, wire), shellDrop: 0, xray: clamp(xray), systemsGlow: Math.max(0.15, glow),
      lightsOn: lights, layer: 'all', interior: 1, accessories: 1, catMax,
      interiorGhost: x >= 3.75 && x < 4.85 ? 1 : 0, xrayScale: gate ? 0.45 : 1,
      ...(paint !== undefined ? { paint } : {}),
    });
    if (this.house) this.house.visible = houseOn;
    this.requestRender();
  }

  // ---------------------------------------------------------------- v4 sequence
  // Placeholder phases across the 24 steps. The off-road reveal uses the
  // model's own tire, flare, bumper, winch, and light nodes.
  clearSequence() {
    this._seqStep = 0;
    this._seqPhase = '';
    this._seqMotion = false;
    if (this.factory) this.factory.visible = false;
    if (this.model) { this.model.visible = true; this.model.position.y = 0; }
    if (this.shadowPlane) this.shadowPlane.visible = true;
    if (this.house) this.house.visible = true;
    this._posePackage('reset');
  }

  _indexPackage() {
    const wheelNames = { WheelFrontL: 1, WheelFrontR: 1, WheelRearL: 1, WheelRearR: 1 };
    const wheelGroups = [];
    for (const name of Object.keys(wheelNames)) {
      const g = this.nodes[name];
      if (!g) continue;
      g.userData.baseY = g.position.y;
      wheelGroups.push(g);
    }
    const flares = [], bumpers = [], winches = [], lights = [];
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.name || '';
      if (/Flare/.test(n)) flares.push(o);
      else if (/^FrontBumper|^BumperHoop|^RecoveryPointFront/.test(n)) bumpers.push(o);
      else if (/^Winch/.test(n)) winches.push(o);
      else if (/^OffRoad/.test(n)) lights.push(o);
    });
    this.pkg = { wheelGroups, flares, bumpers, winches, lights, tireRadius: 0.522 };
  }

  // stock: smaller tires, package hidden. aev: native 40 inch tires, body lifted
  // above the axles, flares, tube bumper, winch, and LED lights forced on.
  _posePackage(mode) {
    if (!this.pkg || !this.model) return;
    const groups = this.pkg.wheelGroups;
    if (mode === 'reset') {
      this.model.position.y = 0;
      for (const g of groups) { g.scale.setScalar(1); g.position.y = g.userData.baseY; }
      return;
    }
    const aev = mode === 'aev';
    if (aev) {
      const lift = 0.2;
      this.model.position.y = lift;
      for (const g of groups) { g.scale.setScalar(1); g.position.y = g.userData.baseY - lift; }
    } else {
      const s = 0.76;
      const drop = (1 - s) * this.pkg.tireRadius;
      this.model.position.y = -drop;
      for (const g of groups) { g.scale.setScalar(s); g.position.y = g.userData.baseY; }
    }
    for (const o of this.pkg.flares) o.visible = aev;
    for (const o of this.pkg.bumpers) o.visible = aev;
    for (const o of this.pkg.winches) o.visible = aev;
    if (!this._ledMat) {
      this._ledMat = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffe7a8, emissiveIntensity: 6, roughness: 0.25 });
    }
    for (const o of this.pkg.lights) {
      o.visible = aev;
      this._scaleAbout(o, aev ? 2.1 : 1);
      if (/Lens/.test(o.name)) o.material = aev ? this._ledMat : o.userData.solid;
    }
  }

  _scaleAbout(mesh, factor) {
    if (!mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const c = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    if (!mesh.userData._basePos) {
      mesh.userData._basePos = mesh.position.clone();
      mesh.userData._baseScale = mesh.scale.clone();
    }
    const base = mesh.userData._basePos;
    if (factor === 1) {
      mesh.position.copy(base);
      mesh.scale.copy(mesh.userData._baseScale);
      return;
    }
    mesh.scale.copy(mesh.userData._baseScale).multiplyScalar(factor);
    mesh.position.set(base.x + c.x * (1 - factor), base.y + c.y * (1 - factor), base.z + c.z * (1 - factor));
  }

  _buildFactory() {
    const foam = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.94 });
    const foamCut = new THREE.MeshStandardMaterial({ color: 0xc9bfae, roughness: 0.86 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2c31, metalness: 0.82, roughness: 0.38 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc6a15a, metalness: 0.7, roughness: 0.32 });
    const g = new THREE.Group();
    g.name = 'Factory';
    g.visible = false;
    this.factory = g;

    const table = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 2.6), metal);
    table.position.y = 0.04;
    g.add(table);

    this.foamStack = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.18, 1.42), i % 2 ? foamCut : foam);
      slab.position.set(-0.42 + i * 0.2, 0.22 + i * 0.22, -0.32 + i * 0.14);
      slab.rotation.y = (i - 2) * 0.05;
      this.foamStack.add(slab);
    }
    g.add(this.foamStack);

    this.panels = [];
    const curve = new THREE.CylinderGeometry(1.05, 1.05, 2.15, 18, 1, true, 0.15, Math.PI * 0.72);
    const starts = [
      { x: -1.7, y: 0.2, z: -0.55 },
      { x: -0.85, y: 0.2, z: 0.15 },
      { x: 0, y: 0.2, z: -0.15 },
      { x: 0.85, y: 0.2, z: 0.45 },
      { x: 1.7, y: 0.2, z: -0.05 },
    ];
    const slots = [
      { x: 0.2, y: 2.55, z: 0, ry: 0 },
      { x: -0.2, y: 1.85, z: 1.05, ry: Math.PI / 2 },
      { x: -0.2, y: 1.85, z: -1.05, ry: -Math.PI / 2 },
      { x: 1.15, y: 2.15, z: 0.15, ry: 0.35 },
      { x: -1.35, y: 2.25, z: -0.1, ry: -0.2 },
    ];
    const launches = [
      { x: -2.6, y: 1.7, z: 1.7 },
      { x: -2.1, y: 2.15, z: -1.7 },
      { x: 2.7, y: 1.85, z: 1.55 },
      { x: 2.3, y: 2.35, z: -1.55 },
      { x: 0.15, y: 2.55, z: 0.25 },
    ];
    for (let i = 0; i < 5; i++) {
      const flat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 1.2), foam);
      const curved = new THREE.Mesh(curve, foamCut);
      curved.rotation.z = Math.PI / 2;
      curved.visible = false;
      const grp = new THREE.Group();
      grp.add(flat, curved);
      grp.userData.flat = flat;
      grp.userData.curved = curved;
      grp.userData.start = starts[i];
      grp.userData.slot = slots[i];
      grp.userData.launch = launches[i];
      grp.visible = false;
      this.panels.push(grp);
      g.add(grp);
    }

    const gantry = new THREE.Group();
    const railGeo = new THREE.BoxGeometry(4.4, 0.07, 0.07);
    const railL = new THREE.Mesh(railGeo, metal);
    const railR = new THREE.Mesh(railGeo, metal);
    railL.position.set(0, 1.15, -0.95);
    railR.position.set(0, 1.15, 0.95);
    const postGeo = new THREE.BoxGeometry(0.07, 1.15, 0.07);
    const posts = [[-2.1, -0.95], [2.1, -0.95], [-2.1, 0.95], [2.1, 0.95]].map(([x, z]) => {
      const p = new THREE.Mesh(postGeo, metal);
      p.position.set(x, 0.58, z);
      return p;
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.05), metal);
    beam.position.y = 1.15;
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.09, 0.72, 16), brass);
    spindle.position.y = 0.88;
    gantry.add(railL, railR, beam, spindle, ...posts);
    gantry.visible = false;
    this.gantry = gantry;
    this.gantryBeam = beam;
    this.spindle = spindle;
    g.add(gantry);
    this.pivot.add(g);
  }

  _showFactory(which) {
    if (!this.factory) return;
    this.factory.visible = which !== 'off';
    if (this.model) this.model.visible = which === 'off' || which === 'fly';
    if (this.shadowPlane) this.shadowPlane.visible = !!(this.model && this.model.visible);
    if (this.foamStack) this.foamStack.visible = which === 'foam';
    if (this.gantry) this.gantry.visible = which === 'cnc';
    for (const p of this.panels) p.visible = which === 'cnc' || which === 'fly';
  }

  _layoutCnc(t, now) {
    const bend = clamp(t);
    this.panels.forEach((grp, i) => {
      const s = grp.userData.start;
      grp.visible = true;
      grp.position.set(s.x, s.y, s.z);
      grp.rotation.set(bend * 1.15, 0, 0);
      const curved = bend > 0.45;
      grp.userData.flat.visible = !curved;
      grp.userData.curved.visible = curved;
      grp.userData.flat.scale.y = 1 + bend * 0.4;
    });
    const x = this._seqMotion ? Math.sin((now || 0) / 520) * 1.45 : (bend * 2 - 1) * 1.2;
    if (this.gantryBeam) this.gantryBeam.position.x = x;
    if (this.spindle) {
      this.spindle.position.x = x;
      this.spindle.rotation.y = ((now || 0) / 180) % (Math.PI * 2);
    }
  }

  _layoutFly(t) {
    const e = t * t * (3 - 2 * t);
    this.panels.forEach((grp, i) => {
      const delay = i * 0.07;
      const lt = clamp((e - delay) / Math.max(0.05, 1 - delay));
      const a = grp.userData.launch;
      const b = grp.userData.slot;
      grp.visible = lt < 0.97;
      grp.position.set(lerp(a.x, b.x, lt), lerp(a.y, b.y, lt), lerp(a.z, b.z, lt));
      grp.rotation.set(0, lerp(0.8, b.ry || 0, lt), 0);
      grp.userData.flat.visible = false;
      grp.userData.curved.visible = true;
    });
  }

  _kickSeq() {
    if (this._seqTweenOn) return;
    this._seqTweenOn = true;
    this._tweens.push((now) => {
      if (this._seqPhase !== 'cnc' || !this._seqMotion) { this._seqTweenOn = false; return false; }
      this._layoutCnc(this._seqT || 0, now);
      return true;
    });
  }

  _applySeqCamera() {
    const phase = this._seqPhase;
    const y = this._yawExtra || 0;
    if (phase === 'foam') this.setView({ yaw: 0.35 + y * 0.25, elev: 1.12, dist: 7.6, targetY: 0.7, fov: 34, span: 2.7 });
    else if (phase === 'cnc') this.setView({ yaw: 0.62 + y * 0.2, elev: 0.78, dist: 8.8, targetY: 0.62, fov: 32, span: 3.0 });
    else if (phase === 'xray') this.setView({ yaw: -0.58 + y, elev: 0.18, dist: 12.4, targetY: 1.48, fov: 26, span: 4.05 });
    else if (phase === 'fly') this.setView({ yaw: -0.72 + y, elev: 0.22, dist: 13.6, targetY: 1.62, fov: 28, span: 4.3 });
    else if (phase === 'offroad') this.setView({ yaw: -1.15 + y, elev: 0.2, dist: 11.4, targetY: 1.15, fov: 26, span: 3.7 });
    else this.setView({ yaw: -0.62 + y, elev: 0.16, dist: 12.4, targetY: 1.42, fov: 26, span: 4.05 });
  }

  setSequence(step, { yawExtra = 0, paint = '#2c2e33', motion = true, cab = 'crew', engine = 'diesel', options = {} } = {}) {
    if (!this.model) return;
    const s = Math.max(1, Math.min(24, step | 0));
    this._yawExtra = yawExtra;
    this._seqMotion = motion !== false;
    if (this._seqStep !== s) {
      this._seqStep = s;
      const phase = s <= 4 ? 'sealed' : s <= 8 ? 'xray' : s <= 12 ? 'foam' : s <= 16 ? 'cnc' : s <= 20 ? 'fly' : 'offroad';
      const t = ((s - 1) % 4) / 3;
      this._seqPhase = phase;
      this._seqT = t;
      const dark = paint;
      const base = {
        cab, engine, paint: dark, options,
        unbuilt: 'hide', layer: 'all', wire: 0, shellDrop: 0, interiorGhost: 0, xrayScale: 1, truckGhost: 0,
        lightsOn: 0, systemsGlow: 0.12, finish: 'paint',
      };
      if (phase === 'sealed') {
        this._showFactory('off');
        this.setState({ ...base, builtUpTo: 8, xray: 0, interior: 0, accessories: 0, catMax: { interior: 0, systems: 0, accessory: 0 } });
        if (this.house) this.house.visible = true;
        this._posePackage('stock');
      } else if (phase === 'xray') {
        this._showFactory('off');
        this.setState({
          ...base, builtUpTo: 19, xray: 0.78 + t * 0.14, interior: 1, accessories: 0,
          systemsGlow: 0.9, catMax: { accessory: 0 },
        });
        if (this.house) this.house.visible = true;
        this._posePackage('stock');
      } else if (phase === 'foam') {
        this._showFactory('foam');
        this.setState({ ...base, builtUpTo: 2, xray: 0, interior: 0, accessories: 0, catMax: { interior: 0, systems: 0, accessory: 0 } });
        if (this.house) this.house.visible = false;
        this._posePackage('stock');
      } else if (phase === 'cnc') {
        this._showFactory('cnc');
        this.setState({ ...base, builtUpTo: 2, xray: 0, interior: 0, accessories: 0, catMax: { interior: 0, systems: 0, accessory: 0 } });
        if (this.house) this.house.visible = false;
        this._layoutCnc(t, performance.now());
        this._posePackage('stock');
        if (motion !== false) this._kickSeq();
      } else if (phase === 'fly') {
        this._showFactory('fly');
        const seated = t > 0.85;
        this.setState({ ...base, builtUpTo: seated ? 8 : 2, xray: 0, interior: 0, accessories: 0, catMax: { interior: 0, systems: 0, accessory: 0 } });
        if (this.house) this.house.visible = seated;
        this._layoutFly(t);
        this._posePackage('stock');
      } else {
        this._showFactory('off');
        this.setState({
          ...base, builtUpTo: 24, xray: 0, interior: 1, accessories: 1, systemsGlow: 0.45,
          lightsOn: 1, catMax: null,
          options: { ...options, winch: true, ledLights: true, rubRails: true, snorkel: true },
        });
        if (this.house) this.house.visible = true;
        this._posePackage('aev');
      }
    }
    this._applySeqCamera();
  }

  dispose() { cancelAnimationFrame(this._raf); this._ro.disconnect(); this.renderer.dispose(); }
}
