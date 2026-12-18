import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ============================================================================
// Procedural Studio Floor & Drifting Rust Flakes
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
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  return function sample(u, v) {
    const x = (((u % 1) + 1) % 1) * size;
    const y = (((v % 1) + 1) % 1) * size;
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
    return n00 + (n10 - n00) * sx + ((n01 + (n11 - n01) * sx) - (n00 + (n10 - n00) * sx)) * sy;
  };
}

function createFloorTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n1 = makeTileableNoise(8, 303);
  const n2 = makeTileableNoise(24, 719);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const base = 148 + (n1(u * 2, v * 2) - 0.5) * 24 + (n2(u * 6, v * 6) - 0.5) * 14;
      img.data[idx] = Math.min(255, Math.max(0, base + 3));
      img.data[idx + 1] = Math.min(255, Math.max(0, base));
      img.data[idx + 2] = Math.min(255, Math.max(0, base - 6));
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

function buildStudioFloor(scene) {
  const floorTex = createFloorTexture(512);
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

  const flakeMat = new THREE.MeshStandardMaterial({
    color: 0x5d4738,
    roughness: 0.94,
    metalness: 0.18,
  });
  const flakeGroup = new THREE.Group();
  const flakes = [];
  const rand = mulberry32(888);

  for (let i = 0; i < 28; i++) {
    const r = 0.008 + rand() * 0.022;
    const flake = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), flakeMat);
    flake.position.set((rand() - 0.5) * 1.9, r * 0.25, (rand() - 0.5) * 2.8);
    flake.scale.set(1.3 + rand() * 0.7, 0.22 + rand() * 0.16, 1.0 + rand() * 0.6);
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
// Main GLTF Viewer Bootstrap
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
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'viewport-canvas';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8e8980);
  scene.fog = new THREE.Fog(0x8e8980, 5.2, 13.5);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.60;
  pmrem.dispose();

  // Camera framed to match the 2D concept art's 3/4 turnaround angle
  const defaultCameraPos = new THREE.Vector3(-1.12, 1.16, 2.92);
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
  controls.minDistance = 1.4;
  controls.maxDistance = 5.4;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.update();

  // Sculptural studio three-point lighting to carve beveled armor & hollow cavities
  const hemiLight = new THREE.HemisphereLight(0xdce2e7, 0x52493e, 0.55);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.55);
  keyLight.position.set(-2.9, 4.1, 2.7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -1.6;
  keyLight.shadow.camera.right = 1.6;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -0.6;
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.014;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xb9cce0, 0.74);
  fillLight.position.set(3.4, 2.1, 2.0);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xf5d6b0, 1.35);
  rimLight.position.set(1.8, 2.9, -3.2);
  scene.add(rimLight);

  const env = buildStudioFloor(scene);

  // Animation & playback state
  const state = {
    mode: 'walk', // 'walk' | 'idle' | 'concept'
    playing: true,
    speed: 1.0,
    turntable: false,
    elapsed: 0,
    mixer: null,
    actions: {},
    activeAction: null,
    emissiveMaterials: [],
  };

  // UI elements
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

  function playModeAction(nextMode, instant = false) {
    const nextAction = state.actions[nextMode];
    if (!nextAction) return;

    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(state.speed);
    nextAction.setEffectiveWeight(1.0);

    if (state.activeAction && state.activeAction !== nextAction) {
      nextAction.reset();
      nextAction.play();
      state.activeAction.crossFadeTo(nextAction, instant ? 0.0 : 0.32, false);
    } else {
      nextAction.play();
    }
    state.activeAction = nextAction;
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    if (modeWalkBtn) modeWalkBtn.classList.toggle('is-active', nextMode === 'walk');
    if (modeIdleBtn) modeIdleBtn.classList.toggle('is-active', nextMode === 'idle');
    if (modeConceptBtn) modeConceptBtn.classList.toggle('is-active', nextMode === 'concept');
    playModeAction(nextMode, false);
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
        if (state.activeAction) {
          state.activeAction.setEffectiveTimeScale(state.speed);
        }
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

  // Load Blender-baked rigged GLB model
  const loader = new GLTFLoader();
  loader.load(
    'assets/rusted-robot.glb?v=2',
    (gltf) => {
      const model = gltf.scene;
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          child.frustumCulled = false;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          for (const mat of mats) {
            if (!mat) continue;
            if (mat.aoMap) {
              mat.aoMapIntensity = 0.85;
              // Ensure UV channel matches glTF texCoord 0
              if (child.geometry && !child.geometry.attributes.uv1 && mat.aoMap.channel === 1) {
                mat.aoMap.channel = 0;
              }
            }
            if (mat.normalMap) {
              mat.normalScale.set(1.15, 1.15);
            }
            if (mat.emissiveMap) {
              state.emissiveMaterials.push(mat);
            }
          }
        }
      });

      scene.add(model);

      // Bind embedded Blender animation clips (Walk, Idle, ConceptPose)
      if (gltf.animations && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(model);
        state.mixer = mixer;

        for (const clip of gltf.animations) {
          const lower = clip.name.toLowerCase();
          if (lower.includes('walk')) {
            state.actions.walk = mixer.clipAction(clip);
          } else if (lower.includes('idle')) {
            state.actions.idle = mixer.clipAction(clip);
          } else if (lower.includes('concept')) {
            state.actions.concept = mixer.clipAction(clip);
          }
        }

        // Fallback if any clip name differed
        if (!state.actions.walk) {
          state.actions.walk = mixer.clipAction(gltf.animations[0]);
        }

        playModeAction(state.mode, true);
        mixer.update(0.2); // start mid-stride on first rendered frame
      }

      if (loadingEl) loadingEl.hidden = true;
      updateStatusLabel();
    },
    undefined,
    (err) => {
      console.error('Failed to load assets/rusted-robot.glb:', err);
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) {
        const span = errorEl.querySelector('span');
        if (span) span.textContent = 'FAILED TO LOAD 3D MODEL';
        errorEl.hidden = false;
      }
    }
  );

  // Resize handling (deferred to rAF to prevent ResizeObserver loop warnings)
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

  let lastTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    state.elapsed += dt;

    if (state.mixer && state.playing) {
      state.mixer.update(dt);
    }

    // Synced floor dust & rust flakes motion while walking
    if (state.playing && state.mode === 'walk') {
      const groundSpeed = 0.92 * state.speed;
      env.floorTex.offset.y = (env.floorTex.offset.y + groundSpeed * dt * 0.24) % 1;
      for (const flake of env.flakes) {
        flake.position.z -= groundSpeed * dt;
        if (flake.position.z < -1.4) flake.position.z += 2.8;
      }
    }

    // Subtle organic low-voltage amber eye flicker
    const t = state.elapsed;
    const flicker =
      0.88 +
      0.08 * Math.sin(t * 3.7) +
      0.04 * Math.sin(t * 11.3) +
      (Math.sin(t * 23.0) > 0.96 ? -0.24 : 0);
    for (const mat of state.emissiveMaterials) {
      mat.emissiveIntensity = 3.2 * flicker;
    }

    controls.update();
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initViewer);
} else {
  initViewer();
}
