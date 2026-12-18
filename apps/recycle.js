OS.register({
  id: 'recycle', name: 'Corbeille', icon: '🗑️', w: 460, h: 340,
  render(box) {
    box.innerHTML = `
      <div class="tb">
        <button class="e">Vider la corbeille</button>
        <span style="margin-left:auto;color:#666;font-size:12px" class="cnt"></span>
      </div>
      <div class="ls" style="flex:1;overflow:auto;background:#fafafa"></div>
      <div class="st" style="padding:4px 10px;font-size:11px;color:#666;border-top:1px solid #ddd;background:#f7f7f7">Double-clic : restaurer · clic droit : options</div>`;
    const ls = box.querySelector('.ls'), cnt = box.querySelector('.cnt');
    box.querySelector('.e').onclick = () => {
      const n = Object.keys(OS.fs.d.t).length;
      if (!n) return;
      if (confirm(`Vider la corbeille (${n} élément${n > 1 ? 's' : ''}) ?`)) { OS.fs.d.t = {}; OS.fs.save(); }
    };
    OS.onFs(box, () => {
      ls.innerHTML = '';
      const names = Object.keys(OS.fs.d.t).sort((a, b) => a.localeCompare(b, 'fr'));
      cnt.textContent = `${names.length} élément${names.length > 1 ? 's' : ''}`;
      if (!names.length) ls.innerHTML = '<p style="color:#999;text-align:center;margin-top:40px">La corbeille est vide.</p>';
      names.forEach(n => {
        const r = document.createElement('div');
        r.className = 'row';
        r.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;border-bottom:1px solid #f0f0f0';
        r.innerHTML = `<span style="font-size:18px">📄</span><span style="flex:1">${n}</span><small style="color:#888">${(OS.fs.d.t[n] || '').length} o</small>`;
        r.ondblclick = () => OS.fs.restore(n);
        r.oncontextmenu = e => {
          e.preventDefault();
          OS.menu([
            ['Restaurer', () => OS.fs.restore(n)],
            ['Supprimer définitivement', () => { if (confirm(`Supprimer définitivement « ${n} » ?`)) OS.fs.purge(n); }]
          ], e.clientX, e.clientY);
        };
        ls.appendChild(r);
      });
    });
  }
});
