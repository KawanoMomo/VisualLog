// VisualLog - SVG sequence diagram renderer
const SVG_NS = 'http://www.w3.org/2000/svg';
const LIFELINE_WIDTH = 130;
const LIFELINE_GAP = 20;
const HEADER_HEIGHT = 40;
const MSG_HEIGHT = 60;
const MARGIN_LEFT = 70;  // space for timestamps

let headerSvg = null;
let bodySvg = null;
let bodyContainer = null;

// All lifelines (original positions, never changes after init)
let allLifelines = [];  // { name, color }
// Currently visible lifelines with computed x positions
let visibleLifelines = [];  // { name, color, x }

let allEvents = [];     // stored raw events for re-rendering
let messageCount = 0;
let svgHeight = 20;
let totalWidth = 0;
let currentZoom = 1.0;

// Current filter state
let currentSwcVisible = null;
let currentGroupsVisible = null;

export function initSequence() {
  const container = document.getElementById('sequence-content');
  container.innerHTML = '';

  const headerWrapper = document.createElement('div');
  headerWrapper.className = 'seq-header-wrapper';
  headerSvg = document.createElementNS(SVG_NS, 'svg');
  headerSvg.setAttribute('width', '100%');
  headerSvg.setAttribute('height', String(HEADER_HEIGHT));
  headerWrapper.appendChild(headerSvg);
  container.appendChild(headerWrapper);

  bodyContainer = document.createElement('div');
  bodyContainer.className = 'seq-body-wrapper';
  bodySvg = document.createElementNS(SVG_NS, 'svg');
  bodySvg.setAttribute('width', '100%');
  bodyContainer.appendChild(bodySvg);
  container.appendChild(bodyContainer);

  bodyContainer.addEventListener('scroll', () => {
    headerWrapper.scrollLeft = bodyContainer.scrollLeft;
  });

  const zoomBar = document.createElement('div');
  zoomBar.className = 'seq-zoom-bar';
  zoomBar.innerHTML = `
    <button class="zoom-btn" id="zoom-out">\u2212</button>
    <span class="zoom-label" id="zoom-label">100%</span>
    <button class="zoom-btn" id="zoom-in">+</button>
    <button class="zoom-btn" id="zoom-reset">Reset</button>
  `;
  container.appendChild(zoomBar);

  document.getElementById('zoom-in').addEventListener('click', () => setZoom(currentZoom + 0.25));
  document.getElementById('zoom-out').addEventListener('click', () => setZoom(currentZoom - 0.25));
  document.getElementById('zoom-reset').addEventListener('click', () => setZoom(1.0));

  container.addEventListener('wheel', (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      setZoom(currentZoom + (e.deltaY > 0 ? -0.1 : 0.1));
    }
  }, { passive: false });

  document.addEventListener('vl:init', (e) => {
    resetDiagram(e.detail.swc_components);
  });

  document.addEventListener('vl:seq_event', (e) => {
    allEvents.push(e.detail);
    renderAll();
  });

  document.addEventListener('vl:select_log', (e) => {
    highlightMessage(e.detail.lineNo);
  });
}

function setZoom(level) {
  currentZoom = Math.max(0.25, Math.min(3.0, level));
  document.getElementById('zoom-label').textContent = Math.round(currentZoom * 100) + '%';
  applyZoom();
}

function applyZoom() {
  const scaledWidth = totalWidth * currentZoom;
  headerSvg.style.width = scaledWidth + 'px';
  headerSvg.style.height = (HEADER_HEIGHT * currentZoom) + 'px';
  headerSvg.setAttribute('viewBox', `0 0 ${totalWidth} ${HEADER_HEIGHT}`);

  bodySvg.style.width = scaledWidth + 'px';
  bodySvg.style.height = (svgHeight * currentZoom) + 'px';
  bodySvg.setAttribute('viewBox', `0 0 ${totalWidth} ${svgHeight}`);
}

function resetDiagram(swcComponents) {
  allLifelines = swcComponents.map(swc => ({ name: swc.name, color: swc.color }));
  allEvents = [];
  currentZoom = 1.0;
  currentSwcVisible = null;
  currentGroupsVisible = null;
  document.getElementById('zoom-label').textContent = '100%';
  renderAll();
}

// ---- Core render: redraws everything based on current filter ----

function renderAll() {
  headerSvg.innerHTML = '';
  bodySvg.innerHTML = '';

  // Determine which SWCs to show
  const swcFilter = currentSwcVisible;
  const groupFilter = currentGroupsVisible;

  const shownLifelines = swcFilter
    ? allLifelines.filter(ll => swcFilter.has(ll.name))
    : allLifelines;

  // Compute x positions for visible lifelines only
  visibleLifelines = shownLifelines.map((ll, i) => ({
    name: ll.name,
    color: ll.color,
    x: MARGIN_LEFT + i * (LIFELINE_WIDTH + LIFELINE_GAP) + LIFELINE_WIDTH / 2,
  }));

  totalWidth = MARGIN_LEFT + visibleLifelines.length * (LIFELINE_WIDTH + LIFELINE_GAP);
  if (totalWidth < 200) totalWidth = 200;

  // Draw headers
  const bg = createSVG('rect', { x: 0, y: 0, width: totalWidth, height: HEADER_HEIGHT, fill: '#1a1a2e' });
  headerSvg.appendChild(bg);

  visibleLifelines.forEach(ll => {
    const g = createSVG('g', { class: 'actor-header', 'data-swc': ll.name });
    g.appendChild(createSVG('rect', {
      x: ll.x - LIFELINE_WIDTH / 2 + 5, y: 5,
      width: LIFELINE_WIDTH - 10, height: 30, rx: 4,
      fill: ll.color, opacity: 0.9,
    }));
    const text = createSVG('text', {
      x: ll.x, y: 25, 'text-anchor': 'middle', fill: '#fff',
      'font-size': '11', 'font-weight': '600', 'font-family': "'Segoe UI', sans-serif",
    });
    text.textContent = ll.name.length > 16 ? ll.name.slice(0, 14) + '\u2026' : ll.name;
    g.appendChild(text);
    headerSvg.appendChild(g);
  });

  // Draw lifelines
  visibleLifelines.forEach(ll => {
    bodySvg.appendChild(createSVG('line', {
      x1: ll.x, y1: 0, x2: ll.x, y2: 99999,
      stroke: ll.color, 'stroke-width': 1.5, 'stroke-dasharray': '6,4', opacity: 0.4,
      class: 'lifeline', 'data-swc': ll.name,
    }));
  });

  // Draw messages (only those whose both endpoints are visible and group matches)
  messageCount = 0;
  for (const ev of allEvents) {
    const fromLL = visibleLifelines.find(l => l.name === ev.from_swc);
    const toLL = visibleLifelines.find(l => l.name === ev.to_swc);
    if (!fromLL || !toLL) continue;
    if (groupFilter && !groupFilter.has(ev.group || '')) continue;

    messageCount++;
    const y = messageCount * MSG_HEIGHT;
    drawMessage(ev, fromLL, toLL, y);
  }

  svgHeight = messageCount * MSG_HEIGHT + MSG_HEIGHT;
  if (svgHeight < 100) svgHeight = 100;
  applyZoom();
}

function drawMessage(ev, fromLL, toLL, y) {
  const g = createSVG('g', {
    class: 'seq-msg',
    'data-line-no': ev.log_line,
    'data-from-swc': ev.from_swc,
    'data-to-swc': ev.to_swc,
    'data-group': ev.group || '',
    cursor: 'pointer',
  });

  // Timestamp
  const tsText = createSVG('text', {
    x: 4, y: y + 4, fill: '#555', 'font-size': '9', 'font-family': "Consolas, monospace",
  });
  tsText.textContent = ev.timestamp;
  g.appendChild(tsText);

  // Arrow
  const x1 = fromLL.x;
  const x2 = toLL.x;
  const arrowDir = x2 > x1 ? 1 : -1;

  g.appendChild(createSVG('line', {
    x1, y1: y, x2: x2 - arrowDir * 7, y2: y,
    stroke: fromLL.color, 'stroke-width': 1.5,
  }));

  const tip = x2 - arrowDir * 7;
  g.appendChild(createSVG('polygon', {
    points: `${x2},${y} ${tip},${y - 4} ${tip},${y + 4}`,
    fill: fromLL.color,
  }));

  // Label
  const label = createSVG('text', {
    x: (x1 + x2) / 2, y: y - 8,
    'text-anchor': 'middle', fill: '#aaa', 'font-size': '10',
    'font-family': "'Segoe UI', sans-serif",
  });
  label.textContent = ev.event;
  g.appendChild(label);

  // Click
  g.addEventListener('click', () => {
    clearHighlights();
    highlightGroup(g);
    document.dispatchEvent(new CustomEvent('vl:select_seq', { detail: { lineNo: ev.log_line } }));
  });

  bodySvg.appendChild(g);
}

// ---- Filter: re-render with new visible set ----

export function applyFilter(swcVisible, groupsVisible) {
  if (!bodySvg) return;
  currentSwcVisible = swcVisible;
  currentGroupsVisible = groupsVisible;
  renderAll();
}

// ---- Highlight ----

export function highlightMessage(lineNo) {
  clearHighlights();
  const g = bodySvg.querySelector(`.seq-msg[data-line-no="${lineNo}"]`);
  if (g) {
    highlightGroup(g);
    const gBox = g.getBoundingClientRect();
    const containerBox = bodyContainer.getBoundingClientRect();
    if (gBox.top < containerBox.top || gBox.bottom > containerBox.bottom) {
      const yOffset = gBox.top - containerBox.top + bodyContainer.scrollTop - containerBox.height / 2;
      bodyContainer.scrollTo({ top: yOffset, behavior: 'smooth' });
    }
  }
}

function highlightGroup(g) {
  const existingBg = bodySvg.querySelector('.seq-highlight-bg');
  if (existingBg) existingBg.remove();

  const line = g.querySelector('line');
  const label = g.querySelectorAll('text')[1];
  if (line) {
    const y = parseFloat(line.getAttribute('y1'));
    const bg = createSVG('rect', {
      x: 0, y: y - 20, width: totalWidth, height: 40,
      fill: '#E67E22', opacity: 0.12, rx: 2, class: 'seq-highlight-bg',
    });
    // Insert after lifelines
    const firstMsg = bodySvg.querySelector('.seq-msg');
    if (firstMsg) bodySvg.insertBefore(bg, firstMsg);
    else bodySvg.appendChild(bg);

    line.setAttribute('stroke', '#E67E22');
    line.setAttribute('stroke-width', '2.5');
  }
  if (label) {
    label.setAttribute('fill', '#E67E22');
    label.setAttribute('font-weight', '700');
  }
  const ts = g.querySelectorAll('text')[0];
  if (ts) ts.setAttribute('fill', '#E67E22');
}

function clearHighlights() {
  const bg = bodySvg.querySelector('.seq-highlight-bg');
  if (bg) bg.remove();

  bodySvg.querySelectorAll('.seq-msg').forEach(g => {
    const line = g.querySelector('line');
    const label = g.querySelectorAll('text')[1];
    const ts = g.querySelectorAll('text')[0];
    if (line) {
      const fromSwc = g.dataset.fromSwc;
      const ll = visibleLifelines.find(l => l.name === fromSwc);
      if (ll) line.setAttribute('stroke', ll.color);
      line.setAttribute('stroke-width', '1.5');
    }
    if (label) { label.setAttribute('fill', '#aaa'); label.removeAttribute('font-weight'); }
    if (ts) ts.setAttribute('fill', '#555');
  });
}

function createSVG(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}
