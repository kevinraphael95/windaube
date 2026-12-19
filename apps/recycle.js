OS.register({
  id: 'recycle', name: 'Corbeille', icon: '🗑️', w: 620, h: 440,
  render(box) {
    box.innerHTML = `
      <div class="tb" style="display:flex;align-items:center;gap:6px;padding:6px 8px;border-bottom:1px solid #ddd;background:#f7f7f7">
        <button class="e">🧹 Vider la corbeille</button>
        <button class="r" disabled>♻️ Restaurer</button>
        <input class="s" placeholder="Rechercher…" style="margin-left:auto;padding:4px 8px;border:1px solid #ccc;border-radius:4px;font-size:12px">
        <span class="cnt" style="color:#666;font-size:12px"></span>
      </div>
      <div class="ls" style="flex:1;overflow:auto;background:#fafafa"></div>
      <div class="st" style="padding:4px 10px;font-size:11px;color:#666;border-top:1px solid #ddd;background:#f7f7f7">
        Double-clic : restaurer · Ctrl/Shift : sélection multiple · clic droit : options
      </div>`;
    const ls = box.querySelector('.ls'),
          cnt = box.querySelector('.cnt'),
          btnRestore = box.querySelector('.r'),
          input = box.querySelector('.s');
    let selected = new Set();
    let sortKey = 'name', sortDir = 1;

    const fmtSize = n => {
      if (n == null) return '';
      if (n < 1024) return n + ' o';
      if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' Ko';
      if (n < 1024 * 1024 * 1024) return (n / 1048576).toFixed(1) + ' Mo';
      return (n / 1073741824).toFixed(1) + ' Go';
    };

    const iconFor = name => {
      const ext = name.split('.').pop().toLowerCase();
      if (['jpg','jpeg','png','gif','webp','bmp'].includes(ext)) return '🖼️';
      if (['mp4','mkv','avi','mov'].includes(ext)) return '🎬';
      if (['mp3','wav','ogg','flac'].includes(ext)) return '🎵';
      if (['zip','rar','7z','tar','gz'].includes(ext)) return '🗜️';
      if (['exe','msi','bat'].includes(ext)) return '⚙️';
      if (['html','htm'].includes(ext)) return '🌐';
      if (['json','js','css','py','txt','md'].includes(ext)) return '📝';
      return '📄';
    };

    const getItems = () => Object.keys(OS.fs.d.t).map(name => {
      const v = OS.fs.d.t[name];
      const meta = (v && typeof v === 'object' && v.meta) ? v.meta : {};
      const size = (typeof v === 'string') ? v.length : (v?.size ?? 0);
      const deletedAt = meta.deletedAt ? new Date(meta.deletedAt) : null;
      return { name, size, deletedAt, meta };
    });

    const sortItems = arr => arr.sort((a, b) => {
      let r = 0;
      if (sortKey === 'name') r = a.name.localeCompare(b.name, 'fr');
      else if (sortKey === 'size') r = a.size - b.size;
      else if (sortKey === 'date') r = (a.deletedAt?.getTime() || 0) - (b.deletedAt?.getTime() || 0);
      return r * sortDir;
    });

    const updateButtons = () => {
      btnRestore.disabled = selected.size === 0;
      cnt.textContent = `${selected.size}/${getItems().length}`;
    };

    const renderList = () => {
      ls.innerHTML = '';
      const q = input.value.trim().toLowerCase();
      let items = getItems().filter(i => i.name.toLowerCase().includes(q));
      items = sortItems(items);
      if (!items.length) {
        ls.innerHTML = `<p style="color:#999;text-align:center;margin-top:40px">${q ? 'Aucun résultat.' : 'La corbeille est vide.'}</p>`;
        updateButtons();
        return;
      }
      items.forEach(it => {
        const r = document.createElement('div');
        r.className = 'row';
        r.dataset.name = it.name;
        const sel = selected.has(it.name);
        r.style.cssText = `display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;
          border-bottom:1px solid #f0f0f0;background:${sel ? '#e8f0fe' : 'transparent'}`;
        r.innerHTML = `
          <span style="font-size:18px">${iconFor(it.name)}</span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.name}</span>
          <small style="color:#888;min-width:70px;text-align:right">${fmtSize(it.size)}</small>
          <small style="color:#aaa;min-width:90px;text-align:right">${it.deletedAt ? it.deletedAt.toLocaleDateString('fr-FR') : ''}</small>`;
        r.onclick = e => {
          if (e.ctrlKey || e.metaKey) {
            selected.has(it.name) ? selected.delete(it.name) : selected.add(it.name);
          } else if (e.shiftKey && selected.size) {
            const names = items.map(i => i.name);
            const last = [...selected].pop();
            const a = names.indexOf(last), b = names.indexOf(it.name);
            const [s, e2] = a < b ? [a, b] : [b, a];
            for (let i = s; i <= e2; i++) selected.add(names[i]);
          } else {
            selected.clear();
            selected.add(it.name);
          }
          renderList();
        };
        r.ondblclick = () => {
          OS.fs.restore(it.name);
          selected.delete(it.name);
          renderList();
        };
        r.oncontextmenu = e => {
          e.preventDefault();
          if (!selected.has(it.name)) { selected.clear(); selected.add(it.name); renderList(); }
          OS.menu([
            ['♻️ Restaurer', () => { [...selected].forEach(n => OS.fs.restore(n)); selected.clear(); renderList(); }],
            ['🗑️ Supprimer définitivement', () => {
              const n = selected.size;
              if (confirm(`Supprimer définitivement ${n} élément${n > 1 ? 's' : ''} ?`)) {
                [...selected].forEach(nm => OS.fs.purge(nm));
                selected.clear(); renderList();
              }
            }],
            ['📋 Copier le nom', () => navigator.clipboard?.writeText(it.name)]
          ], e.clientX, e.clientY);
        };
        ls.appendChild(r);
      });
      updateButtons();
    };

    // Tri par en-tête (cliquer sur le titre)
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;gap:8px;padding:4px 10px;font-size:11px;color:#555;background:#f0f0f0;border-bottom:1px solid #ddd;cursor:pointer';
    header.innerHTML = `
      <span data-k="name" style="flex:1">Nom ${sortKey==='name'?(sortDir>0?'▲':'▼'):''}</span>
      <span data-k="size" style="min-width:70px;text-align:right">Taille ${sortKey==='size'?(sortDir>0?'▲':'▼'):''}</span>
      <span data-k="date" style="min-width:90px;text-align:right">Supprimé ${sortKey==='date'?(sortDir>0?'▲':'▼'):''}</span>`;
    header.onclick = e => {
      const k = e.target.dataset.k;
      if (!k) return;
      if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = 1; }
      renderList();
    };
    ls.parentNode.insertBefore(header, ls);

    btnRestore.onclick = () => {
      if (!selected.size) return;
      [...selected].forEach(n => OS.fs.restore(n));
      selected.clear();
      renderList();
    };

    box.querySelector('.e').onclick = () => {
      const n = getItems().length;
      if (!n) return;
      if (confirm(`Vider la corbeille (${n} élément${n > 1 ? 's' : ''}) ?`)) {
        OS.fs.d.t = {};
        OS.fs.save();
        selected.clear();
        renderList();
      }
    };

    input.oninput = renderList;

    OS.onFs(box, () => {
      // Nettoie la sélection si des éléments ont disparu
      const names = new Set(getItems().map(i => i.name));
      [...selected].forEach(n => { if (!names.has(n)) selected.delete(n); });
      renderList();
    });

    renderList();
  }
});
