// Rendered — toolbar popup: "Open recent" plus the recent-files list.
const $ = id => document.getElementById(id);
const dec = s => { try { return decodeURIComponent(s); } catch { return s; } };
const nameOf = u => dec(u.split(/[?#]/)[0]).split('/').pop() || u;
const ago = t => {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return `${Math.round(m / 1440)}d`;
};
const open = url => chrome.tabs.create({ url }, () => {
  if (chrome.runtime.lastError) {
    // Most common cause: file:// recents after "Allow access to file URLs" was revoked.
    const em = $('empty');
    em.textContent = url.startsWith('file:')
      ? 'Can’t open local files — enable “Allow access to file URLs” for Rendered in chrome://extensions.'
      : 'Could not open this file.';
    em.hidden = false;
  } else {
    window.close();
  }
});

chrome.storage.local.get(['mdlux', 'mdlux-recents'], r => {
  void chrome.runtime.lastError;
  // Match the viewer's theme so the popup feels like the same app.
  const s = Object.assign({}, MdLuxUI.DEFAULTS, (r && r.mdlux) || {});
  const t = MdLuxUI.THEMES.find(x => x[0] === s.theme);
  const [bg, fg, accent] = t && t[2] ? [t[2], t[3], t[4]]
    : [s.customColors.bg, s.customColors.fg, s.customColors.accent];
  const root = document.documentElement.style;
  root.setProperty('--bg', bg); root.setProperty('--fg', fg); root.setProperty('--accent', accent);

  const list = ((r && r['mdlux-recents']) || []).filter(e => e && e.url && e.t);
  if (!list.length) { $('empty').hidden = false; return; }

  const btn = $('open-recent');
  btn.hidden = false;
  btn.title = dec(list[0].url);
  btn.querySelector('.name').textContent = nameOf(list[0].url);
  btn.querySelector('.when').textContent = ago(list[0].t);
  btn.addEventListener('click', () => open(list[0].url));

  for (const e of list.slice(1, 16)) {
    const row = document.createElement('button');
    row.title = dec(e.url);
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = nameOf(e.url);
    const when = document.createElement('span');
    when.className = 'when';
    when.textContent = ago(e.t);
    row.append(name, when);
    row.addEventListener('click', () => open(e.url));
    $('list').appendChild(row);
  }
});
