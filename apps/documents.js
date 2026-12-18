OS.register({
  id: 'documents', name: 'Documents', icon: '📁', w: 720, h: 460,
  render(box) {
    box.innerHTML = `
      <div class="tb" style="gap:6px">
        <button class="n">＋ Nouveau</button>
        <button class="up" title="Dossier parent">↑</button>
        <input class="path" readonly value="📁 Documents" style="flex:1;padding:4px 8px;border:1px solid #ccc;border-radius:3px;background:#fafafa">
        <input class="search" placeholder="Rechercher" style="width:140px;padding:4px 8px;border:1px solid #ccc;border-radius:3px">
      </div>
      <div style="display:flex;flex:1;overflow:hidden">
        <div style="width:150px;background:#f7f7f7;border-right:1px solid #ddd;padding:6px 0;font-size:13px">
          <div class="side on" data-k="all" style="padding:6px 12px;cursor:pointer;background:#e5f1fb">📁 Documents</div>
          <div class="side" data-k="recent" style="padding:6px 12px;cursor:pointer">🕒 Récents</div>
        </div>
        <div class="ls" style="flex:1;overflow:auto;background:#fff"></div>
      </div>
      <div class="st" style="padding:4px 10px;font-size:11px;color:#666;border-top:1px solid #ddd;background:#f7f7f7"></div>`;

    const ls = box.querySelector('.ls'), stt = box.querySelector('.st');
    const search = box.querySelector('.search');
    let sel = null;

    box.querySelector('.n').onclick = () => {
      let n = 'Nouveau document.txt', i = 2;
      while (n in OS.fs.d.f) n = `Nouveau document (${i++}).txt`;
      OS.fs.d.f[n] = ''; OS.fs.save();
      OS.open('notepad', n);
    };
    box.querySelector('.up').onclick = () => { sel = null; render(); };

    const render = () => {
      ls.innerHTML = '';
      const q = search.value.toLowerCase();
      let names = Object.keys(OS.fs.d.f);
      if (q) names = names.filter(n => n.toLowerCase().includes(q));
      names.sort((a, b) => a.localeCompare(b, 'fr'));
      if (!names.length) {
        ls.innerHTML = '<p style="color:#999;text-align:center;margin-top:40px">Aucun élément.</p>';
      }
      names.forEach(n => {
        const r = document.createElement('div');
        r.className = 'row' + (sel === n ? ' on' : '');
        r.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;border-bottom:1px solid #f0f0f0';
        const sz = (OS.fs.d.f[n] || '').length;
        r.innerHTML = `<span style="font-size:18px">📄</span>
          <span style="flex:1">${n}</span>
          <span style="color:#888;font-size:11px">${sz} o</span>`;
        r.onclick = () => { sel = n; render(); };
        r.ondblclick = () => OS.open('notepad', n);
        r.oncontextmenu = e => {
          e.preventDefault(); sel = n; render();
          OS.menu([
            ['Ouvrir', () => OS.open('notepad', n)],
            ['Renommer', () => {
              const nn = prompt('Nouveau nom :', n);
              if (nn && nn.trim() && nn !== n && !(nn in OS.fs.d.f)) {
                OS.fs.d.f[nn] = OS.fs.d.f[n]; delete OS.fs.d.f[n]; OS.fs.save();
              }
            }],
            ['Supprimer', () => {
              if (confirm(`Supprimer « ${n} » ?`)) OS.fs.del(n);
            }]
          ], e.clientX, e.clientY);
        };
        ls.appendChild(r);
      });
      stt.textContent = `${names.length} élément${names.length > 1 ? 's' : ''}`;
    };

    search.oninput = render;
    OS.onFs(box, render);
    render();
  }
});
