// Rendered — options page logic. Shares themes/fonts/icons + the preview
// dropdown component with the viewer via ../common/uiconfig.js.
const UI = globalThis.MdLuxUI;
const $ = id => document.getElementById(id);

let s = structuredClone(UI.DEFAULTS);

function save() { chrome.storage.local.set({ mdlux: s }); }

function renderDropdowns() {
  $('theme-dd').innerHTML = UI.ddHtml('theme', UI.THEMES.map(UI.themeItem), s.theme, 'mdlux-dd-themes');
  $('font-dd').innerHTML = UI.ddHtml('font', UI.FONTS.map(UI.fontItem), s.fontFamily);
  $('icons-dd').innerHTML = UI.ddHtml('icons', UI.ICONSETS.map(UI.iconItem), s.iconSet);
  $('custom-colors').hidden = s.theme !== 'custom';
  document.querySelectorAll('#custom-colors input[type="color"]').forEach(inp => {
    inp.value = s.customColors[inp.dataset.ck];
  });
}

function renderControls() {
  $('fs').value = s.fontSize; $('fs-out').textContent = s.fontSize + 'px';
  $('w').value = s.maxWidth; $('w-out').textContent = s.maxWidth + 'px';
  $('linenos').checked = s.lineNumbers;
  $('wrap').checked = s.lineWrap;
  $('mermaid').checked = s.enableMermaid;
  $('math').checked = s.enableMath;
  $('breaks').checked = s.breaks;
  $('remote').checked = s.remoteFiles !== false;
}

UI.wireDropdowns(document.body, (key, value) => {
  if (key === 'theme') s.theme = value;
  else if (key === 'font') s.fontFamily = value;
  else if (key === 'icons') s.iconSet = value;
  save();
  renderDropdowns();
});

document.querySelectorAll('#custom-colors input[type="color"]').forEach(inp => {
  inp.addEventListener('change', e => { s.customColors[e.target.dataset.ck] = e.target.value; save(); });
});

$('fs').addEventListener('input', () => { s.fontSize = +$('fs').value; $('fs-out').textContent = s.fontSize + 'px'; save(); });
$('w').addEventListener('input', () => { s.maxWidth = +$('w').value; $('w-out').textContent = s.maxWidth + 'px'; save(); });
$('linenos').addEventListener('change', () => { s.lineNumbers = $('linenos').checked; save(); });
$('wrap').addEventListener('change', () => { s.lineWrap = $('wrap').checked; save(); });
$('mermaid').addEventListener('change', () => { s.enableMermaid = $('mermaid').checked; save(); });
$('math').addEventListener('change', () => { s.enableMath = $('math').checked; save(); });
$('breaks').addEventListener('change', () => { s.breaks = $('breaks').checked; save(); });
$('remote').addEventListener('change', () => { s.remoteFiles = $('remote').checked; save(); });

$('reset').addEventListener('click', () => {
  s = structuredClone(UI.DEFAULTS);
  save();
  renderDropdowns();
  renderControls();
});

chrome.storage.local.get('mdlux').then(stored => {
  const st = stored.mdlux || {};
  if (st.theme === 'github-dark' && st.iconSet === undefined) delete st.theme; // pre-1.1 default
  Object.assign(s, st);
  renderDropdowns();
  renderControls();
});
