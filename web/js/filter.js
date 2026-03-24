// VisualLog - Filter panel (SWC + event groups, search, group collapse, presets)
let swcComponents = [];
let groups = [];
let swcVisible = new Set();
let groupsVisible = new Set();
let presets = loadPresets();
let activePresetName = null;
let activeTab = 'swc';  // 'swc' | 'events'

export function initFilter() {
  document.addEventListener('vl:init', (e) => {
    swcComponents = e.detail.swc_components;
    groups = e.detail.groups;
    swcVisible = new Set(swcComponents.map(c => c.name));
    groupsVisible = new Set(groups);
    render();
  });
}

function render() {
  const panel = document.getElementById('filter-panel');
  panel.innerHTML = `
    <div class="filter-toolbar">
      <button class="icon-btn" title="Select All" onclick="VL_Filter.selectAll()">&#9745;</button>
      <button class="icon-btn" title="Select None" onclick="VL_Filter.selectNone()">&#9744;</button>
      <button class="icon-btn" title="Invert" onclick="VL_Filter.invert()">&#8644;</button>
      <span style="flex:1"></span>
      <button class="icon-btn highlight" title="Export" onclick="VL_Filter.exportFilter()">&#8593;</button>
      <button class="icon-btn highlight" title="Import" onclick="VL_Filter.importFilter()">&#8595;</button>
    </div>
    <div class="search-box">
      <input class="search-input" placeholder="Search..." oninput="VL_Filter.onSearch(this.value)" />
    </div>
    <div class="preset-bar">
      <span class="preset-label">Preset</span>
      ${Object.keys(presets).map(name =>
        `<button class="preset-chip ${name === activePresetName ? 'active' : ''}" onclick="VL_Filter.loadPreset('${name}')">${name}</button>`
      ).join('')}
      <button class="preset-chip add" onclick="VL_Filter.savePreset()">+ Save</button>
    </div>
    <div class="filter-tabs">
      <button class="filter-tab ${activeTab === 'swc' ? 'active' : ''}" onclick="VL_Filter.setTab('swc')">SWC (${swcVisible.size}/${swcComponents.length})</button>
      <button class="filter-tab ${activeTab === 'events' ? 'active' : ''}" onclick="VL_Filter.setTab('events')">Events (${groupsVisible.size}/${groups.length})</button>
    </div>
    <div class="filter-list">${activeTab === 'swc' ? renderSwcList('') : renderEventList()}</div>
    <div class="filter-status">${swcVisible.size} / ${swcComponents.length} SWCs shown</div>
  `;
}

function renderSwcList(searchTerm) {
  const grouped = {};
  swcComponents.forEach(c => {
    if (searchTerm && !c.name.toLowerCase().includes(searchTerm.toLowerCase())) return;
    if (!grouped[c.group]) grouped[c.group] = [];
    grouped[c.group].push(c);
  });

  return Object.entries(grouped).map(([group, components]) => `
    <div class="filter-group-header" onclick="this.nextElementSibling.classList.toggle('collapsed')">
      <span class="arrow">&#9660;</span> ${group}
      <span class="group-toggle" onclick="event.stopPropagation(); VL_Filter.toggleGroup('${group}')">all/none</span>
    </div>
    <div class="filter-group-items">
      ${components.map(c => `
        <div class="swc-item ${swcVisible.has(c.name) ? '' : 'dim'}" onclick="VL_Filter.toggleSwc('${c.name}')">
          <div class="cb ${swcVisible.has(c.name) ? 'on' : ''}"></div>
          <div class="dot" style="background:${c.color}"></div>
          ${c.name}
          <span class="count">${getSwcEventCount(c.name)}</span>
        </div>
      `).join('')}
    </div>
  `).join('');
}

function renderEventList() {
  return groups.map(g => `
    <div class="swc-item ${groupsVisible.has(g) ? '' : 'dim'}" onclick="VL_Filter.toggleGroup_ev('${g}')">
      <div class="cb ${groupsVisible.has(g) ? 'on' : ''}"></div>
      ${g}
    </div>
  `).join('');
}

function getSwcEventCount(swcName) {
  const events = window.VL.getState().seqEvents;
  return events.filter(e => e.from_swc === swcName || e.to_swc === swcName).length;
}

function emitFilterChange() {
  const state = window.VL.getState();
  state.filter.swcVisible = swcVisible;
  state.filter.groupsVisible = groupsVisible;
  document.dispatchEvent(new CustomEvent('vl:filter_change', {
    detail: { swcVisible: [...swcVisible], groupsVisible: [...groupsVisible] }
  }));
}

// Preset persistence
function loadPresets() {
  try { return JSON.parse(localStorage.getItem('vl_presets') || '{}'); }
  catch { return {}; }
}
function savePresetsToStorage() {
  localStorage.setItem('vl_presets', JSON.stringify(presets));
}

// Public API (accessible via onclick)
window.VL_Filter = {
  selectAll() { swcVisible = new Set(swcComponents.map(c => c.name)); render(); emitFilterChange(); },
  selectNone() { swcVisible.clear(); render(); emitFilterChange(); },
  invert() {
    const newSet = new Set();
    swcComponents.forEach(c => { if (!swcVisible.has(c.name)) newSet.add(c.name); });
    swcVisible = newSet; render(); emitFilterChange();
  },
  toggleSwc(name) {
    swcVisible.has(name) ? swcVisible.delete(name) : swcVisible.add(name);
    activePresetName = null; render(); emitFilterChange();
  },
  toggleGroup(group) {
    const members = swcComponents.filter(c => c.group === group);
    const allVisible = members.every(c => swcVisible.has(c.name));
    members.forEach(c => allVisible ? swcVisible.delete(c.name) : swcVisible.add(c.name));
    render(); emitFilterChange();
  },
  toggleGroup_ev(g) {
    groupsVisible.has(g) ? groupsVisible.delete(g) : groupsVisible.add(g);
    render(); emitFilterChange();
  },
  setTab(tab) { activeTab = tab; render(); },
  onSearch(val) {
    document.querySelector('.filter-list').innerHTML = activeTab === 'swc' ? renderSwcList(val) : renderEventList();
  },
  savePreset() {
    const name = prompt('Preset name:');
    if (!name) return;
    presets[name] = { swc: [...swcVisible], groups: [...groupsVisible] };
    savePresetsToStorage(); activePresetName = name; render();
  },
  loadPreset(name) {
    const p = presets[name];
    if (!p) return;
    swcVisible = new Set(p.swc); groupsVisible = new Set(p.groups);
    activePresetName = name; render(); emitFilterChange();
  },
  exportFilter() {
    const data = JSON.stringify({ swc: [...swcVisible], groups: [...groupsVisible], presets }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'visuallog-filter.json'; a.click();
  },
  importFilter() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json';
    input.onchange = async () => {
      const text = await input.files[0].text();
      const data = JSON.parse(text);
      if (data.swc) swcVisible = new Set(data.swc);
      if (data.groups) groupsVisible = new Set(data.groups);
      if (data.presets) { Object.assign(presets, data.presets); savePresetsToStorage(); }
      render(); emitFilterChange();
    };
    input.click();
  },
};
