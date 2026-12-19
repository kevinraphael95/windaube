OS.register({
  id: 'explorer', name: 'Explorateur de fichiers', icon: '📁', w: 880, h: 540,
  render(box) {
    const F = [['Bureau', '🖥️'], ['Documents', '📄'], ['Images', '🖼️'], ['Musique', '🎵'], ['Objets 3D', '🧊'], ['Téléchargements', '⬇️'], ['Vidéos', '🎞️']];
    box.style.position = 'relative'; box.tabIndex = 0; box.style.outline = 'none';
    box.innerHTML = `
      <div class="ex-tabs"><b>Fichier</b><span>Accueil</span><span>Partage</span><span>Affichage</span></div>
      <div class="tb" style="flex-wrap:wrap">
        <button class="nw">＋ Fichier</button>
        <button class="nd">📁 Dossier</button>
        <button class="rn">Renommer</button>
        <button class="dl">Supprimer</button>
        <button class="cp">Copier</button>
        <button class="ct">Couper</button>
        <button class="ps">Coller</button>
        <button class="rd" title="Parcourir un vrai dossier de ton PC (Chrome / Edge)">💽 Disque réel</button>
        <input class="q" placeholder="Rechercher" style="margin-left:auto;width:170px;padding:4px 8px;border:1px solid #ccc;border-radius:3px">
      </div>
      <div class="tb ex-addr">
        <button class="bk" title="Précédent">←</button>
        <button class="fw" title="Suivant">→</button>
        <button class="up" title="Dossier parent">↑</button>
        <div class="path" style="flex:1;padding:4px 8px;background:#fafafa;border:1px solid #ddd;border-radius:3px;font-size:12px"></div>
      </div>
      <div class="ex-main"><nav></nav><section></section></div>
      <div class="ex-st" style="padding:4px 10px;font-size:11px;color:#666;border-top:1px solid #ddd;background:#f7f7f7"></div>`;

    const $$ = s => box.querySelector(s);

    /* ---------- état ---------- */
    let loc = 'Accès rapide', hist = [], fut = [], q = '', sel = null, clip = null, drag = null;
    let cnt = 0, rtok = 0, realName = null;
    const realH = new Map();

    /* ---------- données ---------- */
    // Fichiers : OS.fs.d.f, clé = chemin ("nom" pour la racine de Documents, sinon "Dossier/Sous/nom").
    // Dossiers créés : OS.fs.d.x.dirs (liste de chemins). Les 7 dossiers de base sont fixes.
    const files = () => OS.fs.d.f;
    const dirs = () => { const d = OS.fs.d; if (!d.x) d.x = {}; if (!d.x.dirs) d.x.dirs = []; return d.x.dirs; };
    const isF = l => F.some(f => f[0] === l);
    const isReal = l => l.startsWith('@');
    const isDir = p => isF(p) || dirs().includes(p);
    const under = (p, r) => p === r || p.startsWith(r + '/');
    const baseName = p => p.slice(p.lastIndexOf('/') + 1);
    const parentDir = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : null;
    const dirOfFile = k => { const i = k.lastIndexOf('/'); if (i > 0 && isDir(k.slice(0, i))) return k.slice(0, i); return 'Documents'; };
    const dispName = k => { const p = dirOfFile(k); return p !== 'Documents' ? k.slice(p.length + 1) : k; };
    const keyOf = (dir, name) => dir === 'Documents' ? name : dir + '/' + name;
    const taken = (dir, n) => keyOf(dir, n) in files() || dirs().includes(dir + '/' + n);
    const uniq = (dir, name, folder) => {
      const i = folder ? -1 : name.lastIndexOf('.');
      const b = i > 0 ? name.slice(0, i) : name, e = i > 0 ? name.slice(i) : '';
      let n = name, c = 2;
      while (taken(dir, n)) n = `${b} (${c++})${e}`;
      return n;
    };
    const childDirs = d => d === 'Ce PC' ? F.map(f => f[0]) : dirs().filter(p => parentDir(p) === d);
    const childFiles = d => Object.keys(files()).filter(k => dirOfFile(k) === d);
    const count = d => childDirs(d).length + childFiles(d).length;
    const validName = n => { n = (n || '').trim(); return n && !/[\\/]/.test(n) ? n : ''; };
    const curDir = () => isDir(loc) ? loc : 'Documents';

    const IMG = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'];
    const TXT = ['txt', 'md', 'json', 'js', 'css', 'html', 'csv', 'log', 'xml', 'ini', 'py', 'yml', 'yaml'];
    const ext = n => n.includes('.') ? n.split('.').pop().toLowerCase() : '';
    const iconFor = n => { const e = ext(n); return IMG.includes(e) ? '🖼️' : ['mp3', 'wav', 'ogg', 'flac'].includes(e) ? '🎵' : ['mp4', 'webm', 'mkv', 'avi'].includes(e) ? '🎞️' : '📄'; };
    const fmt = n => n === undefined ? '' : n < 1024 ? n + ' o' : n < 1048576 ? (n / 1024).toFixed(1) + ' Ko' : (n / 1048576).toFixed(1) + ' Mo';
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const m = s => !q || s.toLowerCase().includes(q);

    const el = (p, c, t) => { const e = document.createElement('div'); e.className = c; if (t !== undefined) e.textContent = t; p.appendChild(e); return e; };
    const note = t => { $$('.ex-st').textContent = t; };
    const ro = () => note('Disque réel : lecture seule (copie un fichier texte dans Documents via clic droit).');
    const selLabel = () => !sel ? '' : sel.t === 'f' ? dispName(sel.id) : sel.t === 'd' ? baseName(sel.id) : sel.id;
    const stat = () => note(cnt + ' élément(s)' + (sel ? ' · sélectionné : ' + selLabel() : '') + (clip ? ' · presse-papiers : ' + (clip.mode === 'cut' ? 'coupé' : 'copié') : ''));

    /* ---------- opérations sur l'arborescence ---------- */
    const remapRecent = (a, b) => { const d = OS.fs.d; if (d.r) d.r = d.r.map(k => k === a ? b : k); };
    const renameTree = (oldP, newP) => {
      const ds = dirs(); OS.fs.d.x.dirs = ds.map(p => under(p, oldP) ? newP + p.slice(oldP.length) : p);
      const f = files();
      Object.keys(f).forEach(k => { if (k.startsWith(oldP + '/')) { const nk = newP + k.slice(oldP.length); f[nk] = f[k]; delete f[k]; remapRecent(k, nk); } });
    };
    const moveFile = (k, dest) => {
      if (dirOfFile(k) === dest) return;
      const nk = keyOf(dest, uniq(dest, dispName(k)));
      files()[nk] = files()[k]; delete files()[k]; remapRecent(k, nk);
    };
    const moveDir = (p, dest) => {
      if (!p.includes('/') || under(dest, p) || parentDir(p) === dest) return;
      renameTree(p, dest + '/' + uniq(dest, baseName(p), true));
    };
    const copyFile = (k, dest) => { files()[keyOf(dest, uniq(dest, dispName(k)))] = files()[k]; };
    const copyDir = (p, dest) => {
      const sub = dirs().filter(x => x.startsWith(p + '/'));
      const fl = Object.keys(files()).filter(k => k.startsWith(p + '/'));
      const np = dest + '/' + uniq(dest, baseName(p), true);
      dirs().push(np);
      sub.forEach(x => dirs().push(np + x.slice(p.length)));
      fl.forEach(k => { files()[np + k.slice(p.length)] = files()[k]; });
    };
    const deleteDir = p => {
      const d = OS.fs.d; if (!d.t) d.t = {};
      const ds = dirs(); d.x.dirs = ds.filter(x => !under(x, p));
      Object.keys(files()).forEach(k => { if (k.startsWith(p + '/')) { d.t[k] = files()[k]; delete files()[k]; } });
    };
    const doMove = (it, dest) => {
      if (!isDir(dest) || isReal(dest)) return;
      if (it.t === 'f') moveFile(it.id, dest); else moveDir(it.id, dest);
      OS.fs.save();
    };

    /* ---------- actions ---------- */
    const act = {
      openFile(k) { OS.fs.touch(k); OS.open('notepad', k); },
      newFile() {
        if (isReal(loc)) return ro();
        if (!isDir(loc)) go('Documents');
        const dir = curDir(), n = uniq(dir, 'Nouveau document.txt'), k = keyOf(dir, n);
        files()[k] = ''; OS.fs.save(); OS.open('notepad', k);
      },
      newFolder() {
        if (isReal(loc)) return ro();
        if (!isDir(loc)) go('Documents');
        const dir = curDir(), nn = validName(prompt('Nom du dossier :', 'Nouveau dossier'));
        if (!nn) return;
        dirs().push(dir + '/' + uniq(dir, nn, true)); OS.fs.save();
      },
      rename() {
        if (isReal(loc)) return ro();
        if (!sel) return;
        if (sel.t === 'f') {
          const nn = validName(prompt('Nouveau nom :', dispName(sel.id)));
          if (!nn || nn === dispName(sel.id)) return;
          const dir = dirOfFile(sel.id);
          if (taken(dir, nn)) return note('Ce nom existe déjà.');
          const nk = keyOf(dir, nn);
          files()[nk] = files()[sel.id]; delete files()[sel.id]; remapRecent(sel.id, nk);
          sel = { t: 'f', id: nk }; OS.fs.save();
        } else if (sel.t === 'd') {
          if (!sel.id.includes('/')) return note('Les dossiers système ne peuvent pas être renommés.');
          const nn = validName(prompt('Nouveau nom :', baseName(sel.id)));
          if (!nn || nn === baseName(sel.id)) return;
          const par = parentDir(sel.id);
          if (taken(par, nn)) return note('Ce nom existe déjà.');
          renameTree(sel.id, par + '/' + nn);
          sel = { t: 'd', id: par + '/' + nn }; OS.fs.save();
        }
      },
      del() {
        if (isReal(loc)) return ro();
        if (!sel) return;
        if (sel.t === 'f') {
          if (confirm(`Supprimer « ${dispName(sel.id)} » ?`)) { OS.fs.del(sel.id); sel = null; }
        } else if (sel.t === 'd') {
          if (!sel.id.includes('/')) return note('Les dossiers système ne peuvent pas être supprimés.');
          if (confirm(`Supprimer le dossier « ${baseName(sel.id)} » et son contenu ?`)) { deleteDir(sel.id); sel = null; OS.fs.save(); }
        }
      },
      copy(mode = 'copy') {
        if (isReal(loc)) return ro();
        if (!sel) return;
        if (sel.t === 'd' && !sel.id.includes('/')) return note('Les dossiers système ne peuvent pas être copiés ou déplacés.');
        clip = { mode, t: sel.t, id: sel.id }; stat();
      },
      cut() { act.copy('cut'); },
      paste() {
        if (isReal(loc)) return ro();
        if (!clip) return;
        if (!isDir(loc)) return note('Ouvre d’abord un dossier pour coller.');
        const ok = clip.t === 'f' ? clip.id in files() : isDir(clip.id);
        if (!ok) { clip = null; return stat(); }
        const dest = loc;
        if (clip.mode === 'cut') { doMove(clip, dest); clip = null; return; }
        if (clip.t === 'f') copyFile(clip.id, dest); else copyDir(clip.id, dest);
        OS.fs.save();
      },
      openSel() {
        if (!sel) return;
        if (sel.t === 'f') act.openFile(sel.id);
        else if (sel.t === 'd') go(sel.id);
        else if (sel.t === 'rd' || sel.t === 'rf') { const h = realEnts.get(sel.id); if (h) h.__open(); }
      }
    };

    /* ---------- navigation ---------- */
    const go = (l, back) => {
      if (!back && l !== loc) { hist.push(loc); fut = []; }
      loc = l; q = ''; $$('.q').value = ''; sel = null; draw();
    };
    const parentOfLoc = () => {
      if (isReal(loc)) { const p = loc.slice(1); return p.includes('/') ? '@' + p.slice(0, p.lastIndexOf('/')) : 'Ce PC'; }
      if (loc.includes('/')) return loc.slice(0, loc.lastIndexOf('/'));
      return isF(loc) ? 'Ce PC' : 'Accès rapide';
    };

    /* ---------- disque réel (lecture seule) ---------- */
    const realEnts = new Map();
    const pickReal = async () => {
      if (!window.showDirectoryPicker) return note('Navigateur non compatible : utilise Chrome ou Edge.');
      try {
        const h = await window.showDirectoryPicker();
        realName = h.name; realH.clear(); realH.set('@' + h.name, h);
        go('@' + h.name);
      } catch (e) { if (e.name !== 'AbortError') note('Accès refusé : ' + e.message); }
    };
    const importReal = async h => {
      if (!TXT.includes(ext(h.name))) { note('Seuls les fichiers texte peuvent être importés.'); return null; }
      const f = await h.getFile();
      if (f.size > 1e6) { note('Fichier trop gros (> 1 Mo).'); return null; }
      const n = uniq('Documents', h.name);
      files()[n] = await f.text(); OS.fs.save();
      return n;
    };
    const preview = async h => {
      const f = await h.getFile(), url = URL.createObjectURL(f);
      const o = document.createElement('div');
      o.style.cssText = 'position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;cursor:pointer';
      o.innerHTML = '<img style="max-width:96%;max-height:96%;object-fit:contain">';
      o.firstChild.src = url;
      o.onclick = () => { o.remove(); URL.revokeObjectURL(url); };
      box.appendChild(o);
    };
    const openReal = async h => {
      try {
        const e = ext(h.name);
        if (IMG.includes(e)) return await preview(h);
        if (TXT.includes(e)) { const n = await importReal(h); if (n) OS.open('notepad', n); return; }
        note('Type de fichier non pris en charge ici.');
      } catch (err) { note('Erreur : ' + err.message); }
    };

    async function drawReal(main) {
      const tok = rtok, h = realH.get(loc);
      cnt = 0;
      if (!h) { el(main, 'ex-e', 'Dossier inaccessible.'); return stat(); }
      el(main, 'ex-e', 'Chargement…');
      const ents = [];
      try { for await (const e of h.values()) ents.push(e); }
      catch (err) { if (tok !== rtok) return; main.innerHTML = ''; el(main, 'ex-e', 'Accès refusé : ' + err.message); return; }
      const list = ents.filter(e => m(e.name)).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'directory' ? -1 : 1) || a.name.localeCompare(b.name, 'fr'));
      const sizes = new Map();
      await Promise.all(list.filter(e => e.kind === 'file').slice(0, 300).map(async e => { try { sizes.set(e.name, (await e.getFile()).size); } catch (_) {} }));
      if (tok !== rtok) return;
      main.innerHTML = ''; realEnts.clear();
      list.forEach(e => {
        const d = e.kind === 'directory';
        const enter = () => { const np = loc + '/' + e.name; realH.set(np, e); go(np); };
        e.__open = d ? enter : () => openReal(e);
        realEnts.set(e.name, e);
        item(main, { t: d ? 'rd' : 'rf', id: e.name, name: e.name, icon: d ? '📁' : iconFor(e.name), info: d ? '' : fmt(sizes.get(e.name)) }, {
          open: e.__open,
          menu: () => d ? [['Ouvrir', enter]] : [['Ouvrir / aperçu', () => openReal(e)], ['Importer dans Documents', async () => { try { const n = await importReal(e); if (n) note('Importé : ' + n); } catch (err) { note('Erreur : ' + err.message); } }]]
        });
      });
      cnt = list.length;
      if (!cnt) el(main, 'ex-e', 'Ce dossier est vide.');
      stat();
    }

    /* ---------- rendu ---------- */
    const select = (o, r) => {
      sel = { t: o.t, id: o.id };
      box.querySelectorAll('.ex-f.on').forEach(x => x.classList.remove('on'));
      r.classList.add('on'); stat();
    };

    const item = (p, o, fn) => {
      const r = el(p, 'row ex-f' + (sel && sel.t === o.t && sel.id === o.id ? ' on' : ''));
      r.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;border-bottom:1px solid #f0f0f0';
      r.innerHTML = '<span style="font-size:18px"></span><span style="flex:1"></span><small style="color:#888"></small>';
      r.children[0].textContent = o.icon; r.children[1].textContent = o.name; r.children[2].textContent = o.info || '';
      if (o.where) el(r, 'ex-w', o.where);
      r.onclick = () => select(o, r);
      r.ondblclick = fn.open;
      r.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); select(o, r); OS.menu(fn.menu(), e.clientX, e.clientY); };
      const movable = o.t === 'f' || (o.t === 'd' && o.id.includes('/'));
      if (movable) {
        r.draggable = true;
        r.ondragstart = e => { drag = { t: o.t, id: o.id }; e.dataTransfer.setData('text/plain', o.name); e.dataTransfer.effectAllowed = 'move'; };
        r.ondragend = () => { drag = null; };
      }
      if (o.t === 'd') {
        r.ondragover = e => { if (drag) { e.preventDefault(); r.style.background = '#e5f1fb'; } };
        r.ondragleave = () => { r.style.background = ''; };
        r.ondrop = e => { e.preventDefault(); r.style.background = ''; if (drag) { const it = drag; drag = null; doMove(it, o.id); } };
      }
      return r;
    };

    const tile = (p, n, ic, sub, target) => {
      const t = el(p, 'ex-t');
      t.innerHTML = `<i>${ic}</i><div>${esc(n)}<br><small>${esc(sub)}</small></div>`;
      t.onclick = () => { sel = null; stat(); };
      t.ondblclick = () => go(target || n);
    };

    const fileMenu = k => [['Ouvrir', () => act.openFile(k)], ['Copier', () => act.copy()], ['Couper', () => act.cut()], ['Renommer', () => act.rename()], ['Supprimer', () => act.del()]];
    const dirMenu = p => p.includes('/')
      ? [['Ouvrir', () => go(p)], ['Copier', () => act.copy()], ['Couper', () => act.cut()], ['Renommer', () => act.rename()], ['Supprimer', () => act.del()]]
      : [['Ouvrir', () => go(p)]];

    function drawPath() {
      const pe = $$('.path'); pe.innerHTML = '';
      const seg = (t, target) => {
        const s = document.createElement('span'); s.textContent = t;
        if (target) { s.style.cursor = 'pointer'; s.onmouseenter = () => { s.style.textDecoration = 'underline'; }; s.onmouseleave = () => { s.style.textDecoration = ''; }; s.onclick = () => go(target); }
        pe.appendChild(s);
      };
      const sep = () => pe.appendChild(document.createTextNode(' › '));
      if (isReal(loc)) {
        seg('Disque réel');
        const parts = loc.slice(1).split('/');
        parts.forEach((p, i) => { sep(); seg(p, '@' + parts.slice(0, i + 1).join('/')); });
      } else if (isDir(loc)) {
        seg('Ce PC', 'Ce PC');
        const parts = loc.split('/');
        parts.forEach((p, i) => { sep(); seg(p, parts.slice(0, i + 1).join('/')); });
      } else seg(loc);
    }

    function draw() {
      const nav = $$('nav'), main = $$('section'); nav.innerHTML = ''; main.innerHTML = ''; rtok++;
      if (sel) {
        const ok = sel.t === 'f' ? sel.id in files() : sel.t === 'd' ? isDir(sel.id) : isReal(loc);
        if (!ok) sel = null;
      }
      const navItems = [['Accès rapide', '⭐', 'Accès rapide'], ['Ce PC', '💻', 'Ce PC'], ...F.map(([n, ic]) => [n, ic, n])];
      if (realName) navItems.push(['@' + realName, '💽', realName]);
      navItems.forEach(([id, ic, label], i) => {
        const on = id === loc || (i > 1 && under(loc, id));
        const d = el(nav, 'nv' + (i > 1 ? ' sub' : '') + (on ? ' on' : ''), ic + ' ' + label);
        d.onclick = () => go(id);
        if (i > 1 && !isReal(id)) {
          d.ondragover = e => { if (drag) { e.preventDefault(); d.style.outline = '1px solid #0078d7'; } };
          d.ondragleave = () => { d.style.outline = ''; };
          d.ondrop = e => { e.preventDefault(); d.style.outline = ''; if (drag) { const it = drag; drag = null; doMove(it, id); } };
        }
      });
      drawPath();
      $$('.bk').disabled = !hist.length;
      $$('.fw').disabled = !fut.length;
      const editable = !isReal(loc);
      ['.nw', '.nd', '.rn', '.dl', '.cp', '.ct', '.ps'].forEach(s => { $$(s).disabled = !editable; });
      $$('.ps').disabled = !editable || !clip;
      $$('.rd').disabled = !window.showDirectoryPicker;

      main.oncontextmenu = e => {
        if (e.target.closest('.ex-f')) return;
        e.preventDefault();
        const items = [];
        if (isDir(loc)) {
          items.push(['Nouveau fichier', act.newFile], ['Nouveau dossier', act.newFolder]);
          if (clip) items.push(['Coller', act.paste]);
        }
        items.push(['Actualiser', draw]);
        OS.menu(items, e.clientX, e.clientY);
      };

      if (isReal(loc)) { drawReal(main); return; }

      let c = 0;
      if (loc === 'Accès rapide') {
        const fr = F.filter(f => ['Bureau', 'Téléchargements', 'Documents', 'Images'].includes(f[0]) && m(f[0]));
        el(main, 'ex-h', 'Dossiers fréquents (' + fr.length + ')');
        const g = el(main, 'ex-g'); fr.forEach(f => tile(g, f[0], f[1], 'Ce PC'));
        const rec = (OS.fs.d.r || []).filter(k => k in files() && m(dispName(k)));
        el(main, 'ex-h', 'Fichiers récents (' + rec.length + ')');
        rec.forEach(k => item(main, { t: 'f', id: k, name: dispName(k), icon: iconFor(k), info: (files()[k] || '').length + ' o', where: 'Ce PC\\' + dirOfFile(k).replace(/\//g, '\\') }, { open: () => act.openFile(k), menu: () => fileMenu(k) }));
        c = fr.length + rec.length;
      } else if (loc === 'Ce PC') {
        const fr = F.filter(f => m(f[0]));
        const g = el(main, 'ex-g');
        fr.forEach(f => tile(g, f[0], f[1], count(f[0]) + ' élément(s)'));
        if (realName && m(realName)) tile(g, realName, '💽', 'Disque réel', '@' + realName);
        c = fr.length + (realName && m(realName) ? 1 : 0);
      } else {
        const ds = childDirs(loc).filter(p => m(baseName(p))).sort((a, b) => baseName(a).localeCompare(baseName(b), 'fr'));
        const fs = childFiles(loc).filter(k => m(dispName(k))).sort((a, b) => dispName(a).localeCompare(dispName(b), 'fr'));
        ds.forEach(p => item(main, { t: 'd', id: p, name: baseName(p), icon: '📁', info: count(p) + ' élément(s)' }, { open: () => go(p), menu: () => dirMenu(p) }));
        fs.forEach(k => item(main, { t: 'f', id: k, name: dispName(k), icon: iconFor(k), info: (files()[k] || '').length + ' o' }, { open: () => act.openFile(k), menu: () => fileMenu(k) }));
        c = ds.length + fs.length;
      }
      if (!c) el(main, 'ex-e', 'Ce dossier est vide.');
      cnt = c; stat();
    }

    /* ---------- événements ---------- */
    $$('.bk').onclick = () => { if (hist.length) { fut.push(loc); go(hist.pop(), true); } };
    $$('.fw').onclick = () => { if (fut.length) { hist.push(loc); go(fut.pop(), true); } };
    $$('.up').onclick = () => go(parentOfLoc());
    $$('.nw').onclick = act.newFile;
    $$('.nd').onclick = act.newFolder;
    $$('.rn').onclick = act.rename;
    $$('.dl').onclick = act.del;
    $$('.cp').onclick = () => act.copy();
    $$('.ct').onclick = act.cut;
    $$('.ps').onclick = act.paste;
    $$('.rd').onclick = pickReal;
    $$('.q').oninput = e => { q = e.target.value.toLowerCase(); draw(); };
    box.addEventListener('pointerdown', () => { box.focus({ preventScroll: true }); });
    box.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (e.key === 'Delete') act.del();
      else if (e.key === 'F2') act.rename();
      else if (e.key === 'Enter') act.openSel();
      else if (e.key === 'Backspace') { e.preventDefault(); $$('.up').click(); }
      else if (c && k === 'c') { e.preventDefault(); act.copy(); }
      else if (c && k === 'x') { e.preventDefault(); act.cut(); }
      else if (c && k === 'v') { e.preventDefault(); act.paste(); }
    });

    OS.onFs(box, draw);
  }
});
