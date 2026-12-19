OS.register({
  id: 'explorer', name: 'Explorateur de fichiers', icon: '📁', w: 940, h: 560,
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
      </div>
      <div class="tb ex-addr">
        <button class="bk" title="Précédent">←</button>
        <button class="fw" title="Suivant">→</button>
        <button class="up" title="Dossier parent">↑</button>
        <div class="path" style="flex:1;padding:4px 8px;background:#fff;border:1px solid #d9d9d9;font-size:12px;white-space:nowrap;overflow:hidden"></div>
        <input class="q" style="width:220px;padding:4px 8px;border:1px solid #d9d9d9;font-size:12px">
      </div>
      <div class="ex-main"><nav></nav><section style="overflow:auto"></section></div>
      <div class="ex-st" style="display:flex;align-items:center;gap:4px;padding:3px 10px;font-size:12px;color:#444;border-top:1px solid #ddd;background:#fff">
        <span class="sl" style="flex:1;white-space:pre"></span>
        <button class="vd" title="Afficher les détails" style="padding:0 6px">▤</button>
        <button class="vi" title="Grandes icônes" style="padding:0 6px">▦</button>
      </div>`;

    const $$ = s => box.querySelector(s);

    /* ---------- état ---------- */
    let loc = 'Accès rapide', hist = [], fut = [], q = '', sel = null, clip = null, drag = null;
    let cnt = 0, rtok = 0, realName = null, dirty = false;
    let view = getCfg('ex-view', 'd'); if (view !== 'd' && view !== 'i') view = 'd';
    let sort = { k: 'n', asc: true };
    const realH = new Map(), realEnts = new Map();

    /* ---------- données ---------- */
    // Fichiers : OS.fs.d.f, clé = chemin ("nom" à la racine de Documents, sinon "Dossier/Sous/nom").
    // Dossiers créés : OS.fs.d.x.dirs. Dates : OS.fs.d.x.meta.
    const files = () => OS.fs.d.f;
    const X = () => { const d = OS.fs.d; if (!d.x) d.x = {}; if (!d.x.dirs) d.x.dirs = []; if (!d.x.meta) d.x.meta = {}; return d.x; };
    const dirs = () => X().dirs;
    const meta = () => X().meta;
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
    const typeOf = n => { const e = ext(n); return e === 'txt' ? 'Document texte' : e ? 'Fichier ' + e.toUpperCase() : 'Fichier'; };
    const sizeStr = n => (n === 0 ? 0 : Math.max(1, Math.ceil(n / 1024))).toLocaleString('fr-FR') + ' Ko';
    const sizeLong = n => n < 1024 ? n + ' o' : n < 1048576 ? (n / 1024).toFixed(1).replace('.', ',') + ' Ko' : (n / 1048576).toFixed(1).replace('.', ',') + ' Mo';
    const fmtDate = t => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const m = s => !q || s.toLowerCase().includes(q);
    const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ':' + s.length; };
    // date de modification : détecte aussi les modifs faites depuis le bloc-notes
    const mtime = k => {
      const mm = meta(), h = hash(files()[k] || ''); let e = mm[k];
      if (!e) { e = mm[k] = { t: Date.now(), h }; dirty = true; }
      else if (e.h !== h) { e.t = Date.now(); e.h = h; dirty = true; }
      return e.t;
    };
    const dirTime = p => { const mm = meta(); let e = mm['/' + p]; if (!e) { e = mm['/' + p] = { t: Date.now() }; dirty = true; } return e.t; };

    const el = (p, c, t) => { const e = document.createElement('div'); e.className = c; if (t !== undefined) e.textContent = t; p.appendChild(e); return e; };
    const note = t => { $$('.sl').textContent = t; };
    const ro = () => note('Disque réel : lecture seule (copie un fichier texte dans Documents via clic droit).');
    const stat = () => {
      let t = cnt + ' élément(s)';
      if (sel) {
        t += '\u2003\u20031 élément sélectionné';
        if (sel.t === 'f' && sel.id in files()) t += ' ' + sizeLong(files()[sel.id].length);
      }
      if (clip) t += '\u2003\u2003' + (clip.mode === 'cut' ? '✂ coupé' : '⧉ copié');
      note(t);
    };

    /* ---------- opérations sur l'arborescence ---------- */
    const remapKey = (a, b) => {
      const d = OS.fs.d; if (d.r) d.r = d.r.map(k => k === a ? b : k);
      const mm = meta(); if (mm[a]) { mm[b] = mm[a]; delete mm[a]; }
    };
    const renameTree = (oldP, newP) => {
      const ds = dirs(), mm = meta();
      OS.fs.d.x.dirs = ds.map(p => under(p, oldP) ? newP + p.slice(oldP.length) : p);
      Object.keys(mm).forEach(k => { if (k[0] === '/' && under(k.slice(1), oldP)) { mm['/' + newP + k.slice(1 + oldP.length)] = mm[k]; delete mm[k]; } });
      const f = files();
      Object.keys(f).forEach(k => { if (k.startsWith(oldP + '/')) { const nk = newP + k.slice(oldP.length); f[nk] = f[k]; delete f[k]; remapKey(k, nk); } });
    };
    const moveFile = (k, dest) => {
      if (dirOfFile(k) === dest) return;
      const nk = keyOf(dest, uniq(dest, dispName(k)));
      files()[nk] = files()[k]; delete files()[k]; remapKey(k, nk);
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
          files()[nk] = files()[sel.id]; delete files()[sel.id]; remapKey(sel.id, nk);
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
        if (clip.mode === 'cut') { doMove(clip, loc); clip = null; return; }
        if (clip.t === 'f') copyFile(clip.id, loc); else copyDir(clip.id, loc);
        OS.fs.save();
      },
      openSel() {
        if (!sel) return;
        if (sel.t === 'f') act.openFile(sel.id);
        else if (sel.t === 'd') go(sel.id);
        else { const h = realEnts.get(sel.id); if (h && h.__open) h.__open(); }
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
    const setView = v => { view = v; setCfg('ex-view', v); draw(); };

    /* ---------- disque réel (lecture seule) ---------- */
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
    const overlay = (css, html) => {
      const o = document.createElement('div');
      o.style.cssText = 'position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;' + css;
      if (html) o.innerHTML = html;
      box.appendChild(o); return o;
    };
    const preview = async h => {
      const f = await h.getFile(), url = URL.createObjectURL(f);
      const o = overlay('background:rgba(0,0,0,.85);cursor:pointer', '<img style="max-width:96%;max-height:96%;object-fit:contain">');
      o.firstChild.src = url;
      o.onclick = () => { o.remove(); URL.revokeObjectURL(url); };
    };
    const openReal = async h => {
      try {
        const e = ext(h.name);
        if (IMG.includes(e)) return await preview(h);
        if (TXT.includes(e)) { const n = await importReal(h); if (n) OS.open('notepad', n); return; }
        note('Type de fichier non pris en charge ici.');
      } catch (err) { note('Erreur : ' + err.message); }
    };

    /* ---------- propriétés ---------- */
    const props = o => {
      const where = o.real ? 'Disque réel\\' + loc.slice(1).replace(/\//g, '\\')
        : 'Ce PC' + (o.t === 'f' ? '\\' + dirOfFile(o.id).replace(/\//g, '\\') : o.id.includes('/') ? '\\' + parentDir(o.id).replace(/\//g, '\\') : '');
      const rows = [['Type', o.type], ['Emplacement', where]];
      if (o.size != null) rows.push(['Taille', sizeLong(o.size)]);
      if (o.t === 'd') rows.push(['Contenu', count(o.id) + ' élément(s)']);
      if (o.date) rows.push(['Modifié le', fmtDate(o.date)]);
      const ov = overlay('background:rgba(0,0,0,.15)');
      const p = document.createElement('div');
      p.style.cssText = 'background:#f0f0f0;border:1px solid #888;box-shadow:0 6px 24px rgba(0,0,0,.35);padding:14px 16px;width:340px;font-size:13px';
      p.innerHTML = '<div style="display:flex;align-items:center;gap:10px;padding-bottom:10px;border-bottom:1px solid #ccc;margin-bottom:10px"><span style="font-size:30px"></span><b style="word-break:break-all"></b></div><table style="width:100%;border-collapse:collapse"></table><div style="text-align:right;margin-top:14px"><button>Fermer</button></div>';
      p.querySelector('span').textContent = o.icon; p.querySelector('b').textContent = o.name;
      const tb = p.querySelector('table');
      rows.forEach(([a, b]) => { const tr = tb.insertRow(); tr.insertCell().textContent = a; tr.insertCell().textContent = b; tr.cells[0].style.cssText = 'color:#666;padding:3px 10px 3px 0;white-space:nowrap;vertical-align:top'; tr.cells[1].style.cssText = 'word-break:break-all'; });
      p.querySelector('button').onclick = () => ov.remove();
      ov.onclick = e => { if (e.target === ov) ov.remove(); };
      ov.appendChild(p);
    };

    /* ---------- rendu ---------- */
    const COLS = 'minmax(170px,1fr) 150px 140px 90px';
    const paint = (r, on) => { r.classList.toggle('on', on); r.style.background = on ? '#cce8ff' : ''; r.style.outline = on ? '1px solid #99d1ff' : 'none'; r.dataset.on = on ? '1' : ''; };
    const select = (o, r) => {
      sel = { t: o.t, id: o.id };
      box.querySelectorAll('.ex-f').forEach(x => paint(x, false));
      paint(r, true); stat();
    };

    const item = (p, o) => {
      const r = el(p, 'row ex-f');
      if (view === 'd') {
        r.style.cssText = 'display:grid;grid-template-columns:' + COLS + ';align-items:center;padding:3px 10px;cursor:default;font-size:13px;min-height:24px';
        const n = el(r, ''); n.style.cssText = 'display:flex;align-items:center;gap:8px;overflow:hidden;white-space:nowrap';
        const ic = document.createElement('span'); ic.style.fontSize = '17px'; ic.textContent = o.icon; n.appendChild(ic);
        const nm = document.createElement('span'); nm.style.cssText = 'overflow:hidden;text-overflow:ellipsis'; nm.textContent = o.name; n.appendChild(nm);
        if (o.where) { const w = document.createElement('small'); w.style.cssText = 'color:#888;margin-left:6px'; w.textContent = o.where; n.appendChild(w); }
        const cell = (t, css) => { const c = document.createElement('span'); c.textContent = t; c.style.cssText = 'color:#555;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' + (css || ''); r.appendChild(c); };
        cell(o.date ? fmtDate(o.date) : ''); cell(o.type); cell(o.size != null ? sizeStr(o.size) : '', 'text-align:right');
      } else {
        r.style.cssText = 'width:108px;padding:6px 4px;text-align:center;cursor:default;font-size:12px';
        const ic = el(r, ''); ic.style.cssText = 'font-size:38px;line-height:46px'; ic.textContent = o.icon;
        const nm = el(r, ''); nm.style.cssText = 'word-break:break-word;max-height:2.6em;overflow:hidden'; nm.textContent = o.name;
      }
      r.title = o.name;
      const on = !!(sel && sel.t === o.t && sel.id === o.id);
      paint(r, on);
      r.onmouseenter = () => { if (!r.dataset.on) r.style.background = '#e5f3ff'; };
      r.onmouseleave = () => { if (!r.dataset.on) r.style.background = ''; };
      r.onclick = () => select(o, r);
      r.ondblclick = o.open;
      r.oncontextmenu = e => { e.preventDefault(); e.stopPropagation(); select(o, r); OS.menu([...o.menu(), ['Propriétés', () => props(o)]], e.clientX, e.clientY); };
      const movable = o.t === 'f' || (o.t === 'd' && o.id.includes('/'));
      if (movable) {
        r.draggable = true;
        r.ondragstart = e => { drag = { t: o.t, id: o.id }; e.dataTransfer.setData('text/plain', o.name); e.dataTransfer.effectAllowed = 'move'; };
        r.ondragend = () => { drag = null; };
      }
      if (o.t === 'd') {
        r.ondragover = e => { if (drag) { e.preventDefault(); r.style.background = '#cfe6fb'; } };
        r.ondragleave = () => { r.style.background = r.dataset.on ? '#cce8ff' : ''; };
        r.ondrop = e => { e.preventDefault(); if (drag) { const it = drag; drag = null; doMove(it, o.id); } };
      }
      return r;
    };

    const cmp = (a, b) => {
      const da = a.t === 'd' || a.t === 'rd', db = b.t === 'd' || b.t === 'rd';
      if (da !== db) return da ? -1 : 1;
      const nm = a.name.localeCompare(b.name, 'fr', { numeric: true });
      let r = 0;
      if (sort.k === 'n') r = nm;
      else if (sort.k === 'd') r = (a.date || 0) - (b.date || 0);
      else if (sort.k === 't') r = a.type.localeCompare(b.type, 'fr');
      else r = (a.size || 0) - (b.size || 0);
      return (sort.asc ? r : -r) || nm;
    };

    const head = p => {
      const h = el(p, 'ex-hd');
      h.style.cssText = 'display:grid;grid-template-columns:' + COLS + ';padding:0 10px;font-size:12px;color:#4c607a;border-bottom:1px solid #e5e5e5;position:sticky;top:0;background:#fff;z-index:1';
      [['n', 'Nom'], ['d', 'Modifié le'], ['t', 'Type'], ['s', 'Taille']].forEach(([k, t]) => {
        const c = el(h, ''); c.style.cssText = 'padding:6px 8px;cursor:pointer;border-right:1px solid #e5e5e5;' + (k === 's' ? 'text-align:right;' : '');
        c.textContent = t + (sort.k === k ? (sort.asc ? '  ▲' : '  ▼') : '');
        c.onmouseenter = () => { c.style.background = '#d9ebf9'; }; c.onmouseleave = () => { c.style.background = ''; };
        c.onclick = () => { sort = { k, asc: sort.k === k ? !sort.asc : true }; draw(); };
      });
    };

    const list = (main, objs, header = true) => {
      objs.sort(cmp);
      if (view === 'd') { if (header) head(main); objs.forEach(o => item(main, o)); }
      else { const g = el(main, ''); g.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding:8px'; objs.forEach(o => item(g, o)); }
    };

    const tile = (p, n, ic, sub, target) => {
      const t = el(p, 'ex-t');
      t.innerHTML = `<i>${ic}</i><div>${esc(n)}<br><small>${esc(sub)}</small></div>`;
      t.onclick = () => { sel = null; stat(); };
      t.ondblclick = () => go(target || n);
    };

    const fileObj = (k, where) => {
      const o = { t: 'f', id: k, name: dispName(k), icon: iconFor(k), date: mtime(k), type: typeOf(k), size: (files()[k] || '').length, where, open: () => act.openFile(k) };
      o.menu = () => [['Ouvrir', o.open], ['Couper', () => act.cut()], ['Copier', () => act.copy()], ['Supprimer', () => act.del()], ['Renommer', () => act.rename()]];
      return o;
    };
    const dirObj = p => {
      const o = { t: 'd', id: p, name: baseName(p), icon: '📁', date: dirTime(p), type: 'Dossier de fichiers', size: null, open: () => go(p) };
      o.menu = () => p.includes('/')
        ? [['Ouvrir', o.open], ['Couper', () => act.cut()], ['Copier', () => act.copy()], ['Supprimer', () => act.del()], ['Renommer', () => act.rename()]]
        : [['Ouvrir', o.open]];
      return o;
    };

    function drawPath() {
      const pe = $$('.path'); pe.innerHTML = '';
      const seg = (t, target) => {
        const s = document.createElement('span'); s.textContent = t;
        if (target) { s.style.cursor = 'pointer'; s.onmouseenter = () => { s.style.background = '#e5f3ff'; }; s.onmouseleave = () => { s.style.background = ''; }; s.onclick = () => go(target); }
        pe.appendChild(s);
      };
      const sep = () => { const s = document.createElement('span'); s.textContent = ' › '; s.style.color = '#888'; pe.appendChild(s); };
      pe.appendChild(document.createTextNode(isReal(loc) ? '💽 ' : loc === 'Accès rapide' ? '⭐ ' : '💻 '));
      if (isReal(loc)) {
        sep(); seg('Disque réel');
        const parts = loc.slice(1).split('/');
        parts.forEach((p, i) => { sep(); seg(p, '@' + parts.slice(0, i + 1).join('/')); });
      } else if (isDir(loc)) {
        sep(); seg('Ce PC', 'Ce PC');
        const parts = loc.split('/');
        parts.forEach((p, i) => { sep(); seg(p, parts.slice(0, i + 1).join('/')); });
      } else { sep(); seg(loc); }
      sep();
    }

    async function drawReal(main) {
      const tok = rtok, h = realH.get(loc);
      cnt = 0;
      if (!h) { el(main, 'ex-e', 'Dossier inaccessible.'); return stat(); }
      el(main, 'ex-e', 'Chargement…');
      const ents = [];
      try { for await (const e of h.values()) ents.push(e); }
      catch (err) { if (tok !== rtok) return; main.innerHTML = ''; el(main, 'ex-e', 'Accès refusé : ' + err.message); return; }
      const lst = ents.filter(e => m(e.name));
      const info = new Map();
      await Promise.all(lst.filter(e => e.kind === 'file').slice(0, 300).map(async e => { try { const f = await e.getFile(); info.set(e.name, f); } catch (_) {} }));
      if (tok !== rtok) return;
      main.innerHTML = ''; realEnts.clear();
      const objs = lst.map(e => {
        const d = e.kind === 'directory', f = info.get(e.name);
        const enter = () => { const np = loc + '/' + e.name; realH.set(np, e); go(np); };
        e.__open = d ? enter : () => openReal(e);
        realEnts.set(e.name, e);
        const o = { t: d ? 'rd' : 'rf', id: e.name, name: e.name, real: true, icon: d ? '📁' : iconFor(e.name), date: f ? f.lastModified : null, type: d ? 'Dossier de fichiers' : typeOf(e.name), size: f ? f.size : null, open: e.__open };
        o.menu = () => d ? [['Ouvrir', enter]] : [['Ouvrir / aperçu', () => openReal(e)], ['Importer dans Documents', async () => { try { const n = await importReal(e); if (n) note('Importé : ' + n); } catch (err) { note('Erreur : ' + err.message); } }]];
        return o;
      });
      list(main, objs);
      cnt = objs.length;
      if (!cnt) el(main, 'ex-e', 'Ce dossier est vide.');
      stat();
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
      $$('.q').placeholder = 'Rechercher dans : ' + (isReal(loc) ? loc.slice(1).split('/').pop() : isDir(loc) ? baseName(loc) : loc);
      $$('.bk').disabled = !hist.length;
      $$('.fw').disabled = !fut.length;
      const editable = !isReal(loc);
      ['.nw', '.nd', '.rn', '.dl', '.cp', '.ct', '.ps'].forEach(s => { $$(s).disabled = !editable; });
      $$('.ps').disabled = !editable || !clip;
      $$('.rd').disabled = !window.showDirectoryPicker;
      $$('.vd').style.background = view === 'd' ? '#cce8ff' : '';
      $$('.vi').style.background = view === 'i' ? '#cce8ff' : '';

      main.oncontextmenu = e => {
        if (e.target.closest('.ex-f')) return;
        e.preventDefault();
        const items = [['Affichage : Détails', () => setView('d')], ['Affichage : Grandes icônes', () => setView('i')]];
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
        list(main, rec.map(k => fileObj(k, 'Ce PC\\' + dirOfFile(k).replace(/\//g, '\\'))), false);
        c = fr.length + rec.length;
      } else if (loc === 'Ce PC') {
        const fr = F.filter(f => m(f[0]));
        const g = el(main, 'ex-g');
        fr.forEach(f => tile(g, f[0], f[1], count(f[0]) + ' élément(s)'));
        if (realName && m(realName)) tile(g, realName, '💽', 'Disque réel', '@' + realName);
        c = fr.length + (realName && m(realName) ? 1 : 0);
      } else {
        const objs = [
          ...childDirs(loc).filter(p => m(baseName(p))).map(dirObj),
          ...childFiles(loc).filter(k => m(dispName(k))).map(k => fileObj(k))
        ];
        list(main, objs);
        c = objs.length;
      }
      if (!c) el(main, 'ex-e', 'Ce dossier est vide.');
      cnt = c; stat();
      if (dirty) { dirty = false; try { writeFs(OS.fs.d); } catch (e) {} }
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
    $$('.vd').onclick = () => setView('d');
    $$('.vi').onclick = () => setView('i');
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
