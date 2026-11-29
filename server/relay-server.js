// Stateful WebSocket Room Relay Server for Tangled Thieves v2.9
// Run with: npm run relay (listens on ws://localhost:8787 or PORT env var)
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8787);
const wss = new WebSocketServer({ port: PORT });

// rooms: Map<roomCode, { peers: Map<clientId, peerData>, config: object }>
const rooms = new Map();
const ROSTER_IDS = ['cat_meme', 'dog_meme', 'panda_meme', 'cow_meme', 'duck_meme'];

function getOrCreateRoom(roomCode) {
  if (!rooms.has(roomCode)) {
    rooms.set(roomCode, {
      peers: new Map(),
      config: {
        targetCount: 2,
        arenaScale: 'balanced',
        traitorEnabled: false,
        aiAssistEnabled: true,
        gameStarted: false,
        levelIdx: 0,
        hostId: null,
        updatedAt: Date.now()
      }
    });
  }
  return rooms.get(roomCode);
}

function reconcileRoom(room) {
  const now = Date.now();
  for (const [cid, p] of room.peers.entries()) {
    if (now - (p.lastSeen || 0) > 15000) {
      room.peers.delete(cid);
    }
  }

  const ordered = Array.from(room.peers.values()).sort((a, b) => {
    if ((a.joinedAt || 0) !== (b.joinedAt || 0)) {
      return (a.joinedAt || 0) - (b.joinedAt || 0);
    }
    return String(a.clientId).localeCompare(String(b.clientId));
  });

  const takenChars = new Set();
  ordered.forEach((peer, idx) => {
    peer.seatIndex = idx;
    if (!peer.charId || takenChars.has(peer.charId)) {
      const freeChar = ROSTER_IDS.find(id => !takenChars.has(id)) || ROSTER_IDS[idx % ROSTER_IDS.length];
      peer.charId = freeChar;
    }
    takenChars.add(peer.charId);
  });

  room.config.hostId = ordered.length > 0 ? ordered[0].clientId : null;
  return ordered;
}

function broadcastRoomSnapshot(roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return;
  const peersList = reconcileRoom(room);
  const payload = JSON.stringify({
    type: 'room_snapshot',
    room: roomCode,
    peers: peersList,
    config: room.config,
    ts: Date.now()
  });

  for (const client of wss.clients) {
    if (client.readyState === 1 && client._roomCode === roomCode) {
      client.send(payload);
    }
  }
}

wss.on('connection', (ws) => {
  ws._clientId = null;
  ws._roomCode = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    if (!msg || !msg.room || !msg.senderId) return;

    const roomCode = String(msg.room);
    const senderId = String(msg.senderId);

    if (ws._roomCode && ws._roomCode !== roomCode) {
      const oldRoom = rooms.get(ws._roomCode);
      if (oldRoom) {
        oldRoom.peers.delete(senderId);
        broadcastRoomSnapshot(ws._roomCode);
      }
    }

    ws._clientId = senderId;
    ws._roomCode = roomCode;
    const room = getOrCreateRoom(roomCode);
    const now = Date.now();

    if (msg.type === 'leave_room') {
      room.peers.delete(senderId);
      broadcastRoomSnapshot(roomCode);
      return;
    }

    if (msg.config && (!msg.config.updatedAt || msg.config.updatedAt >= (room.config.updatedAt || 0))) {
      room.config = { ...room.config, ...msg.config };
    }

    const existing = room.peers.get(senderId);
    if (msg.type === 'input_state' && msg.input) {
      if (existing) {
        existing.input = msg.input;
        existing.lastSeen = now;
      }
      // Forward input immediately to other room members
      const fwd = JSON.stringify({
        type: 'input_state',
        room: roomCode,
        senderId,
        charId: msg.charId || existing?.charId,
        input: msg.input,
        ts: now
      });
      for (const client of wss.clients) {
        if (client !== ws && client.readyState === 1 && client._roomCode === roomCode) {
          client.send(fwd);
        }
      }
      return;
    }

    if (msg.peer) {
      let requestedChar = msg.peer.charId || existing?.charId || 'cat_meme';
      // Enforce character uniqueness on server
      const charTakenByOther = Array.from(room.peers.values()).some(
        p => p.clientId !== senderId && p.charId === requestedChar
      );
      if (charTakenByOther && existing?.charId) {
        requestedChar = existing.charId;
      }

      room.peers.set(senderId, {
        ...(existing || {}),
        ...msg.peer,
        clientId: senderId,
        charId: requestedChar,
        joinedAt: existing?.joinedAt || now,
        lastSeen: now
      });
    }

    broadcastRoomSnapshot(roomCode);
  });

  ws.on('close', () => {
    if (ws._roomCode && ws._clientId) {
      const room = rooms.get(ws._roomCode);
      if (room) {
        room.peers.delete(ws._clientId);
        broadcastRoomSnapshot(ws._roomCode);
      }
    }
  });
});

setInterval(() => {
  for (const roomCode of rooms.keys()) {
    broadcastRoomSnapshot(roomCode);
  }
}, 2000);

console.log(`[Tangled Thieves v2.9 Relay] WebSocket Room Server running on ws://localhost:${PORT}`);
