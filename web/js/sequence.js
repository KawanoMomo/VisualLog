// VisualLog - SVG sequence diagram renderer
const SVG_NS = 'http://www.w3.org/2000/svg';
const LIFELINE_WIDTH = 130;
const LIFELINE_GAP = 20;
const HEADER_HEIGHT = 40;
const MSG_HEIGHT = 60;
const MARGIN_LEFT = 70;  // space for timestamps

let svgEl = null;
let lifelines = [];  // { name, color, x }
let messageCount = 0;
let svgHeight = HEADER_HEIGHT + 20;

export function initSequence() {
  const container = document.getElementById('sequence-content');
  svgEl = document.createElementNS(SVG_NS, 'svg');
  svgEl.setAttribute('width', '100%');
  svgEl.style.minHeight = '100%';
  container.appendChild(svgEl);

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

function resetDiagram(swcComponents) {
  svgEl.innerHTML = '';
  lifelines = [];
  messageCount = 0;
  svgHeight = HEADER_HEIGHT + 20;

  swcComponents.forEach((swc, i) => {
    const x = MARGIN_LEFT + i * (LIFELINE_WIDTH + LIFELINE_GAP) + LIFELINE_WIDTH / 2;
    lifelines.push({ name: swc.name, color: swc.color, x });
  });

  updateViewBox();
  drawHeaders();
  drawLifelines();
}

function drawHeaders() {
  lifelines.forEach(ll => {
    const rect = createSVG('rect', {
      x: ll.x - LIFELINE_WIDTH / 2 + 5, y: 5,
      width: LIFELINE_WIDTH - 10, height: 30, rx: 4,
      fill: ll.color, opacity: 0.9,
    });
    svgEl.appendChild(rect);

    const text = createSVG('text', {
      x: ll.x, y: 25,
      'text-anchor': 'middle', fill: '#fff',
      'font-size': '11', 'font-weight': '600',
      'font-family': "'Segoe UI', sans-serif",
    });
    text.textContent = ll.name.length > 16 ? ll.name.slice(0, 14) + '\u2026' : ll.name;
    svgEl.appendChild(text);
  });
}

function drawLifelines() {
  lifelines.forEach(ll => {
    const line = createSVG('line', {
      x1: ll.x, y1: HEADER_HEIGHT, x2: ll.x, y2: 99999,
      stroke: ll.color, 'stroke-width': 1.5,
      'stroke-dasharray': '6,4', opacity: 0.4,
      class: 'lifeline',
      'data-swc': ll.name,
    });
    svgEl.appendChild(line);
  });
}

function addMessage(ev) {
  const fromLL = lifelines.find(l => l.name === ev.from_swc);
  const toLL = lifelines.find(l => l.name === ev.to_swc);
  if (!fromLL || !toLL) return;

  messageCount++;
  const y = HEADER_HEIGHT + messageCount * MSG_HEIGHT;
  svgHeight = y + MSG_HEIGHT;
  updateViewBox();

  // Group for click handling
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
    g.querySelector('line').setAttribute('stroke-width', '2.5');
    label.setAttribute('fill', '#fff');
    label.setAttribute('font-weight', '600');
    document.dispatchEvent(new CustomEvent('vl:select_seq', { detail: { lineNo: ev.log_line } }));
  });

  svgEl.appendChild(g);

  // Auto-scroll
  const container = document.getElementById('sequence-content');
  container.scrollTop = container.scrollHeight;
}

export function applyFilter(swcVisible, groupsVisible) {
  if (!svgEl) return;
  svgEl.querySelectorAll('.seq-msg').forEach(g => {
    const from = g.dataset.fromSwc;
    const to = g.dataset.toSwc;
    const group = g.dataset.group;
    const visible = swcVisible.has(from) && swcVisible.has(to) && groupsVisible.has(group);
    g.style.display = visible ? '' : 'none';
  });
}

export function highlightMessage(lineNo) {
  clearHighlights();
  const g = svgEl.querySelector(`.seq-msg[data-line-no="${lineNo}"]`);
  if (g) {
    const line = g.querySelector('line');
    const text = g.querySelectorAll('text')[1];  // label, not timestamp
    if (line) line.setAttribute('stroke-width', '2.5');
    if (text) { text.setAttribute('fill', '#fff'); text.setAttribute('font-weight', '600'); }
    g.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function clearHighlights() {
  svgEl.querySelectorAll('.seq-msg line').forEach(l => l.setAttribute('stroke-width', '1.5'));
  svgEl.querySelectorAll('.seq-msg text').forEach(t => {
    if (t.getAttribute('font-size') === '10') {
      t.setAttribute('fill', '#aaa');
      t.removeAttribute('font-weight');
    }
  });
}

function updateViewBox() {
  const totalWidth = MARGIN_LEFT + lifelines.length * (LIFELINE_WIDTH + LIFELINE_GAP);
  svgEl.setAttribute('viewBox', `0 0 ${totalWidth} ${svgHeight}`);
  svgEl.style.height = svgHeight + 'px';
}

function createSVG(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
}
