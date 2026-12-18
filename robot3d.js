import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function createRustedArmorTextures() {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = bumpCanvas.width = size;
  colorCanvas.height = roughCanvas.height = bumpCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');
  const rand = mulberry32(4219);

  // Base faded slate-blue industrial enamel
  cCtx.fillStyle = '#798e9e';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(148, 148, 148)';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(140, 140, 140)';
  bCtx.fillRect(0, 0, size, size);

  // Subtle sun-bleached mottling
  for (let i = 0; i < 480; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 36;
    const light = rand() > 0.48;
    cCtx.fillStyle = light ? 'rgba(154, 170, 180, 0.14)' : 'rgba(84, 102, 116, 0.16)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    rCtx.fillStyle = light ? 'rgba(175, 175, 175, 0.12)' : 'rgba(128, 128, 128, 0.12)';
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Panel seams and rivets
  cCtx.strokeStyle = 'rgba(42, 34, 29, 0.48)';
  cCtx.lineWidth = 2;
  bCtx.strokeStyle = 'rgb(65, 65, 65)';
  bCtx.lineWidth = 2.5;
  for (const pos of [128, 256, 384]) {
    cCtx.beginPath();
    cCtx.moveTo(0, pos);
    cCtx.lineTo(size, pos);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(0, pos);
    bCtx.lineTo(size, pos);
    bCtx.stroke();

    // Rainwater rust streaks bleeding downward from seams
    for (let s = 0; s < 14; s++) {
      const sx = rand() * size;
      const len = 18 + rand() * 72;
      const w = 1.5 + rand() * 4.5;
      const grad = cCtx.createLinearGradient(sx, pos, sx, pos + len);
      grad.addColorStop(0, 'rgba(120, 52, 22, 0.65)');
      grad.addColorStop(0.5, 'rgba(138, 66, 28, 0.28)');
      grad.addColorStop(1, 'rgba(138, 66, 28, 0)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(sx, pos, w, len);
    }
  }

  // Flaky rust patches (outer dark oxidation + burnt orange core + pitted steel)
  const rustPalette = [
    'rgba(108, 46, 22, 0.72)',
    'rgba(148, 68, 29, 0.68)',
    'rgba(176, 88, 36, 0.56)',
    'rgba(78, 38, 24, 0.74)'
  ];
  for (let i = 0; i < 210; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const radius = 6 + rand() * 28;
    const points = 6 + Math.floor(rand() * 5);

    const drawBlob = (ctx, scale, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let p = 0; p < points; p++) {
        const ang = (p / points) * Math.PI * 2;
        const rad = radius * scale * (0.65 + rand() * 0.55);
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    drawBlob(cCtx, 1.0, rustPalette[Math.floor(rand() * rustPalette.length)]);
    drawBlob(rCtx, 1.0, 'rgba(238, 238, 238, 0.78)');
    drawBlob(bCtx, 1.0, 'rgba(92, 92, 92, 0.75)');

    if (rand() > 0.55) {
      drawBlob(cCtx, 0.48, 'rgba(196, 102, 42, 0.62)');
      drawBlob(bCtx, 0.48, 'rgba(165, 165, 165, 0.55)');
    }
  }

  // Fine granular corrosion speckles and bare scratched steel flecks
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.5;
    if (rand() > 0.22) {
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(95, 42, 20, 0.55)' : 'rgba(166, 80, 34, 0.45)';
      rCtx.fillStyle = 'rgba(240, 240, 240, 0.6)';
      bCtx.fillStyle = 'rgba(85, 85, 85, 0.55)';
    } else {
      // Bare metal scratch highlight
      cCtx.fillStyle = 'rgba(182, 186, 190, 0.55)';
      rCtx.fillStyle = 'rgba(88, 88, 88, 0.75)';
      bCtx.fillStyle = 'rgba(185, 185, 185, 0.6)';
    }
    cCtx.fillRect(x, y, s, s);
    rCtx.fillRect(x, y, s, s);
    bCtx.fillRect(x, y, s, s);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap, bumpMap };
}

function createDarkFrameTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = size;
  colorCanvas.height = roughCanvas.height = size;

  const cCtx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');
  const rand = mulberry32(9911);

  cCtx.fillStyle = '#332f2c';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(165, 165, 165)';
  rCtx.fillRect(0, 0, size, size);

  // Ribbed mechanical grooves
  for (let y = 0; y < size; y += 16) {
    cCtx.fillStyle = 'rgba(20, 18, 16, 0.5)';
    cCtx.fillRect(0, y, size, 4);
    cCtx.fillStyle = 'rgba(88, 76, 66, 0.25)';
    cCtx.fillRect(0, y + 4, size, 2);
  }

  // Rust dust in crevices
  for (let i = 0; i < 400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 5;
    cCtx.fillStyle = rand() > 0.4 ? 'rgba(130, 58, 25, 0.35)' : 'rgba(62, 56, 52, 0.45)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    rCtx.fillStyle = 'rgba(220, 220, 220, 0.35)';
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

function createCrackedEyeTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Cloudy pale glass radial fill
  const grad = ctx.createRadialGradient(size * 0.45, size * 0.42, 10, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0, '#c8ccd0');
  grad.addColorStop(0.55, '#8f969c');
  grad.addColorStop(1, '#3e4246');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric aperture ring
  ctx.strokeStyle = 'rgba(40, 44, 48, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  // Radial spiderweb fractures from off-center impact point
  const ix = size * 0.44;
  const iy = size * 0.48;
  ctx.strokeStyle = 'rgba(22, 20, 18, 0.9)';
  ctx.lineWidth = 3;
  const angles = [0.2, 0.95, 1.75, 2.55, 3.3, 4.15, 5.1, 5.8];
  for (const ang of angles) {
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    const midR = size * 0.22;
    const endR = size * 0.49;
    ctx.lineTo(ix + Math.cos(ang + 0.08) * midR, iy + Math.sin(ang + 0.08) * midR);
    ctx.lineTo(ix + Math.cos(ang - 0.05) * endR, iy + Math.sin(ang - 0.05) * endR);
    ctx.stroke();
  }

  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(28, 25, 22, 0.65)';
  ctx.beginPath();
  ctx.arc(ix, iy, size * 0.16, 0.1, Math.PI * 1.6);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(7331);

  ctx.clearRect(0, 0, size, size);

  // Subtle dusty grit and rust flakes scattered uniformly so scrolling wraps seamlessly
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 5;
    const h = 1 + rand() * 3;
    const isRust = rand() > 0.35;
    ctx.fillStyle = isRust ? 'rgba(136, 66, 30, 0.34)' : 'rgba(62, 58, 52, 0.28)';
    ctx.fillRect(x, y, w, h);
  }

  // Faint studio ground lines for clear walk-motion perception
  ctx.strokeStyle = 'rgba(84, 78, 72, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 0; y < size; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createFloorAlphaMap() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.65, '#888888');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createStencilTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(5150);

  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(232, 226, 214, 0.42)';
  ctx.font = 'bold 42px monospace';
  ctx.fillText('74', 24, 62);
  ctx.fillRect(24, 72, 68, 8);

  // Scratch/chip away parts of the stencil for age
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.beginPath();
    ctx.arc(rand() * 128, rand() * 128, 2 + rand() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addMossTuft(parent, pos, rot, scale, material, seed) {
  const rand = mulberry32(seed);
  const tuft = new THREE.Group();
  tuft.position.copy(pos);
  tuft.rotation.set(rot.x, rot.y, rot.z);
  tuft.scale.setScalar(scale);

  // Clump base
  const base = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), material);
  base.scale.set(1.2, 0.55, 1.0);
  base.castShadow = true;
  tuft.add(base);

  // Dried grass blades
  const bladeGeo = new THREE.ConeGeometry(0.0045, 0.048, 4);
  bladeGeo.translate(0, 0.024, 0);
  for (let i = 0; i < 11; i++) {
    const blade = new THREE.Mesh(bladeGeo, material);
    blade.position.set((rand() - 0.5) * 0.02, 0.004, (rand() - 0.5) * 0.02);
    blade.rotation.set((rand() - 0.5) * 0.9, rand() * Math.PI * 2, (rand() - 0.5) * 0.9);
    blade.scale.set(0.8 + rand() * 0.5, 0.7 + rand() * 0.8, 0.8 + rand() * 0.5);
    tuft.add(blade);
  }
  parent.add(tuft);
}

function createTubeCable(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 14, radius, 8, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildRobot() {
  const armorTex = createRustedArmorTextures();
  const darkTex = createDarkFrameTextures();
  const crackedEyeTex = createCrackedEyeTexture();
  const stencilTex = createStencilTexture();

  const armorMat = new THREE.MeshStandardMaterial({
    map: armorTex.map,
    roughnessMap: armorTex.roughnessMap,
    bumpMap: armorTex.bumpMap,
    bumpScale: 0.014,
    metalness: 0.42,
    roughness: 0.84
  });

  const darkFrameMat = new THREE.MeshStandardMaterial({
    map: darkTex.map,
    roughnessMap: darkTex.roughnessMap,
    metalness: 0.58,
    roughness: 0.72
  });

  const rustCavityMat = new THREE.MeshStandardMaterial({
    color: 0x3b1f14,
    metalness: 0.35,
    roughness: 0.94
  });

  const copperWireMat = new THREE.MeshStandardMaterial({
    color: 0x735b43,
    metalness: 0.65,
    roughness: 0.48
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x7b7e53,
    metalness: 0.0,
    roughness: 0.96
  });

  const crackedEyeMat = new THREE.MeshStandardMaterial({
    map: crackedEyeTex,
    roughness: 0.32,
    metalness: 0.1
  });

  const amberEyeMat = new THREE.MeshStandardMaterial({
    color: 0xe38a36,
    emissive: 0xff8a24,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.1
  });

  const stencilMat = new THREE.MeshBasicMaterial({
    map: stencilTex,
    transparent: true,
    depthWrite: false
  });

  const robotRoot = new THREE.Group();

  // Pelvis (root hip height y = 0.92 above floor)
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.92, 0);
  robotRoot.add(pelvisGroup);

  // Pelvis sculpted armor core
  const pelvisCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.115, 0.15, 14),
    armorMat
  );
  pelvisCore.scale.set(1.15, 1, 0.85);
  pelvisCore.position.y = 0.01;
  pelvisCore.castShadow = true;
  pelvisCore.receiveShadow = true;
  pelvisGroup.add(pelvisCore);

  // Central pelvic codpiece armor
  const pelvisFront = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.14, 0.16),
    armorMat
  );
  pelvisFront.position.set(0, -0.02, 0.03);
  pelvisFront.castShadow = true;
  pelvisGroup.add(pelvisFront);

  // Hip side mechanical sockets
  for (const side of [-1, 1]) {
    const hipRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.05, 14),
      darkFrameMat
    );
    hipRing.rotation.z = Math.PI / 2;
    hipRing.position.set(side * 0.135, 0, 0);
    hipRing.castShadow = true;
    pelvisGroup.add(hipRing);
  }

  // Spine & segmented abdomen
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.08, 0);
  pelvisGroup.add(spineGroup);

  const spineColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.085, 0.24, 12),
    darkFrameMat
  );
  spineColumn.position.y = 0.11;
  spineColumn.castShadow = true;
  spineGroup.add(spineColumn);

  // 4 segmented ribbed abdomen plates
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 + t * 0.025, 0.105 + t * 0.022, 0.042, 12),
      i % 2 === 0 ? darkFrameMat : armorMat
    );
    plate.scale.set(1.12, 1, 0.84);
    plate.position.set(0, 0.035 + i * 0.052, 0.01);
    plate.castShadow = true;
    plate.receiveShadow = true;
    spineGroup.add(plate);
  }

  // Flanking waist cables
  for (const side of [-1, 1]) {
    spineGroup.add(
      createTubeCable(
        [
          new THREE.Vector3(side * 0.125, -0.02, 0.02),
          new THREE.Vector3(side * 0.145, 0.09, 0.035),
          new THREE.Vector3(side * 0.13, 0.2, 0.015)
        ],
        0.011,
        darkFrameMat
      )
    );
  }

  // Front waist moss tuft
  addMossTuft(
    spineGroup,
    new THREE.Vector3(-0.045, 0.02, 0.115),
    new THREE.Euler(0.35, 0, 0.1),
    0.9,
    mossMat,
    101
  );

  // Chest group
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.23, 0);
  spineGroup.add(chestGroup);

  // Main contoured torso shell via LatheGeometry scaled anatomically
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.135, 0.01),
    new THREE.Vector2(0.175, 0.08),
    new THREE.Vector2(0.195, 0.17),
    new THREE.Vector2(0.185, 0.24),
    new THREE.Vector2(0.125, 0.29),
    new THREE.Vector2(0.075, 0.305),
    new THREE.Vector2(0.0, 0.305)
  ];
  const chestGeo = new THREE.LatheGeometry(torsoProfile, 18);
  const chestShell = new THREE.Mesh(chestGeo, armorMat);
  chestShell.scale.set(1.16, 1.0, 0.78);
  chestShell.castShadow = true;
  chestShell.receiveShadow = true;
  chestGroup.add(chestShell);

  // Collar armor ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.022, 10, 18),
    armorMat
  );
  collar.rotation.x = Math.PI / 2 + 0.15;
  collar.position.set(0, 0.295, 0.015);
  collar.castShadow = true;
  chestGroup.add(collar);

  // Shoulder clasps
  for (const side of [-1, 1]) {
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.14), armorMat);
    clasp.position.set(side * 0.14, 0.275, 0.01);
    clasp.rotation.z = -side * 0.22;
    clasp.castShadow = true;
    chestGroup.add(clasp);
  }

  // Faded stencil marking on +X (robot's left) chest
  const stencilPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.075), stencilMat);
  stencilPlane.position.set(0.095, 0.17, 0.142);
  stencilPlane.rotation.y = 0.34;
  chestGroup.add(stencilPlane);

  // Rusted-through jagged pectoral cavity on -X (robot's right / viewer's left)
  const cavityGroup = new THREE.Group();
  cavityGroup.position.set(-0.088, 0.145, 0.132);
  cavityGroup.rotation.set(-0.08, -0.3, 0.08);
  chestGroup.add(cavityGroup);

  const cavityBacking = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.048, 0.006, 9),
    rustCavityMat
  );
  cavityBacking.rotation.x = Math.PI / 2;
  cavityBacking.scale.set(1.15, 1.0, 0.9);
  cavityBacking.position.z = 0.005;
  cavityGroup.add(cavityBacking);

  // Jagged rusted rim ring around breach
  const cavityRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.054, 0.0085, 6, 9),
    rustCavityMat
  );
  cavityRim.scale.set(1.12, 0.92, 1.0);
  cavityRim.position.z = 0.016;
  cavityGroup.add(cavityRim);

  // Internal exposed ribs & severed wires inside the chest cavity
  for (let r = -1; r <= 1; r++) {
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6),
      darkFrameMat
    );
    rib.rotation.z = Math.PI / 2 + r * 0.22;
    rib.position.set(0, r * 0.02, 0.013);
    cavityGroup.add(rib);
  }
  cavityGroup.add(
    createTubeCable(
      [
        new THREE.Vector3(-0.028, 0.03, 0.008),
        new THREE.Vector3(0.004, 0.0, 0.024),
        new THREE.Vector3(0.025, -0.028, 0.008)
      ],
      0.0055,
      copperWireMat
    )
  );

  // Collarbone moss tuft on -X (robot's right)
  addMossTuft(
    chestGroup,
    new THREE.Vector3(-0.105, 0.298, 0.045),
    new THREE.Euler(0.15, 0.2, 0.25),
    1.15,
    mossMat,
    202
  );

  // Neck & Head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.295, 0.008);
  chestGroup.add(neckGroup);

  const neckCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.058, 0.11, 12),
    darkFrameMat
  );
  neckCore.position.y = 0.055;
  neckCore.castShadow = true;
  neckGroup.add(neckCore);

  for (const side of [-1, 1]) {
    const neckStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.105, 8),
      copperWireMat
    );
    neckStrut.position.set(side * 0.046, 0.055, 0.016);
    neckStrut.rotation.z = side * 0.14;
    neckGroup.add(neckStrut);
  }

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.115, 0.01);
  neckGroup.add(headGroup);

  // Cranium dome
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.104, 20, 16),
    armorMat
  );
  cranium.scale.set(0.92, 1.06, 1.05);
  cranium.position.set(0, 0.088, 0);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  // Faceplate / jaw block
  const faceplate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.064, 0.115, 14),
    armorMat
  );
  faceplate.scale.set(0.92, 1, 0.96);
  faceplate.position.set(0, 0.042, 0.022);
  faceplate.castShadow = true;
  faceplate.receiveShadow = true;
  headGroup.add(faceplate);

  // Chin guard
  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.036, 0.072), darkFrameMat);
  chin.position.set(0, -0.012, 0.042);
  chin.castShadow = true;
  headGroup.add(chin);

  // Side ear actuator drums
  for (const side of [-1, 1]) {
    const earDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.028, 14),
      armorMat
    );
    earDrum.rotation.z = Math.PI / 2;
    earDrum.position.set(side * 0.095, 0.072, -0.005);
    earDrum.castShadow = true;
    headGroup.add(earDrum);

    const earCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.034, 12),
      darkFrameMat
    );
    earCap.rotation.z = Math.PI / 2;
    earCap.position.set(side * 0.098, 0.072, -0.005);
    headGroup.add(earCap);
  }

  // Asymmetric Optics:
  // -X (robot's right): Dead cracked glass lens
  const rightEyeBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.02, 14),
    darkFrameMat
  );
  rightEyeBezel.rotation.x = Math.PI / 2;
  rightEyeBezel.rotation.y = -0.22;
  rightEyeBezel.position.set(-0.038, 0.076, 0.098);
  headGroup.add(rightEyeBezel);

  const rightEyeLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.02, 16),
    crackedEyeMat
  );
  rightEyeLens.position.set(-0.039, 0.076, 0.109);
  rightEyeLens.rotation.y = -0.22;
  headGroup.add(rightEyeLens);

  // +X (robot's left): Faintly glowing amber optic + local PointLight
  const leftEyeBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14),
    darkFrameMat
  );
  leftEyeBezel.rotation.x = Math.PI / 2;
  leftEyeBezel.rotation.y = 0.22;
  leftEyeBezel.position.set(0.038, 0.076, 0.098);
  headGroup.add(leftEyeBezel);

  const leftEyeLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 12, 10),
    amberEyeMat
  );
  leftEyeLens.scale.set(1, 1, 0.55);
  leftEyeLens.position.set(0.039, 0.076, 0.105);
  headGroup.add(leftEyeLens);

  const eyeLight = new THREE.PointLight(0xff9233, 0.45, 0.9, 2);
  eyeLight.position.set(0.045, 0.076, 0.14);
  headGroup.add(eyeLight);

  // Arms builder (-1 = right arm / -X, +1 = left arm / +X)
  function buildArm(side) {
    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(side * 0.255, 0.215, 0.0);
    chestGroup.add(shoulderGroup);

    // Shoulder joint hub
    const shoulderBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 12, 10),
      darkFrameMat
    );
    shoulderGroup.add(shoulderBall);

    // Sculpted pauldron cap
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      armorMat
    );
    pauldron.position.set(side * 0.018, 0.012, 0);
    pauldron.rotation.z = -side * 0.25;
    pauldron.castShadow = true;
    pauldron.receiveShadow = true;
    shoulderGroup.add(pauldron);

    const screwCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.02, 12),
      darkFrameMat
    );
    screwCap.rotation.z = Math.PI / 2 - side * 0.2;
    screwCap.position.set(side * 0.09, 0.018, 0);
    shoulderGroup.add(screwCap);

    if (side === 1) {
      addMossTuft(
        shoulderGroup,
        new THREE.Vector3(0.058, 0.075, 0.015),
        new THREE.Euler(0.1, 0, -0.4),
        0.95,
        mossMat,
        303
      );
    }

    // Upper arm cylinder & bicep shell (downward along -Y)
    const upperArmCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.27, 10),
      darkFrameMat
    );
    upperArmCore.position.set(side * 0.01, -0.145, 0);
    upperArmCore.castShadow = true;
    shoulderGroup.add(upperArmCore);

    const bicepArmor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.044, 0.165, 12),
      armorMat
    );
    bicepArmor.position.set(side * 0.014, -0.135, 0);
    bicepArmor.castShadow = true;
    bicepArmor.receiveShadow = true;
    shoulderGroup.add(bicepArmor);

    // Outer upper-arm cable
    shoulderGroup.add(
      createTubeCable(
        [
          new THREE.Vector3(side * 0.045, -0.05, -0.01),
          new THREE.Vector3(side * 0.07, -0.14, -0.02),
          new THREE.Vector3(side * 0.042, -0.25, -0.01)
        ],
        0.0085,
        copperWireMat
      )
    );

    // Elbow joint at y = -0.29
    const elbowGroup = new THREE.Group();
    elbowGroup.position.set(side * 0.01, -0.29, 0);
    shoulderGroup.add(elbowGroup);

    const elbowDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.072, 14),
      darkFrameMat
    );
    elbowDrum.rotation.z = Math.PI / 2;
    elbowDrum.castShadow = true;
    elbowGroup.add(elbowDrum);

    // Forearm frame & tapered gauntlet
    const forearmCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.028, 0.25, 10),
      darkFrameMat
    );
    forearmCore.position.y = -0.13;
    forearmCore.castShadow = true;
    elbowGroup.add(forearmCore);

    const gauntlet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.038, 0.195, 12),
      armorMat
    );
    gauntlet.scale.set(1.05, 1, 0.92);
    gauntlet.position.set(side * 0.004, -0.135, 0.004);
    gauntlet.castShadow = true;
    gauntlet.receiveShadow = true;
    elbowGroup.add(gauntlet);

    if (side === 1) {
      addMossTuft(
        elbowGroup,
        new THREE.Vector3(0.045, -0.065, 0.02),
        new THREE.Euler(0.2, 0, -0.7),
        0.85,
        mossMat,
        404
      );
    }

    // Hand at y = -0.26
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.26, 0);
    elbowGroup.add(handGroup);

    const wristHub = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 10, 8),
      darkFrameMat
    );
    handGroup.add(wristHub);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.068, 0.058), armorMat);
    palm.position.set(0, -0.042, 0.004);
    palm.castShadow = true;
    handGroup.add(palm);

    // 4 curled fingers along Z
    for (let f = 0; f < 4; f++) {
      const zOff = 0.022 - f * 0.015;
      const finger = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0055, 0.048, 6),
        darkFrameMat
      );
      finger.position.set(-side * 0.006, -0.092, zOff);
      finger.rotation.z = -side * 0.25;
      finger.castShadow = true;
      handGroup.add(finger);
    }

    // Opposable thumb
    const thumb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.006, 0.038, 6),
      darkFrameMat
    );
    thumb.position.set(-side * 0.014, -0.055, 0.036);
    thumb.rotation.set(0.45, 0, -side * 0.35);
    handGroup.add(thumb);

    return { shoulderGroup, elbowGroup, handGroup };
  }

  const rightArm = buildArm(-1);
  const leftArm = buildArm(1);

  // Legs builder (-1 = right leg / -X, +1 = left leg / +X)
  function buildLeg(side) {
    const hipGroup = new THREE.Group();
    hipGroup.position.set(side * 0.135, 0, 0);
    pelvisGroup.add(hipGroup);

    const hipBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 12, 10),
      darkFrameMat
    );
    hipGroup.add(hipBall);

    // Thigh frame + sculpted thigh armor
    const thighCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.042, 0.39, 10),
      darkFrameMat
    );
    thighCore.position.y = -0.2;
    thighCore.castShadow = true;
    hipGroup.add(thighCore);

    const thighArmor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.064, 0.275, 14),
      armorMat
    );
    thighArmor.scale.set(0.95, 1, 1.08);
    thighArmor.position.set(side * 0.005, -0.195, 0.006);
    thighArmor.castShadow = true;
    thighArmor.receiveShadow = true;
    hipGroup.add(thighArmor);

    // Knee joint at y = -0.40
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.40, 0);
    hipGroup.add(kneeGroup);

    const kneeDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.092, 14),
      darkFrameMat
    );
    kneeDrum.rotation.z = Math.PI / 2;
    kneeDrum.castShadow = true;
    kneeGroup.add(kneeDrum);

    const kneeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.036, 0.082, 10),
      armorMat
    );
    kneeCap.position.set(0, 0.008, 0.048);
    kneeCap.rotation.x = 0.16;
    kneeCap.castShadow = true;
    kneeGroup.add(kneeCap);

    if (side === -1) {
      addMossTuft(
        kneeGroup,
        new THREE.Vector3(-0.048, 0.015, 0.03),
        new THREE.Euler(0.2, 0, 0.75),
        1.1,
        mossMat,
        505
      );
    }

    // Shin frame + armored greave
    const shinCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.034, 0.4, 10),
      darkFrameMat
    );
    shinCore.position.y = -0.205;
    shinCore.castShadow = true;
    kneeGroup.add(shinCore);

    const shinGreave = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.052, 0.305, 14),
      armorMat
    );
    shinGreave.scale.set(0.92, 1, 1.12);
    shinGreave.position.set(0, -0.195, 0.014);
    shinGreave.castShadow = true;
    shinGreave.receiveShadow = true;
    kneeGroup.add(shinGreave);

    // Rear lower-calf exposed cable on +X (robot's left) leg
    if (side === 1) {
      kneeGroup.add(
        createTubeCable(
          [
            new THREE.Vector3(0.015, -0.14, -0.045),
            new THREE.Vector3(0.02, -0.27, -0.068),
            new THREE.Vector3(0.01, -0.38, -0.032)
          ],
          0.008,
          darkFrameMat
        )
      );
    }

    // Ankle joint at y = -0.41
    const ankleGroup = new THREE.Group();
    ankleGroup.position.set(0, -0.41, 0);
    kneeGroup.add(ankleGroup);

    const ankleHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.085, 12),
      darkFrameMat
    );
    ankleHub.rotation.z = Math.PI / 2;
    ankleGroup.add(ankleHub);

    if (side === -1) {
      addMossTuft(
        ankleGroup,
        new THREE.Vector3(-0.046, 0.02, 0.015),
        new THREE.Euler(0.1, 0, 0.8),
        0.85,
        mossMat,
        606
      );
    }

    // Heavy industrial boot (sole sits at local y = -0.11)
    const heelBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.072, 0.11),
      armorMat
    );
    heelBlock.position.set(0, -0.064, -0.015);
    heelBlock.castShadow = true;
    heelBlock.receiveShadow = true;
    ankleGroup.add(heelBlock);

    const toeBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.104, 0.058, 0.115),
      armorMat
    );
    toeBlock.position.set(0, -0.071, 0.078);
    toeBlock.castShadow = true;
    toeBlock.receiveShadow = true;
    ankleGroup.add(toeBlock);

    const solePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.108, 0.02, 0.215),
      darkFrameMat
    );
    solePlate.position.set(0, -0.1, 0.035);
    solePlate.castShadow = true;
    solePlate.receiveShadow = true;
    ankleGroup.add(solePlate);

    // Exact floor contact markers at bottom of sole (y = -0.11)
    const heelMarker = new THREE.Object3D();
    heelMarker.position.set(0, -0.11, -0.055);
    ankleGroup.add(heelMarker);

    const toeMarker = new THREE.Object3D();
    toeMarker.position.set(0, -0.11, 0.135);
    ankleGroup.add(toeMarker);

    return { hipGroup, kneeGroup, ankleGroup, heelMarker, toeMarker };
  }

  const rightLeg = buildLeg(-1);
  const leftLeg = buildLeg(1);

  return {
    robotRoot,
    pelvisGroup,
    spineGroup,
    chestGroup,
    neckGroup,
    headGroup,
    rightArm,
    leftArm,
    rightLeg,
    leftLeg,
    eyeLight,
    amberEyeMat
  };
}

function sampleLegWalk(phase, stiffnessFactor) {
  // phase in [0, 2*PI):
  // 0 = mid-swing moving forward, PI/2 = heel strike, PI = mid-stance, 3*PI/2 = toe-off
  const hipSwing = -0.36 * Math.sin(phase);

  // Knee bends backward (+rotation.x) during mid-swing for clearance, straightening for heel strike
  const swingBell = Math.max(0, Math.cos(phase + 0.25));
  const stanceCushion = Math.max(0, Math.sin(phase - 1.15)) * 0.12;
  const kneeBend = 0.08 + Math.pow(swingBell, 1.3) * (0.82 * stiffnessFactor) + stanceCushion;

  // Ankle: negative = dorsiflexion (toes up on heel strike/swing), positive = plantarflexion (push-off)
  const anklePitch =
    -0.18 * Math.max(0, Math.sin(phase)) +
    0.26 * Math.max(0, -Math.sin(phase)) -
    0.05 * swingBell;

  return { hipSwing, kneeBend, anklePitch };
}

function initShowcase() {
  const container = document.getElementById('viewport-3d');
  const loadingEl = document.getElementById('viewport-loading');
  const errorEl = document.getElementById('viewport-error');
  const modeWalkBtn = document.getElementById('mode-walk');
  const modeIdleBtn = document.getElementById('mode-idle');
  const playPauseBtn = document.getElementById('toggle-play');
  const resetCamBtn = document.getElementById('reset-camera');
  const speedButtons = Array.from(document.querySelectorAll('[data-speed]'));

  if (!container) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    if (loadingEl) loadingEl.hidden = true;
    if (errorEl) errorEl.hidden = false;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'viewport-canvas';
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of the rusted humanoid robot');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.62;

  const initialWidth = Math.max(container.clientWidth, 320);
  const initialHeight = Math.max(container.clientHeight, 420);

  const camera = new THREE.PerspectiveCamera(36, initialWidth / initialHeight, 0.1, 40);
  const defaultCamPos = new THREE.Vector3(-1.05, 1.24, 3.08);
  const defaultTarget = new THREE.Vector3(0, 0.94, 0);
  camera.position.copy(defaultCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(defaultTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 1.85;
  controls.maxDistance = 5.2;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.492;
  controls.update();

  // Soft 3-point overcast studio lighting
  const hemiLight = new THREE.HemisphereLight(0xdbd7d0, 0x4b4238, 0.75);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1e0, 1.85);
  keyLight.position.set(-2.2, 4.2, 2.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -1.6;
  keyLight.shadow.camera.right = 1.6;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -0.6;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xb7cde0, 0.75);
  fillLight.position.set(2.5, 2.0, 1.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffe6cc, 0.95);
  rimLight.position.set(1.2, 2.6, -2.8);
  scene.add(rimLight);

  // Studio floor dust disc & soft shadow plane at y = 0
  const floorTex = createFloorTexture();
  const floorAlpha = createFloorAlphaMap();
  const floorDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({
      map: floorTex,
      alphaMap: floorAlpha,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    })
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = 0.001;
  scene.add(floorDisc);

  const shadowPlane = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 48),
    new THREE.ShadowMaterial({ opacity: 0.34 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  const rig = buildRobot();
  scene.add(rig.robotRoot);

  // State
  let mode = 'walk';
  let isPlaying = true;
  let speedMultiplier = 1.0;
  let walkPhase = 0.35;
  let idleTime = 0;
  let walkBlend = 1.0;

  const markerWorld = new THREE.Vector3();

  function applyResize() {
    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  applyResize();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(applyResize);
    ro.observe(container);
  } else {
    window.addEventListener('resize', applyResize);
  }

  function syncUiState() {
    if (modeWalkBtn) modeWalkBtn.classList.toggle('is-active', mode === 'walk');
    if (modeIdleBtn) modeIdleBtn.classList.toggle('is-active', mode === 'idle');
    if (playPauseBtn) {
      playPauseBtn.textContent = isPlaying ? 'Pause' : 'Play';
      playPauseBtn.setAttribute('aria-pressed', String(!isPlaying));
    }
    speedButtons.forEach((btn) => {
      const btnSpeed = Number(btn.dataset.speed);
      btn.classList.toggle('is-active', Math.abs(btnSpeed - speedMultiplier) < 0.01);
    });
  }

  if (modeWalkBtn) {
    modeWalkBtn.addEventListener('click', () => {
      mode = 'walk';
      syncUiState();
    });
  }

  if (modeIdleBtn) {
    modeIdleBtn.addEventListener('click', () => {
      mode = 'idle';
      syncUiState();
    });
  }

  if (playPauseBtn) {
    playPauseBtn.addEventListener('click', () => {
      isPlaying = !isPlaying;
      syncUiState();
    });
  }

  speedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      speedMultiplier = Number(btn.dataset.speed) || 1.0;
      syncUiState();
    });
  });

  if (resetCamBtn) {
    resetCamBtn.addEventListener('click', () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
    });
  }

  syncUiState();
  if (loadingEl) loadingEl.hidden = true;

  let prevTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;

    const targetBlend = mode === 'walk' ? 1.0 : 0.0;
    walkBlend = lerp(walkBlend, targetBlend, Math.min(1, dt * 5.5));

    if (isPlaying) {
      const baseOmega = 0.85 * Math.PI * 2; // ~0.85 Hz stride cycle
      walkPhase = (walkPhase + dt * baseOmega * speedMultiplier * walkBlend) % (Math.PI * 2);
      idleTime += dt;
      if (walkBlend > 0.02) {
        floorTex.offset.y -= dt * 0.42 * speedMultiplier * walkBlend;
      }
    }

    // Subtle organic dying-battery flicker on the left amber eye
    const flicker =
      0.86 +
      0.1 * Math.sin(idleTime * 3.7) +
      0.06 * Math.sin(idleTime * 11.3);
    rig.amberEyeMat.emissiveIntensity = 2.2 * flicker;
    rig.eyeLight.intensity = 0.42 * flicker;

    // Sample walk pose
    const rWalk = sampleLegWalk(walkPhase, 0.94); // slight right-knee stiffness
    const lWalk = sampleLegWalk(walkPhase + Math.PI, 1.0);

    // Idle pose inspired by the concept art's relaxed 3/4 stance
    const breathe = Math.sin(idleTime * 1.45);
    const rIdle = { hipSwing: -0.05, kneeBend: 0.11, anklePitch: -0.04 };
    const lIdle = { hipSwing: 0.06, kneeBend: 0.14, anklePitch: 0.04 };

    // Apply leg rotations (note: positive knee rotation bends backward, negative hip swings forward)
    rig.rightLeg.hipGroup.rotation.set(
      lerp(rIdle.hipSwing, rWalk.hipSwing, walkBlend),
      0,
      lerp(-0.04, -0.015, walkBlend)
    );
    rig.rightLeg.kneeGroup.rotation.x = lerp(rIdle.kneeBend, rWalk.kneeBend, walkBlend);
    rig.rightLeg.ankleGroup.rotation.x = lerp(rIdle.anklePitch, rWalk.anklePitch, walkBlend);

    rig.leftLeg.hipGroup.rotation.set(
      lerp(lIdle.hipSwing, lWalk.hipSwing, walkBlend),
      0,
      lerp(0.04, 0.015, walkBlend)
    );
    rig.leftLeg.kneeGroup.rotation.x = lerp(lIdle.kneeBend, lWalk.kneeBend, walkBlend);
    rig.leftLeg.ankleGroup.rotation.x = lerp(lIdle.anklePitch, lWalk.anklePitch, walkBlend);

    // Pelvis sway, yaw, and subtle list
    rig.pelvisGroup.rotation.set(
      lerp(0.02, 0.04, walkBlend),
      lerp(-0.04, Math.sin(walkPhase) * 0.075, walkBlend),
      lerp(-0.015, Math.cos(walkPhase) * 0.028, walkBlend)
    );
    rig.pelvisGroup.position.x = lerp(0, Math.cos(walkPhase) * 0.032, walkBlend);

    // Spine & Chest counter-rotation
    rig.spineGroup.rotation.set(
      lerp(0.03 + breathe * 0.012, 0.065 + Math.abs(Math.sin(walkPhase)) * 0.02, walkBlend),
      lerp(0.05, -Math.sin(walkPhase) * 0.09, walkBlend),
      lerp(0.01, -Math.cos(walkPhase) * 0.022, walkBlend)
    );

    // Stabilized head looking slightly toward viewer with slight corroded tilt
    rig.headGroup.rotation.set(
      lerp(0.04 + breathe * 0.01, 0.02 - Math.abs(Math.sin(walkPhase)) * 0.02, walkBlend),
      lerp(-0.08, Math.sin(walkPhase) * 0.035, walkBlend),
      lerp(0.035, 0.025, walkBlend)
    );

    // Opposing arm swing (negative shoulder = forward +Z, negative elbow = bend forward +Z)
    const rArmSwing = 0.28 * Math.sin(walkPhase); // opposite to right leg (-sin)
    const lArmSwing = -0.28 * Math.sin(walkPhase);
    const rElbowWalk = -0.24 - Math.max(0, -rArmSwing) * 0.72;
    const lElbowWalk = -0.24 - Math.max(0, -lArmSwing) * 0.72;

    rig.rightArm.shoulderGroup.rotation.set(
      lerp(0.04, rArmSwing, walkBlend),
      0,
      lerp(-0.11, -0.09, walkBlend)
    );
    rig.rightArm.elbowGroup.rotation.x = lerp(-0.22 - breathe * 0.015, rElbowWalk, walkBlend);

    rig.leftArm.shoulderGroup.rotation.set(
      lerp(0.08, lArmSwing, walkBlend),
      0,
      lerp(0.11, 0.09, walkBlend)
    );
    rig.leftArm.elbowGroup.rotation.x = lerp(-0.26 + breathe * 0.015, lElbowWalk, walkBlend);

    // Dynamic sole-grounding: pin lowest sole marker directly onto y = 0 every frame
    rig.robotRoot.position.y = 0;
    rig.robotRoot.updateMatrixWorld(true);
    let minY = Infinity;
    const markers = [
      rig.leftLeg.heelMarker,
      rig.leftLeg.toeMarker,
      rig.rightLeg.heelMarker,
      rig.rightLeg.toeMarker
    ];
    for (const marker of markers) {
      marker.getWorldPosition(markerWorld);
      if (markerWorld.y < minY) minY = markerWorld.y;
    }
    rig.robotRoot.position.y -= minY;

    controls.update();
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

initShowcase();
