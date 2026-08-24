// Rendered — source-control panel. Lazy-injected (with isomorphic-git) only
// when the user opens the git rail button; never loaded on ordinary pages.
//
// How it works: the extension cannot run the git binary, so isomorphic-git
// (pure JS) operates directly on .git via the File System Access API. The
// user connects the repo folder once through the native directory picker —
// a per-folder readwrite grant — and every git read/write stays inside that
// grant, locally. No network, no shell.

(() => {
  'use strict';
  if (globalThis.MdLuxGit) return;

  const igit = globalThis.git; // isomorphic-git UMD global
  const DIR = '/';

  // ------------------------------------------------- handle persistence ---
  // FSA directory handles are structured-cloneable into IndexedDB and come
  // back on the next visit (permission is re-asked by Chrome, not by us).

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('mdlux-git', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('handles');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function loadHandle(key) {
    try {
      const db = await idb();
      return await new Promise(res => {
        const q = db.transaction('handles').objectStore('handles').get(key);
        q.onsuccess = () => res(q.result || null);
        q.onerror = () => res(null);
      });
    } catch { return null; }
  }
  async function saveHandle(key, handle) {
    try {
      const db = await idb();
      await new Promise(res => {
        const q = db.transaction('handles', 'readwrite').objectStore('handles').put(handle, key);
        q.onsuccess = res;
        q.onerror = res;
      });
    } catch { /* non-cloneable handle (tests) — session-only */ }
  }

  // ------------------------------- FSA -> node-fs adapter for isomorphic-git
  // isomorphic-git accepts any object with a node-style `promises` API. Paths
  // arrive rooted at '/', which maps to the picked directory handle.

  const fsErr = (code, path) => Object.assign(new Error(`${code}: ${path}`), { code });

  function fsaFS(root) {
    const dcache = new Map(); // '/a/b' -> DirectoryHandle (cleared per refresh)
    // isomorphic-git mixes '/'-rooted and '.'-relative paths — normalize both.
    const segs = p => {
      const out = [];
      for (const s of String(p).split('/')) {
        if (!s || s === '.') continue;
        if (s === '..') out.pop();
        else out.push(s);
      }
      return out;
    };
    const split = p => { const a = segs(p); return [a.slice(0, -1), a[a.length - 1]]; };

    async function walk(parts, create, orig) {
      let cur = root, path = '';
      for (const s of parts) {
        path += '/' + s;
        let h = dcache.get(path);
        if (!h) {
          try { h = await cur.getDirectoryHandle(s, { create: !!create }); }
          catch { throw fsErr('ENOENT', orig); }
          dcache.set(path, h);
        }
        cur = h;
      }
      return cur;
    }

    const statFile = f => ({
      type: 'file', mode: 0o100644, size: f.size, ino: 0, dev: 0, uid: 0, gid: 0,
      mtimeMs: f.lastModified, ctimeMs: f.lastModified,
      isFile: () => true, isDirectory: () => false, isSymbolicLink: () => false
    });
    const statDir = () => ({
      type: 'dir', mode: 0o40000, size: 0, ino: 0, dev: 0, uid: 0, gid: 0, mtimeMs: 0, ctimeMs: 0,
      isFile: () => false, isDirectory: () => true, isSymbolicLink: () => false
    });

    const promises = {
      async readFile(p, opts) {
        const [d, n] = split(p);
        let fh;
        try { fh = await (await walk(d, false, p)).getFileHandle(n); }
        catch { throw fsErr('ENOENT', p); }
        const f = await fh.getFile();
        const enc = typeof opts === 'string' ? opts : opts && opts.encoding;
        return enc === 'utf8' ? f.text() : new Uint8Array(await f.arrayBuffer());
      },
      async writeFile(p, data) {
        const [d, n] = split(p);
        const fh = await (await walk(d, true, p)).getFileHandle(n, { create: true });
        const w = await fh.createWritable();
        await w.write(data);
        await w.close();
      },
      async unlink(p) {
        const [d, n] = split(p);
        try { await (await walk(d, false, p)).removeEntry(n); }
        catch { throw fsErr('ENOENT', p); }
      },
      async readdir(p) {
        const dir = await walk(segs(p), false, p);
        const names = [];
        for await (const k of dir.keys()) names.push(k);
        return names;
      },
      async mkdir(p) { await walk(segs(p), true, p); },
      async rmdir(p) {
        const [d, n] = split(p);
        try { await (await walk(d, false, p)).removeEntry(n); }
        catch { throw fsErr('ENOENT', p); }
        dcache.delete('/' + segs(p).join('/'));
      },
      async stat(p) {
        const parts = segs(p);
        if (!parts.length) return statDir();
        const [d, n] = split(p);
        let parent;
        try { parent = await walk(d, false, p); } catch { throw fsErr('ENOENT', p); }
        try { return statFile(await (await parent.getFileHandle(n)).getFile()); }
        catch { /* not a file */ }
        try { await parent.getDirectoryHandle(n); return statDir(); }
        catch { throw fsErr('ENOENT', p); }
      },
      async lstat(p) { return promises.stat(p); },
      // FSA has no symlinks; isomorphic-git treats ENOSYS as "not supported".
      async readlink(p) { throw fsErr('ENOSYS', p); },
      async symlink(t, p) { throw fsErr('ENOSYS', p); }
    };
    return { promises, _dropCache: () => dcache.clear() };
  }

  // ----------------------------------------------------------------- panel

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  let ctx = null;     // { panel, root, head } from viewer.js
  let handle = null;  // FSA directory handle for the repo root
  let fs = null;      // adapter over `handle`
  let busy = false;

  const parseBranch = head =>
    (head || '').startsWith('ref:') ? head.replace(/^ref:\s*refs\/heads\//, '').trim()
      : (head || '').slice(0, 7) || '?';

  function ago(tsSeconds) {
    const s = Math.max(1, Math.round(Date.now() / 1000 - tsSeconds));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    return `${Math.round(s / 86400)}d ago`;
  }

  function shellHtml(bodyHtml, branch) {
    return `
      <div class="mdlux-exp-head">
        <span class="mdlux-exp-path">Source control</span>
        <span class="mdlux-git-branch" title="Current branch">${esc(branch)}</span>
        <button type="button" class="mdlux-iconbtn mdlux-git-refresh" title="Refresh" aria-label="Refresh">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 5v6h-6"/></svg>
        </button>
      </div>
      <div class="mdlux-git-body">${bodyHtml}</div>`;
  }

  function render(bodyHtml) {
    ctx.panel.innerHTML = shellHtml(bodyHtml, parseBranch(ctx.head));
  }

  function renderConnect(reconnect, error) {
    render(`
      <div class="mdlux-git-connect">
        <p>${reconnect
          ? 'Grant access to the repository folder again to resume.'
          : 'Connect the repository folder once to see and manage changes. Access stays limited to that folder.'}</p>
        ${error ? `<p class="mdlux-git-error">${esc(error)}</p>` : ''}
        <button type="button" class="mdlux-btn mdlux-btn-outline mdlux-git-connectbtn">
          ${reconnect ? 'Reconnect folder' : 'Connect repository folder…'}
        </button>
      </div>`);
  }

  // statusMatrix row -> is there a staged / an unstaged difference?
  // STAGE: 0 absent, 1 same as HEAD, 2 same as WORKDIR, 3 differs from both.
  const stagedDiff = ([, head, , stage]) => head === 1 ? stage !== 1 : stage !== 0;
  const unstagedDiff = ([, , wd, stage]) =>
    !((stage === 2) || (stage === 1 && wd === 1) || (stage === 0 && wd === 0));

  const stagedLabel = ([, head, , stage]) => head === 0 ? 'A' : stage === 0 ? 'D' : 'M';
  const unstagedLabel = ([, head, wd, stage]) =>
    head === 0 && stage === 0 ? 'U' : wd === 0 ? 'D' : 'M';

  function rowHtml(file, label, action) {
    return `<div class="mdlux-git-row" title="${esc(file)}">
      <span class="mdlux-git-badge is-${label.toLowerCase()}">${label}</span>
      <span class="mdlux-git-name">${esc(file)}</span>
      <button type="button" class="mdlux-git-act" data-act="${action}" data-file="${esc(file)}"
        title="${action === 'stage' ? 'Stage' : 'Unstage'}" aria-label="${action === 'stage' ? 'Stage' : 'Unstage'} ${esc(file)}">${action === 'stage' ? '+' : '−'}</button>
    </div>`;
  }

  async function refresh() {
    if (!fs) return;
    fs._dropCache();
    render(`<div class="mdlux-exp-empty">Scanning repository…</div>`);
    try {
      const [branch, matrix, log] = await Promise.all([
        igit.currentBranch({ fs, dir: DIR, fullname: false }).catch(() => null),
        igit.statusMatrix({ fs, dir: DIR }),
        igit.log({ fs, dir: DIR, depth: 12 }).catch(() => [])
      ]);
      if (branch) ctx.head = `ref: refs/heads/${branch}`;

      const staged = matrix.filter(stagedDiff);
      const changes = matrix.filter(unstagedDiff);

      const stagedRows = staged.map(r => rowHtml(r[0], stagedLabel(r), 'unstage')).join('');
      const changeRows = changes.map(r => rowHtml(r[0], unstagedLabel(r), 'stage')).join('');
      const logRows = log.map(c => `
        <div class="mdlux-git-commit" title="${esc(c.oid)}">
          <span class="mdlux-git-hash">${esc(c.oid.slice(0, 7))}</span>
          <span class="mdlux-git-cmsg">${esc(c.commit.message.split('\n')[0])}</span>
          <span class="mdlux-git-cwhen">${esc(ago(c.commit.author.timestamp))}</span>
        </div>`).join('');

      render(`
        <div class="mdlux-git-commitbox">
          <input type="text" class="mdlux-git-msg" placeholder="Commit message"
            ${staged.length ? '' : 'disabled'} maxlength="500">
          <button type="button" class="mdlux-btn mdlux-btn-primary mdlux-git-commitbtn"
            ${staged.length ? '' : 'disabled'}>Commit${staged.length ? ` (${staged.length})` : ''}</button>
          <div class="mdlux-git-author" hidden>
            <input type="text" class="mdlux-git-uname" placeholder="Your name">
            <input type="text" class="mdlux-git-uemail" placeholder="you@example.com">
          </div>
        </div>
        <div class="mdlux-git-sect">
          <span>Staged</span><span class="mdlux-git-count">${staged.length}</span>
          ${staged.length ? `<button type="button" class="mdlux-git-act mdlux-git-all" data-act="unstage-all" title="Unstage all">−</button>` : ''}
        </div>
        ${stagedRows || `<div class="mdlux-exp-empty">Nothing staged</div>`}
        <div class="mdlux-git-sect">
          <span>Changes</span><span class="mdlux-git-count">${changes.length}</span>
          ${changes.length ? `<button type="button" class="mdlux-git-act mdlux-git-all" data-act="stage-all" title="Stage all">+</button>` : ''}
        </div>
        ${changeRows || `<div class="mdlux-exp-empty">Working tree clean</div>`}
        <div class="mdlux-git-sect"><span>Commits</span></div>
        ${logRows || `<div class="mdlux-exp-empty">No commits yet</div>`}`);
    } catch (err) {
      render(`<div class="mdlux-exp-empty mdlux-git-error">Git error: ${esc(err && err.message || err)}</div>`);
    }
  }

  // -------------------------------------------------------------- actions

  async function stageOne(file, matrixRow) {
    // Deleted in the working tree -> record the deletion; otherwise add.
    const gone = matrixRow ? matrixRow[2] === 0 : false;
    if (gone) await igit.remove({ fs, dir: DIR, filepath: file });
    else await igit.add({ fs, dir: DIR, filepath: file });
  }

  async function withMatrixRow(file) {
    const matrix = await igit.statusMatrix({ fs, dir: DIR, filepaths: [file] });
    return matrix.find(r => r[0] === file) || null;
  }

  async function resolveAuthor() {
    try {
      const name = await igit.getConfig({ fs, dir: DIR, path: 'user.name' });
      const email = await igit.getConfig({ fs, dir: DIR, path: 'user.email' });
      if (name && email) return { name, email };
    } catch { /* fall through */ }
    try {
      const st = await new Promise(r => chrome.storage.local.get('mdlux-git-author', x => r(x || {})));
      if (st['mdlux-git-author']) return st['mdlux-git-author'];
    } catch { /* fall through */ }
    return null;
  }

  async function doCommit(panel) {
    const msgEl = panel.querySelector('.mdlux-git-msg');
    const message = (msgEl.value || '').trim();
    if (!message) { msgEl.focus(); return; }
    let author = await resolveAuthor();
    if (!author) {
      const box = panel.querySelector('.mdlux-git-author');
      const name = (box.querySelector('.mdlux-git-uname').value || '').trim();
      const email = (box.querySelector('.mdlux-git-uemail').value || '').trim();
      if (!name || !email) { box.hidden = false; box.querySelector('.mdlux-git-uname').focus(); return; }
      author = { name, email };
      try { chrome.storage.local.set({ 'mdlux-git-author': author }); } catch { /* private mode */ }
    }
    await igit.commit({ fs, dir: DIR, message, author });
  }

  async function connect(interactive) {
    if (!handle) {
      if (!interactive) return false;
      handle = await window.showDirectoryPicker({ id: 'mdlux-git', mode: 'readwrite' });
      try { await handle.getDirectoryHandle('.git'); }
      catch { const e = `"${handle.name}" has no .git folder — pick the repository root.`; handle = null; throw new Error(e); }
      await saveHandle(ctx.root, handle);
    }
    let p = await handle.queryPermission({ mode: 'readwrite' });
    if (p !== 'granted' && interactive) p = await handle.requestPermission({ mode: 'readwrite' });
    if (p !== 'granted') return false;
    fs = fsaFS(handle);
    return true;
  }

  async function onAction(act, file, panel) {
    if (busy) return;
    busy = true;
    try {
      if (act === 'connect') {
        try {
          if (await connect(true)) await refresh();
        } catch (err) {
          if (err && err.name !== 'AbortError') renderConnect(false, String(err.message || err));
        }
        return;
      }
      if (!fs) return;
      if (act === 'stage') await stageOne(file, await withMatrixRow(file));
      else if (act === 'unstage') await igit.resetIndex({ fs, dir: DIR, filepath: file });
      else if (act === 'stage-all') {
        const matrix = await igit.statusMatrix({ fs, dir: DIR });
        for (const row of matrix.filter(unstagedDiff)) await stageOne(row[0], row);
      } else if (act === 'unstage-all') {
        const matrix = await igit.statusMatrix({ fs, dir: DIR });
        for (const row of matrix.filter(stagedDiff)) await igit.resetIndex({ fs, dir: DIR, filepath: row[0] });
      } else if (act === 'commit') {
        await doCommit(panel);
      } else if (act === 'refresh') {
        // fall through to the shared refresh below
      }
      await refresh();
    } catch (err) {
      render(`<div class="mdlux-exp-empty mdlux-git-error">Git error: ${esc(err && err.message || err)}</div>`);
    } finally {
      busy = false;
    }
  }

  function wire(panel) {
    if (panel.dataset.gitWired) return;
    panel.dataset.gitWired = '1';
    panel.addEventListener('click', e => {
      const act = e.target.closest('.mdlux-git-act');
      if (act) { onAction(act.dataset.act, act.dataset.file, panel); return; }
      if (e.target.closest('.mdlux-git-refresh')) onAction('refresh', null, panel);
      else if (e.target.closest('.mdlux-git-connectbtn')) onAction('connect', null, panel);
      else if (e.target.closest('.mdlux-git-commitbtn')) onAction('commit', null, panel);
    });
    panel.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.closest('.mdlux-git-msg')) onAction('commit', null, panel);
    });
  }

  // ------------------------------------------------------------- exports

  globalThis.MdLuxGit = {
    // viewer.js calls this each time the panel opens (or the repo changes).
    async open(newCtx) {
      ctx = newCtx;
      wire(ctx.panel);
      handle = await loadHandle(ctx.root);
      // A stale or corrupt stored value must never brick the panel.
      if (handle && typeof handle.queryPermission !== 'function') handle = null;
      fs = null;
      try {
        if (handle && await connect(false)) { await refresh(); return; }
      } catch { handle = null; }
      renderConnect(!!handle);
    },
    // viewer.js pings this after ⌘S so the panel reflects the save.
    notifySaved() {
      if (ctx && !ctx.panel.hidden && fs) refresh();
    },
    _fsaFS: fsaFS // internal, reused by the test harness
  };
})();
