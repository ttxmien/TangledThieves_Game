import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import confetti from 'canvas-confetti';
import { CHARACTER_ROSTER, LEVELS } from './levels.js';
import { sfx } from './sound.js';

// --- DOM Elements ---
const canvas = document.getElementById('game-canvas');
const hud = document.getElementById('hud');
const controlsBar = document.getElementById('controls-bar');
const hudLevel = document.getElementById('hud-level');
const hudLoot = document.getElementById('hud-loot');
const hudRopeType = document.getElementById('hud-rope-type');
const hudRopeIcon = document.getElementById('hud-rope-icon');
const hudRoomTag = document.getElementById('hud-room-tag');
const hudTimer = document.getElementById('hud-timer');
const tensionBar = document.getElementById('tension-bar');
const alertBar = document.getElementById('alert-bar');
const toastEl = document.getElementById('toast');

const screenStart = document.getElementById('screen-start');
const screenClear = document.getElementById('screen-clear');
const btnPlayCoop = document.getElementById('btn-play-coop');
const btnNextLevel = document.getElementById('btn-next-level');
const btnShareCard = document.getElementById('btn-share-card');
const btnDownloadReplay = document.getElementById('btn-download-replay');
const btnRestart = document.getElementById('btn-restart');
const btnLobby = document.getElementById('btn-lobby');
const btnSound = document.getElementById('btn-sound');
const btnTiltShift = document.getElementById('btn-tiltshift');
const btnWhistle = document.getElementById('btn-whistle');

const countButtons = Array.from(document.querySelectorAll('.count-btn'));
const charSlotsContainer = document.getElementById('character-slots');
const selectRoom = document.getElementById('select-room');
const customRoomInput = document.getElementById('custom-room-input');
const chkTraitor = document.getElementById('chk-traitor');
const chkAiAssist = document.getElementById('chk-ai-assist');

const replayVideo = document.getElementById('replay-video');
const replayPreviewCanvas = document.getElementById('replay-preview-canvas');
const replayStatus = document.getElementById('replay-status');

// --- Three.js Core Setup + Diorama Tilt-Shift Postprocessing ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 11, 17);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bokehPass = new BokehPass(scene, camera, {
  focus: 16.5,
  aperture: 0.00045,
  maxblur: 0.0075
});
composer.addPass(bokehPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

let tiltShiftEnabled = true;

// --- Lighting (Warm Toy-World Diorama Aesthetics) ---
const hemiLight = new THREE.HemisphereLight(0xfff1e6, 0x3b2854, 1.15);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff6e5, 1.85);
dirLight.position.set(10, 22, 14);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 60;
const d = 20;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const rimLight = new THREE.PointLight(0x00e5ff, 1.4, 32);
rimLight.position.set(-10, 8, -8);
scene.add(rimLight);

// --- Lobby & Multiplayer Configuration State ---
let selectedPlayerCount = 2; // 1..5
let selectedCharIds = ['pip', 'momo', 'kiki', 'bobo', 'zuzu'];
let currentRoomCode = 'PHÒNG #101';
let traitorEnabled = false;
let aiAssistEnabled = true;
let traitorCharId = null;

function renderCharacterSlots() {
  charSlotsContainer.innerHTML = '';
  for (let i = 0; i < selectedPlayerCount; i++) {
    const charId = selectedCharIds[i];
    const rosterInfo = CHARACTER_ROSTER.find(c => c.id === charId) || CHARACTER_ROSTER[i];
    const slot = document.createElement('div');
    slot.className = 'char-slot';

    const optionsHtml = CHARACTER_ROSTER.map(c =>
      `<option value="${c.id}" ${c.id === rosterInfo.id ? 'selected' : ''}>${c.name}</option>`
    ).join('');

    slot.innerHTML = `
      <div class="char-slot-header">
        <span class="char-swatch" style="background:${rosterInfo.hex}"></span>
        <span>Người ${i + 1}: <strong>${rosterInfo.name}</strong></span>
      </div>
      <select class="char-select" data-slot="${i}">${optionsHtml}</select>
      <div class="char-keys-hint">Di chuyển: <b>${rosterInfo.controls.move}</b><br/>Trụ/Bắn: <b>${rosterInfo.controls.action}</b></div>
    `;
    charSlotsContainer.appendChild(slot);
  }

  charSlotsContainer.querySelectorAll('.char-select').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const slotIdx = Number(e.target.dataset.slot);
      const chosenId = e.target.value;
      const prevId = selectedCharIds[slotIdx];
      // Swap if already picked in another slot so each player gets a distinct character when possible
      const otherIdx = selectedCharIds.findIndex((id, idx) => idx !== slotIdx && id === chosenId);
      if (otherIdx !== -1 && otherIdx < selectedPlayerCount) {
        selectedCharIds[otherIdx] = prevId;
      }
      selectedCharIds[slotIdx] = chosenId;
      renderCharacterSlots();
    });
  });
}

countButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    selectedPlayerCount = Number(btn.dataset.count);
    countButtons.forEach(b => b.classList.toggle('active', b === btn));
    renderCharacterSlots();
  });
});

selectRoom.addEventListener('change', () => {
  if (selectRoom.value === 'custom') {
    customRoomInput.classList.remove('hidden');
    customRoomInput.focus();
  } else {
    customRoomInput.classList.add('hidden');
    currentRoomCode = `PHÒNG #${selectRoom.value}`;
    hudRoomTag.textContent = currentRoomCode;
  }
});

customRoomInput.addEventListener('input', () => {
  const val = customRoomInput.value.trim().toUpperCase() || 'VIP99';
  currentRoomCode = `PHÒNG #${val}`;
  hudRoomTag.textContent = currentRoomCode;
});

renderCharacterSlots();

// --- Game State ---
let currentLevelIdx = 0;
let gameState = 'menu'; // 'menu' | 'playing' | 'clear'
let levelStartTime = 0;
let elapsedSeconds = 0;
let slingshotCount = 0;
let fallCount = 0;
let maxTensionReached = 0;
let homeownerNoise = 0; // 0..100 for Kẻ Phản Bội Ngầm / noise meter
let stealthRevealTimer = 0; // Whistle reveals invisible rope
let toastTimeout = null;

// --- Input State ---
const keys = {};
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  if ((e.code === 'KeyH' || e.code === 'KeyV') && gameState === 'playing') {
    triggerWhistle();
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2400);
}

function triggerWhistle() {
  stealthRevealTimer = 3.2;
  sfx.whistle();
  showToast("🎵 Huýt sáo! Dây tàng hình & đường dẫn lộ diện trong 3.2 giây!");
}

// --- Character Factory (5 Distinct Toy Thieves with Expressive Eyes & Loot Sack) ---
function createThief(rosterItem, isHumanControlled, isTraitor = false) {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CapsuleGeometry(0.45, 0.45, 12, 20);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: rosterItem.color,
    roughness: 0.35,
    metalness: 0.05
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Thief Bandana
  const bandGeo = new THREE.CylinderGeometry(0.47, 0.47, 0.22, 20);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x1f162b, roughness: 0.6 });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 0.22;
  group.add(band);

  // Ears
  const earGeo = new THREE.ConeGeometry(0.16, 0.32, 12);
  const earMat = new THREE.MeshStandardMaterial({ color: rosterItem.earColor, roughness: 0.4 });
  const earL = new THREE.Mesh(earGeo, earMat);
  earL.position.set(-0.24, 0.62, 0);
  earL.rotation.z = 0.25;
  const earR = new THREE.Mesh(earGeo, earMat);
  earR.position.set(0.24, 0.62, 0);
  earR.rotation.z = -0.25;
  group.add(earL, earR);

  // Expressive Eyes (bulge & widen when rope stretches to max!)
  const eyeGeo = new THREE.SphereGeometry(0.11, 12, 12);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });

  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.16, 0.24, 0.41);
  const pupilL = new THREE.Mesh(pupilGeo, pupilMat);
  pupilL.position.set(-0.16, 0.24, 0.5);

  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.16, 0.24, 0.41);
  const pupilR = new THREE.Mesh(pupilGeo, pupilMat);
  pupilR.position.set(0.16, 0.24, 0.5);
  group.add(eyeL, pupilL, eyeR, pupilR);

  // Anchor Ring Indicator
  const ringGeo = new THREE.RingGeometry(0.55, 0.78, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0
  });
  const anchorRing = new THREE.Mesh(ringGeo, ringMat);
  anchorRing.rotation.x = -Math.PI / 2;
  anchorRing.position.y = -0.62;
  group.add(anchorRing);

  // Loot Sack on back (grows noticeably as heavy treasure is collected)
  const sackGeo = new THREE.SphereGeometry(0.32, 14, 14);
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.7 });
  const sack = new THREE.Mesh(sackGeo, sackMat);
  sack.position.set(0, 0.05, -0.48);
  sack.scale.set(0.01, 0.01, 0.01);
  group.add(sack);

  scene.add(group);

  return {
    id: rosterItem.id,
    name: rosterItem.name,
    hex: rosterItem.hex,
    controls: rosterItem.controls,
    isHumanControlled,
    isTraitor,
    mesh: group,
    bodyMesh,
    eyeL,
    eyeR,
    anchorRing,
    sack,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    radius: 0.5,
    halfHeight: 0.68,
    grounded: false,
    anchored: false,
    wasAnchored: false,
    anchorHoldTime: 0,
    lootWeight: 0,
    lootCount: 0,
    facing: 0,
    aiTimer: Math.random() * 2,
    aiDir: new THREE.Vector3(),
    traitorCooldown: 3.5
  };
}

let activeThieves = [];
let ropeSegmentsVisuals = []; // Array of line objects connecting consecutive thieves in the squad

function rebuildRosterAndControls() {
  for (const t of activeThieves) {
    scene.remove(t.mesh);
  }
  activeThieves = [];

  for (const rObj of ropeSegmentsVisuals) {
    scene.remove(rObj.line);
    scene.remove(rObj.beadGroup);
  }
  ropeSegmentsVisuals = [];

  traitorCharId = null;
  if (traitorEnabled && selectedPlayerCount >= 2) {
    const pickIdx = Math.floor(Math.random() * selectedPlayerCount);
    traitorCharId = selectedCharIds[pickIdx];
  }

  // Always create at least 2 thieves so the TangledThieves chain exists even in 1-player mode
  const totalSquadSize = Math.max(2, selectedPlayerCount);
  for (let i = 0; i < totalSquadSize; i++) {
    const charId = selectedCharIds[i] || CHARACTER_ROSTER[i % CHARACTER_ROSTER.length].id;
    const info = CHARACTER_ROSTER.find(c => c.id === charId) || CHARACTER_ROSTER[i % CHARACTER_ROSTER.length];
    const isHuman = i < selectedPlayerCount;
    const isTraitor = traitorEnabled && (info.id === traitorCharId);
    const thief = createThief(info, isHuman, isTraitor);
    activeThieves.push(thief);
  }

  // Create rope segments between consecutive thieves in the chain
  const ROPE_SEGMENTS = 22;
  const beadGeo = new THREE.SphereGeometry(0.1, 10, 10);
  for (let s = 0; s < activeThieves.length - 1; s++) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array((ROPE_SEGMENTS + 1) * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 1.0 });
    const line = new THREE.Line(geo, mat);
    scene.add(line);

    const beadGroup = new THREE.Group();
    const beads = [];
    for (let i = 1; i < ROPE_SEGMENTS; i += 2) {
      const bMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 1.0 });
      const bMesh = new THREE.Mesh(beadGeo, bMat);
      beadGroup.add(bMesh);
      beads.push({ mesh: bMesh, mat: bMat, t: i / ROPE_SEGMENTS });
    }
    scene.add(beadGroup);
    ropeSegmentsVisuals.push({ line, mat, beadGroup, beads, segments: ROPE_SEGMENTS });
  }

  // Render bottom controls pills
  controlsBar.innerHTML = '';
  activeThieves.forEach((t) => {
    const pill = document.createElement('div');
    pill.className = 'control-pill';
    const badge = t.isTraitor
      ? `<span class="traitor-tag">🕵️ PHẢN BỘI</span>`
      : (!t.isHumanControlled ? `<span class="ai-tag">AI HỖ TRỢ</span>` : '');
    pill.innerHTML = `
      <span class="dot" style="background:${t.hex};box-shadow:0 0 8px ${t.hex}"></span>
      <strong>${t.name}:</strong> <kbd>${t.controls.move}</kbd> · <kbd>${t.controls.action}</kbd> ${badge}
    `;
    controlsBar.appendChild(pill);
  });
}

// --- Level Objects Container ---
let levelGroup = new THREE.Group();
scene.add(levelGroup);

let activePlatforms = [];
let activeMovingPlatforms = [];
let activeSeesaws = [];
let activeBouncers = [];
let activeTreasures = [];
let exitPortal = null;
let powerSwitchObj = null;
let powerSwitchActivated = false;
let totalTreasuresInLevel = 0;
let collectedTreasures = 0;

function clearLevelScene() {
  scene.remove(levelGroup);
  levelGroup = new THREE.Group();
  scene.add(levelGroup);
  activePlatforms = [];
  activeMovingPlatforms = [];
  activeSeesaws = [];
  activeBouncers = [];
  activeTreasures = [];
  exitPortal = null;
  powerSwitchObj = null;
  powerSwitchActivated = false;
}

// --- 50x Diorama Props (Books with pages/spine, Ruler with ticks, Curved Spoon, Desk & Shelves) ---
function createProp(type, pos, args = []) {
  const g = new THREE.Group();
  g.position.set(...pos);

  if (type === 'book_stack') {
    const [w, h, d] = args.length ? args : [5.0, 0.9, 5.0];
    // Cream pages block inside hardcover
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.92, h * 0.72, d * 0.88),
      new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.85 })
    );
    pages.position.y = 0.02;
    g.add(pages);

    // Spine strip along back edge
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, h * 0.85, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x5c3728, roughness: 0.6 })
    );
    spine.position.set(0, 0, -d * 0.44);
    g.add(spine);
  } else if (type === 'ruler_marks') {
    const [length, width] = args.length ? args : [4.6, 1.2];
    const tickMat = new THREE.MeshBasicMaterial({ color: 0x2b1e42 });
    const count = 12;
    for (let i = 0; i <= count; i++) {
      const x = -length * 0.44 + (i / count) * (length * 0.88);
      const isMajor = i % 3 === 0;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.03, isMajor ? width * 0.36 : width * 0.2),
        tickMat
      );
      tick.position.set(x, 0.13, width * 0.26);
      g.add(tick);
    }
  } else if (type === 'spoon') {
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.75, roughness: 0.22 })
    );
    bowl.scale.set(1.2, 0.25, 0.85);
    bowl.position.set(0.35, 0.12, 0);
    bowl.rotation.z = -0.15;
    bowl.castShadow = true;

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 1.35, 12),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 })
    );
    handle.rotation.z = Math.PI / 2 - 0.12;
    handle.position.set(-0.55, 0.22, 0);
    handle.castShadow = true;
    g.add(bowl, handle);
  } else if (type === 'teacup') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.5, 0.85, 20),
      new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.2 })
    );
    cup.position.y = 0.425;
    cup.castShadow = true;
    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.05, 20),
      new THREE.MeshStandardMaterial({ color: 0xc97b36, roughness: 0.1 })
    );
    tea.position.y = 0.78;
    g.add(cup, tea);
  } else if (type === 'candle') {
    const wax = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.35, 1.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xfefae0, roughness: 0.5 })
    );
    wax.position.y = 0.55;
    wax.castShadow = true;
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff9f1c })
    );
    flame.scale.set(0.8, 1.4, 0.8);
    flame.position.y = 1.25;
    g.add(wax, flame);
  } else if (type === 'potion') {
    const flask = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x7209b7, roughness: 0.15, transparent: true, opacity: 0.85 })
    );
    flask.position.y = 0.55;
    flask.castShadow = true;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12),
      new THREE.MeshStandardMaterial({ color: 0xdee2e6, roughness: 0.2 })
    );
    neck.position.y = 1.15;
    g.add(flask, neck);
  } else if (type === 'outlet_socket') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.9, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.3 })
    );
    box.castShadow = true;
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.05), holeMat);
    h1.position.set(-0.2, 0, 0.18);
    const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.05), holeMat);
    h2.position.set(0.2, 0, 0.18);
    g.add(box, h1, h2);
  } else if (type === 'desk_environment') {
    // Giant surrounding wooden tabletop & background bookshelf props (50x scale diorama)
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(68, 2.2, 46),
      new THREE.MeshStandardMaterial({ color: 0x3a241b, roughness: 0.78 })
    );
    tableTop.position.set(0, -1.6, 0);
    tableTop.receiveShadow = true;
    g.add(tableTop);

    const pencil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.4 })
    );
    pencil.rotation.z = Math.PI / 2;
    pencil.rotation.y = 0.25;
    pencil.position.set(2, 0.0, -13);
    pencil.castShadow = true;
    g.add(pencil);
  }

  levelGroup.add(g);
}

function loadLevel(idx) {
  clearLevelScene();
  const lvl = LEVELS[idx];
  scene.background = new THREE.Color(lvl.themeBg);
  scene.fog = new THREE.FogExp2(lvl.fogColor, 0.015);
  hemiLight.color.setHex(lvl.ambientTint);

  hudRopeType.textContent = lvl.ropeLabel;
  hudRopeIcon.textContent = lvl.ropeIcon;

  // Static Platforms
  lvl.platforms.forEach((p) => {
    const geo = new THREE.BoxGeometry(p.size[0], p.size[1], p.size[2]);
    const mat = new THREE.MeshStandardMaterial({
      color: p.color,
      roughness: 0.55,
      metalness: 0.05
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...p.pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const trimGeo = new THREE.BoxGeometry(p.size[0] + 0.08, 0.12, p.size[2] + 0.08);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, transparent: true, opacity: 0.16 });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = p.size[1] / 2;
    mesh.add(trim);

    levelGroup.add(mesh);
    activePlatforms.push({
      mesh,
      pos: mesh.position,
      halfSize: new THREE.Vector3(p.size[0] / 2, p.size[1] / 2, p.size[2] / 2),
      vel: new THREE.Vector3()
    });
  });

  // Physics Seesaws / Ruler Levers
  (lvl.seesaws || []).forEach((s) => {
    const pivotPos = new THREE.Vector3(...s.pos);
    const fulcrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.45, 0.85, 16),
      new THREE.MeshStandardMaterial({ color: 0x6c757d, metalness: 0.5, roughness: 0.35 })
    );
    fulcrum.position.set(pivotPos.x, pivotPos.y - 0.42, pivotPos.z);
    fulcrum.castShadow = true;
    levelGroup.add(fulcrum);

    const beamGroup = new THREE.Group();
    beamGroup.position.copy(pivotPos);

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(s.length, s.thickness, s.width),
      new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.35, metalness: 0.1 })
    );
    beam.castShadow = true;
    beam.receiveShadow = true;
    beamGroup.add(beam);
    levelGroup.add(beamGroup);

    activeSeesaws.push({
      pivotPos,
      beamGroup,
      length: s.length,
      width: s.width,
      thickness: s.thickness,
      maxTilt: s.maxTilt,
      stiffness: s.stiffness,
      tilt: 0,
      angularVel: 0
    });
  });

  // Moving Platforms
  (lvl.movingPlatforms || []).forEach((mp) => {
    const geo = new THREE.BoxGeometry(mp.size[0], mp.size[1], mp.size[2]);
    const mat = new THREE.MeshStandardMaterial({ color: mp.color, roughness: 0.35 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...mp.pos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    levelGroup.add(mesh);

    const item = {
      mesh,
      basePos: new THREE.Vector3(...mp.pos),
      pos: mesh.position,
      halfSize: new THREE.Vector3(mp.size[0] / 2, mp.size[1] / 2, mp.size[2] / 2),
      axis: mp.axis,
      range: mp.range,
      speed: mp.speed,
      vel: new THREE.Vector3()
    };
    activeMovingPlatforms.push(item);
    activePlatforms.push(item);
  });

  // Bouncers
  (lvl.bouncers || []).forEach((b) => {
    const g = new THREE.Group();
    g.position.set(...b.pos);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(b.radius, b.radius * 1.1, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.3 })
    );
    pad.castShadow = true;
    pad.receiveShadow = true;
    const cream = new THREE.Mesh(
      new THREE.CylinderGeometry(b.radius * 1.04, b.radius * 1.04, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0xfff8f0, roughness: 0.4 })
    );
    g.add(pad, cream);
    levelGroup.add(g);
    activeBouncers.push({
      mesh: g,
      pos: g.position,
      radius: b.radius,
      power: b.power
    });
  });

  // Optional Electric Power Switch for Level 3
  if (lvl.requiresPowerSwitch && lvl.powerSwitchPos) {
    const swGroup = new THREE.Group();
    swGroup.position.set(...lvl.powerSwitchPos);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff5e7e,
        emissive: 0xff5e7e,
        emissiveIntensity: 0.5,
        roughness: 0.2
      })
    );
    orb.castShadow = true;
    swGroup.add(orb);
    levelGroup.add(swGroup);
    powerSwitchObj = { mesh: swGroup, orb, pos: swGroup.position };
  }

  // Treasures
  totalTreasuresInLevel = lvl.treasures.length;
  collectedTreasures = 0;
  lvl.treasures.forEach((t, i) => {
    const g = new THREE.Group();
    g.position.set(...t.pos);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({
        color: t.color,
        emissive: t.color,
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.6
      })
    );
    gem.castShadow = true;

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.68, 24),
      new THREE.MeshBasicMaterial({ color: t.color, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.45;

    g.add(gem, halo);
    levelGroup.add(g);

    activeTreasures.push({
      ...t,
      mesh: g,
      gem,
      baseY: t.pos[1],
      phase: i * 1.4,
      collected: false
    });
  });

  // Exit Portal
  const exitGroup = new THREE.Group();
  exitGroup.position.set(...lvl.exit);
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.16, 16, 36),
    new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.4 })
  );
  arch.position.y = 0.7;
  const swirl = new THREE.Mesh(
    new THREE.CircleGeometry(1.05, 32),
    new THREE.MeshBasicMaterial({
      color: lvl.requiresPowerSwitch ? 0xff5e7e : 0x06d6a0,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    })
  );
  swirl.position.y = 0.7;
  exitGroup.add(arch, swirl);
  levelGroup.add(exitGroup);
  exitPortal = { mesh: exitGroup, swirl, pos: exitGroup.position };

  // Props
  (lvl.props || []).forEach((pr) => createProp(pr.type, pr.pos, pr.args));

  // Reset Characters & Stats
  resetCharacters();
  levelStartTime = performance.now();
  slingshotCount = 0;
  fallCount = 0;
  maxTensionReached = 0;
  homeownerNoise = 0;
  alertBar.style.width = '0%';
  updateHUD();
}

function resetCharacters() {
  const lvl = LEVELS[currentLevelIdx];
  const [cx, cy, cz] = lvl.spawnCenter;
  activeThieves.forEach((ch, idx) => {
    const spreadZ = (idx - (activeThieves.length - 1) / 2) * 0.72;
    const spreadX = (idx % 2 === 0 ? -0.25 : 0.25);
    ch.pos.set(cx + spreadX, cy, cz + spreadZ);
    ch.vel.set(0, 0, 0);
    ch.grounded = false;
    ch.anchored = false;
    ch.wasAnchored = false;
    ch.anchorHoldTime = 0;
  });
}

function respawnSquadFromFall() {
  fallCount++;
  addHomeownerNoise(22);
  sfx.fall();
  showToast("😱 Úi dời! Cả băng đạo chích kéo nhau rơi vực rồi!");
  resetCharacters();
}

function addHomeownerNoise(amount) {
  homeownerNoise = Math.min(100, homeownerNoise + amount);
  alertBar.style.width = `${Math.round(homeownerNoise)}%`;
  if (homeownerNoise >= 100) {
    sfx.alertWake();
    homeownerNoise = 35;
    alertBar.style.width = '35%';
    showToast("🚨 CHỦ NHÀ TỈNH GIẤC! Toàn đội bị đẩy lùi về điểm xuất phát!");
    resetCharacters();
  }
}

function updateHUD() {
  const lvl = LEVELS[currentLevelIdx];
  hudLevel.textContent = `${lvl.id} / ${LEVELS.length} — ${lvl.name}`;
  hudLoot.textContent = `${collectedTreasures} / ${totalTreasuresInLevel}`;
  hudRoomTag.textContent = currentRoomCode;
}

// --- Physics Constants (Heavy Loot "Nặng Như Tạ" + Multi-Anchor Slingshot) ---
const GRAVITY = -26.5;
const BASE_MOVE_SPEED = 7.5;
const JUMP_FORCE = 10.8;
const REST_ROPE_LENGTH = 3.1;
const MAX_ROPE_LENGTH = 9.0;
const SPRING_K = 24.0;

function getInputForThief(ch, dt) {
  if (ch.isHumanControlled) {
    const k = ch.controls.keys;
    const moveX = (keys[k.right] ? 1 : 0) - (keys[k.left] ? 1 : 0);
    const moveZ = (keys[k.down] ? 1 : 0) - (keys[k.up] ? 1 : 0);
    const action = !!keys[k.action] || (ch.id === 'momo' && !!(keys['ShiftLeft'] || keys['Enter']));
    return { x: moveX, z: moveZ, action };
  }

  // Smart AI helper when fewer than 2 human players are active
  if (!aiAssistEnabled) {
    return { x: 0, z: 0, action: false };
  }

  const leader = activeThieves[0];
  ch.aiTimer -= dt;
  if (ch.aiTimer <= 0) {
    ch.aiTimer = 0.6 + Math.random() * 0.7;
    if (leader) {
      const toLeader = new THREE.Vector3().subVectors(leader.pos, ch.pos);
      const dist = toLeader.length();
      if (dist > 4.2) {
        ch.aiDir.set(toLeader.x, 0, toLeader.z).normalize();
      } else {
        const angle = Math.random() * Math.PI * 2;
        ch.aiDir.set(Math.cos(angle) * 0.5, 0, Math.sin(angle) * 0.5);
      }
    }
  }
  return { x: ch.aiDir.x, z: ch.aiDir.z, action: false };
}

function updateSeesaws(dt) {
  for (const s of activeSeesaws) {
    let torque = 0;
    const halfLen = s.length * 0.5;
    const halfW = s.width * 0.5;

    for (const ch of activeThieves) {
      const relX = ch.pos.x - s.pivotPos.x;
      const relZ = ch.pos.z - s.pivotPos.z;
      if (Math.abs(relX) <= halfLen + 0.35 && Math.abs(relZ) <= halfW + 0.35) {
        const surfaceY = s.pivotPos.y - Math.sin(s.tilt) * relX + s.thickness * 0.5;
        if (Math.abs((ch.pos.y - ch.halfHeight) - surfaceY) < 0.55) {
          const mass = 1.0 + ch.lootWeight * 2.2;
          torque += -relX * mass * 0.42;
        }
      }
    }

    for (const tr of activeTreasures) {
      if (tr.collected) continue;
      const relX = tr.mesh.position.x - s.pivotPos.x;
      const relZ = tr.mesh.position.z - s.pivotPos.z;
      if (Math.abs(relX) <= halfLen && Math.abs(relZ) <= halfW) {
        torque += -relX * (tr.weight * 1.4) * 0.35;
      }
    }

    const springRestore = -s.tilt * s.stiffness;
    s.angularVel += (torque + springRestore) * dt;
    s.angularVel *= Math.pow(0.18, dt);
    s.tilt = THREE.MathUtils.clamp(s.tilt + s.angularVel * dt, -s.maxTilt, s.maxTilt);
    s.beamGroup.rotation.z = s.tilt;
  }
}

function updateCharacter(ch, input, dt) {
  const lvl = LEVELS[currentLevelIdx];
  const isRubber = lvl.ropeType === 'rubber_bounce';

  // Heavy "Nặng Như Tạ" weight penalty: slow movement & very low jump when carrying loot
  const weightFactor = 1 / (1 + ch.lootWeight * 1.35);
  const moveSpeed = BASE_MOVE_SPEED * weightFactor;
  const jumpForce = JUMP_FORCE * Math.max(0.32, 1 - ch.lootWeight * 0.42);

  // Bulge body & swell loot sack noticeably
  const targetScale = 1 + ch.lootWeight * 0.42;
  ch.bodyMesh.scale.lerp(new THREE.Vector3(targetScale, targetScale * 0.94, targetScale), 0.14);
  const sackScale = ch.lootCount > 0 ? 0.85 + ch.lootCount * 0.55 : 0.01;
  ch.sack.scale.lerp(new THREE.Vector3(sackScale, sackScale, sackScale), 0.16);

  // Traitor mechanic: secretly drops noise / nudges rope occasionally
  if (ch.isTraitor) {
    ch.traitorCooldown -= dt;
    if (ch.traitorCooldown <= 0) {
      ch.traitorCooldown = 7.5 + Math.random() * 4.0;
      addHomeownerNoise(16);
      ch.vel.x += (Math.random() - 0.5) * 9.0;
      ch.vel.z += (Math.random() - 0.5) * 9.0;
      showToast(`🕵️ ${ch.name} (Kẻ Phản Bội) vừa làm gây tiếng động!`);
    }
  }

  ch.wasAnchored = ch.anchored;

  if (input.action) {
    if (ch.grounded && ch.anchorHoldTime === 0) {
      ch.vel.y = jumpForce;
      ch.grounded = false;
      sfx.jump();
    }
    ch.anchorHoldTime += dt;
    if (ch.grounded && ch.anchorHoldTime > 0.15) {
      if (!ch.anchored) sfx.anchor();
      ch.anchored = true;
    }
  } else {
    if (ch.wasAnchored) {
      // Launch partners stretched to this anchor (supports 2 anchors launching a 3rd player high!)
      let launchedCount = 0;
      for (const partner of activeThieves) {
        if (partner === ch || partner.anchored) continue;
        const diff = new THREE.Vector3().subVectors(ch.pos, partner.pos);
        const dist = diff.length();
        if (dist > REST_ROPE_LENGTH + 1.2) {
          const pullDir = diff.normalize();
          const rubberMult = isRubber ? 1.35 : 1.0;
          const boost = Math.min((dist - REST_ROPE_LENGTH) * 4.8 * rubberMult, 24.5);
          partner.vel.addScaledVector(pullDir, boost);
          partner.vel.y += (isRubber ? 8.4 : 6.4);
          partner.grounded = false;
          launchedCount++;
        }
      }
      if (launchedCount > 0) {
        slingshotCount += launchedCount;
        sfx.slingshot();
        showToast(`🚀 ${ch.name} bắn ná phóng đồng đội bay vọt lên không!`);
      }
    }
    ch.anchored = false;
    ch.anchorHoldTime = 0;
  }

  ch.anchorRing.material.opacity = ch.anchored ? 0.95 : 0;
  if (ch.anchored) {
    ch.anchorRing.rotation.z += dt * 4.5;
  }

  const moveDir = new THREE.Vector3(input.x, 0, input.z);
  if (moveDir.lengthSq() > 0) {
    moveDir.normalize();
    ch.facing = Math.atan2(moveDir.x, moveDir.z);
  }

  if (ch.anchored) {
    ch.vel.x *= 0.65;
    ch.vel.z *= 0.65;
  } else {
    const accel = ch.grounded ? 14.0 : 6.5;
    ch.vel.x = THREE.MathUtils.lerp(ch.vel.x, moveDir.x * moveSpeed, Math.min(1, accel * dt));
    ch.vel.z = THREE.MathUtils.lerp(ch.vel.z, moveDir.z * moveSpeed, Math.min(1, accel * dt));
  }

  ch.vel.y += GRAVITY * dt;
  ch.pos.addScaledVector(ch.vel, dt);

  // Platform AABB Collisions
  ch.grounded = false;
  for (const plat of activePlatforms) {
    const dx = ch.pos.x - plat.pos.x;
    const dz = ch.pos.z - plat.pos.z;
    const px = plat.halfSize.x + ch.radius * 0.75 - Math.abs(dx);
    const pz = plat.halfSize.z + ch.radius * 0.75 - Math.abs(dz);

    if (px > 0 && pz > 0) {
      const topY = plat.pos.y + plat.halfSize.y;
      const bottomY = plat.pos.y - plat.halfSize.y;
      const charBottom = ch.pos.y - ch.halfHeight;
      const charTop = ch.pos.y + ch.halfHeight;

      if (ch.vel.y <= 0 && charBottom <= topY + 0.16 && charBottom >= topY - 0.55) {
        ch.pos.y = topY + ch.halfHeight;
        ch.vel.y = 0;
        ch.grounded = true;
        ch.pos.addScaledVector(plat.vel, dt);
      } else if (charTop > bottomY && charBottom < topY - 0.15) {
        if (px < pz) {
          ch.pos.x += dx > 0 ? px : -px;
          ch.vel.x = 0;
        } else {
          ch.pos.z += dz > 0 ? pz : -pz;
          ch.vel.z = 0;
        }
      }
    }
  }

  // Seesaw / Ruler Lever Collisions
  for (const s of activeSeesaws) {
    const relX = ch.pos.x - s.pivotPos.x;
    const relZ = ch.pos.z - s.pivotPos.z;
    const halfLen = s.length * 0.5 + ch.radius * 0.6;
    const halfW = s.width * 0.5 + ch.radius * 0.6;
    if (Math.abs(relX) <= halfLen && Math.abs(relZ) <= halfW) {
      const surfaceY = s.pivotPos.y - Math.sin(s.tilt) * relX + s.thickness * 0.5;
      const charBottom = ch.pos.y - ch.halfHeight;
      if (ch.vel.y <= 0 && charBottom <= surfaceY + 0.18 && charBottom >= surfaceY - 0.55) {
        ch.pos.y = surfaceY + ch.halfHeight;
        ch.vel.y = 0;
        ch.grounded = true;
      }
    }
  }

  // Bouncers
  for (const b of activeBouncers) {
    const distXZ = Math.hypot(ch.pos.x - b.pos.x, ch.pos.z - b.pos.z);
    if (distXZ < b.radius + ch.radius * 0.5 && Math.abs(ch.pos.y - ch.halfHeight - b.pos.y) < 0.65) {
      ch.vel.y = isRubber ? b.power * 1.18 : b.power;
      ch.grounded = false;
      ch.anchored = false;
      b.mesh.scale.set(1.28, 0.68, 1.28);
      sfx.bounce();
    }
  }

  // Expressive Eye Bulge when rope is stretched near max
  const eyeBulge = ch._eyeBulge || 1.0;
  ch.eyeL.scale.set(eyeBulge, eyeBulge * 1.15, eyeBulge);
  ch.eyeR.scale.set(eyeBulge, eyeBulge * 1.15, eyeBulge);

  ch.mesh.position.copy(ch.pos);
  ch.mesh.rotation.y = THREE.MathUtils.lerp(ch.mesh.rotation.y, ch.facing, 12 * dt);
  const stretchY = 1 + THREE.MathUtils.clamp(ch.vel.y * 0.018, -0.2, 0.25);
  const squashXZ = 1 / Math.sqrt(stretchY);
  ch.mesh.scale.set(squashXZ, stretchY, squashXZ);
}

function solveElasticRope(dt) {
  const lvl = LEVELS[currentLevelIdx];
  const isRubber = lvl.ropeType === 'rubber_bounce';
  const isElectricStealth = lvl.ropeType === 'electric_stealth';

  let peakTension = 0;
  for (const ch of activeThieves) ch._eyeBulge = 1.0;

  for (let i = 0; i < activeThieves.length - 1; i++) {
    const a = activeThieves[i];
    const b = activeThieves[i + 1];
    const segVis = ropeSegmentsVisuals[i];

    const diff = new THREE.Vector3().subVectors(b.pos, a.pos);
    const dist = diff.length();

    const tensionPct = THREE.MathUtils.clamp((dist - REST_ROPE_LENGTH) / (MAX_ROPE_LENGTH - REST_ROPE_LENGTH), 0, 1);
    if (tensionPct > peakTension) peakTension = tensionPct;
    if (tensionPct > maxTensionReached) maxTensionReached = tensionPct;

    // When stretched over 78%, eyes bulge and character lets out an "éo" squeak!
    if (tensionPct > 0.78) {
      a._eyeBulge = 1.45;
      b._eyeBulge = 1.45;
      sfx.eoSqueak(1.0 + tensionPct * 0.35);
    }

    // Rope visibility & color by ropeType
    let ropeOpacity = 1.0;
    if (isElectricStealth) {
      ropeOpacity = stealthRevealTimer > 0 ? 1.0 : (tensionPct > 0.65 ? 0.85 : 0.14);
      segVis.mat.color.setHex(powerSwitchActivated ? 0x00f5d4 : 0x4cc9f0);
    } else if (isRubber) {
      segVis.mat.color.setHSL(0.85 - tensionPct * 0.25, 0.95, 0.62);
    } else {
      segVis.mat.color.setHSL(0.13 * (1 - tensionPct), 0.95, 0.58);
    }
    segVis.mat.transparent = ropeOpacity < 0.99;
    segVis.mat.opacity = ropeOpacity;

    if (dist > REST_ROPE_LENGTH) {
      const dir = diff.clone().normalize();
      const stretch = dist - REST_ROPE_LENGTH;
      const springMult = isRubber ? 1.45 : 1.0;
      const force = stretch * SPRING_K * springMult;

      // Heavy loot increases mass so light teammates must pull/sling heavy loot carriers
      const aMass = (1 + a.lootWeight * 2.0) * (a.anchored ? 9.0 : 1.0);
      const bMass = (1 + b.lootWeight * 2.0) * (b.anchored ? 9.0 : 1.0);
      const totalMass = aMass + bMass;

      if (!a.anchored) {
        a.vel.addScaledVector(dir, (force * (bMass / totalMass)) * dt);
      }
      if (!b.anchored) {
        b.vel.addScaledVector(dir, -(force * (aMass / totalMass)) * dt);
      }

      if (dist > MAX_ROPE_LENGTH) {
        const excess = dist - MAX_ROPE_LENGTH;
        if (!a.anchored && !b.anchored) {
          a.pos.addScaledVector(dir, excess * 0.5);
          b.pos.addScaledVector(dir, -excess * 0.5);
        } else if (a.anchored && !b.anchored) {
          b.pos.addScaledVector(dir, -excess);
        } else if (b.anchored && !a.anchored) {
          a.pos.addScaledVector(dir, excess);
        }
      }
    }

    const sag = Math.max(0, (REST_ROPE_LENGTH - dist) * 0.35);
    const posAttr = segVis.line.geometry.attributes.position;
    for (let s = 0; s <= segVis.segments; s++) {
      const t = s / segVis.segments;
      const x = THREE.MathUtils.lerp(a.pos.x, b.pos.x, t);
      const z = THREE.MathUtils.lerp(a.pos.z, b.pos.z, t);
      const y = THREE.MathUtils.lerp(a.pos.y, b.pos.y, t) - Math.sin(t * Math.PI) * sag;
      posAttr.setXYZ(s, x, y, z);
    }
    posAttr.needsUpdate = true;

    segVis.beads.forEach((bd) => {
      bd.mat.opacity = ropeOpacity;
      bd.mesh.position.set(
        THREE.MathUtils.lerp(a.pos.x, b.pos.x, bd.t),
        THREE.MathUtils.lerp(a.pos.y, b.pos.y, bd.t) - Math.sin(bd.t * Math.PI) * sag,
        THREE.MathUtils.lerp(a.pos.z, b.pos.z, bd.t)
      );
    });
  }

  tensionBar.style.width = `${Math.max(10, Math.round(peakTension * 100))}%`;
}

// --- 5-Second Slow-Mo Highlight Buffer ---
const replayFrames = [];
let replaySampleTimer = 0;
let lastReplayBlobUrl = null;

function captureReplayFrame(now) {
  if (now - replaySampleTimer < 140) return; // ~7 fps buffer for 5s (~35 frames)
  replaySampleTimer = now;
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = 480;
  snapCanvas.height = 270;
  const sctx = snapCanvas.getContext('2d');
  sctx.drawImage(canvas, 0, 0, 480, 270);
  replayFrames.push(snapCanvas);
  if (replayFrames.length > 36) {
    replayFrames.shift();
  }
}

async function generateSlowMoHighlightClip() {
  replayVideo.classList.add('hidden');
  replayPreviewCanvas.classList.remove('hidden');
  const pctx = replayPreviewCanvas.getContext('2d');
  replayPreviewCanvas.width = 480;
  replayPreviewCanvas.height = 270;

  if (replayFrames.length === 0) {
    pctx.fillStyle = '#1b122b';
    pctx.fillRect(0, 0, 480, 270);
    replayStatus.textContent = 'Không có khung hình';
    return;
  }

  // Play slow-mo preview on canvas & try recording WebM if MediaRecorder is available
  replayStatus.textContent = 'Đang kết xuất clip quay chậm...';
  const recCanvas = document.createElement('canvas');
  recCanvas.width = 640;
  recCanvas.height = 360;
  const rctx = recCanvas.getContext('2d');

  let recorder = null;
  const chunks = [];
  if (typeof MediaRecorder !== 'undefined' && recCanvas.captureStream) {
    try {
      const stream = recCanvas.captureStream(12);
      recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.start();
    } catch (_) {
      recorder = null;
    }
  }

  // Render ~5 seconds of slow-motion frames
  const frameStepMs = Math.max(110, Math.round(5000 / replayFrames.length));
  for (let i = 0; i < replayFrames.length; i++) {
    const fCanvas = replayFrames[i];
    pctx.drawImage(fCanvas, 0, 0, 480, 270);
    rctx.drawImage(fCanvas, 0, 0, 640, 360);
    rctx.fillStyle = 'rgba(255, 209, 102, 0.92)';
    rctx.font = 'bold 16px sans-serif';
    rctx.fillText('SLOW-MO 0.5x • TANGLED-THIEVES', 16, 28);
    await new Promise((res) => setTimeout(res, frameStepMs));
  }

  if (recorder && recorder.state !== 'inactive') {
    await new Promise((res) => {
      recorder.onstop = res;
      recorder.stop();
    });
    const blob = new Blob(chunks, { type: 'video/webm' });
    if (lastReplayBlobUrl) URL.revokeObjectURL(lastReplayBlobUrl);
    lastReplayBlobUrl = URL.createObjectURL(blob);
    replayVideo.src = lastReplayBlobUrl;
    replayVideo.classList.remove('hidden');
    replayPreviewCanvas.classList.add('hidden');
    replayStatus.textContent = 'Clip 5s sẵn sàng';
  } else {
    replayStatus.textContent = 'Xem lại quay chậm hoàn tất';
  }
}

function updateInteractions(time, dt, nowMs) {
  if (stealthRevealTimer > 0) {
    stealthRevealTimer = Math.max(0, stealthRevealTimer - dt);
  }

  updateSeesaws(dt);

  for (const mp of activeMovingPlatforms) {
    const prev = mp.pos.clone();
    const offset = Math.sin(time * mp.speed) * mp.range;
    mp.pos.copy(mp.basePos);
    mp.pos[mp.axis] += offset;
    mp.vel.subVectors(mp.pos, prev).divideScalar(Math.max(dt, 0.001));
  }

  for (const b of activeBouncers) {
    b.mesh.scale.lerp(new THREE.Vector3(1, 1, 1), 10 * dt);
  }

  // Power switch check in Level 3
  if (powerSwitchObj && !powerSwitchActivated) {
    powerSwitchObj.orb.rotation.y += dt * 3;
    for (const ch of activeThieves) {
      if (ch.pos.distanceTo(powerSwitchObj.pos) < 1.35) {
        powerSwitchActivated = true;
        powerSwitchObj.orb.material.color.setHex(0x06d6a0);
        powerSwitchObj.orb.material.emissive.setHex(0x06d6a0);
        if (exitPortal) {
          exitPortal.swirl.material.color.setHex(0x06d6a0);
        }
        sfx.pickup();
        showToast("⚡ Đã cắm dây điện mở khóa Cổng Thoát!");
        break;
      }
    }
  }

  // Treasures spin & pickup
  for (const tr of activeTreasures) {
    if (tr.collected) continue;
    tr.gem.rotation.y += dt * 2.2;
    tr.mesh.position.y = tr.baseY + Math.sin(time * 3 + tr.phase) * 0.14;

    for (const ch of activeThieves) {
      if (ch.pos.distanceTo(tr.mesh.position) < 1.15) {
        tr.collected = true;
        tr.mesh.visible = false;
        ch.lootWeight += tr.weight;
        ch.lootCount += 1;
        collectedTreasures++;
        sfx.pickup();
        updateHUD();
        showToast(`💎 ${ch.name} chôm được "${tr.name}"! (Nặng thêm +${Math.round(tr.weight * 100)}%)`);
        break;
      }
    }
  }

  // Exit Portal check
  if (exitPortal) {
    exitPortal.swirl.rotation.z += dt * 1.8;
    const allAtExit = activeThieves.every(ch => ch.pos.distanceTo(exitPortal.pos) < 1.9);

    if (allAtExit) {
      if (collectedTreasures < totalTreasuresInLevel) {
        showToast(`⚠️ Còn thiếu ${totalTreasuresInLevel - collectedTreasures} báu vật chưa chôm!`);
      } else if (LEVELS[currentLevelIdx].requiresPowerSwitch && !powerSwitchActivated) {
        showToast("⚡ Hãy chạm vào công tắc ổ cắm để cấp điện mở cổng!");
      } else {
        completeLevel();
      }
    }
  }

  // Fall check
  if (activeThieves.some(ch => ch.pos.y < -6.5)) {
    respawnSquadFromFall();
  }

  captureReplayFrame(nowMs);
}

function getViralAward() {
  if (fallCount >= 3) {
    return {
      name: "Đôi Bạn Cùng Lùi",
      desc: `Dắt tay nhau rơi vực ${fallCount} lần — tình đồng đội bất diệt!`
    };
  }
  if (slingshotCount >= 3) {
    return {
      name: "Pháo Thủ Bắn Đồng Đội",
      desc: `Thực hiện ${slingshotCount} cú bắn ná đưa đồng đội bay xuyên không trung!`
    };
  }
  const greediest = activeThieves.reduce((best, cur) => (cur.lootCount > best.lootCount ? cur : best), activeThieves[0]);
  if (greediest && greediest.lootCount === totalTreasuresInLevel) {
    return {
      name: `Cục Tạ Vàng (${greediest.name})`,
      desc: `${greediest.name} ôm trọn 100% kho báu, nặng như chì bắt đồng đội gánh còng lưng!`
    };
  }
  return {
    name: "Băng Trộm Dính Chùm",
    desc: `${activeThieves.length} thành viên phối hợp trong ${currentRoomCode} với lực căng dây ${Math.round(maxTensionReached * 100)}%!`
  };
}

function completeLevel() {
  gameState = 'clear';
  sfx.win();
  confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });

  const award = getViralAward();
  document.getElementById('award-name').textContent = award.name;
  document.getElementById('award-desc').textContent = award.desc;
  document.getElementById('stat-time').textContent = hudTimer.textContent;
  document.getElementById('stat-slings').textContent = slingshotCount;
  document.getElementById('stat-falls').textContent = fallCount;

  if (currentLevelIdx >= LEVELS.length - 1) {
    document.getElementById('clear-tag').textContent = "👑 PHÁ ĐẢO TOÀN BỘ BẢO TÀNG!";
    document.getElementById('clear-title').textContent = "HUYỀN THOẠI ĐẠO CHÍCH";
    btnNextLevel.textContent = "Chơi Lại Từ Đầu 🔁";
  } else {
    document.getElementById('clear-tag').textContent = "🎉 PHI VỤ THÀNH CÔNG!";
    document.getElementById('clear-title').textContent = `XONG MÀN ${LEVELS[currentLevelIdx].id}`;
    btnNextLevel.textContent = "Màn Tiếp Theo ➡️";
  }

  screenClear.classList.remove('hidden');
  generateSlowMoHighlightClip();
}

function downloadSlowMoReplay() {
  if (lastReplayBlobUrl) {
    const link = document.createElement('a');
    link.download = `tangled-thieves-replay-5s.webm`;
    link.href = lastReplayBlobUrl;
    link.click();
    showToast("🎥 Đã tải clip quay chậm 5 giây!");
    return;
  }
  // Fallback PNG frame if WebM MediaRecorder is unavailable
  const fallbackCanvas = replayFrames[replayFrames.length - 1] || replayPreviewCanvas;
  const link = document.createElement('a');
  link.download = `tangled-thieves-highlight.png`;
  link.href = fallbackCanvas.toDataURL('image/png');
  link.click();
  showToast("📸 Đã lưu ảnh Highlight quay chậm!");
}tangled-thieves

function downloadShareCard() {
  const shareCanvas = document.createElement('canvas');
  shareCanvas.width = 900;
  shareCanvas.height = 520;
  const ctx = shareCanvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 900, 520);
  grad.addColorStop(0, '#2b1e42');
  grad.addColorStop(1, '#160e24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 900, 520);

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 864, 484);

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`TANGLED-THIEVES • ${currentRoomCode}`, 50, 70);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(document.getElementById('award-name').textContent, 50, 128);

  ctx.fillStyle = '#d6c9f0';
  ctx.font = '21px sans-serif';
  ctx.fillText(document.getElementById('award-desc').textContent, 50, 170);

  ctx.drawImage(canvas, 50, 205, 460, 265);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(50, 205, 460, 265);

  ctx.fillStyle = '#06d6a0';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`⏱️ ${hudTimer.textContent}`, 550, 260);
  ctx.fillText(`🚀 ${slingshotCount} Pha Bắn Ná`, 550, 330);
  ctx.fillText(`😱 ${fallCount} Lần Rơi Vực`, 550, 400);

  ctx.fillStyle = '#a999c9';
  ctx.font = '18px sans-serif';
  ctx.fillText(`Màn: ${LEVELS[currentLevelIdx].name} · ${activeThieves.length} người`, 550, 455);

  const link = document.createElement('a');
  link.download = `tangled-thieves-bao-thu.png`;
  link.href = shareCanvas.toDataURL('image/png');
  link.click();
  showToast("📸 Đã tải thẻ ảnh Báo Thủ về máy!");
}tangled-thieves

// --- UI Event Listeners ---
function safeInitGame() {
  try {
    sfx.init();
  } catch (_) {}

  traitorEnabled = !!chkTraitor.checked;
  aiAssistEnabled = !!chkAiAssist.checked;

  if (selectRoom.value === 'custom') {
    const val = (customRoomInput.value || '').trim().toUpperCase() || 'VIP99';
    currentRoomCode = `PHÒNG #${val}`;
  } else {
    currentRoomCode = `PHÒNG #${selectRoom.value}`;
  }
  hudRoomTag.textContent = currentRoomCode;

  currentLevelIdx = 0;
  replayFrames.length = 0;
  lastReplayBlobUrl = null;
  stealthRevealTimer = 0;

  rebuildRosterAndControls();
  loadLevel(currentLevelIdx);
  levelStartTime = performance.now();
  elapsedSeconds = 0;
  hudTimer.textContent = '00:00';
  gameState = 'playing';

  screenClear.classList.add('hidden');
  screenStart.classList.add('hidden');
  hud.classList.remove('hidden');
  controlsBar.classList.remove('hidden');

  showToast(`🎮 Vào ${currentRoomCode} với ${selectedPlayerCount} người chơi!`);
}

btnPlayCoop.addEventListener('click', (e) => {
  e.preventDefault();
  try {
    safeInitGame();
  } catch (err) {
    console.error('Lỗi khi bắt đầu phi vụ:', err);
    showToast('⚠️ Có lỗi khi khởi tạo màn chơi, xem Console (F12) để rõ chi tiết.');
  }
});

btnNextLevel.addEventListener('click', () => {
  screenClear.classList.add('hidden');
  currentLevelIdx = (currentLevelIdx + 1) % LEVELS.length;
  replayFrames.length = 0;
  loadLevel(currentLevelIdx);
  gameState = 'playing';
});

btnRestart.addEventListener('click', () => {
  if (gameState === 'playing') {
    replayFrames.length = 0;
    loadLevel(currentLevelIdx);
    showToast("🔄 Đã đặt lại màn chơi!");
  }
});

btnLobby.addEventListener('click', () => {
  gameState = 'menu';
  hud.classList.add('hidden');
  controlsBar.classList.add('hidden');
  screenClear.classList.add('hidden');
  screenStart.classList.remove('hidden');
});

btnTiltShift.addEventListener('click', () => {
  tiltShiftEnabled = !tiltShiftEnabled;
  btnTiltShift.classList.toggle('active-tool', tiltShiftEnabled);
  bokehPass.enabled = tiltShiftEnabled;
  showToast(tiltShiftEnabled ? "📷 Đã bật Tilt-Shift Diorama DoF" : "📷 Đã tắt Tilt-Shift DoF");
});

btnWhistle.addEventListener('click', () => {
  if (gameState === 'playing') triggerWhistle();
});

btnSound.addEventListener('click', () => {
  const on = sfx.toggle();
  btnSound.textContent = on ? '🔊' : '🔇';
});

btnDownloadReplay.addEventListener('click', downloadSlowMoReplay);
btnShareCard.addEventListener('click', downloadShareCard);

// --- Main Animation Loop ---
let lastTime = performance.now();
const camTarget = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  const elapsed = now / 1000;

  if (gameState === 'playing') {
    elapsedSeconds = Math.floor((now - levelStartTime) / 1000);
    const mins = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
    const secs = String(elapsedSeconds % 60).padStart(2, '0');
    hudTimer.textContent = `${mins}:${secs}`;

    for (const ch of activeThieves) {
      const inp = getInputForThief(ch, dt);
      updateCharacter(ch, inp, dt);
    }
    solveElasticRope(dt);
    updateInteractions(elapsed, dt, now);

    // Compute squad midpoint & spread
    const midpoint = new THREE.Vector3();
    for (const ch of activeThieves) midpoint.add(ch.pos);
    midpoint.divideScalar(Math.max(1, activeThieves.length));

    let maxSpread = 0;
    for (let i = 0; i < activeThieves.length; i++) {
      for (let j = i + 1; j < activeThieves.length; j++) {
        maxSpread = Math.max(maxSpread, activeThieves[i].pos.distanceTo(activeThieves[j].pos));
      }
    }

    camTarget.lerp(midpoint, 5 * dt);
    const desiredCamPos = new THREE.Vector3(
      camTarget.x,
      camTarget.y + 8.8 + maxSpread * 0.42,
      camTarget.z + 14.0 + maxSpread * 0.62
    );
    camera.position.lerp(desiredCamPos, 4 * dt);
    camera.lookAt(camTarget);
    bokehPass.uniforms['focus'].value = camera.position.distanceTo(camTarget);
  } else if (gameState === 'menu') {
    camera.position.set(Math.sin(elapsed * 0.35) * 14.5, 11.2, Math.cos(elapsed * 0.35) * 14.5);
    camera.lookAt(0, 1.5, 0);
    bokehPass.uniforms['focus'].value = camera.position.length();
  }

  try {
      if (tiltShiftEnabled && composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    } catch (renderErr) {
      tiltShiftEnabled = false;
      btnTiltShift.classList.remove('active-tool');
      renderer.render(scene, camera);
    }
}

rebuildRosterAndControls();
loadLevel(0);
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
});
