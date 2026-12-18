OS.register({
  id: 'explorer', name: 'Explorateur de fichiers', icon: '📁', w: 820, h: 520,
  render(box) {
    const F = [['Bureau', '🖥️'], ['Documents', '📄'], ['Images', '🖼️'], ['Musique', '🎵'], ['Objets 3D', '🧊'], ['Téléchargements', '⬇️'], ['Vidéos', '🎞️']];
    box.innerHTML = `
      <div class="ex-tabs"><b>Fichier</b><span>Accueil</span><span>Partage</span><span>Affichage</span></div>
      <div class="tb">
        <button class="nw">＋ Nouveau fichier</button>
        <button class="rn">Renommer</button>
        <button class="dl">Supprimer</button>
        <input class="q" placeholder="Rechercher" style="margin-left:auto;width:180px;padding:4px 8px;border:1px solid #ccc;border-radius:3px">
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
    let loc = 'Accès rapide', hist = [], fut = [], q = '', sel = null;

    const isF = l => F.some(f => f[0] === l);
    const el = (p, c, t) => { const e = document.createElement('div'); e.className = c; if (t !== undefined) e.textContent = t; p.appendChild(e); return e; };
    const go = (l, back) => {
      if (!back && l !== loc) { hist.push(loc); fut = []; }
      loc = l; q = ''; $$('.q').value = ''; sel = null; draw();
    };
    const open = n => OS.open('notepad', n);

    const fileRow = (p, n, where) => {
      const r = el(p, 'row ex-f' + (sel === n ? ' on' : ''));
      r.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;border-bottom:1px solid #f0f0f0';
      r.innerHTML = `<span style="font-size:18px">📄</span><span style="flex:1">${n}</span><small style="color:#888">${(OS.fs.d.f[n]||'').length} o</small>`;
      if (where) el(r, 'ex-w', where);
      r.onclick = () => { sel = n; draw(); };
      r.ondblclick = () => open(n);
      r.oncontextmenu = e => {
        e.preventDefault(); sel = n; draw();
        OS.menu([
          ['Ouvrir', () => open(n)],
          ['Renommer', () => {
            const nn = prompt('Nouveau nom :', n);
            if (nn && nn.trim() && nn !== n && !(nn in OS.fs.d.f)) {
              OS.fs.d.f[nn] = OS.fs.d.f[n]; delete OS.fs.d.f[n]; OS.fs.save();
            }
          }],
          ['Supprimer', () => { if (confirm(`Supprimer « ${n} » ?`)) OS.fs.del(n); }]
        ], e.clientX, e.clientY);
      };
      return r;
    };

    const tile = (p, [n, ic]) => {
      const t = el(p, 'ex-t');
      t.innerHTML = `<i>${ic}</i><div>${n}<br><small>Ce PC</small></div>`;
      t.onclick = () => { sel = null; };
      t.ondblclick = () => go(n);
    };

    function draw() {
      const nav = $$('nav'), main = $$('section'); nav.innerHTML = ''; main.innerHTML = '';
      [['Accès rapide', '⭐'], ['Ce PC', '💻'], ...F].forEach(([n, ic], i) => {
        const d = el(nav, 'nv' + (i > 1 ? ' sub' : '') + (n === loc ? ' on' : ''), ic + ' ' + n);
        d.onclick = () => go(n);
      });
      $$('.path').textContent = isF(loc) ? 'Ce PC › ' + loc : loc;
      $$('.bk').disabled = !hist.length;
      $$('.fw').disabled = !fut.length;

      const m = s => !q || s.toLowerCase().includes(q);
      let c = 0;

      if (loc === 'Accès rapide') {
        const fr = F.filter(f => ['Bureau', 'Téléchargements', 'Documents', 'Images'].includes(f[0]) && m(f[0]));
        el(main, 'ex-h', 'Dossiers fréquents (' + fr.length + ')');
        const g = el(main, 'ex-g'); fr.forEach(f => tile(g, f));

        const rec = (OS.fs.d.r || []).filter(n => n in OS.fs.d.f && m(n));
        el(main, 'ex-h', 'Fichiers récents (' + rec.length + ')');
        rec.forEach(n => fileRow(main, n, 'Ce PC\\Documents'));
        c = fr.length + rec.length;
      } else if (loc === 'Ce PC') {
        const fr = F.filter(f => m(f[0]));
        const g = el(main, 'ex-g'); fr.forEach(f => tile(g, f)); c = fr.length;
      } else if (loc === 'Documents') {
        const files = Object.keys(OS.fs.d.f).sort((a, b) => a.localeCompare(b, 'fr')).filter(m);
        files.forEach(n => fileRow(main, n)); c = files.length;
      }
      if (!c) el(main, 'ex-e', 'Ce dossier est vide.');
      $$('.ex-st').textContent = c + ' élément(s)' + (sel ? ' · sélectionné : ' + sel : '');
    }

    $$('.bk').onclick = () => { if (hist.length) { fut.push(loc); go(hist.pop(), true); } };
    $$('.fw').onclick = () => { if (fut.length) { hist.push(loc); go(fut.pop(), true); } };
    $$('.up').onclick = () => go(isF(loc) ? 'Ce PC' : 'Accès rapide');
    $$('.nw').onclick = () => {
      let n = 'Nouveau document.txt', i = 2;
      while (n in OS.fs.d.f) n = `Nouveau document (${i++}).txt`;
      OS.fs.d.f[n] = ''; OS.fs.save(); OS.open('notepad', n);
    };
    $$('.rn').onclick = () => {
      if (!sel) return;
      const nn = prompt('Nouveau nom :', sel);
      if (nn && nn.trim() && nn !== sel && !(nn in OS.fs.d.f)) {
        OS.fs.d.f[nn] = OS.fs.d.f[sel]; delete OS.fs.d.f[sel]; OS.fs.save();
      }
    };
    $$('.dl').onclick = () => { if (sel && confirm(`Supprimer « ${sel} » ?`)) OS.fs.del(sel); };
    $$('.q').oninput = e => { q = e.target.value.toLowerCase(); draw(); };

    OS.onFs(box, draw);
    draw();
  }
});
