// ============================================
// SHARED STATE MANAGEMENT - Emergency Response Simulation
// Uses localStorage + storage events for cross-tab communication
// ============================================

const STATE_KEY = 'emergencyState';

// Peer broadcast hook — set by peer-sync.js for cross-device sync
let _peerBroadcastFn = null;
function setPeerBroadcast(fn) { _peerBroadcastFn = fn; }

// Apply state received from a remote peer (no peer re-broadcast)
function applyRemoteState(state) {
  localStorage.setItem(STATE_KEY, JSON.stringify(state));
  window.dispatchEvent(new CustomEvent('stateChanged', { detail: state }));
}

const CALLER_DATA = {
  adarsh: {
    name: 'Nila',
    phone: '+91 98765 43210',
    location: 'White Town',
    lat: 12.9716,
    lng: 77.5946,
    status: 'none', // none | incoming | active | hold | merged
    callerIdRevealed: false,
    locationTracked: false,
    riskLevel: 'high'
  },
  ashwin: {
    name: 'Chithra',
    phone: '+91 87654 32109',
    location: 'Pavandhur',
    lat: 12.9352,
    lng: 77.6245,
    status: 'none',
    callerIdRevealed: false,
    locationTracked: false,
    riskLevel: 'medium'
  }
};

function getDefaultState() {
  return {
    calls: JSON.parse(JSON.stringify(CALLER_DATA)),
    dialogues: [],
    dispatchStatus: 'none', // none | dispatching | enroute | arrived
    mergedCalls: false,
    alertMessage: '',
    currentAction: '',
    mapVisible: false,
    systemOnline: true,
    timestamp: Date.now()
  };
}

function getState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return getDefaultState();
}

function setState(newState) {
  newState.timestamp = Date.now();
  localStorage.setItem(STATE_KEY, JSON.stringify(newState));
  // Dispatch a custom event for same-tab listeners
  window.dispatchEvent(new CustomEvent('stateChanged', { detail: newState }));
  // Broadcast to connected peers (cross-device)
  if (_peerBroadcastFn) _peerBroadcastFn(newState);
}

function updateState(updater) {
  const state = getState();
  updater(state);
  setState(state);
}

function resetState() {
  setState(getDefaultState());
}

function addDialogue(speaker, text, type = 'normal') {
  updateState(state => {
    state.dialogues.push({
      speaker,
      text,
      type, // normal | system | alert | trace | dispatch
      timestamp: Date.now()
    });
  });
}

function onStateChange(callback) {
  // Listen for changes from OTHER tabs
  window.addEventListener('storage', (e) => {
    if (e.key === STATE_KEY && e.newValue) {
      try {
        callback(JSON.parse(e.newValue));
      } catch (err) {}
    }
  });
  // Listen for changes from THIS tab
  window.addEventListener('stateChanged', (e) => {
    callback(e.detail);
  });
}
