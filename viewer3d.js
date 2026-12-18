import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ============================================================================
// Deterministic Noise & Procedural PBR Texture Generators
// ============================================================================

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTileableNoise(size, seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) {
    grid[i] = rand();
  }
  return function sample(u, v) {
    const x = ((u % 1) + 1) % 1 * size;
    const y = ((v % 1) + 1) % 1 * size;
    const x0 = Math.floor(x) % size;
    const y0 = Math.floor(y) % size;
    const x1 = (x0 + 1) % size;
    const y1 = (y0 + 1) % size;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = grid[y0 * size + x0];
    const n10 = grid[y0 * size + x1];
    const n01 = grid[y1 * size + x0];
    const n11 = grid[y1 * size + x1];
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };
}

function makeFBM(seed) {
  const n1 = makeTileableNoise(8, seed + 11);
  const n2 = makeTileableNoise(16, seed + 37);
  const n3 = makeTileableNoise(32, seed + 73);
  const n4 = makeTileableNoise(64, seed + 131);
  return function fbm(u, v) {
    return (
      n1(u, v) * 0.48 +
      n2(u, v) * 0.27 +
      n3(u, v) * 0.16 +
      n4(u, v) * 0.09
    );
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function createRustedArmorTextures({ rustBias = 0.63, seed = 42, size = 512 }) {
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  const cImg = cCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  const fbmMain = makeFBM(seed);
  const fbmDetail = makeFBM(seed + 409);
  const fbmStreak = makeFBM(seed + 911);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      const macro = fbmMain(u * 1.4, v * 1.4);
      const detail = fbmDetail(u * 3.0, v * 3.0);
      const fine = fbmDetail(u * 7.0, v * 7.0);
      const drip = fbmStreak(u * 8.5, v * 0.85);

      // Edge-biased corrosion: rust concentrates along top/bottom panel seams & organic patches
      const seamProximity = Math.exp(-Math.pow(Math.min(v, 1 - v) / 0.14, 2)) * 0.12;
      const rustField = macro * 0.58 + detail * 0.28 + drip * 0.18 + seamProximity - rustBias;
      const rustMask = smoothstep(-0.02, 0.12, rustField);
      const deepRust = smoothstep(0.07, 0.22, rustField + (fine - 0.5) * 0.14);
      const brightOxide = smoothstep(0.01, 0.14, rustField) * (1 - deepRust) * smoothstep(0.52, 0.78, fine);
      const blisterRim = smoothstep(-0.055, -0.005, rustField) * (1 - smoothstep(0.0, 0.045, rustField));

      // Dominant sun-bleached cool slate-blue industrial enamel (#788C9A)
      const paintFade = (macro - 0.5) * 24 + (fine - 0.5) * 14;
      let r = 118 + paintFade;
      let g = 136 + paintFade;
      let b = 148 + paintFade;

      // Subtle pale weathered chalky paint blotches
      const chalk = smoothstep(0.62, 0.82, macro) * (1 - rustMask) * 0.28;
      r = mix(r, 166, chalk);
      g = mix(g, 174, chalk);
      b = mix(b, 178, chalk);

      // Subtle vertical rainwater brown streaking over slate paint
      const stain = smoothstep(0.60, 0.82, drip) * (1 - rustMask) * 0.34;
      r = mix(r, 108, stain);
      g = mix(g, 82, stain);
      b = mix(b, 64, stain);

      // Dark chipped paint rim along rust borders
      r = mix(r, 48, blisterRim * 0.65);
      g = mix(g, 45, blisterRim * 0.65);
      b = mix(b, 42, blisterRim * 0.65);

      // Earthy muted iron-oxide rust (burnt sienna / oxidized umber)
      const midRustR = 128 + (fine - 0.5) * 26;
      const midRustG = 69 + (fine - 0.5) * 16;
      const midRustB = 40 + (fine - 0.5) * 12;
      r = mix(r, midRustR, rustMask);
      g = mix(g, midRustG, rustMask);
      b = mix(b, midRustB, rustMask);

      // Deep dark pitted corrosion pockets
      r = mix(r, 66 + fine * 16, deepRust * 0.82);
      g = mix(g, 38 + fine * 10, deepRust * 0.82);
      b = mix(b, 26 + fine * 8, deepRust * 0.82);

      // Subtle dusty ochre-rust highlights
      r = mix(r, 158, brightOxide * 0.42);
      g = mix(g, 92, brightOxide * 0.42);
      b = mix(b, 50, brightOxide * 0.42);

      // Fine dark panel seams
      const seamV = Math.abs(v - 0.5) < 0.0035 || Math.abs(v - 0.14) < 0.0025;
      const seamH = Math.abs(u - 0.5) < 0.0025;
      const seamFactor = seamV || seamH ? 1 : 0;
      if (seamFactor) {
        r *= 0.48;
        g *= 0.48;
        b *= 0.48;
      }

      cImg.data[idx] = clamp(r, 0, 255);
      cImg.data[idx + 1] = clamp(g, 0, 255);
      cImg.data[idx + 2] = clamp(b, 0, 255);
      cImg.data[idx + 3] = 255;

      // Roughness: worn satin enamel (~0.50) vs matte chalky rust (~0.95)
      let rough = mix(128 + (fine - 0.5) * 24, 240 + (fine - 0.5) * 14, rustMask);
      rough = mix(rough, 102, blisterRim * 0.45);
      const rVal = clamp(rough, 72, 252);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;

      // Bump: flaking rust edges + pitted cavities + recessed seam
      let bump = 152 - rustMask * 22 + fine * 38 * rustMask + blisterRim * 26 - deepRust * 32;
      if (seamFactor) bump = 52;
      const bVal = clamp(bump, 0, 255);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Subtle faded stencil scuffs & scratches on armor
  const rand = mulberry32(seed + 777);
  cCtx.strokeStyle = 'rgba(218, 224, 226, 0.14)';
  for (let i = 0; i < 38; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const len = 10 + rand() * 34;
    const ang = rand() * Math.PI * 2;
    cCtx.lineWidth = 0.7 + rand() * 1.1;
    cCtx.beginPath();
    cCtx.moveTo(sx, sy);
    cCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    cCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);

  map.colorSpace = THREE.SRGBColorSpace;
  for (const tex of [map, roughnessMap, bumpMap]) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
  }

  return { map, roughnessMap, bumpMap };
}

function createDarkMetalTextures(seed = 108, size = 256) {
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = size;
  cCanvas.height = bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');
  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const fbm = makeFBM(seed);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const n = fbm(u * 2, v * 2);
      const streak = fbm(u * 12, v * 1.5);
      const dust = smoothstep(0.58, 0.78, n);

      let r = 52 + (streak - 0.5) * 18;
      let g = 49 + (streak - 0.5) * 16;
      let b = 46 + (streak - 0.5) * 15;

      r = mix(r, 110, dust * 0.55);
      g = mix(g, 62, dust * 0.55);
      b = mix(b, 36, dust * 0.55);

      cImg.data[idx] = clamp(r, 0, 255);
      cImg.data[idx + 1] = clamp(g, 0, 255);
      cImg.data[idx + 2] = clamp(b, 0, 255);
      cImg.data[idx + 3] = 255;

      const bv = clamp(120 + (streak - 0.5) * 60 + dust * 35, 0, 255);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const tex of [map, bumpMap]) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  return { map, bumpMap };
}

function createCrackedLensTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Cloudy frosted dead glass radial fill (muted slate-grey, not glowing)
  const grad = ctx.createRadialGradient(size * 0.45, size * 0.42, 8, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0, '#9fa29c');
  grad.addColorStop(0.55, '#787a74');
  grad.addColorStop(0.86, '#4d4d48');
  grad.addColorStop(1, '#242220');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle dust ring
  ctx.strokeStyle = 'rgba(40, 34, 28, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  // Spiderweb cracks radiating from off-center impact
  const cx = size * 0.48;
  const cy = size * 0.52;
  const rays = [-2.6, -1.9, -1.25, -0.5, 0.2, 0.95, 1.7, 2.45];
  ctx.strokeStyle = 'rgba(26, 22, 20, 0.88)';
  ctx.lineCap = 'round';
  for (const ang of rays) {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    const midR = size * 0.24;
    const endR = size * 0.48;
    ctx.lineTo(cx + Math.cos(ang + 0.08) * midR, cy + Math.sin(ang + 0.08) * midR);
    ctx.lineTo(cx + Math.cos(ang - 0.04) * endR, cy + Math.sin(ang - 0.04) * endR);
    ctx.stroke();
  }
  // Concentric fracture arcs
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(30, 26, 24, 0.65)';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.16, 0.2, 4.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.29, 1.5, 5.7);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSpriteTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 224, 168, 1)');
  grad.addColorStop(0.28, 'rgba(240, 146, 56, 0.72)');
  grad.addColorStop(0.65, 'rgba(196, 86, 24, 0.18)');
  grad.addColorStop(1, 'rgba(196, 86, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTextures(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const fbm = makeFBM(303);
  const fine = makeFBM(719);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const n = fbm(u * 2, v * 2);
      const grit = fine(u * 8, v * 8);
      const base = 148 + (n - 0.5) * 26 + (grit - 0.5) * 14;
      const rustSpeck = smoothstep(0.76, 0.86, grit) * 0.45;
      img.data[idx] = clamp(mix(base + 3, 124, rustSpeck), 0, 255);
      img.data[idx + 1] = clamp(mix(base, 86, rustSpeck), 0, 255);
      img.data[idx + 2] = clamp(mix(base - 6, 58, rustSpeck), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.anisotropy = 4;
  return map;
}

// ============================================================================
// Geometry Helpers
// ============================================================================

function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return obj;
}

function createLatheFromProfile(points, segments = 24) {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

function createDrumJoint(radius, width, darkMat, armorMat, hasSlot = false) {
  const group = new THREE.Group();

  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    darkMat
  );
  outer.rotation.z = Math.PI / 2;
  group.add(outer);

  const ringGeo = new THREE.TorusGeometry(radius * 0.82, radius * 0.12, 10, 24);
  for (const s of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, armorMat);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = s * (width * 0.5);
    group.add(ring);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.012, 18),
      darkMat
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.x = s * (width * 0.505);
    group.add(cap);

    if (hasSlot) {
      const slot = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, radius * 0.96, radius * 0.18),
        darkMat
      );
      slot.position.x = s * (width * 0.518);
      slot.rotation.x = 0.45;
      group.add(slot);
    }
  }

  return group;
}

function createCableTube(points, radius, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, 18, radius, 8, false);
  return new THREE.Mesh(geo, mat);
}

function createMossTuft(seed, scale, mossMat, dryGrassMat) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();

  // Cushion of matted moss clumps
  const clumpCount = 5;
  for (let i = 0; i < clumpCount; i++) {
    const clump = new THREE.Mesh(
      new THREE.DodecahedronGeometry((0.016 + rand() * 0.012) * scale, 0),
      mossMat
    );
    clump.position.set(
      (rand() - 0.5) * 0.045 * scale,
      rand() * 0.012 * scale,
      (rand() - 0.5) * 0.04 * scale
    );
    clump.scale.set(1.1 + rand() * 0.4, 0.65 + rand() * 0.35, 1.0 + rand() * 0.4);
    group.add(clump);
  }

  // Wispy dried grass blades sprouting out
  const bladeCount = 11;
  for (let i = 0; i < bladeCount; i++) {
    const h = (0.042 + rand() * 0.055) * scale;
    const w = (0.004 + rand() * 0.003) * scale;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(w, h, 4),
      i % 3 === 0 ? mossMat : dryGrassMat
    );
    blade.geometry.translate(0, h * 0.5, 0);
    blade.position.set(
      (rand() - 0.5) * 0.042 * scale,
      0.004 * scale,
      (rand() - 0.5) * 0.036 * scale
    );
    blade.rotation.set(
      (rand() - 0.5) * 1.15,
      rand() * Math.PI * 2,
      (rand() - 0.5) * 1.15
    );
    group.add(blade);
  }

  return group;
}

// ============================================================================
// Build Articulated Rusted Humanoid Robot Rig
// ============================================================================

function buildRustedRobot() {
  const armorTex = createRustedArmorTextures({ rustBias: 0.65, seed: 42, size: 512 });
  const heavyRustTex = createRustedArmorTextures({ rustBias: 0.55, seed: 197, size: 512 });
  const darkTex = createDarkMetalTextures(108, 256);
  const crackedLensTex = createCrackedLensTexture();
  const glowSpriteTex = createGlowSpriteTexture();

  const armorMat = new THREE.MeshStandardMaterial({
    map: armorTex.map,
    roughnessMap: armorTex.roughnessMap,
    bumpMap: armorTex.bumpMap,
    bumpScale: 0.015,
    metalness: 0.52,
    roughness: 0.9,
  });

  const heavyRustMat = new THREE.MeshStandardMaterial({
    map: heavyRustTex.map,
    roughnessMap: heavyRustTex.roughnessMap,
    bumpMap: heavyRustTex.bumpMap,
    bumpScale: 0.02,
    metalness: 0.46,
    roughness: 0.94,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    map: darkTex.map,
    bumpMap: darkTex.bumpMap,
    bumpScale: 0.008,
    metalness: 0.74,
    roughness: 0.52,
  });

  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x161210,
    metalness: 0.35,
    roughness: 0.95,
  });

  const copperCableMat = new THREE.MeshStandardMaterial({
    color: 0x6c4a36,
    metalness: 0.55,
    roughness: 0.72,
  });

  const hoseMat = new THREE.MeshStandardMaterial({
    color: 0x2a2724,
    metalness: 0.25,
    roughness: 0.85,
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x575b3e,
    roughness: 0.96,
    metalness: 0.02,
  });

  const dryGrassMat = new THREE.MeshStandardMaterial({
    color: 0x776e4c,
    roughness: 0.94,
    metalness: 0.02,
  });

  const crackedLensMat = new THREE.MeshStandardMaterial({
    map: crackedLensTex,
    roughness: 0.36,
    metalness: 0.14,
  });

  const amberEyeMat = new THREE.MeshStandardMaterial({
    color: 0xffb35c,
    emissive: new THREE.Color(0xff8424),
    emissiveIntensity: 2.6,
    roughness: 0.18,
    metalness: 0.1,
  });

  const robotRoot = new THREE.Group();
  const rig = {
    root: robotRoot,
    pelvis: new THREE.Group(),
    spine: new THREE.Group(),
    chest: new THREE.Group(),
    neck: new THREE.Group(),
    head: new THREE.Group(),
    leftShoulder: new THREE.Group(),
    leftElbow: new THREE.Group(),
    leftWrist: new THREE.Group(),
    rightShoulder: new THREE.Group(),
    rightElbow: new THREE.Group(),
    rightWrist: new THREE.Group(),
    leftHip: new THREE.Group(),
    leftKnee: new THREE.Group(),
    leftAnkle: new THREE.Group(),
    rightHip: new THREE.Group(),
    rightKnee: new THREE.Group(),
    rightAnkle: new THREE.Group(),
    amberEyeMat,
    eyeLight: null,
    eyeGlowSprite: null,
    soleMarkers: [],
  };

  // --------------------------------------------------------------------------
  // 1. Pelvis & Hip Assembly (centered at y = 0.96)
  // --------------------------------------------------------------------------
  rig.pelvis.position.set(0, 0.96, 0);
  robotRoot.add(rig.pelvis);

  // Upper waist belt collar (sleek beveled rim)
  const waistBelt = new THREE.Mesh(
    createLatheFromProfile([
      [0.146, 0.02],
      [0.152, 0.045],
      [0.138, 0.068],
      [0.105, 0.072],
    ], 22),
    armorMat
  );
  waistBelt.scale.set(1.06, 1, 0.78);
  rig.pelvis.add(waistBelt);

  // Tapered armored pelvis/codpiece shell
  const pelvisShell = new THREE.Mesh(
    createLatheFromProfile([
      [0.048, -0.10],
      [0.098, -0.055],
      [0.148, 0.022],
      [0.144, 0.045],
    ], 20),
    armorMat
  );
  pelvisShell.scale.set(1.04, 1, 0.78);
  rig.pelvis.add(pelvisShell);

  // Front sculpted codpiece plate
  const frontCod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.074, 0.044, 0.125, 6),
    armorMat
  );
  frontCod.scale.set(1.0, 1, 0.55);
  frontCod.position.set(0, -0.025, 0.095);
  frontCod.rotation.x = 0.22;
  rig.pelvis.add(frontCod);

  // Inner dark hip axle spanning between left and right hip drums
  const hipAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.30, 16),
    darkMetalMat
  );
  hipAxle.rotation.z = Math.PI / 2;
  hipAxle.position.set(0, -0.02, 0);
  rig.pelvis.add(hipAxle);

  // Moss tuft on right front waist rim (matches concept art)
  const waistMoss = createMossTuft(501, 0.62, mossMat, dryGrassMat);
  waistMoss.position.set(-0.072, 0.07, 0.088);
  waistMoss.rotation.x = 0.25;
  rig.pelvis.add(waistMoss);

  // --------------------------------------------------------------------------
  // 2. Abdomen / Segmented Spine & Exposed Flank Hydraulics
  // --------------------------------------------------------------------------
  rig.spine.position.set(0, 0.07, 0);
  rig.pelvis.add(rig.spine);

  const spineCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.08, 0.24, 16),
    darkMetalMat
  );
  spineCore.scale.set(0.95, 1, 0.86);
  spineCore.position.set(0, 0.115, -0.01);
  rig.spine.add(spineCore);

  // 3 stacked curved dark abdominal armor segments (athletic V-taper)
  const abSpecs = [
    { y: 0.042, sx: 0.94, sz: 0.76, w: 0.098 },
    { y: 0.108, sx: 1.04, sz: 0.84, w: 0.105 },
    { y: 0.175, sx: 1.15, sz: 0.92, w: 0.112 },
  ];
  for (const ab of abSpecs) {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(ab.w * 0.96, ab.w * 0.84, 0.044, 16, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      darkMetalMat
    );
    plate.scale.set(ab.sx, 1, ab.sz);
    plate.position.set(0, ab.y, 0.022);
    rig.spine.add(plate);

    const ridge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.026, 0.038, 6),
      armorMat
    );
    ridge.scale.set(1.1, 1, 0.55);
    ridge.position.set(0, ab.y, 0.022 + ab.w * ab.sz * 0.88);
    rig.spine.add(ridge);
  }

  // Exposed diagonal waist hydraulic pistons & braided hoses on both flanks
  for (const side of [-1, 1]) {
    const pistonOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.15, 10),
      darkMetalMat
    );
    pistonOuter.position.set(side * 0.122, 0.135, 0.032);
    pistonOuter.rotation.z = side * -0.18;
    rig.spine.add(pistonOuter);

    const pistonRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.12, 8),
      copperCableMat
    );
    pistonRod.position.set(side * 0.112, 0.06, 0.032);
    pistonRod.rotation.z = side * -0.18;
    rig.spine.add(pistonRod);

    // Curved flank hoses connecting ribcage to pelvis
    const hose = createCableTube(
      [
        [side * 0.138, 0.21, -0.01],
        [side * 0.152, 0.12, 0.015],
        [side * 0.13, 0.02, 0.04],
      ],
      0.012,
      hoseMat
    );
    rig.spine.add(hose);

    const copperWire = createCableTube(
      [
        [side * 0.115, 0.20, -0.045],
        [side * 0.142, 0.10, -0.03],
        [side * 0.11, 0.01, -0.02],
      ],
      0.008,
      copperCableMat
    );
    rig.spine.add(copperWire);
  }

  // --------------------------------------------------------------------------
  // 3. Chest Cuirass, Rusted-Through Breach, Collar & Dorsal Pack
  // --------------------------------------------------------------------------
  rig.chest.position.set(0, 0.23, 0);
  rig.spine.add(rig.chest);

  // Main sculpted torso armor cuirass (sleek contoured industrial chest)
  const chestGeo = createLatheFromProfile([
    [0.115, -0.02],
    [0.168, 0.05],
    [0.206, 0.145],
    [0.214, 0.228],
    [0.174, 0.285],
    [0.118, 0.308],
  ], 28);
  const chestShell = new THREE.Mesh(chestGeo, armorMat);
  chestShell.scale.set(1.06, 1, 0.74);
  rig.chest.add(chestShell);

  // Smooth contoured upper chest shield overlay (matches concept art breastplate seam)
  const chestShield = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 22, 16, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.22, Math.PI * 0.48),
    armorMat
  );
  chestShield.scale.set(1.04, 0.86, 0.78);
  chestShield.position.set(0, 0.165, 0.015);
  rig.chest.add(chestShield);

  // Shoulder-to-chest front buckle latches (exact detail from concept art)
  for (const side of [-1, 1]) {
    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.062, 0.038),
      heavyRustMat
    );
    latch.position.set(side * 0.112, 0.275, 0.088);
    latch.rotation.set(-0.35, side * -0.18, side * 0.14);
    rig.chest.add(latch);
  }

  // High sloped armored collar ring
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.132, 0.068, 22, 1, true),
    armorMat
  );
  collar.scale.set(1.04, 1, 0.92);
  collar.position.set(0, 0.31, -0.005);
  rig.chest.add(collar);

  const collarRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.118, 0.016, 10, 24),
    heavyRustMat
  );
  collarRim.rotation.x = Math.PI / 2;
  collarRim.scale.set(1.04, 0.92, 1);
  collarRim.position.set(0, 0.34, -0.005);
  rig.chest.add(collarRim);

  // Dorsal back spine housing & shoulder blade armor (looks great when orbited!)
  const backPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.23, 0.075),
    heavyRustMat
  );
  backPack.position.set(0, 0.165, -0.132);
  rig.chest.add(backPack);

  for (let i = 0; i < 4; i++) {
    const vertebra = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.034, 0.035),
      darkMetalMat
    );
    vertebra.position.set(0, 0.05 + i * 0.062, -0.175);
    rig.chest.add(vertebra);
  }

  // Signature jagged rusted-through chest cavity on Robot's RIGHT lower chest (-X)
  const breachGroup = new THREE.Group();
  breachGroup.position.set(-0.085, 0.095, 0.132);
  breachGroup.rotation.y = -0.32;
  breachGroup.rotation.x = 0.08;
  rig.chest.add(breachGroup);

  // Recessed dark interior pocket
  const cavityBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.052, 0.036, 9),
    cavityMat
  );
  cavityBack.rotation.x = Math.PI / 2;
  cavityBack.scale.set(1.12, 0.94, 1);
  breachGroup.add(cavityBack);

  // Exposed internal metal ribs inside the hole
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.092, 0.011, 0.012),
      darkMetalMat
    );
    rib.position.set(0, i * 0.022, 0.012);
    rib.rotation.z = 0.14;
    breachGroup.add(rib);
  }

  // Tangled internal cables visible inside chest breach
  breachGroup.add(
    createCableTube(
      [
        [-0.035, 0.042, 0.008],
        [-0.008, 0.005, 0.024],
        [0.028, -0.038, 0.01],
      ],
      0.0065,
      copperCableMat
    )
  );
  breachGroup.add(
    createCableTube(
      [
        [0.032, 0.036, 0.012],
        [-0.005, -0.01, 0.022],
        [-0.032, -0.04, 0.008],
      ],
      0.0055,
      hoseMat
    )
  );

  // Jagged corroded rust shards framing the perimeter of the chest breach
  const shardAngles = [0, 0.72, 1.48, 2.25, 3.05, 3.85, 4.65, 5.45];
  shardAngles.forEach((ang, i) => {
    const rDist = 0.054 + (i % 2) * 0.008;
    const shard = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.016, 0.012),
      heavyRustMat
    );
    shard.position.set(Math.cos(ang) * rDist * 1.08, Math.sin(ang) * rDist * 0.92, 0.019);
    shard.rotation.z = ang + Math.PI / 2 + (i % 2 === 0 ? 0.2 : -0.18);
    shard.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.25;
    breachGroup.add(shard);
  });

  // Prominent grass & moss tuft on robot's RIGHT collar / shoulder crease
  const collarMoss = createMossTuft(211, 0.88, mossMat, dryGrassMat);
  collarMoss.position.set(-0.142, 0.322, 0.02);
  collarMoss.rotation.z = 0.32;
  rig.chest.add(collarMoss);

  // Small stray moss wisps hanging under right armpit/rib edge
  const underRibMoss = createMossTuft(277, 0.52, mossMat, dryGrassMat);
  underRibMoss.position.set(-0.195, 0.04, 0.01);
  underRibMoss.rotation.z = 1.9;
  rig.chest.add(underRibMoss);

  // --------------------------------------------------------------------------
  // 4. Neck & Sculpted Head with Asymmetric Optics
  // --------------------------------------------------------------------------
  rig.neck.position.set(0, 0.32, 0.005);
  rig.chest.add(rig.neck);

  // Corrugated dark neck column
  const neckCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.062, 0.115, 16),
    darkMetalMat
  );
  neckCore.position.set(0, 0.048, 0);
  rig.neck.add(neckCore);

  for (let i = 0; i < 4; i++) {
    const neckRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.057, 0.007, 8, 18),
      hoseMat
    );
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.set(0, 0.018 + i * 0.022, 0);
    rig.neck.add(neckRing);
  }

  // Slender neck pistons / cables
  for (const side of [-1, 1]) {
    const neckPiston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.105, 8),
      copperCableMat
    );
    neckPiston.position.set(side * 0.058, 0.048, 0.025);
    neckPiston.rotation.z = side * 0.16;
    rig.neck.add(neckPiston);
  }

  rig.head.position.set(0, 0.10, 0.012);
  rig.neck.add(rig.head);

  // Main contoured ovoid humanoid cranium & seamless face mask
  const cranium = new THREE.Mesh(
    createLatheFromProfile([
      [0.044, -0.068],
      [0.068, -0.042],
      [0.088, -0.005],
      [0.102, 0.042],
      [0.104, 0.096],
      [0.090, 0.145],
      [0.056, 0.174],
      [0.0, 0.184],
    ], 28),
    armorMat
  );
  cranium.scale.set(0.92, 1.0, 1.06);
  rig.head.add(cranium);

  // Subtle recessed dark jaw mechanics on lower cheeks (matching concept art)
  for (const side of [-1, 1]) {
    const cheekCut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.015, 0.052, 8),
      cavityMat
    );
    cheekCut.position.set(side * 0.066, -0.024, 0.052);
    cheekCut.rotation.set(0.18, side * 0.42, side * 0.25);
    rig.head.add(cheekCut);

    // Circular ear-drum hubs on both temples
    const earHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.024, 20),
      darkMetalMat
    );
    earHub.rotation.z = Math.PI / 2;
    earHub.position.set(side * 0.096, 0.046, -0.005);
    rig.head.add(earHub);

    const earRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.0055, 8, 20),
      armorMat
    );
    earRing.rotation.y = Math.PI / 2;
    earRing.position.set(side * 0.107, 0.046, -0.005);
    rig.head.add(earRing);
  }

  // Subtle forehead panel crest seam
  const browCrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.072, 0.012),
    darkMetalMat
  );
  browCrest.position.set(0, 0.125, 0.096);
  browCrest.rotation.x = -0.35;
  rig.head.add(browCrest);

  // RIGHT EYE (-X): Cracked cloudy dead circular lens inside dark recessed bezel
  const rightEyeGroup = new THREE.Group();
  rightEyeGroup.position.set(-0.038, 0.045, 0.098);
  rightEyeGroup.rotation.y = -0.26;
  rig.head.add(rightEyeGroup);

  const rightBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.023, 0.005, 10, 24),
    darkMetalMat
  );
  rightEyeGroup.add(rightBezel);

  const rightLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.021, 24),
    crackedLensMat
  );
  rightLens.position.z = 0.002;
  rightEyeGroup.add(rightLens);

  // LEFT EYE (+X): Deep socket + faintly glowing warm amber reserve optic
  const leftEyeGroup = new THREE.Group();
  leftEyeGroup.position.set(0.038, 0.045, 0.098);
  leftEyeGroup.rotation.y = 0.26;
  rig.head.add(leftEyeGroup);

  const leftSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.018, 0.018, 20),
    cavityMat
  );
  leftSocket.rotation.x = Math.PI / 2;
  leftSocket.position.z = -0.005;
  leftEyeGroup.add(leftSocket);

  const leftBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.021, 0.0048, 10, 24),
    darkMetalMat
  );
  leftEyeGroup.add(leftBezel);

  const amberCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.0115, 16, 16),
    amberEyeMat
  );
  amberCore.scale.set(1, 1, 0.55);
  amberCore.position.z = 0.001;
  leftEyeGroup.add(amberCore);

  const glowSpriteMat = new THREE.SpriteMaterial({
    map: glowSpriteTex,
    color: 0xffa64d,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const eyeGlowSprite = new THREE.Sprite(glowSpriteMat);
  eyeGlowSprite.scale.set(0.072, 0.072, 1);
  eyeGlowSprite.position.z = 0.012;
  leftEyeGroup.add(eyeGlowSprite);
  rig.eyeGlowSprite = eyeGlowSprite;

  const eyeLight = new THREE.PointLight(0xff8c30, 0.14, 0.28, 2);
  eyeLight.position.set(0, 0, 0.032);
  leftEyeGroup.add(eyeLight);
  rig.eyeLight = eyeLight;

  // --------------------------------------------------------------------------
  // 5. Arms (Shoulders, Pauldrons, Biceps, Drum Elbows, Forearms, Hands)
  // --------------------------------------------------------------------------
  function buildArm(side) {
    const isLeft = side > 0;
    const shoulderPivot = isLeft ? rig.leftShoulder : rig.rightShoulder;
    const elbowPivot = isLeft ? rig.leftElbow : rig.rightElbow;
    const wristPivot = isLeft ? rig.leftWrist : rig.rightWrist;

    shoulderPivot.position.set(side * 0.242, 0.215, 0);
    rig.chest.add(shoulderPivot);

    // Dark mechanical shoulder ball & collar connector
    const shoulderJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 18, 16),
      darkMetalMat
    );
    shoulderPivot.add(shoulderJoint);

    // Sculpted domed pauldron cap (open-bottom industrial shoulder armor)
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62),
      armorMat
    );
    pauldron.scale.set(0.95, 1.08, 1.02);
    pauldron.position.set(side * 0.018, 0.015, 0);
    pauldron.rotation.z = side * -0.32;
    shoulderPivot.add(pauldron);

    // Signature large circular slotted screw hub on outer pauldron face
    const discHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.018, 20),
      heavyRustMat
    );
    discHub.rotation.z = Math.PI / 2;
    discHub.position.set(side * 0.092, 0.018, 0);
    shoulderPivot.add(discHub);

    const discSlot = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.056, 0.01),
      darkMetalMat
    );
    discSlot.position.set(side * 0.096, 0.018, 0);
    discSlot.rotation.x = 0.55;
    shoulderPivot.add(discSlot);

    // Moss tuft on LEFT pauldron outer edge (matches concept art)
    if (isLeft) {
      const shoulderMoss = createMossTuft(331, 0.62, mossMat, dryGrassMat);
      shoulderMoss.position.set(0.072, 0.072, 0.018);
      shoulderMoss.rotation.z = -0.45;
      shoulderPivot.add(shoulderMoss);
    }

    // Upper arm inner core + tapered armored bicep sleeve
    const bicepCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.04, 0.26, 14),
      darkMetalMat
    );
    bicepCore.position.set(side * 0.008, -0.145, 0);
    shoulderPivot.add(bicepCore);

    const bicepArmor = new THREE.Mesh(
      createLatheFromProfile([
        [0.048, -0.245],
        [0.062, -0.16],
        [0.066, -0.075],
        [0.056, -0.048],
      ], 14),
      armorMat
    );
    bicepArmor.scale.set(0.95, 1, 1.06);
    bicepArmor.position.set(side * 0.012, 0, 0);
    shoulderPivot.add(bicepArmor);

    // Exposed looping copper/rust cable behind RIGHT elbow (matches concept art)
    if (!isLeft) {
      shoulderPivot.add(
        createCableTube(
          [
            [-0.048, -0.11, -0.025],
            [-0.088, -0.195, -0.042],
            [-0.052, -0.275, -0.018],
          ],
          0.009,
          copperCableMat
        )
      );
    }

    // Elbow pivot & twin-ring drum joint
    elbowPivot.position.set(side * 0.01, -0.29, 0);
    shoulderPivot.add(elbowPivot);
    elbowPivot.add(createDrumJoint(0.046, 0.078, darkMetalMat, heavyRustMat, false));

    // Forearm dark mechanical struts + sculpted tapered armored bracer
    const forearmCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.032, 0.24, 14),
      darkMetalMat
    );
    forearmCore.position.set(0, -0.13, 0);
    elbowPivot.add(forearmCore);

    const forearmArmor = new THREE.Mesh(
      createLatheFromProfile([
        [0.042, -0.242],
        [0.052, -0.175],
        [0.062, -0.075],
        [0.052, -0.032],
      ], 14),
      armorMat
    );
    forearmArmor.scale.set(0.96, 1, 1.08);
    elbowPivot.add(forearmArmor);

    // Recessed mechanical side channel on forearm
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8),
      copperCableMat
    );
    strut.position.set(side * 0.046, -0.135, 0.014);
    elbowPivot.add(strut);

    // Moss wisp on LEFT forearm cuff (matches concept art)
    if (isLeft) {
      const armMoss = createMossTuft(409, 0.46, mossMat, dryGrassMat);
      armMoss.position.set(0.032, -0.175, 0.038);
      armMoss.rotation.x = 0.6;
      elbowPivot.add(armMoss);
    }

    // Wrist & Articulated Mechanical Hand
    wristPivot.position.set(0, -0.26, 0);
    elbowPivot.add(wristPivot);

    const wristCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.028, 0.034, 12),
      darkMetalMat
    );
    wristPivot.add(wristCuff);

    // Palm + armored backplate
    const palm = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.072, 0.068),
      darkMetalMat
    );
    palm.position.set(0, -0.045, 0.005);
    wristPivot.add(palm);

    const handGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.066, 0.064),
      heavyRustMat
    );
    handGuard.position.set(side * 0.016, -0.044, 0.005);
    wristPivot.add(handGuard);

    // 4 articulated slightly curled mechanical fingers
    const fingerOffsets = [
      { z: 0.024, len: 0.066, curl: 0.32 },
      { z: 0.008, len: 0.072, curl: 0.38 },
      { z: -0.008, len: 0.068, curl: 0.44 },
      { z: -0.023, len: 0.056, curl: 0.5 },
    ];
    for (const f of fingerOffsets) {
      const fingerBase = new THREE.Group();
      fingerBase.position.set(0, -0.08, f.z);
      fingerBase.rotation.z = side * -f.curl * 0.55;
      wristPivot.add(fingerBase);

      const seg1 = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, f.len * 0.54, 0.013),
        heavyRustMat
      );
      seg1.position.y = -f.len * 0.27;
      fingerBase.add(seg1);

      const knuckle = new THREE.Group();
      knuckle.position.y = -f.len * 0.54;
      knuckle.rotation.z = side * -f.curl * 0.72;
      fingerBase.add(knuckle);

      const seg2 = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, f.len * 0.46, 0.011),
        darkMetalMat
      );
      seg2.position.y = -f.len * 0.23;
      knuckle.add(seg2);
    }

    // Opposable thumb
    const thumb = new THREE.Group();
    thumb.position.set(side * -0.012, -0.042, 0.036);
    thumb.rotation.set(0.45, 0, side * -0.35);
    wristPivot.add(thumb);

    const thumbMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.048, 0.014),
      heavyRustMat
    );
    thumbMesh.position.y = -0.024;
    thumb.add(thumbMesh);
  }

  buildArm(-1); // Right arm
  buildArm(1);  // Left arm

  // --------------------------------------------------------------------------
  // 6. Legs (Hip Drum, Tapered Thigh, Knee Drum + Shield, Greave, Boot)
  // --------------------------------------------------------------------------
  function buildLeg(side) {
    const isLeft = side > 0;
    const hipPivot = isLeft ? rig.leftHip : rig.rightHip;
    const kneePivot = isLeft ? rig.leftKnee : rig.rightKnee;
    const anklePivot = isLeft ? rig.leftAnkle : rig.rightAnkle;

    hipPivot.position.set(side * 0.14, -0.02, 0);
    rig.pelvis.add(hipPivot);

    // Signature large circular outer hip drum joint
    const hipDrum = createDrumJoint(0.064, 0.088, darkMetalMat, heavyRustMat, false);
    hipDrum.position.set(side * 0.025, 0, 0);
    hipPivot.add(hipDrum);

    // Inner thigh hydraulic rod & dark mechanical core
    const thighCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.048, 0.38, 16),
      darkMetalMat
    );
    thighCore.position.set(0, -0.21, 0);
    hipPivot.add(thighCore);

    // Sculpted tapered armored thigh plate
    const thighArmor = new THREE.Mesh(
      createLatheFromProfile([
        [0.062, -0.375],
        [0.078, -0.26],
        [0.088, -0.12],
        [0.082, -0.04],
        [0.064, 0.015],
      ], 18),
      armorMat
    );
    thighArmor.scale.set(0.96, 1, 1.08);
    thighArmor.position.set(side * 0.006, 0, 0.005);
    hipPivot.add(thighArmor);

    // Inner groin hose
    hipPivot.add(
      createCableTube(
        [
          [side * -0.052, -0.02, 0.01],
          [side * -0.062, -0.09, 0.022],
          [side * -0.042, -0.15, 0.012],
        ],
        0.01,
        copperCableMat
      )
    );

    // Knee pivot & drum + angular hexagonal kneecap shield
    kneePivot.position.set(0, -0.42, 0);
    hipPivot.add(kneePivot);

    const kneeDrum = createDrumJoint(0.054, 0.112, darkMetalMat, heavyRustMat, false);
    kneePivot.add(kneeDrum);

    const kneeGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.042, 0.105, 6),
      heavyRustMat
    );
    kneeGuard.scale.set(1.05, 1, 0.56);
    kneeGuard.position.set(0, -0.005, 0.056);
    kneeGuard.rotation.x = 0.14;
    kneePivot.add(kneeGuard);

    // Shin dark shaft + athletic tapered armored greave
    const shinCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.038, 0.37, 14),
      darkMetalMat
    );
    shinCore.position.set(0, -0.205, 0);
    kneePivot.add(shinCore);

    const shinGreave = new THREE.Mesh(
      createLatheFromProfile([
        [0.054, -0.375],
        [0.062, -0.26],
        [0.078, -0.12],
        [0.072, -0.05],
        [0.052, -0.03],
      ], 16),
      armorMat
    );
    shinGreave.scale.set(0.92, 1, 1.14);
    shinGreave.position.set(0, 0, 0.008);
    kneePivot.add(shinGreave);

    // Sharp front shin ridge armor strip
    const shinRidge = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.28, 0.032),
      heavyRustMat
    );
    shinRidge.position.set(0, -0.20, 0.066);
    shinRidge.rotation.x = -0.06;
    kneePivot.add(shinRidge);

    // Concept-art moss tufts on right outer knee/shin & ankle, plus left knee
    if (!isLeft) {
      const kneeMoss = createMossTuft(607, 0.78, mossMat, dryGrassMat);
      kneeMoss.position.set(-0.062, -0.055, 0.038);
      kneeMoss.rotation.z = 0.58;
      kneePivot.add(kneeMoss);

      const ankleMoss = createMossTuft(653, 0.52, mossMat, dryGrassMat);
      ankleMoss.position.set(-0.056, -0.32, 0.02);
      ankleMoss.rotation.z = 0.75;
      kneePivot.add(ankleMoss);
    } else {
      const leftKneeMoss = createMossTuft(701, 0.48, mossMat, dryGrassMat);
      leftKneeMoss.position.set(-0.025, -0.06, 0.065);
      leftKneeMoss.rotation.x = 0.45;
      kneePivot.add(leftKneeMoss);

      // Exposed trailing hose behind left ankle/calf (matches concept art!)
      kneePivot.add(
        createCableTube(
          [
            [-0.015, -0.27, -0.056],
            [-0.028, -0.34, -0.088],
            [-0.01, -0.395, -0.052],
          ],
          0.0095,
          hoseMat
        )
      );
    }

    // Ankle pivot & Heavy Grounded Industrial Boot (sole bottom at y = -0.11)
    anklePivot.position.set(0, -0.41, 0);
    kneePivot.add(anklePivot);

    const ankleDrum = createDrumJoint(0.038, 0.098, darkMetalMat, heavyRustMat, false);
    anklePivot.add(ankleDrum);

    // Sloped armored instep bridge
    const instep = new THREE.Mesh(
      new THREE.BoxGeometry(0.102, 0.064, 0.135),
      armorMat
    );
    instep.position.set(0, -0.048, 0.046);
    instep.rotation.x = 0.34;
    anklePivot.add(instep);

    // Broad armored toe block (bottom sits at y = -0.11)
    const toeBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.112, 0.048, 0.135),
      heavyRustMat
    );
    toeBox.position.set(0, -0.086, 0.095);
    anklePivot.add(toeBox);

    // Front bevel toe bumper
    const toeCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.104, 0.036, 0.048),
      darkMetalMat
    );
    toeCap.position.set(0, -0.092, 0.165);
    toeCap.rotation.x = 0.25;
    anklePivot.add(toeCap);

    // Solid mechanical heel block (bottom sits at y = -0.11)
    const heelBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.052, 0.095),
      heavyRustMat
    );
    heelBlock.position.set(0, -0.084, -0.028);
    anklePivot.add(heelBlock);

    // Dark rubberized tread sole plate (y = -0.11 bottom)
    const solePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.116, 0.016, 0.255),
      darkMetalMat
    );
    solePlate.position.set(0, -0.102, 0.055);
    anklePivot.add(solePlate);

    // Invisible sole contact markers for mathematically exact floor-pinning
    const heelMarker = new THREE.Object3D();
    heelMarker.position.set(0, -0.11, -0.068);
    anklePivot.add(heelMarker);

    const toeMarker = new THREE.Object3D();
    toeMarker.position.set(0, -0.11, 0.18);
    anklePivot.add(toeMarker);

    rig.soleMarkers.push(heelMarker, toeMarker);
  }

  buildLeg(-1); // Right leg
  buildLeg(1);  // Left leg

  enableShadows(robotRoot);
  return rig;
}

// ============================================================================
// Scattered Ground Rust Flakes & Studio Floor
// ============================================================================

function buildStudioEnvironment(scene) {
  const floorTex = createFloorTextures(512);

  // Soft seamless circular studio floor disc
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    color: 0xb2aca2,
    roughness: 0.94,
    metalness: 0.04,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Scattered rust flakes & metallic debris chips on floor (matching concept art base!)
  const flakeCount = 28;
  const flakeMat = new THREE.MeshStandardMaterial({
    color: 0x5d4738,
    roughness: 0.94,
    metalness: 0.18,
  });
  const flakeGroup = new THREE.Group();
  const flakes = [];
  const rand = mulberry32(888);

  for (let i = 0; i < flakeCount; i++) {
    const r = 0.008 + rand() * 0.024;
    const flake = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), flakeMat);
    const fx = (rand() - 0.5) * 1.9;
    const fz = (rand() - 0.5) * 2.8;
    flake.position.set(fx, r * 0.28, fz);
    flake.scale.set(1.3 + rand() * 0.8, 0.24 + rand() * 0.18, 1.0 + rand() * 0.7);
    flake.rotation.y = rand() * Math.PI * 2;
    flake.castShadow = true;
    flake.receiveShadow = true;
    flakeGroup.add(flake);
    flakes.push(flake);
  }
  scene.add(flakeGroup);

  return { floorTex, flakes };
}

// ============================================================================
// Biomechanical Walk, Idle & Concept Pose Solver
// ============================================================================

function evaluateLegWalk(phase, isRight) {
  // phase in [0, 2*PI):
  //   0      = heel strike (leg forward)
  //   PI/2   = mid stance (vertical under hip)
  //   PI     = toe-off (leg behind)
  //   3*PI/2 = mid swing (knee lifted passing under hip)
  const p = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

  // Hip pitch: negative = leg forward (+Z), positive = leg back (-Z)
  const hipBase = -0.39 * Math.cos(p) - 0.04 * Math.sin(2 * p) - 0.02;

  // Knee flexion (always >= 0): shock absorption right after heel strike + strong swing lift
  const impactFlex = Math.exp(-Math.pow((p - 0.42) / 0.42, 2)) * 0.16;
  const swingBell = Math.exp(-Math.pow((p - 4.55) / 0.88, 2));
  const maxSwingKnee = isRight ? 0.76 : 0.90; // subtle rust stiffness in right knee
  const knee = 0.06 + impactFlex + swingBell * maxSwingKnee;

  // Ankle pitch: negative = toes up (dorsiflexion), positive = toes down (plantarflexion)
  const heelStrikeLift = -Math.exp(-Math.pow(Math.min(p, Math.PI * 2 - p) / 0.48, 2)) * 0.15;
  const toeOffPush = Math.exp(-Math.pow((p - 3.15) / 0.52, 2)) * 0.30;
  const swingClearance = -Math.exp(-Math.pow((p - 4.75) / 0.75, 2)) * 0.14;
  const ankle = heelStrikeLift + toeOffPush + swingClearance;

  return { hipX: hipBase, kneeX: knee, ankleX: ankle };
}

function computeTargetPose(mode, walkPhase, idleTime) {
  if (mode === 'concept') {
    // Matches the exact 3/4 turnaround stance of rusted-robot.jpg
    return {
      pelvisX: 0,
      pelvisYRot: 0.05,
      pelvisZRot: -0.02,
      chestX: 0.03,
      chestY: -0.04,
      chestZ: 0.02,
      headX: 0.06,
      headY: -0.07,
      headZ: -0.025,
      lHipX: 0.08,
      lHipZ: 0.045,
      lKneeX: 0.12,
      lAnkleX: -0.14,
      lAnkleY: 0.14,
      rHipX: -0.06,
      rHipZ: -0.035,
      rKneeX: 0.08,
      rAnkleX: -0.02,
      rAnkleY: -0.08,
      lShoulderX: 0.07,
      lShoulderZ: 0.12,
      lElbowX: -0.26,
      rShoulderX: -0.04,
      rShoulderZ: -0.13,
      rElbowX: -0.22,
    };
  }

  if (mode === 'idle') {
    const breath = Math.sin(idleTime * 1.45);
    const sway = Math.sin(idleTime * 0.72);
    const scan = Math.sin(idleTime * 0.55) * 0.18 + Math.sin(idleTime * 1.3) * 0.04;
    return {
      pelvisX: sway * 0.012,
      pelvisYRot: sway * 0.03,
      pelvisZRot: -sway * 0.015,
      chestX: 0.035 + breath * 0.018,
      chestY: -sway * 0.04,
      chestZ: sway * 0.015,
      headX: 0.05 + breath * 0.015,
      headY: scan,
      headZ: -sway * 0.025,
      lHipX: 0.06,
      lHipZ: 0.04,
      lKneeX: 0.11 + breath * 0.012,
      lAnkleX: -0.12,
      lAnkleY: 0.12,
      rHipX: -0.05,
      rHipZ: -0.035,
      rKneeX: 0.08 + breath * 0.012,
      rAnkleX: -0.02,
      rAnkleY: -0.07,
      lShoulderX: 0.05 - breath * 0.02,
      lShoulderZ: 0.12 + breath * 0.018,
      lElbowX: -0.25 - breath * 0.025,
      rShoulderX: -0.03 - breath * 0.02,
      rShoulderZ: -0.12 - breath * 0.018,
      rElbowX: -0.22 - breath * 0.025,
    };
  }

  // Default: Grounded Weighted Industrial Walk Cycle
  const leftLeg = evaluateLegWalk(walkPhase, false);
  const rightLeg = evaluateLegWalk(walkPhase + Math.PI, true);

  // Pelvis sway & counter-rotation synced to stance leg
  const pelvisX = Math.sin(walkPhase) * 0.034;
  const pelvisZRot = -Math.sin(walkPhase) * 0.042;
  const pelvisYRot = -Math.cos(walkPhase) * 0.095;

  // Torso forward lean & counter-twist against pelvis
  const chestX = 0.062 + Math.abs(Math.sin(walkPhase)) * 0.018;
  const chestY = Math.cos(walkPhase) * 0.145;
  const chestZ = Math.sin(walkPhase) * 0.036;

  // Head gently stabilizes gaze while nodding subtly with footsteps
  const headX = -0.025 + Math.cos(walkPhase * 2) * 0.022;
  const headY = -Math.cos(walkPhase) * 0.06 + Math.sin(walkPhase * 0.35) * 0.045;
  const headZ = -Math.sin(walkPhase) * 0.02;

  // Counter-phase arm swing (left arm swings back when left leg swings forward)
  const lShoulderX = 0.30 * Math.cos(walkPhase) + 0.02;
  const rShoulderX = -0.30 * Math.cos(walkPhase) + 0.02;

  // Elbows always bend forward (negative X), deeper on forward swing
  const lElbowX = -0.30 + Math.min(0, lShoulderX) * 0.72 - 0.06 * Math.sin(walkPhase);
  const rElbowX = -0.30 + Math.min(0, rShoulderX) * 0.72 + 0.06 * Math.sin(walkPhase);

  return {
    pelvisX,
    pelvisYRot,
    pelvisZRot,
    chestX,
    chestY,
    chestZ,
    headX,
    headY,
    headZ,
    lHipX: leftLeg.hipX,
    lHipZ: 0.022,
    lKneeX: leftLeg.kneeX,
    lAnkleX: leftLeg.ankleX,
    lAnkleY: 0.05,
    rHipX: rightLeg.hipX,
    rHipZ: -0.022,
    rKneeX: rightLeg.kneeX,
    rAnkleX: rightLeg.ankleX,
    rAnkleY: -0.05,
    lShoulderX,
    lShoulderZ: 0.11,
    lElbowX,
    rShoulderX,
    rShoulderZ: -0.11,
    rElbowX,
  };
}

// ============================================================================
// Main Viewport Bootstrap
// ============================================================================

function initViewer() {
  const container = document.getElementById('viewport-3d');
  const loadingEl = document.getElementById('viewport-loading');
  const errorEl = document.getElementById('viewport-error');
  const statusTag = document.getElementById('viewport-status-tag');

  if (!container) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    if (loadingEl) loadingEl.hidden = true;
    if (errorEl) errorEl.hidden = false;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth || 640, container.clientHeight || 540, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'viewport-canvas';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8e8980);
  scene.fog = new THREE.Fog(0x8e8980, 5.2, 13.5);

  // Subtle studio IBL environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  // Camera framed to match the concept art's 3/4 turnaround angle
  const defaultCameraPos = new THREE.Vector3(-1.12, 1.18, 2.95);
  const defaultTarget = new THREE.Vector3(0, 0.94, 0);

  const camera = new THREE.PerspectiveCamera(
    36,
    (container.clientWidth || 640) / (container.clientHeight || 540),
    0.1,
    30
  );
  camera.position.copy(defaultCameraPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(defaultTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.minDistance = 1.5;
  controls.maxDistance = 5.4;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  // Three-point overcast studio lighting matching the concept illustration
  const hemiLight = new THREE.HemisphereLight(0xd8dfe4, 0x5c5347, 0.72);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.05);
  keyLight.position.set(-2.6, 4.4, 3.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -1.6;
  keyLight.shadow.camera.right = 1.6;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -0.6;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.015;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xb7cad8, 0.78);
  fillLight.position.set(3.2, 2.2, 1.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xf3d4b2, 0.95);
  rimLight.position.set(1.6, 2.8, -3.4);
  scene.add(rimLight);

  // Build environment & robot rig
  const env = buildStudioEnvironment(scene);
  const rig = buildRustedRobot();
  scene.add(rig.root);

  // Animation state
  const state = {
    mode: 'walk', // 'walk' | 'idle' | 'concept'
    playing: true,
    speed: 1.0,
    turntable: false,
    walkPhase: 0.4,
    idleTime: 0,
    elapsed: 0,
    pose: computeTargetPose('walk', 0.4, 0),
  };

  // Wire UI Controls
  const modeWalkBtn = document.getElementById('mode-walk');
  const modeIdleBtn = document.getElementById('mode-idle');
  const modeConceptBtn = document.getElementById('mode-concept');
  const playBtn = document.getElementById('toggle-play');
  const turntableBtn = document.getElementById('toggle-turntable');
  const resetBtn = document.getElementById('reset-camera');
  const speedBtns = document.querySelectorAll('.ctrl-speed');

  function updateStatusLabel() {
    if (!statusTag) return;
    if (state.mode === 'walk') {
      statusTag.textContent = state.playing
        ? `3D INTERACTIVE RENDER // WALKING (${state.speed}\u00d7)`
        : '3D INTERACTIVE RENDER // PAUSED';
    } else if (state.mode === 'idle') {
      statusTag.textContent = state.playing
        ? '3D INTERACTIVE RENDER // IDLE'
        : '3D INTERACTIVE RENDER // PAUSED';
    } else {
      statusTag.textContent = '3D INTERACTIVE RENDER // CONCEPT POSE';
    }
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    if (modeWalkBtn) modeWalkBtn.classList.toggle('is-active', nextMode === 'walk');
    if (modeIdleBtn) modeIdleBtn.classList.toggle('is-active', nextMode === 'idle');
    if (modeConceptBtn) modeConceptBtn.classList.toggle('is-active', nextMode === 'concept');
    updateStatusLabel();
  }

  if (modeWalkBtn) modeWalkBtn.addEventListener('click', () => setMode('walk'));
  if (modeIdleBtn) modeIdleBtn.addEventListener('click', () => setMode('idle'));
  if (modeConceptBtn) modeConceptBtn.addEventListener('click', () => setMode('concept'));

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      state.playing = !state.playing;
      playBtn.textContent = state.playing ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', String(!state.playing));
      playBtn.classList.toggle('is-active', !state.playing);
      updateStatusLabel();
    });
  }

  if (turntableBtn) {
    turntableBtn.addEventListener('click', () => {
      state.turntable = !state.turntable;
      controls.autoRotate = state.turntable;
      controls.autoRotateSpeed = 1.4;
      turntableBtn.classList.toggle('is-active', state.turntable);
      turntableBtn.setAttribute('aria-pressed', String(state.turntable));
    });
  }

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSpeed = parseFloat(btn.dataset.speed || '1');
      if (!Number.isNaN(nextSpeed)) {
        state.speed = nextSpeed;
        speedBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        updateStatusLabel();
      }
    });
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      camera.position.copy(defaultCameraPos);
      controls.target.copy(defaultTarget);
      controls.update();
    });
  }

  // Resize handling (deferred to rAF to avoid ResizeObserver loop warnings)
  let resizeQueued = false;
  function handleResize() {
    resizeQueued = false;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const resizeObserver = new ResizeObserver(() => {
    if (!resizeQueued) {
      resizeQueued = true;
      requestAnimationFrame(handleResize);
    }
  });
  resizeObserver.observe(container);

  // Reusable temp vector for sole floor-pinning
  const tmpSole = new THREE.Vector3();
  let lastTime = performance.now();

  function applyPoseAndPinFloor(pose) {
    rig.pelvis.position.x = pose.pelvisX;
    rig.pelvis.rotation.set(0, pose.pelvisYRot, pose.pelvisZRot);

    rig.chest.rotation.set(pose.chestX, pose.chestY, pose.chestZ);
    rig.head.rotation.set(pose.headX, pose.headY, pose.headZ);

    rig.leftHip.rotation.set(pose.lHipX, 0, pose.lHipZ);
    rig.leftKnee.rotation.set(pose.lKneeX, 0, 0);
    rig.leftAnkle.rotation.set(pose.lAnkleX, pose.lAnkleY, 0);

    rig.rightHip.rotation.set(pose.rHipX, 0, pose.rHipZ);
    rig.rightKnee.rotation.set(pose.rKneeX, 0, 0);
    rig.rightAnkle.rotation.set(pose.rAnkleX, pose.rAnkleY, 0);

    rig.leftShoulder.rotation.set(pose.lShoulderX, 0, pose.lShoulderZ);
    rig.leftElbow.rotation.set(pose.lElbowX, 0, 0);

    rig.rightShoulder.rotation.set(pose.rShoulderX, 0, pose.rShoulderZ);
    rig.rightElbow.rotation.set(pose.rElbowX, 0, 0);

    // Pin lowest foot contact marker exactly to y = 0.0
    rig.root.position.y = 0;
    rig.root.updateMatrixWorld(true);
    let minY = Infinity;
    for (const marker of rig.soleMarkers) {
      marker.getWorldPosition(tmpSole);
      if (tmpSole.y < minY) minY = tmpSole.y;
    }
    if (Number.isFinite(minY)) {
      rig.root.position.y = -minY;
    }
  }

  function animate(now) {
    requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    state.elapsed += dt;

    if (state.playing) {
      if (state.mode === 'walk') {
        // ~0.92 full stride cycles/sec at 1x speed (deliberate industrial gait)
        const omega = Math.PI * 2 * 0.92 * state.speed;
        state.walkPhase = (state.walkPhase + omega * dt) % (Math.PI * 2);

        // Scroll studio floor & rust flakes backward in sync with stride speed
        const groundSpeed = 0.98 * state.speed;
        env.floorTex.offset.y = (env.floorTex.offset.y + groundSpeed * dt * 0.24) % 1;
        for (const flake of env.flakes) {
          flake.position.z -= groundSpeed * dt;
          if (flake.position.z < -1.4) {
            flake.position.z += 2.8;
          }
        }
      } else if (state.mode === 'idle') {
        state.idleTime += dt * state.speed;
      }
    }

    // Smoothly blend toward current mode's target pose
    const targetPose = computeTargetPose(state.mode, state.walkPhase, state.idleTime);
    const blend = 1 - Math.exp(-9 * dt);
    for (const key of Object.keys(state.pose)) {
      state.pose[key] = mix(state.pose[key], targetPose[key], blend);
    }

    applyPoseAndPinFloor(state.pose);

    // Subtle organic low-voltage amber eye flicker
    const t = state.elapsed;
    const flicker =
      0.86 +
      0.08 * Math.sin(t * 3.7) +
      0.04 * Math.sin(t * 11.3) +
      (Math.sin(t * 23.0) > 0.96 ? -0.26 : 0);
    rig.amberEyeMat.emissiveIntensity = 2.6 * flicker;
    if (rig.eyeLight) rig.eyeLight.intensity = 0.14 * flicker;
    if (rig.eyeGlowSprite) {
      rig.eyeGlowSprite.material.opacity = clamp(0.72 * flicker, 0.38, 0.85);
    }

    controls.update();
    renderer.render(scene, camera);
  }

  // Render first frame before hiding overlay
  applyPoseAndPinFloor(state.pose);
  renderer.render(scene, camera);
  if (loadingEl) loadingEl.hidden = true;
  updateStatusLabel();

  requestAnimationFrame(animate);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initViewer);
} else {
  initViewer();
}
