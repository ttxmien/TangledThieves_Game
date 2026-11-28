// Room & Multiplayer Sync Engine for Tangled Thieves v2.3
// Supports:
// 1) Same-device multi-tab & Incognito/Private window sync via localStorage + storage events + BroadcastChannel fallback
// 2) Cross-device WebSocket room relay / peer sync architecture (with graceful offline/local fallback)

export class RoomSyncEngine {
  constructor(onRoomStateUpdate) {
    this.onRoomStateUpdate = onRoomStateUpdate;
    this.clientId = `client_${Math.random().toString(36).slice(2, 9)}`;
    this.roomCode = 'PHÒNG #101';
    this.bc = null;
    this.ws = null;
    this.wsUrl = '';
    this.wsConnected = false;
    this.heartbeatTimer = null;
    this.localPeer = {
      clientId: this.clientId,
      nickname: 'Người Chơi',
      charId: 'cat_meme',
      ready: false,
      lastSeen: Date.now(),
      input: { x: 0, z: 0, action: false },
      state: null
    };
    this.remotePeers = new Map();
    this.roomConfig = {
      targetCount: 2,
      arenaScale: 'balanced',
      traitorEnabled: false,
      aiAssistEnabled: true,
      gameStarted: false,
      levelIdx: 0
    };

    this._bindStorageEvents();
    this._startHeartbeat();
  }

  _storageKey(room) {
    return `tangled_thieves_v23_room_${encodeURIComponent(room)}`;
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
        this.bc = new BroadcastChannel(`tangled_thieves_v23_${room}`);
        this.bc.onmessage = (event) => {
          const msg = event.data;
          if (!msg || msg.senderId === this.clientId) return;
          this._handleIncomingMessage(msg);
        };
      } catch (_) {
        this.bc = null;
      }
    }
  }

  connectWebSocket(url) {
    this.wsUrl = (url || '').trim();
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    this.wsConnected = false;
    if (!this.wsUrl) {
      this._emitUpdate();
      return;
    }
    try {
      const socket = new WebSocket(this.wsUrl);
      this.ws = socket;
      socket.onopen = () => {
        this.wsConnected = true;
        this._sendNetwork({
          type: 'join_room',
          room: this.roomCode,
          senderId: this.clientId,
          peer: this.localPeer,
          config: this.roomConfig
        });
        this._emitUpdate();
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
        this.wsConnected = false;
        this._emitUpdate();
      };
      socket.onerror = () => {
        this.wsConnected = false;
        this._emitUpdate();
      };
    } catch (_) {
      this.wsConnected = false;
    }
  }

  _sendNetwork(payload) {
    const message = {
      ...payload,
      senderId: this.clientId,
      room: this.roomCode,
      ts: Date.now()
    };

    if (this.bc) {
      try { this.bc.postMessage(message); } catch (_) {}
    }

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
      if (doc.config) {
        this.roomConfig = { ...this.roomConfig, ...doc.config };
      }
      if (doc.peers && typeof doc.peers === 'object') {
        const now = Date.now();
        for (const [pid, pdata] of Object.entries(doc.peers)) {
          if (pid === this.clientId) continue;
          if (now - (pdata.lastSeen || 0) < 12000) {
            this.remotePeers.set(pid, { ...pdata, lastSeen: now });
          }
        }
      }
      this._pruneStalePeers();
      this._emitUpdate();
    } catch (_) {}
  }

  _handleIncomingMessage(msg) {
    if (msg.type === 'leave_room') {
      this.remotePeers.delete(msg.senderId);
      this._emitUpdate();
      return;
    }
    if (msg.config) {
      this.roomConfig = { ...this.roomConfig, ...msg.config };
    }
    if (msg.peer) {
      this.remotePeers.set(msg.senderId, {
        ...msg.peer,
        clientId: msg.senderId,
        lastSeen: Date.now()
      });
    }
    if (msg.type === 'input_state' && msg.input) {
      const existing = this.remotePeers.get(msg.senderId) || { clientId: msg.senderId };
      this.remotePeers.set(msg.senderId, {
        ...existing,
        input: msg.input,
        charId: msg.charId || existing.charId,
        lastSeen: Date.now()
      });
    }
    this._pruneStalePeers();
    this._emitUpdate();
  }

  _pruneStalePeers() {
    const now = Date.now();
    for (const [pid, peer] of this.remotePeers.entries()) {
      if (now - (peer.lastSeen || 0) > 12000) {
        this.remotePeers.delete(pid);
      }
    }
  }

  _startHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      this.localPeer.lastSeen = Date.now();
      this._pruneStalePeers();
      try {
        const raw = localStorage.getItem(this._storageKey(this.roomCode));
        if (raw) this._ingestStorageRoomPayload(raw);
      } catch (_) {}
      this._sendNetwork({
        type: 'heartbeat',
        peer: this.localPeer,
        config: this.roomConfig
      });
    }, 1200);
  }

  joinRoom(roomCode, nickname, initialCharId, configPatch = {}) {
    if (this.roomCode && this.roomCode !== roomCode) {
      this._sendNetwork({ type: 'leave_room' });
      this.remotePeers.clear();
    }
    this.roomCode = roomCode || 'PHÒNG #101';
    this.localPeer.nickname = nickname || `Meme_${this.clientId.slice(-4)}`;
    if (initialCharId) {
      this.localPeer.charId = initialCharId;
    }
    this.localPeer.ready = false;
    this.localPeer.lastSeen = Date.now();
    this.roomConfig = { ...this.roomConfig, ...configPatch, gameStarted: false };

    this._setupBroadcastChannel(this.roomCode);

    try {
      const raw = localStorage.getItem(this._storageKey(this.roomCode));
      if (raw) {
        const doc = JSON.parse(raw);
        if (doc.config && Object.keys(configPatch).length === 0) {
          this.roomConfig = { ...this.roomConfig, ...doc.config };
        }
        if (doc.peers) {
          const now = Date.now();
          for (const [pid, pdata] of Object.entries(doc.peers)) {
            if (pid !== this.clientId && now - (pdata.lastSeen || 0) < 12000) {
              this.remotePeers.set(pid, { ...pdata, lastSeen: now });
            }
          }
        }
      }
    } catch (_) {}

    this._sendNetwork({
      type: 'join_room',
      peer: this.localPeer,
      config: this.roomConfig
    });
    this._emitUpdate();
  }

  updateConfig(configPatch) {
    this.roomConfig = { ...this.roomConfig, ...configPatch };
    this._sendNetwork({
      type: 'config_update',
      peer: this.localPeer,
      config: this.roomConfig
    });
    this._emitUpdate();
  }

  setLocalCharacter(charId) {
    this.localPeer.charId = charId;
    this.localPeer.ready = false;
    this.localPeer.lastSeen = Date.now();
    this._sendNetwork({
      type: 'select_char',
      peer: this.localPeer,
      config: this.roomConfig
    });
    this._emitUpdate();
  }

  toggleLocalReady() {
    this.localPeer.ready = !this.localPeer.ready;
    this.localPeer.lastSeen = Date.now();
    this._sendNetwork({
      type: 'ready_state',
      peer: this.localPeer,
      config: this.roomConfig
    });
    this._emitUpdate();
    return this.localPeer.ready;
  }

  broadcastStartMatch(levelIdx = 0) {
    this.roomConfig = { ...this.roomConfig, gameStarted: true, levelIdx };
    this._sendNetwork({
      type: 'start_match',
      peer: this.localPeer,
      config: this.roomConfig
    });
    this._emitUpdate();
  }

  broadcastReturnLobby() {
    this.localPeer.ready = false;
    this.roomConfig = { ...this.roomConfig, gameStarted: false };
    this._sendNetwork({
      type: 'return_lobby',
      peer: this.localPeer,
      config: this.roomConfig
    });
    this._emitUpdate();
  }

  sendLocalInput(input) {
    this.localPeer.input = input;
    this.localPeer.lastSeen = Date.now();
    this._sendNetwork({
      type: 'input_state',
      charId: this.localPeer.charId,
      input,
      peer: this.localPeer
    });
  }

  getAllPeersInRoom() {
    this._pruneStalePeers();
    const list = [{ ...this.localPeer, isSelf: true }];
    for (const [, p] of this.remotePeers.entries()) {
      list.push({ ...p, isSelf: false });
    }
    list.sort((a, b) => (a.clientId < b.clientId ? -1 : 1));
    return list;
  }

  _emitUpdate() {
    if (typeof this.onRoomStateUpdate === 'function') {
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
