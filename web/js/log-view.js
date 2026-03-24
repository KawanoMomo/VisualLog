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
    ${msg.matched ? '<span class="match-tag">●</span>' : ''}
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
