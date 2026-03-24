// VisualLog - SVG sequence diagram renderer
const SVG_NS = 'http://www.w3.org/2000/svg';
const LIFELINE_WIDTH = 130;
const LIFELINE_GAP = 20;
const HEADER_HEIGHT = 40;
const MSG_HEIGHT = 60;
const MARGIN_LEFT = 70;  // space for timestamps

let headerSvg = null;  // Fixed header SVG (actor names)
let bodySvg = null;     // Scrollable body SVG (messages)
let bodyContainer = null;
let lifelines = [];     // { name, color, x }
let messageCount = 0;
let svgHeight = 20;
let totalWidth = 0;
let currentZoom = 1.0;

export function initSequence() {
  const container = document.getElementById('sequence-content');
  container.innerHTML = '';

  // Fixed header for actor names
  const headerWrapper = document.createElement('div');
  headerWrapper.className = 'seq-header-wrapper';
  headerSvg = document.createElementNS(SVG_NS, 'svg');
  headerSvg.setAttribute('width', '100%');
  headerSvg.setAttribute('height', String(HEADER_HEIGHT));
  headerWrapper.appendChild(headerSvg);
  container.appendChild(headerWrapper);

  // Scrollable body for messages
  bodyContainer = document.createElement('div');
  bodyContainer.className = 'seq-body-wrapper';
  bodySvg = document.createElementNS(SVG_NS, 'svg');
  bodySvg.setAttribute('width', '100%');
  bodyContainer.appendChild(bodySvg);
  container.appendChild(bodyContainer);

  // Sync horizontal scroll between header and body
  bodyContainer.addEventListener('scroll', () => {
    headerWrapper.scrollLeft = bodyContainer.scrollLeft;
  });

  // Zoom controls
  const zoomBar = document.createElement('div');
  zoomBar.className = 'seq-zoom-bar';
  zoomBar.innerHTML = `
    <button class="zoom-btn" id="zoom-out">−</button>
    <span class="zoom-label" id="zoom-label">100%</span>
    <button class="zoom-btn" id="zoom-in">+</button>
    <button class="zoom-btn" id="zoom-reset">Reset</button>
  `;
  container.appendChild(zoomBar);

  document.getElementById('zoom-in').addEventListener('click', () => setZoom(currentZoom + 0.25));
  document.getElementById('zoom-out').addEventListener('click', () => setZoom(currentZoom - 0.25));
  document.getElementById('zoom-reset').addEventListener('click', () => setZoom(1.0));

  // Mouse wheel zoom (Ctrl + scroll)
  container.addEventListener('wheel', (e) => {
    if (e.ctrlKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom(currentZoom + delta);
    }
  }, { passive: false });

  document.addEventListener('vl:init', (e) => {
    resetDiagram(e.detail.swc_components);
  });

  document.addEventListener('vl:seq_event', (e) => {
    addMessage(e.detail);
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
  const scaledHeaderHeight = HEADER_HEIGHT * currentZoom;
  const scaledBodyHeight = svgHeight * currentZoom;

  headerSvg.style.width = scaledWidth + 'px';
  headerSvg.style.height = scaledHeaderHeight + 'px';
  headerSvg.setAttribute('viewBox', `0 0 ${totalWidth} ${HEADER_HEIGHT}`);

  bodySvg.style.width = scaledWidth + 'px';
  bodySvg.style.height = scaledBodyHeight + 'px';
  bodySvg.setAttribute('viewBox', `0 0 ${totalWidth} ${svgHeight}`);
}

function resetDiagram(swcComponents) {
  headerSvg.innerHTML = '';
  bodySvg.innerHTML = '';
  lifelines = [];
  messageCount = 0;
  svgHeight = 20;
  currentZoom = 1.0;
  document.getElementById('zoom-label').textContent = '100%';

  swcComponents.forEach((swc, i) => {
    const x = MARGIN_LEFT + i * (LIFELINE_WIDTH + LIFELINE_GAP) + LIFELINE_WIDTH / 2;
    lifelines.push({ name: swc.name, color: swc.color, x });
  });

  totalWidth = MARGIN_LEFT + lifelines.length * (LIFELINE_WIDTH + LIFELINE_GAP);
  drawHeaders();
  drawLifelines();
  applyZoom();
}

function drawHeaders() {
  // Background
  const bg = createSVG('rect', {
    x: 0, y: 0, width: totalWidth, height: HEADER_HEIGHT,
    fill: '#1a1a2e',
  });
  headerSvg.appendChild(bg);

  lifelines.forEach(ll => {
    // Wrap each actor in a group for filter visibility
    const g = createSVG('g', {
      class: 'actor-header',
      'data-swc': ll.name,
    });

    const rect = createSVG('rect', {
      x: ll.x - LIFELINE_WIDTH / 2 + 5, y: 5,
      width: LIFELINE_WIDTH - 10, height: 30, rx: 4,
      fill: ll.color, opacity: 0.9,
    });
    g.appendChild(rect);

    const text = createSVG('text', {
      x: ll.x, y: 25,
      'text-anchor': 'middle', fill: '#fff',
      'font-size': '11', 'font-weight': '600',
      'font-family': "'Segoe UI', sans-serif",
    });
    text.textContent = ll.name.length > 16 ? ll.name.slice(0, 14) + '\u2026' : ll.name;
    g.appendChild(text);

    headerSvg.appendChild(g);
  });
}

function drawLifelines() {
  lifelines.forEach(ll => {
    const line = createSVG('line', {
      x1: ll.x, y1: 0, x2: ll.x, y2: 99999,
      stroke: ll.color, 'stroke-width': 1.5,
      'stroke-dasharray': '6,4', opacity: 0.4,
      class: 'lifeline',
      'data-swc': ll.name,
    });
    bodySvg.appendChild(line);
  });
}

function addMessage(ev) {
  const fromLL = lifelines.find(l => l.name === ev.from_swc);
  const toLL = lifelines.find(l => l.name === ev.to_swc);
  if (!fromLL || !toLL) return;

  messageCount++;
  const y = messageCount * MSG_HEIGHT;
  svgHeight = y + MSG_HEIGHT;
  applyZoom();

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
    x: 4, y: y + 4,
    fill: '#555', 'font-size': '9',
    'font-family': "Consolas, monospace",
  });
  tsText.textContent = ev.timestamp;
  g.appendChild(tsText);

  // Arrow line
  const x1 = fromLL.x;
  const x2 = toLL.x;
  const arrowDir = x2 > x1 ? 1 : -1;

  const line = createSVG('line', {
    x1, y1: y, x2: x2 - arrowDir * 7, y2: y,
    stroke: fromLL.color, 'stroke-width': 1.5,
  });
  g.appendChild(line);

  // Arrowhead
  const tip = x2 - arrowDir * 7;
  const poly = createSVG('polygon', {
    points: `${x2},${y} ${tip},${y - 4} ${tip},${y + 4}`,
    fill: fromLL.color,
  });
  g.appendChild(poly);

  // Label
  const labelX = (x1 + x2) / 2;
  const label = createSVG('text', {
    x: labelX, y: y - 8,
    'text-anchor': 'middle', fill: '#aaa', 'font-size': '10',
    'font-family': "'Segoe UI', sans-serif",
  });
  label.textContent = ev.event;
  g.appendChild(label);

  // Click handler
  g.addEventListener('click', () => {
    clearHighlights();
    highlightGroup(g);
    document.dispatchEvent(new CustomEvent('vl:select_seq', { detail: { lineNo: ev.log_line } }));
  });

  bodySvg.appendChild(g);

  // Auto-scroll to bottom
  bodyContainer.scrollTop = bodyContainer.scrollHeight;
}

export function applyFilter(swcVisible, groupsVisible) {
  if (!bodySvg) return;

  // Show/hide messages
  bodySvg.querySelectorAll('.seq-msg').forEach(g => {
    const from = g.dataset.fromSwc;
    const to = g.dataset.toSwc;
    const group = g.dataset.group;
    const visible = swcVisible.has(from) && swcVisible.has(to) && groupsVisible.has(group);
    g.style.display = visible ? '' : 'none';
  });

  // Show/hide actor headers
  headerSvg.querySelectorAll('.actor-header').forEach(g => {
    const swc = g.dataset.swc;
    const visible = swcVisible.has(swc);
    g.style.opacity = visible ? '1' : '0.15';
  });

  // Show/hide lifelines
  bodySvg.querySelectorAll('.lifeline').forEach(line => {
    const swc = line.dataset.swc;
    const visible = swcVisible.has(swc);
    line.style.opacity = visible ? '0.4' : '0.05';
  });
}

export function highlightMessage(lineNo) {
  clearHighlights();
  const g = bodySvg.querySelector(`.seq-msg[data-line-no="${lineNo}"]`);
  if (g) {
    highlightGroup(g);
    // Scroll the message into view within the body container
    const gBox = g.getBoundingClientRect();
    const containerBox = bodyContainer.getBoundingClientRect();
    if (gBox.top < containerBox.top || gBox.bottom > containerBox.bottom) {
      const yOffset = gBox.top - containerBox.top + bodyContainer.scrollTop - containerBox.height / 2;
      bodyContainer.scrollTo({ top: yOffset, behavior: 'smooth' });
    }
  }
}

function highlightGroup(g) {
  // Add orange highlight background behind the message
  const existingBg = bodySvg.querySelector('.seq-highlight-bg');
  if (existingBg) existingBg.remove();

  const line = g.querySelector('line');
  const label = g.querySelectorAll('text')[1]; // label, not timestamp
  if (line) {
    const y = parseFloat(line.getAttribute('y1'));
    const bg = createSVG('rect', {
      x: 0, y: y - 20, width: totalWidth, height: 40,
      fill: '#E67E22', opacity: 0.12, rx: 2,
      class: 'seq-highlight-bg',
    });
    bodySvg.insertBefore(bg, bodySvg.firstChild.nextSibling); // after lifelines background

    line.setAttribute('stroke', '#E67E22');
    line.setAttribute('stroke-width', '2.5');
  }
  if (label) {
    label.setAttribute('fill', '#E67E22');
    label.setAttribute('font-weight', '700');
  }
  // Orange dot indicator
  const ts = g.querySelectorAll('text')[0];
  if (ts) ts.setAttribute('fill', '#E67E22');
}

function clearHighlights() {
  // Remove highlight background
  const bg = bodySvg.querySelector('.seq-highlight-bg');
  if (bg) bg.remove();

  bodySvg.querySelectorAll('.seq-msg').forEach(g => {
    const line = g.querySelector('line');
    const label = g.querySelectorAll('text')[1];
    const ts = g.querySelectorAll('text')[0];
    if (line) {
      // Restore original color from parent lifeline
      const fromSwc = g.dataset.fromSwc;
      const ll = lifelines.find(l => l.name === fromSwc);
      if (ll) line.setAttribute('stroke', ll.color);
      line.setAttribute('stroke-width', '1.5');
    }
    if (label) {
      label.setAttribute('fill', '#aaa');
      label.removeAttribute('font-weight');
    }
    if (ts) ts.setAttribute('fill', '#555');
  });
}

function createSVG(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}
