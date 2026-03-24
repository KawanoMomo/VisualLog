// VisualLog - Log panel renderer
const logContent = document.getElementById('log-content');

export function initLogView() {
  document.addEventListener('vl:log_line', (e) => {
    appendLogLine(e.detail);
  });

  document.addEventListener('vl:init', () => {
    logContent.innerHTML = '';
  });
}

function appendLogLine(msg) {
  const div = document.createElement('div');
  div.className = 'log-line' + (msg.matched ? ' linked' : '');
  div.dataset.lineNo = msg.line_no;

  div.innerHTML = `
    <span class="ln">${msg.line_no}</span>
    <span class="ts">${msg.timestamp ? '[' + msg.timestamp + ']' : ''}</span>
    <span class="msg">${escapeHtml(msg.text)}</span>
    ${msg.matched ? '<span class="match-tag">\u25cf</span>' : ''}
  `;

  div.addEventListener('click', () => {
    document.querySelectorAll('.log-line.selected').forEach(el => el.classList.remove('selected'));
    div.classList.add('selected');
    document.dispatchEvent(new CustomEvent('vl:select_log', { detail: { lineNo: msg.line_no } }));
  });

  logContent.appendChild(div);
  logContent.scrollTop = logContent.scrollHeight;
}

export function highlightLogLine(lineNo) {
  document.querySelectorAll('.log-line.selected').forEach(el => el.classList.remove('selected'));
  const target = logContent.querySelector(`[data-line-no="${lineNo}"]`);
  if (target) {
    target.classList.add('selected');
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

/**
 * Update log line highlighting based on current filter.
 * Only log lines whose associated events match the visible SWCs and groups
 * get the 'linked' highlight. Others lose it.
 */
export function applyLogFilter(swcVisible, groupsVisible) {
  const lineToEvents = window.VL.getState().lineToEvents;

  logContent.querySelectorAll('.log-line').forEach(el => {
    const lineNo = parseInt(el.dataset.lineNo, 10);
    const events = lineToEvents[lineNo];

    if (!events || events.length === 0) {
      // Not a matched line — no change needed
      return;
    }

    // Check if any event for this line matches the current filter
    const hasVisibleEvent = events.some(ev =>
      swcVisible.has(ev.from_swc) && swcVisible.has(ev.to_swc) && groupsVisible.has(ev.group)
    );

    if (hasVisibleEvent) {
      el.classList.add('linked');
      const tag = el.querySelector('.match-tag');
      if (!tag) {
        const span = document.createElement('span');
        span.className = 'match-tag';
        span.textContent = '\u25cf';
        el.appendChild(span);
      }
    } else {
      el.classList.remove('linked');
      const tag = el.querySelector('.match-tag');
      if (tag) tag.remove();
    }
  });
}

export function setMatchedFilter(matchedOnly) {
  document.querySelectorAll('.log-line').forEach(el => {
    if (matchedOnly && !el.classList.contains('linked')) {
      el.style.display = 'none';
    } else {
      el.style.display = '';
    }
  });
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
