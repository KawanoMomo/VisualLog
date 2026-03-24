// VisualLog - main entry point and state
const state = {
  ws: null,
  swcComponents: [],
  groups: [],
  logLines: [],
  seqEvents: [],
  annotations: [],
  filter: { swcVisible: new Set(), groupsVisible: new Set() },
  selectedLogLine: null,
  selectedSeqEvent: null,
  detailMode: false,
};

export function getState() { return state; }

export function connectWS(params = {}) {
  const url = new URL('/ws', window.location.href.replace('http', 'ws'));
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  state.ws = new WebSocket(url.toString());
  state.ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    handleMessage(msg);
  };
  state.ws.onopen = () => updateConnectionStatus(true);
  state.ws.onclose = () => updateConnectionStatus(false);
}

function handleMessage(msg) {
  switch (msg.type) {
    case 'init':
      state.swcComponents = msg.swc_components;
      state.groups = msg.groups;
      state.filter.swcVisible = new Set(msg.swc_components.map(c => c.name));
      state.filter.groupsVisible = new Set(msg.groups);
      document.dispatchEvent(new CustomEvent('vl:init', { detail: msg }));
      break;
    case 'log_line':
      state.logLines.push(msg);
      document.dispatchEvent(new CustomEvent('vl:log_line', { detail: msg }));
      break;
    case 'seq_event':
      state.seqEvents.push(msg);
      document.dispatchEvent(new CustomEvent('vl:seq_event', { detail: msg }));
      break;
    case 'annotation':
      state.annotations.push(msg);
      document.dispatchEvent(new CustomEvent('vl:annotation', { detail: msg }));
      break;
    case 'error':
      console.error('Server error:', msg.message);
      break;
  }
}

function updateConnectionStatus(connected) {
  const el = document.getElementById('conn-status');
  if (el) {
    el.textContent = connected ? '● Connected' : '○ Disconnected';
    el.className = 'btn ' + (connected ? 'active' : '');
  }
}

// Expose for other modules
window.VL = {
  getState,
  connectWS,
  connect() {
    const file = document.getElementById('input-file').value;
    const mapping = document.getElementById('input-mapping').value;
    const mode = document.getElementById('input-mode').value;
    const speed = document.getElementById('input-speed').value;
    connectWS({ file, mapping, mode, speed });
    document.getElementById('connect-dialog').close();
    document.getElementById('source-display').textContent = `${file} (${mode})`;
  },
};
