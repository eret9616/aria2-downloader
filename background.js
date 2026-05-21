const SKIP_SCHEMES = ['blob:', 'data:', 'file:', 'chrome:', 'chrome-extension:'];

chrome.downloads.onCreated.addListener(async (item) => {
  try {
    if (!item || !item.url) return;
    if (SKIP_SCHEMES.some((s) => item.url.startsWith(s))) return;

    const { enabled } = await chrome.storage.local.get({ enabled: true });
    if (!enabled) return;

    const cmd = await buildAria2Command(item);
    const record = {
      id: item.id,
      url: item.url,
      filename: extractFilename(item),
      referrer: item.referrer || '',
      mime: item.mime || '',
      cmd,
      ts: Date.now(),
    };

    await chrome.storage.session.set({ latest: record });
    const history = (await chrome.storage.session.get({ history: [] })).history;
    history.unshift(record);
    await chrome.storage.session.set({ history: history.slice(0, 30) });

    await showPrompt(record);
  } catch (err) {
    console.error('[aria2-downloader] onCreated handler failed', err);
  }
});

async function buildAria2Command(item) {
  const url = item.url;
  const filename = extractFilename(item);
  const referrer = item.referrer || '';
  const ua = navigator.userAgent;
  const cookieHeader = await getCookieHeader(url);

  const parts = ['aria2c'];
  parts.push('-x', '16');
  parts.push('-s', '16');
  parts.push('-k', '1M');
  parts.push('--continue=true');
  if (filename) {
    parts.push('-o', shellQuote(filename));
  }
  if (referrer) {
    parts.push('--referer=' + shellQuote(referrer));
  }
  parts.push('--user-agent=' + shellQuote(ua));
  if (cookieHeader) {
    parts.push('--header=' + shellQuote('Cookie: ' + cookieHeader));
  }
  parts.push(shellQuote(url));
  return parts.join(' ');
}

async function getCookieHeader(url) {
  try {
    const cookies = await chrome.cookies.getAll({ url });
    if (!cookies || cookies.length === 0) return '';
    return cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  } catch (_) {
    return '';
  }
}

function extractFilename(item) {
  if (item.filename) {
    const parts = item.filename.split(/[\\/]/);
    return parts[parts.length - 1];
  }
  try {
    const u = new URL(item.url);
    const last = u.pathname.split('/').filter(Boolean).pop();
    return last ? decodeURIComponent(last) : '';
  } catch (_) {
    return '';
  }
}

function shellQuote(s) {
  if (s === '' || s == null) return "''";
  if (/^[A-Za-z0-9_\-./:=]+$/.test(s)) return s;
  return "'" + String(s).replace(/'/g, `'\\''`) + "'";
}

async function showPrompt(record) {
  // service worker 无法弹 popup，用独立窗口承载 popup.html，并自动复制命令
  const url = chrome.runtime.getURL('popup.html') + '?id=' + encodeURIComponent(record.id);
  await chrome.windows.create({
    url,
    type: 'popup',
    width: 720,
    height: 360,
    focused: true,
  });
}
