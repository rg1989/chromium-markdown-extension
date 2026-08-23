// Markdown Lux — options page logic.
const DEFAULTS = {
  theme: 'github-dark',
  fontSize: 16,
  maxWidth: 860,
  lineWrap: false,
  enableMermaid: true,
  enableMath: true,
  breaks: true
};

const THEMES = [
  ['github-dark', 'GitHub Dark'],
  ['github-light', 'GitHub Light'],
  ['nord', 'Nord'],
  ['dracula', 'Dracula'],
  ['rose-pine', 'Rosé Pine'],
  ['solarized-light', 'Solarized Light'],
  ['catppuccin-latte', 'Catppuccin Latte']
];

const $ = id => document.getElementById(id);

function fill(sel, pairs, value) {
  sel.innerHTML = pairs.map(([v, l]) => `<option value="${v}"${v === value ? ' selected' : ''}>${l}</option>`).join('');
}

async function load() {
  const stored = await chrome.storage.local.get('mdlux');
  const s = { ...DEFAULTS, ...(stored.mdlux || {}) };
  fill($('theme'), THEMES, s.theme);
  $('fs').value = s.fontSize; $('fs-out').textContent = s.fontSize + 'px';
  $('w').value = s.maxWidth; $('w-out').textContent = s.maxWidth + 'px';
  $('wrap').checked = s.lineWrap;
  $('mermaid').checked = s.enableMermaid;
  $('math').checked = s.enableMath;
  $('breaks').checked = s.breaks;
}

function read() {
  return {
    theme: $('theme').value,
    fontSize: +$('fs').value,
    maxWidth: +$('w').value,
    lineWrap: $('wrap').checked,
    enableMermaid: $('mermaid').checked,
    enableMath: $('math').checked,
    breaks: $('breaks').checked
  };
}

function save() { chrome.storage.local.set({ mdlux: read() }); }

document.querySelectorAll('input, select').forEach(el => el.addEventListener('change', save));
$('fs').addEventListener('input', () => { $('fs-out').textContent = $('fs').value + 'px'; save(); });
$('w').addEventListener('input', () => { $('w-out').textContent = $('w').value + 'px'; save(); });
$('reset').addEventListener('click', async () => {
  await chrome.storage.local.set({ mdlux: DEFAULTS });
  load();
});

load();
