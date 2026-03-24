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
  // Map log_line number → [{from_swc, to_swc, group}] for filter-aware highlighting
  lineToEvents: {},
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
      // Track which events belong to which log line
      if (!state.lineToEvents[msg.log_line]) state.lineToEvents[msg.log_line] = [];
      state.lineToEvents[msg.log_line].push({
        from_swc: msg.from_swc, to_swc: msg.to_swc, group: msg.group,
      });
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

// File browser state
let browserTarget = null; // 'file' or 'mapping'

async function loadBrowser(dir) {
  const url = '/api/browse' + (dir ? '?dir=' + encodeURIComponent(dir) : '');
  const res = await fetch(url);
  const data = await res.json();
  if (data.error) { alert(data.error); return; }

  const pathEl = document.getElementById('browser-path');
  pathEl.textContent = data.current || '(project root)';

  const listEl = document.getElementById('browser-list');
  listEl.innerHTML = '';

  // Parent directory link
  if (data.parent !== null && data.parent !== undefined) {
    const parentDiv = document.createElement('div');
    parentDiv.className = 'browser-item browser-dir';
    parentDiv.textContent = '📁 ..';
    parentDiv.onclick = () => loadBrowser(data.parent);
    listEl.appendChild(parentDiv);
  }

  for (const item of data.items) {
    const div = document.createElement('div');
    div.className = 'browser-item' + (item.is_dir ? ' browser-dir' : ' browser-file');
    div.textContent = (item.is_dir ? '📁 ' : '📄 ') + item.name;
    if (item.is_dir) {
      div.onclick = () => loadBrowser(item.path);
    } else {
      div.onclick = () => {
        const targetInput = document.getElementById(browserTarget === 'file' ? 'input-file' : 'input-mapping');
        targetInput.value = item.path;
        document.getElementById('file-browser').close();
      };
    }
    listEl.appendChild(div);
  }
}

// Source tab state
let currentSourceTab = 'file';

async function refreshSerialPorts() {
  const select = document.getElementById('input-port');
  select.innerHTML = '<option value="">Loading...</option>';
  try {
    const res = await fetch('/api/serial-ports');
    const data = await res.json();
    select.innerHTML = '';
    if (data.ports.length === 0) {
      select.innerHTML = '<option value="">No ports found</option>';
    } else {
      for (const p of data.ports) {
        const opt = document.createElement('option');
        opt.value = p.device;
        opt.textContent = `${p.device} - ${p.description}`;
        select.appendChild(opt);
      }
    }
  } catch (e) {
    select.innerHTML = '<option value="">Error loading ports</option>';
  }
}

// Expose for other modules
window.VL = {
  getState,
  connectWS,
  connect() {
    const mapping = document.getElementById('input-mapping').value;

    if (currentSourceTab === 'uart') {
      const port = document.getElementById('input-port').value;
      const sel = document.getElementById('input-baudrate-select');
      const baudrate = sel.value === 'custom'
        ? document.getElementById('input-baudrate-custom').value
        : sel.value;
      if (!port) { alert('Serial Portを選択してください'); return; }
      if (!baudrate || parseInt(baudrate) <= 0) { alert('Baud Rateを入力してください'); return; }
      connectWS({ source: 'uart', port, baudrate, mapping });
      document.getElementById('connect-dialog').close();
      document.getElementById('source-display').textContent = `${port} @ ${baudrate}bps (UART)`;
    } else {
      const file = document.getElementById('input-file').value;
      const mode = document.getElementById('input-mode').value;
      const speed = document.getElementById('input-speed').value;
      if (!file) { alert('Log fileを選択してください'); return; }
      connectWS({ file, mapping, mode, speed });
      document.getElementById('connect-dialog').close();
      document.getElementById('source-display').textContent = `${file} (${mode})`;
    }
  },
  switchSourceTab(tab) {
    currentSourceTab = tab;
    document.getElementById('tab-file').className = 'source-tab' + (tab === 'file' ? ' active' : '');
    document.getElementById('tab-uart').className = 'source-tab' + (tab === 'uart' ? ' active' : '');
    document.getElementById('panel-file').style.display = tab === 'file' ? '' : 'none';
    document.getElementById('panel-uart').style.display = tab === 'uart' ? '' : 'none';
    if (tab === 'uart') refreshSerialPorts();
  },
  refreshPorts() {
    refreshSerialPorts();
  },
  onBaudrateSelect(value) {
    const customInput = document.getElementById('input-baudrate-custom');
    if (value === 'custom') {
      customInput.style.display = '';
      customInput.focus();
    } else {
      customInput.style.display = 'none';
    }
  },
  openBrowser(target) {
    browserTarget = target;
    document.getElementById('browser-title').textContent =
      target === 'file' ? 'Select Log File' : 'Select Mapping File';
    document.getElementById('file-browser').showModal();
    loadBrowser('');
  },
};
