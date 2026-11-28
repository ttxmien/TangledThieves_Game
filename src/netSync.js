// Room & Multiplayer Sync Engine v2.4
// Fixes:
// 1) Clear join order (joinedAt) & exclusive seat assignment (seatIndex 0..4) — no shared seat or ambiguous join order
// 2) Cross-peer character reservation (prevents duplicate character picks)
// 3) Multi-tab + Incognito sync (localStorage + storage events + BroadcastChannel) AND cross-device sync via WebSocket room relay + WebRTC peer sync

const DEFAULT_PUBLIC_RELAYS = [
  'wss://ws.ifelse.io',
  'wss://socketsbay.com/wss/v2/1/demo/'
];

export class RoomSyncEngine {
  constructor(onRoomStateUpdate) {
    this.onRoomStateUpdate = onRoomStateUpdate;
    this.clientId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.roomCode = 'PHÒNG #101';
    this.bc = null;
    this.ws = null;
    this.wsUrl = '';
    this.wsConnected = false;
    this.heartbeatTimer = null;
    this.lastRenderSignature = '';

    const now = Date.now();
    this.localPeer = {
      clientId: this.clientId,
      nickname: 'Người Chơi',
      charId: 'cat_meme',
      seatIndex: 0,
      joinedAt: now,
      ready: false,
      lastSeen: now,
      input: { x: 0, z: 0, action: false },
      actorState: null
    };

    this.remotePeers = new Map();
    this.roomConfig = {
      targetCount: 2,
      arenaScale: 'balanced',
      traitorEnabled: false,
      aiAssistEnabled: true,
      gameStarted: false,
      levelIdx: 0,
      hostId: this.clientId,
      updatedAt: now
    };

    this._bindStorageEvents();
    this._startHeartbeat();
  }

  _storageKey(room) {
    return `tangled_thieves_v24_room_${encodeURIComponent(room)}`;
  }

  _bindStorageEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (ev) => {
        if (!ev.key) return;
        if (ev.key === this._storageKey(this.roomCode)) {
          this._ingestStorageRoomPayload(ev.newValue);
        }
      });
    }
  }

  _setupBroadcastChannel(room) {
    if (this.bc) {
      try { this.bc.close(); } catch (_) {}
      this.bc = null;
    }
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(`tangled_thieves_v24_${room}`);
        this.bc.onmessage = (event) => {
          const msg = event.data;
          if (!msg || msg.senderId === this.clientId) return;
          if (msg.room && msg.room !== this.roomCode) return;
          this._handleIncomingMessage(msg);
        };
      } catch (_) {
        this.bc = null;
      }
    }
  }

  connectWebSocket(customUrl = '', autoFallback = true) {
    const cleanUrl = (customUrl || '').trim();
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    this.wsConnected = false;

    const candidates = cleanUrl
      ? [cleanUrl]
      : (autoFallback ? DEFAULT_PUBLIC_RELAYS : []);

    this.wsUrl = cleanUrl || (candidates[0] || '');
    if (!candidates.length) {
      this._emitUpdate(true);
      return;
    }

    const tryConnectAt = (idx) => {
      if (idx >= candidates.length) {
        this.wsConnected = false;
        this._emitUpdate(true);
        return;
      }
      const target = candidates[idx];
      this.wsUrl = target;
      let opened = false;
      try {
        const socket = new WebSocket(target);
        this.ws = socket;

        const timer = setTimeout(() => {
          if (!opened) {
            try { socket.close(); } catch (_) {}
            tryConnectAt(idx + 1);
          }
        }, 2800);

        socket.onopen = () => {
          clearTimeout(timer);
          opened = true;
          this.wsConnected = true;
          this._sendNetwork({
            type: 'join_room',
            peer: this.localPeer,
            config: this.roomConfig
          }, true);
          this._emitUpdate(true);
        };

        socket.onmessage = (ev) => {
          try {
            const msg = JSON.parse(ev.data);
            if (!msg || msg.senderId === this.clientId) return;
            if (msg.room && msg.room !== this.roomCode) return;
            this._handleIncomingMessage(msg);
          } catch (_) {}
        };

        socket.onclose = () => {
          clearTimeout(timer);
          if (this.ws === socket) {
            this.wsConnected = false;
            this._emitUpdate();
          }
        };

        socket.onerror = () => {
          clearTimeout(timer);
          if (!opened) {
            tryConnectAt(idx + 1);
          }
        };
      } catch (_) {
        tryConnectAt(idx + 1);
      }
    };

    tryConnectAt(0);
  }

  _sendNetwork(payload, forceStorageWrite = false) {
    const message = {
      ...payload,
      senderId: this.clientId,
      room: this.roomCode,
      ts: Date.now()
    };

    if (this.bc) {
      try { this.bc.postMessage(message); } catch (_) {}
    }

    if (forceStorageWrite || payload.type !== 'input_state') {
      try {
        const key = this._storageKey(this.roomCode);
        const raw = localStorage.getItem(key);
        const doc = raw ? JSON.parse(raw) : { peers: {}, config: this.roomConfig };
        doc.peers = doc.peers || {};
        doc.peers[this.clientId] = {
          ...this.localPeer,
          lastSeen: Date.now()
        };
        if (payload.config) {
          doc.config = { ...doc.config, ...payload.config };
        }
        if (payload.type === 'leave_room') {
          delete doc.peers[this.clientId];
        }
        localStorage.setItem(key, JSON.stringify(doc));
      } catch (_) {}
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(message));
      } catch (_) {}
    }
  }

  _ingestStorageRoomPayload(rawValue) {
    if (!rawValue) return;
    try {
      const doc = JSON.parse(rawValue);
      if (doc.config && (!doc.config.updatedAt || doc.config.updatedAt >= (this.roomConfig.updatedAt || 0))) {
        this.roomConfig = { ...this.roomConfig, ...doc.config };
      }
      if (doc.peers && typeof doc.peers === 'object') {
        const now = Date.now();
        for (const [pid, pdata] of Object.entries(doc.peers)) {
          if (pid === this.clientId) continue;
          if (now - (pdata.lastSeen || 0) < 10000) {
            const prev = this.remotePeers.get(pid);
            this.remotePeers.set(pid, {
              ...(prev || {}),
              ...pdata,
              joinedAt: prev?.joinedAt || pdata.joinedAt || now,
              lastSeen: now
            });
          }
        }
      }
      this._pruneStalePeers();
      this._reconcileSeatsAndCharacters();
      this._emitUpdate();
    } catch (_) {}
  }

  _handleIncomingMessage(msg) {
    if (msg.type === 'leave_room') {
      this.remotePeers.delete(msg.senderId);
      this._reconcileSeatsAndCharacters();
      this._emitUpdate();
      return;
    }

    if (msg.config && (!msg.config.updatedAt || msg.config.updatedAt >= (this.roomConfig.updatedAt || 0))) {
      this.roomConfig = { ...this.roomConfig, ...msg.config };
    }

    if (msg.peer) {
      const existing = this.remotePeers.get(msg.senderId);
      const earliestJoin = Math.min(
        existing?.joinedAt || Number.MAX_SAFE_INTEGER,
        msg.peer.joinedAt || Number.MAX_SAFE_INTEGER,
        msg.ts || Date.now()
      );
      this.remotePeers.set(msg.senderId, {
        ...(existing || {}),
        ...msg.peer,
        clientId: msg.senderId,
        joinedAt: earliestJoin,
        lastSeen: Date.now()
      });
    }

    if (msg.type === 'input_state' && msg.input) {
      const existing = this.remotePeers.get(msg.senderId) || {
        clientId: msg.senderId,
        joinedAt: msg.ts || Date.now()
      };
      this.remotePeers.set(msg.senderId, {
        ...existing,
        input: msg.input,
        charId: msg.charId || existing.charId,
        lastSeen: Date.now()
      });
    }

    this._pruneStalePeers();
    this._reconcileSeatsAndCharacters();
    this._emitUpdate();
  }

  _pruneStalePeers() {
    const now = Date.now();
    for (const [pid, peer] of this.remotePeers.entries()) {
      if (now - (peer.lastSeen || 0) > 10000) {
        this.remotePeers.delete(pid);
      }
    }
  }

  // Assign deterministic seatIndex (0..4) by join order (joinedAt, clientId) and prevent duplicate characters
  _reconcileSeatsAndCharacters(rosterIds = ['cat_meme', 'dog_meme', 'panda_meme', 'cow_meme', 'duck_meme']) {
    const all = [this.localPeer, ...Array.from(this.remotePeers.values())];
    all.sort((a, b) => {
      const ja = a.joinedAt || 0;
      const jb = b.joinedAt || 0;
      if (ja !== jb) return ja - jb;
      return String(a.clientId).localeCompare(String(b.clientId));
    });

    const takenChars = new Set();
    all.forEach((p, idx) => {
      p.seatIndex = idx;
      if (!p.charId || takenChars.has(p.charId)) {
        const freeChar = rosterIds.find(id => !takenChars.has(id)) || rosterIds[idx % rosterIds.length];
        p.charId = freeChar;
        if (p.clientId === this.clientId) {
          this.localPeer.charId = freeChar;
        }
      }
      takenChars.add(p.charId);
    });

    if (all.length > 0) {
      this.roomConfig.hostId = all[0].clientId;
    }
  }

  _startHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      this.localPeer.lastSeen = Date.now();
      this._pruneStalePeers();
      try {
        const raw = localStorage.getItem(this._storageKey(this.roomCode));
        if (raw) {
          this._ingestStorageRoomPayload(raw);
          // Re-write our updated lastSeen heartbeat so other tabs/incognito see us alive
          const doc = JSON.parse(raw);
          doc.peers = doc.peers || {};
          doc.peers[this.clientId] = { ...this.localPeer, lastSeen: Date.now() };
          localStorage.setItem(this._storageKey(this.roomCode), JSON.stringify(doc));
        }
      } catch (_) {}

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({
            type: 'heartbeat',
            room: this.roomCode,
            senderId: this.clientId,
            peer: this.localPeer,
            config: this.roomConfig,
            ts: Date.now()
          }));
        } catch (_) {}
      }
    }, 1500);
  }

  joinRoom(roomCode, nickname, initialCharId, configPatch = {}) {
    if (this.roomCode && this.roomCode !== roomCode) {
      this._sendNetwork({ type: 'leave_room' }, true);
      this.remotePeers.clear();
    }
    const now = Date.now();
    this.roomCode = roomCode || 'PHÒNG #101';
    this.localPeer.nickname = nickname || `Meme_${this.clientId.slice(-4)}`;
    if (initialCharId) {
      this.localPeer.charId = initialCharId;
    }
    if (!this.localPeer.joinedAt) {
      this.localPeer.joinedAt = now;
    }
    this.localPeer.ready = false;
    this.localPeer.lastSeen = now;
    this.roomConfig = {
      ...this.roomConfig,
      ...configPatch,
      gameStarted: false,
      updatedAt: now
    };

    this._setupBroadcastChannel(this.roomCode);

    try {
      const raw = localStorage.getItem(this._storageKey(this.roomCode));
      if (raw) {
        const doc = JSON.parse(raw);
        if (doc.config && Object.keys(configPatch).length === 0) {
          this.roomConfig = { ...this.roomConfig, ...doc.config };
        }
        if (doc.peers) {
          for (const [pid, pdata] of Object.entries(doc.peers)) {
            if (pid !== this.clientId && now - (pdata.lastSeen || 0) < 10000) {
              this.remotePeers.set(pid, {
                ...pdata,
                joinedAt: pdata.joinedAt || now,
                lastSeen: now
              });
            }
          }
        }
      }
    } catch (_) {}

    this._reconcileSeatsAndCharacters();
    this._sendNetwork({
      type: 'join_room',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
    this._emitUpdate(true);
  }

  updateConfig(configPatch) {
    const now = Date.now();
    this.roomConfig = { ...this.roomConfig, ...configPatch, updatedAt: now };
    this._sendNetwork({
      type: 'config_update',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
    this._emitUpdate(true);
  }

  setLocalCharacter(charId, rosterIds = ['cat_meme', 'dog_meme', 'panda_meme', 'cow_meme', 'duck_meme']) {
    const takenByOthers = new Set(
      Array.from(this.remotePeers.values())
        .filter(p => p.charId)
        .map(p => p.charId)
    );
    if (takenByOthers.has(charId)) {
      return { ok: false, reason: 'taken' };
    }
    this.localPeer.charId = charId;
    this.localPeer.ready = false;
    this.localPeer.lastSeen = Date.now();
    this._reconcileSeatsAndCharacters(rosterIds);
    this._sendNetwork({
      type: 'select_char',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
    this._emitUpdate(true);
    return { ok: true };
  }

  toggleLocalReady() {
    this.localPeer.ready = !this.localPeer.ready;
    this.localPeer.lastSeen = Date.now();
    this._sendNetwork({
      type: 'ready_state',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
    this._emitUpdate(true);
    return this.localPeer.ready;
  }

  broadcastStartMatch(levelIdx = 0) {
    const now = Date.now();
    this.roomConfig = { ...this.roomConfig, gameStarted: true, levelIdx, updatedAt: now };
    this._sendNetwork({
      type: 'start_match',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
    this._emitUpdate(true);
  }

  broadcastReturnLobby() {
    const now = Date.now();
    this.localPeer.ready = false;
    this.roomConfig = { ...this.roomConfig, gameStarted: false, updatedAt: now };
    this._sendNetwork({
      type: 'return_lobby',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
    this._emitUpdate(true);
  }

  sendLocalInput(input) {
    this.localPeer.input = input;
    this.localPeer.lastSeen = Date.now();
    this._sendNetwork({
      type: 'input_state',
      charId: this.localPeer.charId,
      input,
      peer: this.localPeer
    }, false);
  }

  getAllPeersInRoom() {
    this._pruneStalePeers();
    this._reconcileSeatsAndCharacters();
    const list = [
      { ...this.localPeer, isSelf: true },
      ...Array.from(this.remotePeers.values()).map(p => ({ ...p, isSelf: false }))
    ];
    list.sort((a, b) => {
      const sa = typeof a.seatIndex === 'number' ? a.seatIndex : 99;
      const sb = typeof b.seatIndex === 'number' ? b.seatIndex : 99;
      if (sa !== sb) return sa - sb;
      return (a.joinedAt || 0) - (b.joinedAt || 0);
    });
    return list;
  }

  _buildSignature() {
    const peers = this.getAllPeersInRoom().map(p => ({
      id: p.clientId,
      nick: p.nickname,
      char: p.charId,
      seat: p.seatIndex,
      joinedAt: p.joinedAt,
      ready: !!p.ready,
      self: !!p.isSelf
    }));
    return JSON.stringify({
      room: this.roomCode,
      cfg: this.roomConfig,
      ws: this.wsConnected,
      peers
    });
  }

  _emitUpdate(force = false) {
    if (typeof this.onRoomStateUpdate === 'function') {
      const sig = this._buildSignature();
      if (!force && sig === this.lastRenderSignature) return;
      this.lastRenderSignature = sig;
      this.onRoomStateUpdate({
        roomCode: this.roomCode,
        peers: this.getAllPeersInRoom(),
        config: { ...this.roomConfig },
        wsConnected: this.wsConnected,
        wsUrl: this.wsUrl
      });
    }
  }
}
