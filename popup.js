(async function () {
  await setupToggle();

  const { latest, history = [] } = await chrome.storage.session.get({ latest: null, history: [] });

  if (!latest) {
    return; // 保留初始 "尚未拦截到下载"
  }

  render(latest, history);

  // 自动复制最新命令
  await copy(latest.cmd, '已复制到剪贴板');
})();

async function setupToggle() {
  const input = document.getElementById('toggle-enabled');
  const label = document.getElementById('toggle-label');
  if (!input || !label) return;

  const { enabled } = await chrome.storage.local.get({ enabled: true });
  input.checked = enabled;
  applyEnabledUi(enabled);

  input.addEventListener('change', async () => {
    const next = input.checked;
    await chrome.storage.local.set({ enabled: next });
    applyEnabledUi(next);
  });
}

function applyEnabledUi(enabled) {
  const label = document.getElementById('toggle-label');
  if (label) label.textContent = enabled ? '拦截已开启' : '拦截已关闭';

  const empty = document.querySelector('#root .empty');
  if (empty) {
    empty.textContent = enabled
      ? '尚未拦截到下载。'
      : '已关闭：下载将完全按 Chrome 默认行为处理。';
  }
}

function render(latest, history) {
  const root = document.getElementById('root');
  root.innerHTML = '';

  const h1 = el('h1', {}, '检测到下载，aria2 命令如下（Chrome 下载未中断）');
  const fn = el('div', { class: 'filename' }, latest.filename || '(未知文件名)');
  const url = el('div', { class: 'url' }, latest.url);
  const ta = el('textarea', { id: 'cmd', spellcheck: 'false' });
  ta.value = latest.cmd;

  const copyBtn = el('button', { class: 'primary' }, '复制命令');
  const stopBtn = el('button', {}, '停掉 Chrome 下载');
  const reBtn = el('button', {}, '重置');
  const clearBtn = el('button', {}, '清空历史');
  const status = el('span', { class: 'status', id: 'status' }, '');

  copyBtn.onclick = async () => copy(document.getElementById('cmd').value, '已复制');
  stopBtn.onclick = async () => {
    try {
      await chrome.downloads.cancel(latest.id);
      await chrome.downloads.erase({ id: latest.id });
      setStatus('已停止 Chrome 下载');
      stopBtn.disabled = true;
    } catch (err) {
      setStatus('停止失败：' + err.message);
    }
  };
  reBtn.onclick = async () => {
    const { latest: fresh } = await chrome.storage.session.get({ latest: null });
    if (fresh) document.getElementById('cmd').value = fresh.cmd;
  };
  clearBtn.onclick = async () => {
    await chrome.storage.session.set({ history: [] });
    renderHistory([]);
  };

  const row = el('div', { class: 'row' });
  row.append(copyBtn, stopBtn, reBtn, clearBtn, status);

  root.append(h1, fn, url, ta, row);

  if (history.length > 1) {
    const details = el('details');
    const summary = el('summary', {}, `历史 (${history.length - 1})`);
    details.append(summary);
    const list = el('div', { id: 'history-list' });
    details.append(list);
    root.append(details);
    renderHistory(history.slice(1));
  }
}

function renderHistory(items) {
  const list = document.getElementById('history-list');
  if (!list) return;
  list.innerHTML = '';
  for (const item of items) {
    const wrap = el('div', { class: 'history-item' });
    const name = el('div', { class: 'h-name' }, item.filename || item.url);
    const btn = el('button', {}, '复制该命令');
    btn.onclick = () => copy(item.cmd, '已复制');
    wrap.append(name, btn);
    list.append(wrap);
  }
}

async function copy(text, hint) {
  try {
    await navigator.clipboard.writeText(text);
    setStatus(hint);
  } catch (err) {
    // 退路：用临时 textarea + execCommand
    try {
      const t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
      setStatus(hint);
    } catch (_) {
      setStatus('复制失败,请手动选择');
    }
  }
}

function setStatus(msg) {
  const s = document.getElementById('status');
  if (!s) return;
  s.textContent = msg;
  setTimeout(() => { if (s.textContent === msg) s.textContent = ''; }, 2000);
}

function el(tag, attrs = {}, text) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) e.setAttribute(k, v);
  }
  if (text != null) e.textContent = text;
  return e;
}
