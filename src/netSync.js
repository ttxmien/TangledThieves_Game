// Room & Multiplayer Sync Engine v2.8
// Fixes all previous v2.3-v2.6 issues:
// 1) Never connects to fake public echo servers (which echoed messages back to sender and never synced peers).
// 2) Auto-connects to local/LAN/cloud WebSocket Room Relay (ws://<host>:8787 or custom wss://) for true cross-device & regular <-> Incognito sync.
// 3) Simultaneously maintains BroadcastChannel + localStorage instant sync for same-profile tabs.
// 4) Preserves exact server/room join order (joinedAt -> seatIndex 0..4) and strict character uniqueness.

export class RoomSyncEngine {
  constructor(onRoomStateUpdate) {
    this.onRoomStateUpdate = onRoomStateUpdate;
    this.clientId = `peer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.roomCode = 'PHÒNG #101';
    this.bc = null;
    this.ws = null;
    this.wsUrl = '';
    this.wsStatus = 'disconnected'; // 'disconnected' | 'connecting' | 'connected'
    this.wsConnected = false;
    this.fastSyncTimer = null;
    this.reconnectTimer = null;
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
    this._bindLifecycleEvents();
    this._startFastSyncLoop();
  }

  _defaultRelayUrl() {
    if (typeof window === 'undefined') return 'ws://localhost:8787';
    const host = window.location.hostname || 'localhost';
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    if (window.location.protocol === 'https:') {
      return '';
    }
    return `${proto}//${host}:8787`;
  }

  _storageKey(room) {
    return `tangled_thieves_v28_room_${encodeURIComponent(room)}`;
  }

  _bindStorageEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (ev) => {
        if (!ev.key) return;
        if (ev.key === this._storageKey(this.roomCode)) {
          this._ingestStorageRoomPayload(ev.newValue);
        }
      });
      window.addEventListener('focus', () => this.syncNow());
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) this.syncNow();
      });
    }
  }

  _bindLifecycleEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this._sendNetwork({ type: 'leave_room' }, true);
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
        this.bc = new BroadcastChannel(`tangled_thieves_v28_${room}`);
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

  connectWebSocket(customUrl = '', autoDefault = true) {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    const targetUrl = (customUrl || '').trim() || (autoDefault ? this._defaultRelayUrl() : '');
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    this.wsConnected = false;
    this.wsUrl = targetUrl;

    if (!targetUrl) {
      this.wsStatus = 'disconnected';
      this._emitUpdate(true);
      return;
    }

    this.wsStatus = 'connecting';
    this._emitUpdate(true);

    try {
      const socket = new WebSocket(targetUrl);
      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.wsConnected = true;
        this.wsStatus = 'connected';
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
          if (!msg) return;
          if (msg.room && msg.room !== this.roomCode) return;

          // Authoritative room snapshot from relay-server.js
          if (msg.type === 'room_snapshot' && Array.isArray(msg.peers)) {
            this._applyAuthoritativeSnapshot(msg);
            return;
          }

          if (msg.senderId === this.clientId) return;
          this._handleIncomingMessage(msg);
        } catch (_) {}
      };

      socket.onclose = () => {
        if (this.ws !== socket) return;
        this.wsConnected = false;
        this.wsStatus = 'disconnected';
        this._emitUpdate(true);
      };

      socket.onerror = () => {
        if (this.ws !== socket) return;
        this.wsConnected = false;
        this.wsStatus = 'disconnected';
        this._emitUpdate(true);
      };
    } catch (_) {
      this.wsConnected = false;
      this.wsStatus = 'disconnected';
      this._emitUpdate(true);
    }
  }

  _applyAuthoritativeSnapshot(snapshot) {
    if (snapshot.config) {
      this.roomConfig = { ...this.roomConfig, ...snapshot.config };
    }
    const nextRemote = new Map();
    const now = Date.now();
    for (const p of snapshot.peers) {
      if (p.clientId === this.clientId) {
        this.localPeer.seatIndex = p.seatIndex;
        this.localPeer.joinedAt = p.joinedAt || this.localPeer.joinedAt;
        this.localPeer.charId = p.charId || this.localPeer.charId;
      } else {
        const prev = this.remotePeers.get(p.clientId);
        nextRemote.set(p.clientId, {
          ...(prev || {}),
          ...p,
          lastSeen: now
        });
      }
    }
    this.remotePeers = nextRemote;
    this._emitUpdate(true);
  }

  _sendNetwork(payload, forceStorageWrite = true) {
    const now = Date.now();
    this.localPeer.lastSeen = now;

    const message = {
      ...payload,
      senderId: this.clientId,
      room: this.roomCode,
      ts: now
    };

    // 1) WebSocket Room Relay (cross-device + regular <-> Incognito)
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(message));
      } catch (_) {}
    }

    // 2) BroadcastChannel (same-profile tabs)
    if (this.bc) {
      try { this.bc.postMessage(message); } catch (_) {}
    }

    // 3) localStorage snapshot (same-profile tabs fallback)
    if (forceStorageWrite || payload.type !== 'input_state') {
      try {
        const key = this._storageKey(this.roomCode);
        const raw = localStorage.getItem(key);
        const doc = raw ? JSON.parse(raw) : { peers: {}, config: this.roomConfig };
        doc.peers = doc.peers || {};
        doc.peers[this.clientId] = {
          ...this.localPeer,
          lastSeen: now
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
  }

  _ingestStorageRoomPayload(rawValue) {
    // When connected to authoritative WS relay, WS snapshot is the source of truth
    if (this.wsConnected) return false;
    if (!rawValue) return false;
    try {
      const doc = JSON.parse(rawValue);
      let changed = false;

      if (doc.config && (!doc.config.updatedAt || doc.config.updatedAt >= (this.roomConfig.updatedAt || 0))) {
        const prevCfg = JSON.stringify(this.roomConfig);
        this.roomConfig = { ...this.roomConfig, ...doc.config };
        if (JSON.stringify(this.roomConfig) !== prevCfg) changed = true;
      }

      const activeRemoteIds = new Set();
      if (doc.peers && typeof doc.peers === 'object') {
        const now = Date.now();
        for (const [pid, pdata] of Object.entries(doc.peers)) {
          if (pid === this.clientId) continue;
          if (now - (pdata.lastSeen || 0) < 10000) {
            activeRemoteIds.add(pid);
            const prev = this.remotePeers.get(pid);
            const merged = {
              ...(prev || {}),
              ...pdata,
              joinedAt: prev?.joinedAt || pdata.joinedAt || now,
              lastSeen: now
            };
            if (
              !prev ||
              prev.charId !== merged.charId ||
              prev.ready !== merged.ready ||
              prev.nickname !== merged.nickname ||
              prev.seatIndex !== merged.seatIndex
            ) {
              changed = true;
            }
            this.remotePeers.set(pid, merged);
          }
        }
      }

      for (const existingId of Array.from(this.remotePeers.keys())) {
        if (!activeRemoteIds.has(existingId)) {
          this.remotePeers.delete(existingId);
          changed = true;
        }
      }

      const pruned = this._pruneStalePeers();
      const reconciled = this._reconcileSeatsAndCharacters();
      if (changed || pruned || reconciled) {
        this._emitUpdate(true);
      }
      return changed || pruned || reconciled;
    } catch (_) {
      return false;
    }
  }

  _handleIncomingMessage(msg) {
    if (msg.type === 'leave_room') {
      this.remotePeers.delete(msg.senderId);
      this._reconcileSeatsAndCharacters();
      this._emitUpdate(true);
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
    this._emitUpdate(true);
  }

  _pruneStalePeers() {
    const now = Date.now();
    let removed = false;
    for (const [pid, peer] of this.remotePeers.entries()) {
      if (now - (peer.lastSeen || 0) > 10000) {
        this.remotePeers.delete(pid);
        removed = true;
      }
    }
    return removed;
  }

  _reconcileSeatsAndCharacters(rosterIds = ['cat_meme', 'dog_meme', 'panda_meme', 'cow_meme', 'duck_meme']) {
    let changed = false;
    const all = [this.localPeer, ...Array.from(this.remotePeers.values())];
    all.sort((a, b) => {
      const ja = a.joinedAt || 0;
      const jb = b.joinedAt || 0;
      if (ja !== jb) return ja - jb;
      return String(a.clientId).localeCompare(String(b.clientId));
    });

    const takenChars = new Set();
    all.forEach((p, idx) => {
      if (p.seatIndex !== idx) {
        p.seatIndex = idx;
        changed = true;
      }
      if (!p.charId || takenChars.has(p.charId)) {
        const freeChar = rosterIds.find(id => !takenChars.has(id)) || rosterIds[idx % rosterIds.length];
        if (p.charId !== freeChar) {
          p.charId = freeChar;
          changed = true;
        }
        if (p.clientId === this.clientId && this.localPeer.charId !== freeChar) {
          this.localPeer.charId = freeChar;
          changed = true;
        }
      }
      takenChars.add(p.charId);
    });

    if (all.length > 0 && this.roomConfig.hostId !== all[0].clientId) {
      this.roomConfig.hostId = all[0].clientId;
      changed = true;
    }
    return changed;
  }

  syncNow() {
    if (!this.wsConnected) {
      try {
        const raw = localStorage.getItem(this._storageKey(this.roomCode));
        if (raw) this._ingestStorageRoomPayload(raw);
      } catch (_) {}
    }
    this._sendNetwork({
      type: 'heartbeat',
      peer: this.localPeer,
      config: this.roomConfig
    }, true);
  }

  _startFastSyncLoop() {
    if (this.fastSyncTimer) clearInterval(this.fastSyncTimer);
    this.fastSyncTimer = setInterval(() => {
      this.localPeer.lastSeen = Date.now();
      if (!this.wsConnected) {
        try {
          const raw = localStorage.getItem(this._storageKey(this.roomCode));
          if (raw) this._ingestStorageRoomPayload(raw);
        } catch (_) {}
      }
      this._sendNetwork({
        type: 'heartbeat',
        peer: this.localPeer,
        config: this.roomConfig
      }, !this.wsConnected);
    }, 350);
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

    if (!this.wsConnected) {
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
    }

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
      ws: this.wsStatus,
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
        wsStatus: this.wsStatus,
        wsUrl: this.wsUrl
      });
    }
  }
}
