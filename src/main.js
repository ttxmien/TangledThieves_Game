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
const hudModeIcon = document.getElementById('hud-mode-icon');
const hudModeLabel = document.getElementById('hud-mode-label');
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

const modeBtnSelf = document.getElementById('mode-btn-self');
const modeBtnOnline = document.getElementById('mode-btn-online');
const selfCharSection = document.getElementById('self-char-section');
const onlineWaitingSection = document.getElementById('online-waiting-section');
const onlineLobbyStatus = document.getElementById('online-lobby-status');
const onlinePlayerCards = document.getElementById('online-player-cards');
import { RoomSyncEngine } from './netSync.js';

const onlineNicknameInput = document.getElementById('online-nickname-input');
const onlineWsInput = document.getElementById('online-ws-input');
const btnConnectWs = document.getElementById('btn-connect-ws');

const selectArenaScale = document.getElementById('select-arena-scale');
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
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 180);
camera.position.set(0, 11.5, 18);

const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bokehPass = new BokehPass(scene, camera, {
  focus: 17.5,
  aperture: 0.00038,
  maxblur: 0.0065
});
composer.addPass(bokehPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

let tiltShiftEnabled = true;

// --- Vivid Lighting ---
const hemiLight = new THREE.HemisphereLight(0xfff5e4, 0x3a2559, 1.3);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff7e6, 2.0);
dirLight.position.set(12, 24, 15);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 75;
const d = 26;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const rimLight = new THREE.PointLight(0x4cc9f0, 1.65, 38);
rimLight.position.set(-12, 9, -9);
scene.add(rimLight);

const warmAccentLight = new THREE.PointLight(0xff9f43, 1.35, 34);
warmAccentLight.position.set(11, 8, 9);
scene.add(warmAccentLight);

// --- Lobby & Multiplayer Configuration State ---
let playMode = 'self'; // 'self' | 'online'
let arenaScaleMode = 'balanced'; // 'compact' | 'balanced' | 'wide'
let selectedPlayerCount = 2; // 1..5
let selectedCharIds = ['cat_meme', 'dog_meme', 'panda_meme', 'cow_meme', 'duck_meme'];
let currentRoomCode = 'PHÒNG #101';
let traitorEnabled = false;
let aiAssistEnabled = true;
let traitorCharId = null;

let latestOnlinePeers = [];

const roomSync = new RoomSyncEngine((snapshot) => {
  latestOnlinePeers = snapshot.peers || [];
  if (snapshot.config) {
    if (typeof snapshot.config.targetCount === 'number' && snapshot.config.targetCount >= 1 && snapshot.config.targetCount <= 5) {
      selectedPlayerCount = snapshot.config.targetCount;
      countButtons.forEach(b => b.classList.toggle('active', Number(b.dataset.count) === selectedPlayerCount));
    }
    if (snapshot.config.arenaScale) {
      arenaScaleMode = snapshot.config.arenaScale;
      selectArenaScale.value = arenaScaleMode;
    }
    if (typeof snapshot.config.traitorEnabled === 'boolean') {
      traitorEnabled = snapshot.config.traitorEnabled;
      chkTraitor.checked = traitorEnabled;
    }
    if (typeof snapshot.config.aiAssistEnabled === 'boolean') {
      aiAssistEnabled = snapshot.config.aiAssistEnabled;
      chkAiAssist.checked = aiAssistEnabled;
    }
    if (playMode === 'online' && snapshot.config.gameStarted && gameState !== 'playing') {
      startMatchInternal(snapshot.config.levelIdx || 0, true);
    } else if (playMode === 'online' && !snapshot.config.gameStarted && gameState === 'playing') {
      returnToLobbyInternal(true);
    }
  }
  if (playMode === 'online' && gameState === 'menu') {
    renderOnlineLobby();
    updateStartButtonState();
  }
});

function getEffectiveRoomCode() {
  if (selectRoom.value === 'custom') {
    const val = (customRoomInput.value || '').trim().toUpperCase() || 'VIP99';
    return `PHÒNG #${val}`;
  }
  return `PHÒNG #${selectRoom.value}`;
}

function areAllOnlinePlayersReady() {
  if (playMode !== 'online') return true;
  if (latestOnlinePeers.length < selectedPlayerCount) return false;
  const activePeers = latestOnlinePeers.slice(0, selectedPlayerCount);
  return activePeers.every(p => !!p.ready);
}

function updateStartButtonState() {
  if (playMode === 'online') {
    const joinedCount = Math.min(latestOnlinePeers.length, selectedPlayerCount);
    const readyCount = latestOnlinePeers.slice(0, selectedPlayerCount).filter(p => p.ready).length;
    const allOk = joinedCount === selectedPlayerCount && readyCount === selectedPlayerCount;
    btnPlayCoop.disabled = !allOk;
    btnPlayCoop.textContent = allOk
      ? '🚀 ĐỦ NGƯỜI & SẴN SÀNG — VÀO TRẬN!'
      : `⏳ ĐỢI ĐỦ NGƯỜI (${joinedCount}/${selectedPlayerCount}) & SẴN SÀNG (${readyCount}/${selectedPlayerCount})`;
  } else {
    btnPlayCoop.disabled = false;
    btnPlayCoop.textContent = '🚀 BẮT ĐẦU PHI VỤ NGAY!';
  }
}

let lastRenderedLobbyKey = '';

function formatJoinTime(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString('vi-VN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch (_) {
    return '';
  }
}

function renderOnlineLobby(forceRender = false) {
  // Only skip re-building DOM if user has a <select> open AND nothing in peers/room changed
  const activeEl = document.activeElement;
  const isSelectOpen = !!(activeEl && onlinePlayerCards.contains(activeEl) && activeEl.tagName === 'SELECT');

  const peers = roomSync.getAllPeersInRoom();
  latestOnlinePeers = peers;
  const joinedCount = Math.min(peers.length, selectedPlayerCount);
  const readyCount = peers.slice(0, selectedPlayerCount).filter(p => p.ready).length;
  const allOk = joinedCount === selectedPlayerCount && readyCount === selectedPlayerCount;

  const lobbyKey = JSON.stringify({
    room: currentRoomCode,
    count: selectedPlayerCount,
    ws: roomSync.wsConnected,
    peers: peers.map(p => ({
      id: p.clientId,
      nick: p.nickname,
      char: p.charId,
      seat: p.seatIndex,
      joinedAt: p.joinedAt,
      ready: !!p.ready,
      self: !!p.isSelf
    }))
  });

  if (!forceRender && (lobbyKey === lastRenderedLobbyKey || isSelectOpen)) {
    updateStartButtonState();
    return;
  }
  lastRenderedLobbyKey = lobbyKey;

  const wsBadge = roomSync.wsConnected
    ? ` · 🌐 Đã nối Room Server (${roomSync.wsUrl}) — Đa máy & Ẩn danh OK`
    : (roomSync.wsStatus === 'connecting'
      ? ` · 🔄 Đang kết nối Room Server (${roomSync.wsUrl})...`
      : ' · 🗂️ Chế độ cùng trình duyệt (Chạy `npm run relay` hoặc nhập URL WS để nối Ẩn danh & Đa máy)');
  onlineLobbyStatus.classList.toggle('ready-all', allOk);
  if (allOk) {
    onlineLobbyStatus.textContent = `✅ Đủ ${selectedPlayerCount}/${selectedPlayerCount} người trong ${currentRoomCode} & tất cả đã Sẵn sàng!${wsBadge}`;
  } else {
    onlineLobbyStatus.textContent = `⏳ ${currentRoomCode}: Đã vào ${joinedCount}/${selectedPlayerCount} người · Sẵn sàng ${readyCount}/${selectedPlayerCount}${wsBadge}. Mở tab / tab ẩn danh / máy khác cùng mã phòng, chọn nhân vật riêng & bấm Sẵn sàng!`;
  }

  const takenByOtherMap = new Map();
  peers.forEach(p => {
    if (!p.isSelf && p.charId) {
      takenByOtherMap.set(p.charId, p.nickname);
    }
  });

  onlinePlayerCards.innerHTML = '';
  for (let seatIdx = 0; seatIdx < selectedPlayerCount; seatIdx++) {
    const peerAtSeat = peers.find(p => p.seatIndex === seatIdx) || null;
    const card = document.createElement('div');
    const joinOrderLabel = seatIdx === 0 ? 'Vào #1 · Chủ phòng' : `Vào #${seatIdx + 1}`;

    if (!peerAtSeat) {
      card.className = 'online-slot-card';
      card.innerHTML = `
        <div class="online-slot-top">
          <span>🪑 Ghế #${seatIdx + 1} (${joinOrderLabel}): Trống</span>
          <span class="ready-pill">Chờ người vào</span>
        </div>
        <div class="char-keys-hint">Mở tab / ẩn danh / máy khác & vào cùng <b>${currentRoomCode}</b> để giữ Ghế #${seatIdx + 1}.</div>
      `;
    } else {
      const rosterObj = CHARACTER_ROSTER.find(c => c.id === peerAtSeat.charId) || CHARACTER_ROSTER[seatIdx % CHARACTER_ROSTER.length];
      const timeStr = formatJoinTime(peerAtSeat.joinedAt);
      card.className = `online-slot-card ${peerAtSeat.ready ? 'is-ready' : ''}`;

      if (peerAtSeat.isSelf) {
        const optionsHtml = CHARACTER_ROSTER.map(c => {
          const takenOwner = takenByOtherMap.get(c.id);
          const isDisabled = !!takenOwner && c.id !== peerAtSeat.charId;
          const labelSuffix = takenOwner && c.id !== peerAtSeat.charId ? ` (Đang chọn: ${takenOwner})` : '';
          return `<option value="${c.id}" ${c.id === peerAtSeat.charId ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}>${c.emoji} ${c.name}${labelSuffix}</option>`;
        }).join('');

        card.innerHTML = `
          <div class="online-slot-top">
            <span>🪑 Ghế #${seatIdx + 1} · ${joinOrderLabel} · <b>${peerAtSeat.nickname}</b> <span class="peer-self-tag">BẠN</span></span>
            <span class="ready-pill ${peerAtSeat.ready ? 'ok' : ''}">${peerAtSeat.ready ? '✔ Sẵn sàng' : 'Đang chọn'}</span>
          </div>
          <div class="char-keys-hint">🕒 Vào lúc: ${timeStr}</div>
          <select class="char-select online-self-char-select">${optionsHtml}</select>
          <button type="button" class="ready-toggle-btn online-self-ready-btn ${peerAtSeat.ready ? 'is-ready' : ''}">
            ${peerAtSeat.ready ? '✅ Đã Sẵn Sàng (Bấm hủy)' : '✋ Xác Nhận Sẵn Sàng'}
          </button>
        `;
      } else {
        card.innerHTML = `
          <div class="online-slot-top">
            <span>🪑 Ghế #${seatIdx + 1} · ${joinOrderLabel} · <b>${peerAtSeat.nickname}</b></span>
            <span class="ready-pill ${peerAtSeat.ready ? 'ok' : ''}">${peerAtSeat.ready ? '✔ Sẵn sàng' : 'Đang chọn'}</span>
          </div>
          <div class="char-keys-hint">🕒 Vào lúc: ${timeStr} · Nhân vật: <b>${rosterObj.emoji} ${rosterObj.name}</b><br/>${rosterObj.memeTag}</div>
        `;
      }
    }
    onlinePlayerCards.appendChild(card);
  }

  const selfCharSel = onlinePlayerCards.querySelector('.online-self-char-select');
  if (selfCharSel) {
    selfCharSel.addEventListener('change', (e) => {
      const chosenId = e.target.value;
      const res = roomSync.setLocalCharacter(chosenId, CHARACTER_ROSTER.map(c => c.id));
      if (!res.ok) {
        showToast('⚠️ Nhân vật này đã được người chơi khác trong phòng chọn!');
        renderOnlineLobby(true);
        return;
      }
      sfx.pickup();
    });
  }

  const selfReadyBtn = onlinePlayerCards.querySelector('.online-self-ready-btn');
  if (selfReadyBtn) {
    selfReadyBtn.addEventListener('click', () => {
      const isNowReady = roomSync.toggleLocalReady();
      sfx.jump();
      showToast(isNowReady ? '✅ Bạn đã sẵn sàng vào trận!' : '↩️ Bạn đã hủy trạng thái sẵn sàng.');
    });
  }
}

onlineNicknameInput.addEventListener('change', () => {
  const nick = (onlineNicknameInput.value || '').trim() || 'Người Chơi Online';
  roomSync.localPeer.nickname = nick;
  roomSync.joinRoom(currentRoomCode, nick, roomSync.localPeer.charId, {
    targetCount: selectedPlayerCount,
    arenaScale: arenaScaleMode,
    traitorEnabled: !!chkTraitor.checked,
    aiAssistEnabled: !!chkAiAssist.checked
  });
});

btnConnectWs.addEventListener('click', () => {
  const url = (onlineWsInput.value || '').trim();
  roomSync.connectWebSocket(url);
  showToast(url ? `🔌 Đang kết nối WebSocket: ${url}` : '🗂️ Đã ngắt WS, dùng chế độ đồng bộ Đa Tab / Ẩn danh.');
});

function setPlayMode(mode) {
  playMode = mode;
  modeBtnSelf.classList.toggle('active', mode === 'self');
  modeBtnOnline.classList.toggle('active', mode === 'online');

  if (mode === 'online') {
    selfCharSection.classList.add('hidden');
    onlineWaitingSection.classList.remove('hidden');
    currentRoomCode = getEffectiveRoomCode();
    hudRoomTag.textContent = currentRoomCode;
    const nick = (onlineNicknameInput.value || '').trim() || `Meme_${roomSync.clientId.slice(-4)}`;
    onlineNicknameInput.value = nick;
    roomSync.joinRoom(currentRoomCode, nick, selectedCharIds[0], {
      targetCount: selectedPlayerCount,
      arenaScale: arenaScaleMode,
      traitorEnabled: !!chkTraitor.checked,
      aiAssistEnabled: !!chkAiAssist.checked
    });
    roomSync.connectWebSocket(onlineWsInput.value, true);
    renderOnlineLobby(true);
  } else {
    selfCharSection.classList.remove('hidden');
    onlineWaitingSection.classList.add('hidden');
    roomSync.broadcastReturnLobby();
    renderCharacterSlots();
  }
  updateStartButtonState();
}

modeBtnSelf.addEventListener('click', () => setPlayMode('self'));
modeBtnOnline.addEventListener('click', () => setPlayMode('online'));

selectArenaScale.addEventListener('change', () => {
  arenaScaleMode = selectArenaScale.value;
  if (playMode === 'online') {
    roomSync.updateConfig({ arenaScale: arenaScaleMode });
  }
  if (gameState === 'playing') {
    loadLevel(currentLevelIdx);
    showToast(`🗺️ Đã chuyển bối cảnh sân chơi sang: ${selectArenaScale.selectedOptions[0].text}`);
  }
});

function renderCharacterSlots() {
  charSlotsContainer.innerHTML = '';
  for (let i = 0; i < selectedPlayerCount; i++) {
    const charId = selectedCharIds[i];
    const rosterInfo = CHARACTER_ROSTER.find(c => c.id === charId) || CHARACTER_ROSTER[i];
    const slot = document.createElement('div');
    slot.className = 'char-slot';

    const optionsHtml = CHARACTER_ROSTER.map(c =>
      `<option value="${c.id}" ${c.id === rosterInfo.id ? 'selected' : ''}>${c.emoji} ${c.name}</option>`
    ).join('');

    slot.innerHTML = `
      <div class="char-slot-header">
        <span class="char-emoji-badge">${rosterInfo.emoji}</span>
        <span>Người ${i + 1}: <strong>${rosterInfo.name}</strong></span>
      </div>
      <select class="char-select" data-slot="${i}">${optionsHtml}</select>
      <div class="char-keys-hint">${rosterInfo.memeTag}<br/>Di chuyển: <b>${rosterInfo.controls.move}</b> · Trụ/Bắn: <b>${rosterInfo.controls.action}</b></div>
    `;
    charSlotsContainer.appendChild(slot);
  }

  charSlotsContainer.querySelectorAll('.char-select').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const slotIdx = Number(e.target.dataset.slot);
      const chosenId = e.target.value;
      const prevId = selectedCharIds[slotIdx];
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
    if (playMode === 'online') {
      roomSync.updateConfig({ targetCount: selectedPlayerCount });
      renderOnlineLobby();
    } else {
      renderCharacterSlots();
    }
    updateStartButtonState();
  });
});

selectRoom.addEventListener('change', () => {
  if (selectRoom.value === 'custom') {
    customRoomInput.classList.remove('hidden');
    customRoomInput.focus();
  } else {
    customRoomInput.classList.add('hidden');
    currentRoomCode = getEffectiveRoomCode();
    hudRoomTag.textContent = currentRoomCode;
    if (playMode === 'online') {
      const nick = (onlineNicknameInput.value || '').trim() || `Meme_${roomSync.clientId.slice(-4)}`;
      roomSync.joinRoom(currentRoomCode, nick, roomSync.localPeer.charId, {
        targetCount: selectedPlayerCount,
        arenaScale: arenaScaleMode
      });
      renderOnlineLobby();
    }
  }
});

customRoomInput.addEventListener('input', () => {
  currentRoomCode = getEffectiveRoomCode();
  hudRoomTag.textContent = currentRoomCode;
  if (playMode === 'online') {
    const nick = (onlineNicknameInput.value || '').trim() || `Meme_${roomSync.clientId.slice(-4)}`;
    roomSync.joinRoom(currentRoomCode, nick, roomSync.localPeer.charId, {
      targetCount: selectedPlayerCount,
      arenaScale: arenaScaleMode
    });
    renderOnlineLobby();
  }
});

renderCharacterSlots();
updateStartButtonState();

// --- Game State ---
let currentLevelIdx = 0;
let gameState = 'menu'; // 'menu' | 'playing' | 'clear'
let levelStartTime = 0;
let elapsedSeconds = 0;
let slingshotCount = 0;
let fallCount = 0;
let maxTensionReached = 0;
let homeownerNoise = 0;
let stealthRevealTimer = 0;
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
  }, 2500);
}

function triggerWhistle() {
  stealthRevealTimer = 3.2;
  sfx.whistle();
  showToast("🎵 Huýt sáo! Dây tàng hình & đường dẫn lộ diện trong 3.2 giây!");
}

// --- Cute Meme Canvas Texture Generator (Cat, Dog, Panda, Cow, Duck) ---
function createMemeFaceTexture(rosterItem) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Cute pastel/meme face background
  ctx.fillStyle = rosterItem.hex;
  ctx.fillRect(0, 0, 256, 256);

  // Soft rosy meme cheeks
  ctx.fillStyle = 'rgba(255, 107, 129, 0.45)';
  ctx.beginPath();
  ctx.ellipse(54, 154, 24, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(202, 154, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  if (rosterItem.species === 'panda') {
    // Iconic meme dark panda eye patches
    ctx.fillStyle = '#1e242b';
    ctx.beginPath();
    ctx.ellipse(82, 114, 28, 34, -0.25, 0, Math.PI * 2);
    ctx.ellipse(174, 114, 28, 34, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (rosterItem.species === 'cow') {
    // Cute cow spots
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.ellipse(42, 62, 34, 24, 0.3, 0, Math.PI * 2);
    ctx.ellipse(216, 205, 36, 22, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Big cute expressive meme eyes
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(86, 114, 20, 0, Math.PI * 2);
  ctx.arc(170, 114, 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(89, 116, 11, 0, Math.PI * 2);
  ctx.arc(167, 116, 11, 0, Math.PI * 2);
  ctx.fill();

  // Sparkle catchlights
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(84, 110, 4.5, 0, Math.PI * 2);
  ctx.arc(162, 110, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Species snout / beak / mouth
  if (rosterItem.species === 'cat') {
    // Cute pink nose & :3 / grump meme mouth
    ctx.fillStyle = '#ff6b81';
    ctx.beginPath();
    ctx.moveTo(128, 134);
    ctx.lineTo(118, 146);
    ctx.lineTo(138, 146);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1f162b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(114, 154, 14, 0.1, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(142, 154, 14, Math.PI * 0.15, Math.PI * 0.9);
    ctx.stroke();

    // Whiskers
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(32, 132); ctx.lineTo(72, 138);
    ctx.moveTo(32, 150); ctx.lineTo(72, 148);
    ctx.moveTo(224, 132); ctx.lineTo(184, 138);
    ctx.moveTo(224, 150); ctx.lineTo(184, 148);
    ctx.stroke();
  } else if (rosterItem.species === 'dog') {
    // Shiba/Cheems cute snout & happy blep tongue
    ctx.fillStyle = '#fff8eb';
    ctx.beginPath();
    ctx.ellipse(128, 148, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22223b';
    ctx.beginPath();
    ctx.ellipse(128, 138, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute pink blep tongue
    ctx.fillStyle = '#ff758f';
    ctx.beginPath();
    ctx.ellipse(134, 166, 9, 13, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (rosterItem.species === 'cow') {
    // Big cute pink cow muzzle
    ctx.fillStyle = '#ffccd5';
    ctx.beginPath();
    ctx.ellipse(128, 154, 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#800f2f';
    ctx.beginPath();
    ctx.ellipse(110, 152, 7, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(146, 152, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (rosterItem.species === 'duck') {
    // Cute orange duck bill quacking
    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    ctx.ellipse(128, 148, 36, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9480f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(98, 148);
    ctx.quadraticCurveTo(128, 158, 158, 148);
    ctx.stroke();
  } else {
    // Panda mouth
    ctx.fillStyle = '#1e242b';
    ctx.beginPath();
    ctx.ellipse(128, 142, 9, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e242b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(116, 154, 12, 0.1, Math.PI * 0.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(140, 154, 12, Math.PI * 0.15, Math.PI * 0.9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Meme Character Factory (Cat, Dog, Panda, Cow, Duck Cute 3D + Meme Face) ---
function createThief(rosterItem, isHumanControlled, isTraitor = false) {
  const group = new THREE.Group();

  const bodyGeo = new THREE.CapsuleGeometry(0.46, 0.44, 12, 20);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: rosterItem.color,
    roughness: 0.35,
    metalness: 0.05
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Cute Meme Face Plate on front of head
  const faceTex = createMemeFaceTexture(rosterItem);
  const faceGeo = new THREE.CircleGeometry(0.38, 24);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.set(0, 0.24, 0.465);
  group.add(faceMesh);

  // Thief Bandana / Collar
  const bandGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.18, 20);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x1f162b, roughness: 0.6 });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 0.02;
  group.add(band);

  // Species-specific Ears / Horns / Crest
  const earMat = new THREE.MeshStandardMaterial({ color: rosterItem.earColor, roughness: 0.4 });
  let earL, earR;
  if (rosterItem.species === 'dog') {
    // Floppy cute dog ears
    const floppyGeo = new THREE.BoxGeometry(0.18, 0.42, 0.16);
    earL = new THREE.Mesh(floppyGeo, earMat);
    earL.position.set(-0.46, 0.18, 0.05);
    earL.rotation.z = 0.35;
    earR = new THREE.Mesh(floppyGeo, earMat);
    earR.position.set(0.46, 0.18, 0.05);
    earR.rotation.z = -0.35;
  } else if (rosterItem.species === 'cow') {
    // Cute little horns + pink ears
    const hornGeo = new THREE.ConeGeometry(0.09, 0.24, 10);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xffe8cc, roughness: 0.3 });
    const hornL = new THREE.Mesh(hornGeo, hornMat);
    hornL.position.set(-0.14, 0.72, 0.08);
    hornL.rotation.z = 0.22;
    const hornR = new THREE.Mesh(hornGeo, hornMat);
    hornR.position.set(0.14, 0.72, 0.08);
    hornR.rotation.z = -0.22;
    group.add(hornL, hornR);

    const cowEarGeo = new THREE.BoxGeometry(0.24, 0.14, 0.12);
    earL = new THREE.Mesh(cowEarGeo, earMat);
    earL.position.set(-0.45, 0.42, 0.05);
    earL.rotation.z = 0.2;
    earR = new THREE.Mesh(cowEarGeo, earMat);
    earR.position.set(0.45, 0.42, 0.05);
    earR.rotation.z = -0.2;
  } else if (rosterItem.species === 'duck') {
    // Cute little tuft crest on duck head
    const tuftGeo = new THREE.ConeGeometry(0.14, 0.26, 10);
    earL = new THREE.Mesh(tuftGeo, earMat);
    earL.position.set(-0.06, 0.72, 0);
    earL.rotation.z = 0.18;
    earR = new THREE.Mesh(tuftGeo, earMat);
    earR.position.set(0.08, 0.72, 0);
    earR.rotation.z = -0.18;
  } else {
    // Cat or Panda ears
    const earGeo = new THREE.ConeGeometry(0.17, 0.34, 12);
    earL = new THREE.Mesh(earGeo, earMat);
    earL.position.set(-0.24, 0.64, 0);
    earL.rotation.z = 0.25;
    earR = new THREE.Mesh(earGeo, earMat);
    earR.position.set(0.24, 0.64, 0);
    earR.rotation.z = -0.25;
  }
  earL.castShadow = true;
  earR.castShadow = true;
  group.add(earL, earR);

  // Expressive Eyes (kept for tension reaction)
  const eyeGeo = new THREE.SphereGeometry(0.08, 10, 10);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.01 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.14, 0.26, 0.47);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.14, 0.26, 0.47);
  group.add(eyeL, eyeR);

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

  // Loot Sack on back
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
    emoji: rosterItem.emoji,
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
let ropeSegmentsVisuals = [];

function getConfiguredCharsForActiveRun() {
  if (playMode === 'online') {
    const peers = roomSync.getAllPeersInRoom().slice(0, selectedPlayerCount);
    const chosen = peers.map(p => p.charId);
    while (chosen.length < selectedPlayerCount) {
      chosen.push(CHARACTER_ROSTER[chosen.length % CHARACTER_ROSTER.length].id);
    }
    return chosen;
  }
  return selectedCharIds.slice(0, selectedPlayerCount);
}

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

  const chosenIds = getConfiguredCharsForActiveRun();

  traitorCharId = null;
  if (traitorEnabled && chosenIds.length >= 2) {
    const pickIdx = Math.floor(Math.random() * chosenIds.length);
    traitorCharId = chosenIds[pickIdx];
  }

  const totalSquadSize = Math.max(2, chosenIds.length);
  for (let i = 0; i < totalSquadSize; i++) {
    const charId = chosenIds[i] || CHARACTER_ROSTER[i % CHARACTER_ROSTER.length].id;
    const info = CHARACTER_ROSTER.find(c => c.id === charId) || CHARACTER_ROSTER[i % CHARACTER_ROSTER.length];
    const isHuman = i < chosenIds.length;
    const isTraitor = traitorEnabled && (info.id === traitorCharId);
    const peerInfo = (playMode === 'online') ? roomSync.getAllPeersInRoom()[i] : null;
    const isRemotePeer = !!(playMode === 'online' && peerInfo && !peerInfo.isSelf);
    const thief = createThief(info, isHuman && !isRemotePeer, isTraitor);
    thief.isRemotePeer = isRemotePeer;
    thief.remoteClientId = peerInfo ? peerInfo.clientId : null;
    if (playMode === 'online' && peerInfo && peerInfo.isSelf) {
      thief.isLocalOnlinePlayer = true;
    }
    activeThieves.push(thief);
  }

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

  controlsBar.innerHTML = '';
  activeThieves.forEach((t, idx) => {
    const pill = document.createElement('div');
    pill.className = 'control-pill';
    let badge = '';
    if (t.isTraitor) {
      badge = `<span class="traitor-tag">🕵️ PHẢN BỘI</span>`;
    } else if (playMode === 'online' && idx < selectedPlayerCount) {
      badge = `<span class="online-tag">🌐 ONLINE</span>`;
    } else if (!t.isHumanControlled) {
      badge = `<span class="ai-tag">AI HỖ TRỢ</span>`;
    }
    pill.innerHTML = `
      <span class="dot" style="background:${t.hex};box-shadow:0 0 8px ${t.hex}"></span>
      <strong>${t.emoji} ${t.name}:</strong> <kbd>${t.controls.move}</kbd> · <kbd>${t.controls.action}</kbd> ${badge}
    `;
    controlsBar.appendChild(pill);
  });

  if (playMode === 'online') {
    hudModeIcon.textContent = '🌐';
    hudModeLabel.textContent = 'Online';
  } else {
    hudModeIcon.textContent = '🎮';
    hudModeLabel.textContent = 'Tự Chơi';
  }
}

// --- Level Objects Container ---
let levelGroup = new THREE.Group();
scene.add(levelGroup);

let activePlatforms = [];
let activeMovingPlatforms = [];
let activeSeesaws = [];
let activeBouncers = [];
let activeObstacles = [];
let activeTreasures = [];
let exitPortal = null;
let powerSwitchObj = null;
let powerSwitchActivated = false;
let totalTreasuresInLevel = 0;
let collectedTreasures = 0;

function getScaleMultiplier() {
  if (arenaScaleMode === 'compact') return 0.85;
  if (arenaScaleMode === 'wide') return 1.24;
  return 1.0;
}

function clearLevelScene() {
  scene.remove(levelGroup);
  levelGroup = new THREE.Group();
  scene.add(levelGroup);
  activePlatforms = [];
  activeMovingPlatforms = [];
  activeSeesaws = [];
  activeBouncers = [];
  activeObstacles = [];
  activeTreasures = [];
  exitPortal = null;
  powerSwitchObj = null;
  powerSwitchActivated = false;
}

// --- Vivid Diorama Props + Cute Garden / Sky Scenery ---
function createProp(type, pos, args = [], scaleMult = 1.0) {
  const g = new THREE.Group();
  g.position.set(pos[0] * scaleMult, pos[1], pos[2] * scaleMult);

  if (type === 'book_stack') {
    const [w, h, d] = args.length ? args : [5.0, 0.9, 5.0];
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.92, h * 0.72, d * 0.88),
      new THREE.MeshStandardMaterial({ color: 0xfbf7ef, roughness: 0.8 })
    );
    pages.position.y = 0.02;
    g.add(pages);

    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.96, h * 0.85, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x6f1d1b, roughness: 0.55 })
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
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.2 })
    );
    bowl.scale.set(1.2, 0.25, 0.85);
    bowl.position.set(0.35, 0.12, 0);
    bowl.rotation.z = -0.15;
    bowl.castShadow = true;

    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 1.35, 12),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.22 })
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
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.1 })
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
      new THREE.SphereGeometry(0.15, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xff9f1c })
    );
    flame.scale.set(0.85, 1.45, 0.85);
    flame.position.y = 1.26;
    g.add(wax, flame);
  } else if (type === 'potion') {
    const flask = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x9b5de5, roughness: 0.15, transparent: true, opacity: 0.88 })
    );
    flask.position.y = 0.55;
    flask.castShadow = true;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.45, 12),
      new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.2 })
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
  } else if (type === 'garden_diorama') {
    // Richer vivid tabletop + pastel trees, flowers & floating clouds
    const tableTop = new THREE.Mesh(
      new THREE.BoxGeometry(84, 2.4, 58),
      new THREE.MeshStandardMaterial({ color: 0x2c4c3b, roughness: 0.72 })
    );
    tableTop.position.set(0, -1.6, 0);
    tableTop.receiveShadow = true;
    g.add(tableTop);

    // Decorative toy trees & flowers around edges
    const treePositions = [
      [-16, -0.4, -11], [16, -0.4, -11], [-17, -0.4, 10], [17, -0.4, 10], [0, -0.4, -14]
    ];
    const canopyColors = [0x06d6a0, 0xff758f, 0xffd166, 0x4cc9f0, 0x9ef01a];
    treePositions.forEach(([tx, ty, tz], i) => {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.38, 1.8, 10),
        new THREE.MeshStandardMaterial({ color: 0x7f4f24, roughness: 0.7 })
      );
      trunk.position.set(tx, ty + 0.9, tz);
      trunk.castShadow = true;

      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.35, 0),
        new THREE.MeshStandardMaterial({ color: canopyColors[i % canopyColors.length], roughness: 0.45 })
      );
      crown.position.set(tx, ty + 2.3, tz);
      crown.castShadow = true;
      g.add(trunk, crown);
    });

    // Cute floating clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.85 });
    for (let c = 0; c < 4; c++) {
      const cg = new THREE.Group();
      const p1 = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 12), cloudMat);
      const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 12), cloudMat);
      p2.position.set(0.9, -0.1, 0);
      const p3 = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 12), cloudMat);
      p3.position.set(-0.9, -0.15, 0);
      cg.add(p1, p2, p3);
      cg.position.set(-14 + c * 9, 8.5 + (c % 2) * 1.4, -15);
      g.add(cg);
    }
  }

  levelGroup.add(g);
}

function loadLevel(idx) {
  clearLevelScene();
  const lvl = LEVELS[idx];
  const scaleMult = getScaleMultiplier();

  scene.background = new THREE.Color(lvl.themeBg);
  scene.fog = new THREE.FogExp2(lvl.fogColor, arenaScaleMode === 'wide' ? 0.011 : 0.015);
  hemiLight.color.setHex(lvl.ambientTint);

  hudRopeType.textContent = lvl.ropeLabel;
  hudRopeIcon.textContent = lvl.ropeIcon;

  // Static Platforms (scaled flexibly by arenaScaleMode)
  lvl.platforms.forEach((p) => {
    const sx = p.size[0] * (0.85 + 0.15 * scaleMult);
    const sz = p.size[2] * (0.85 + 0.15 * scaleMult);
    const geo = new THREE.BoxGeometry(sx, p.size[1], sz);
    const mat = new THREE.MeshStandardMaterial({
      color: p.color,
      roughness: 0.5,
      metalness: 0.06
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.pos[0] * scaleMult, p.pos[1], p.pos[2] * scaleMult);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const trimGeo = new THREE.BoxGeometry(sx + 0.08, 0.12, sz + 0.08);
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, transparent: true, opacity: 0.18 });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = p.size[1] / 2;
    mesh.add(trim);

    levelGroup.add(mesh);
    activePlatforms.push({
      mesh,
      pos: mesh.position,
      halfSize: new THREE.Vector3(sx / 2, p.size[1] / 2, sz / 2),
      vel: new THREE.Vector3()
    });
  });

  // Obstacles (Patrolling Hazard Blocks, Spike Cushions, Rolling Pins)
  (lvl.obstacles || []).forEach((obs, idx) => {
    const og = new THREE.Group();
    const basePos = new THREE.Vector3(obs.pos[0] * scaleMult, obs.pos[1], obs.pos[2] * scaleMult);
    og.position.copy(basePos);

    if (obs.type === 'rolling_pin') {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(obs.size[1] * 0.45, obs.size[1] * 0.45, obs.size[0] * 1.1, 16),
        new THREE.MeshStandardMaterial({ color: obs.color, roughness: 0.3, metalness: 0.2 })
      );
      roller.rotation.x = Math.PI / 2;
      roller.castShadow = true;
      og.add(roller);
    } else {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(obs.size[0], obs.size[1], obs.size[2]),
        new THREE.MeshStandardMaterial({ color: obs.color, emissive: obs.color, emissiveIntensity: 0.2, roughness: 0.35 })
      );
      block.castShadow = true;
      og.add(block);

      const spikeMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, roughness: 0.25 });
      for (let s = -1; s <= 1; s++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 8), spikeMat);
        cone.position.set(s * 0.35, obs.size[1] * 0.5 + 0.16, 0);
        og.add(cone);
      }
    }

    levelGroup.add(og);
    activeObstacles.push({
      mesh: og,
      basePos,
      pos: og.position,
      halfSize: new THREE.Vector3(obs.size[0] * 0.5, obs.size[1] * 0.5, obs.size[2] * 0.5),
      patrolAxis: obs.patrolAxis || 'z',
      patrolRange: (obs.patrolRange || 1.5) * scaleMult,
      patrolSpeed: obs.patrolSpeed || 2.0,
      phase: idx * 1.3,
      hitCooldown: 0
    });
  });

  // Physics Seesaws / Ruler Levers
  (lvl.seesaws || []).forEach((s) => {
    const pivotPos = new THREE.Vector3(s.pos[0] * scaleMult, s.pos[1], s.pos[2] * scaleMult);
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
    const basePos = new THREE.Vector3(mp.pos[0] * scaleMult, mp.pos[1], mp.pos[2] * scaleMult);
    mesh.position.copy(basePos);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    levelGroup.add(mesh);

    const item = {
      mesh,
      basePos,
      pos: mesh.position,
      halfSize: new THREE.Vector3(mp.size[0] / 2, mp.size[1] / 2, mp.size[2] / 2),
      axis: mp.axis,
      range: mp.range * scaleMult,
      speed: mp.speed,
      vel: new THREE.Vector3()
    };
    activeMovingPlatforms.push(item);
    activePlatforms.push(item);
  });

  // Bouncers
  (lvl.bouncers || []).forEach((b) => {
    const g = new THREE.Group();
    g.position.set(b.pos[0] * scaleMult, b.pos[1], b.pos[2] * scaleMult);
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
    swGroup.position.set(lvl.powerSwitchPos[0] * scaleMult, lvl.powerSwitchPos[1], lvl.powerSwitchPos[2] * scaleMult);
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
    const tx = t.pos[0] * scaleMult;
    const ty = t.pos[1];
    const tz = t.pos[2] * scaleMult;
    g.position.set(tx, ty, tz);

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
      baseY: ty,
      phase: i * 1.4,
      collected: false
    });
  });

  // Exit Portal
  const exitGroup = new THREE.Group();
  exitGroup.position.set(lvl.exit[0] * scaleMult, lvl.exit[1], lvl.exit[2] * scaleMult);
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
      opacity: 0.45,
      side: THREE.DoubleSide
    })
  );
  swirl.position.y = 0.7;
  exitGroup.add(arch, swirl);
  levelGroup.add(exitGroup);
  exitPortal = { mesh: exitGroup, swirl, pos: exitGroup.position };

  // Props
  (lvl.props || []).forEach((pr) => createProp(pr.type, pr.pos, pr.args, scaleMult));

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
  const scaleMult = getScaleMultiplier();
  const cx = lvl.spawnCenter[0] * scaleMult;
  const cy = lvl.spawnCenter[1];
  const cz = lvl.spawnCenter[2] * scaleMult;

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
  showToast("😱 Úi dời! Cả băng meme kéo nhau rơi vực rồi!");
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

// --- Physics Constants ---
const GRAVITY = -26.5;
const BASE_MOVE_SPEED = 7.6;
const JUMP_FORCE = 10.9;
const REST_ROPE_LENGTH = 3.1;
const MAX_ROPE_LENGTH = 9.2;
const SPRING_K = 24.0;

function getInputForThief(ch, dt) {
  if (ch.isRemotePeer && ch.remoteClientId) {
    const remote = roomSync.remotePeers.get(ch.remoteClientId);
    if (remote && remote.input) {
      return {
        x: Number(remote.input.x) || 0,
        z: Number(remote.input.z) || 0,
        action: !!remote.input.action
      };
    }
    return { x: 0, z: 0, action: false };
  }

  if (ch.isHumanControlled) {
    const k = ch.controls.keys;
    let moveX = (keys[k.right] ? 1 : 0) - (keys[k.left] ? 1 : 0);
    let moveZ = (keys[k.down] ? 1 : 0) - (keys[k.up] ? 1 : 0);
    let action = !!keys[k.action] || (ch.id === 'dog_meme' && !!(keys['ShiftLeft'] || keys['Enter']));

    if (playMode === 'online' && ch.isLocalOnlinePlayer) {
      const altX = ((keys['KeyD'] || keys['ArrowRight']) ? 1 : 0) - ((keys['KeyA'] || keys['ArrowLeft']) ? 1 : 0);
      const altZ = ((keys['KeyS'] || keys['ArrowDown']) ? 1 : 0) - ((keys['KeyW'] || keys['ArrowUp']) ? 1 : 0);
      const altAct = !!(keys['Space'] || keys['ShiftLeft'] || keys['ShiftRight'] || keys['Enter']);
      moveX = moveX || altX;
      moveZ = moveZ || altZ;
      action = action || altAct;
    }

    const inp = { x: moveX, z: moveZ, action };
    if (playMode === 'online' && ch.isLocalOnlinePlayer) {
      roomSync.sendLocalInput(inp);
    }
    return inp;
  }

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

  const weightFactor = 1 / (1 + ch.lootWeight * 1.35);
  const moveSpeed = BASE_MOVE_SPEED * weightFactor;
  const jumpForce = JUMP_FORCE * Math.max(0.32, 1 - ch.lootWeight * 0.42);

  const targetScale = 1 + ch.lootWeight * 0.42;
  ch.bodyMesh.scale.lerp(new THREE.Vector3(targetScale, targetScale * 0.94, targetScale), 0.14);
  const sackScale = ch.lootCount > 0 ? 0.85 + ch.lootCount * 0.55 : 0.01;
  ch.sack.scale.lerp(new THREE.Vector3(sackScale, sackScale, sackScale), 0.16);

  if (ch.isTraitor) {
    ch.traitorCooldown -= dt;
    if (ch.traitorCooldown <= 0) {
      ch.traitorCooldown = 7.5 + Math.random() * 4.0;
      addHomeownerNoise(16);
      ch.vel.x += (Math.random() - 0.5) * 9.0;
      ch.vel.z += (Math.random() - 0.5) * 9.0;
      showToast(`🕵️ ${ch.emoji} ${ch.name} (Kẻ Phản Bội) vừa làm gây tiếng động!`);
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
        showToast(`🚀 ${ch.emoji} ${ch.name} bắn ná phóng đồng đội bay vọt lên không!`);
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

  // Obstacles bump & knockback
  for (const obs of activeObstacles) {
    const dx = ch.pos.x - obs.pos.x;
    const dy = ch.pos.y - obs.pos.y;
    const dz = ch.pos.z - obs.pos.z;
    if (
      Math.abs(dx) < obs.halfSize.x + ch.radius * 0.7 &&
      Math.abs(dy) < obs.halfSize.y + ch.halfHeight * 0.7 &&
      Math.abs(dz) < obs.halfSize.z + ch.radius * 0.7
    ) {
      const pushDir = new THREE.Vector3(dx, 0.45, dz);
      if (pushDir.lengthSq() < 0.001) pushDir.set(-0.6, 0.7, 0.4);
      pushDir.normalize();
      ch.vel.x = pushDir.x * 9.5;
      ch.vel.y = Math.max(ch.vel.y, 7.2);
      ch.vel.z = pushDir.z * 9.5;
      ch.grounded = false;
      ch.anchored = false;
      obs.mesh.scale.set(1.22, 0.8, 1.22);
      addHomeownerNoise(8);
      sfx.bounce();
      showToast(`💥 ${ch.emoji} ${ch.name} đụng chướng ngại vật bật văng ra!`);
    }
  }

  // Seesaw Collisions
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

    if (tensionPct > 0.78) {
      a._eyeBulge = 1.45;
      b._eyeBulge = 1.45;
      sfx.eoSqueak(1.0 + tensionPct * 0.35);
    }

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
  if (now - replaySampleTimer < 140) return;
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

  const frameStepMs = Math.max(110, Math.round(5000 / replayFrames.length));
  for (let i = 0; i < replayFrames.length; i++) {
    const fCanvas = replayFrames[i];
    pctx.drawImage(fCanvas, 0, 0, 480, 270);
    rctx.drawImage(fCanvas, 0, 0, 640, 360);
    rctx.fillStyle = 'rgba(255, 209, 102, 0.92)';
    rctx.font = 'bold 16px sans-serif';
    rctx.fillText('SLOW-MO 0.5x • TANGLED-THIEVES v2.2', 16, 28);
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

  for (const obs of activeObstacles) {
    const offset = Math.sin(time * obs.patrolSpeed + obs.phase) * obs.patrolRange;
    obs.pos.copy(obs.basePos);
    obs.pos[obs.patrolAxis] += offset;
    obs.mesh.rotation.y += dt * 1.8;
    obs.mesh.scale.lerp(new THREE.Vector3(1, 1, 1), 10 * dt);
  }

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
        showToast(`💎 ${ch.emoji} ${ch.name} chôm được "${tr.name}"! (Nặng thêm +${Math.round(tr.weight * 100)}%)`);
        break;
      }
    }
  }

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
    name: "Băng Trộm Meme Dính Chùm",
    desc: `${activeThieves.length} thành viên phối hợp trong ${currentRoomCode} với lực căng dây ${Math.round(maxTensionReached * 100)}%!`
  };
}

function completeLevel() {
  gameState = 'clear';
  sfx.win();
  try { if (typeof confetti === 'function') confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } }); } catch (_) {}

  const award = getViralAward();
  document.getElementById('award-name').textContent = award.name;
  document.getElementById('award-desc').textContent = award.desc;
  document.getElementById('stat-time').textContent = hudTimer.textContent;
  document.getElementById('stat-slings').textContent = slingshotCount;
  document.getElementById('stat-falls').textContent = fallCount;

  if (currentLevelIdx >= LEVELS.length - 1) {
    document.getElementById('clear-tag').textContent = "👑 PHÁ ĐẢO TOÀN BỘ VŨ TRỤ MEME!";
    document.getElementById('clear-title').textContent = "HUYỀN THOẠI ĐẠO CHÍCH v2.2";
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
    link.download = `tangled-thieves-v2.2-replay-5s.webm`;
    link.href = lastReplayBlobUrl;
    link.click();
    showToast("🎥 Đã tải clip quay chậm 5 giây!");
    return;
  }
  const fallbackCanvas = replayFrames[replayFrames.length - 1] || replayPreviewCanvas;
  const link = document.createElement('a');
  link.download = `tangled-thieves-v2.2-highlight.png`;
  link.href = fallbackCanvas.toDataURL('image/png');
  link.click();
  showToast("📸 Đã lưu ảnh Highlight quay chậm!");
}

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
  ctx.fillText(`TANGLED-THIEVES v2.2 • ${currentRoomCode}`, 50, 70);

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
  link.download = `tangled-thieves-v2.2-bao-thu.png`;
  link.href = shareCanvas.toDataURL('image/png');
  link.click();
  showToast("📸 Đã tải thẻ ảnh Báo Thủ v2.2 về máy!");
}

// --- UI Event Listeners ---
function startMatchInternal(levelIdx = 0, fromRemoteSync = false) {
  try {
    sfx.init();
  } catch (_) {}

  traitorEnabled = !!chkTraitor.checked;
  aiAssistEnabled = !!chkAiAssist.checked;
  arenaScaleMode = selectArenaScale.value;
  currentRoomCode = getEffectiveRoomCode();
  hudRoomTag.textContent = currentRoomCode;

  currentLevelIdx = levelIdx;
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

  if (playMode === 'online' && !fromRemoteSync) {
    roomSync.broadcastStartMatch(currentLevelIdx);
  }

  const modeText = playMode === 'online' ? 'Online' : 'Tự Chơi';
  showToast(`🎮 Vào ${currentRoomCode} (${modeText}) với ${selectedPlayerCount} người chơi!`);
}

function returnToLobbyInternal(fromRemoteSync = false) {
  gameState = 'menu';
  hud.classList.add('hidden');
  controlsBar.classList.add('hidden');
  screenClear.classList.add('hidden');
  screenStart.classList.remove('hidden');
  if (playMode === 'online') {
    if (!fromRemoteSync) {
      roomSync.broadcastReturnLobby();
    }
    renderOnlineLobby();
  }
  updateStartButtonState();
}

function safeInitGame() {
  if (playMode === 'online' && !areAllOnlinePlayersReady()) {
    showToast("⏳ Chế độ Online cần đủ người vào phòng, tự chọn nhân vật & bấm Sẵn sàng!");
    return;
  }
  startMatchInternal(0, false);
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
  returnToLobbyInternal(false);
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
    const scaleBoost = arenaScaleMode === 'wide' ? 2.2 : (arenaScaleMode === 'compact' ? -1.2 : 0);
    const desiredCamPos = new THREE.Vector3(
      camTarget.x,
      camTarget.y + 9.2 + scaleBoost * 0.5 + maxSpread * 0.42,
      camTarget.z + 14.5 + scaleBoost + maxSpread * 0.62
    );
    camera.position.lerp(desiredCamPos, 4 * dt);
    camera.lookAt(camTarget);
    bokehPass.uniforms['focus'].value = camera.position.distanceTo(camTarget);
  } else if (gameState === 'menu') {
    camera.position.set(Math.sin(elapsed * 0.35) * 15.5, 11.8, Math.cos(elapsed * 0.35) * 15.5);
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
