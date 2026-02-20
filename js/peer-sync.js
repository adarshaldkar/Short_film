// ============================================
// PEER SYNC — Cross-device communication via PeerJS (WebRTC)
// Control panel acts as HOST, Display connects as CLIENT
// ============================================

const PEER_PREFIX = 'ems181-';
let _peer = null;
let _connections = [];  // host: array of connected displays
let _hostConn = null;   // client: connection to host
let _statusCallback = null;

function peerStatus(status, detail) {
  if (_statusCallback) _statusCallback(status, detail);
}

// HOST (Control Panel) — creates a peer that displays connect to
function initPeerHost(roomCode, onStatus) {
  _statusCallback = onStatus;
  if (_peer) { _peer.destroy(); _peer = null; }
  _connections = [];

  const peerId = PEER_PREFIX + roomCode.trim().toLowerCase();
  _peer = new Peer(peerId);

  _peer.on('open', function() {
    peerStatus('hosting', peerId);
  });

  _peer.on('connection', function(conn) {
    _connections.push(conn);
    conn.on('open', function() {
      peerStatus('connected', _connections.length);
      // Send current state immediately to the new display
      try { conn.send(JSON.stringify(getState())); } catch(e) {}
    });
    conn.on('close', function() {
      _connections = _connections.filter(function(c) { return c !== conn; });
      peerStatus(_connections.length > 0 ? 'connected' : 'hosting', _connections.length);
    });
    conn.on('error', function(err) {
      console.error('Peer conn error:', err);
    });
  });

  _peer.on('error', function(err) {
    if (err.type === 'unavailable-id') {
      peerStatus('error', 'Room code already in use. Try another code.');
    } else {
      peerStatus('error', err.message || err.type);
    }
  });

  // Hook into shared.js setState to broadcast to all connected displays
  setPeerBroadcast(function(state) {
    var data = JSON.stringify(state);
    _connections.forEach(function(conn) {
      try { if (conn.open) conn.send(data); } catch(e) {}
    });
  });
}

// CLIENT (Display) — connects to the host control panel
function initPeerClient(roomCode, onStatus) {
  _statusCallback = onStatus;
  if (_peer) { _peer.destroy(); _peer = null; }
  _hostConn = null;

  var hostId = PEER_PREFIX + roomCode.trim().toLowerCase();
  _peer = new Peer();

  _peer.on('open', function() {
    peerStatus('connecting', hostId);
    _hostConn = _peer.connect(hostId, { reliable: true });

    _hostConn.on('open', function() {
      peerStatus('connected', hostId);
    });

    _hostConn.on('data', function(data) {
      try {
        var state = JSON.parse(data);
        // Apply state locally WITHOUT triggering peer broadcast back
        applyRemoteState(state);
      } catch(e) { console.error('Peer data parse error:', e); }
    });

    _hostConn.on('close', function() {
      peerStatus('disconnected');
    });

    _hostConn.on('error', function(err) {
      peerStatus('error', err.message || 'Connection failed');
    });
  });

  _peer.on('error', function(err) {
    if (err.type === 'peer-unavailable') {
      peerStatus('error', 'Room not found. Make sure Control Panel is connected first.');
    } else {
      peerStatus('error', err.message || err.type);
    }
  });
}

// Disconnect and cleanup
function disconnectPeer() {
  if (_peer) { _peer.destroy(); _peer = null; }
  _connections = [];
  _hostConn = null;
  setPeerBroadcast(null);
  peerStatus('disconnected');
}
