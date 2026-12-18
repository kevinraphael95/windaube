OS.register({
  id: 'taskmgr', name: 'Gestionnaire des tâches', icon: '📊', w: 640, h: 420,
  render(box) {
    box.style.cssText = 'display:flex;flex-direction:column;background:#fff';
    box.innerHTML = `
      <div class="tb" style="gap:6px">
        <button class="k" title="Terminer la tâche">⛔ Fin de tâche</button>
        <button class="c" title="Actualiser">⟳ Actualiser</button>
        <span style="margin-left:auto;color:#666;font-size:12px" class="cnt"></span>
      </div>
      <div style="display:flex;flex:1;overflow:hidden">
        <div class="ls" style="flex:1;overflow:auto"></div>
        <div class="det" style="width:220px;border-left:1px solid #ddd;padding:10px;font-size:12px;color:#333;overflow:auto">
          <b>Détails</b>
          <div class="info" style="margin-top:8px;color:#666">Sélectionne une tâche pour voir les détails.</div>
        </div>
      </div>
      <div class="st" style="padding:4px 10px;font-size:11px;color:#666;border-top:1px solid #ddd;background:#f7f7f7"></div>`;

    const ls = box.querySelector('.ls'), info = box.querySelector('.info'),
          cnt = box.querySelector('.cnt'), stt = box.querySelector('.st');
    let sel = null;

    const up = () => {
      ls.innerHTML = '';
      const wins = Object.values(OS.wins);
      cnt.textContent = wins.length + ' tâche' + (wins.length > 1 ? 's' : '') + ' active' + (wins.length > 1 ? 's' : '');
      const apps = Object.values(OS.apps);
      const rows = [];
      // applis ouvertes
      wins.forEach(w => {
        const app = OS.apps[w.id];
        rows.push({ id: w.id, name: app ? app.name : w.id, icon: app ? app.icon : '❓', state: w.el.classList.contains('min') ? 'Réduite' : 'Ouverte', live: true });
      });
      // applis dispo mais fermées
      apps.forEach(a => {
        if (!OS.wins[a.id]) rows.push({ id: a.id, name: a.name, icon: a.icon, state: '—', live: false });
      });

      rows.forEach(r => {
        const d = document.createElement('div');
        d.className = 'row' + (sel === r.id ? ' on' : '');
        d.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 10px;cursor:pointer;border-bottom:1px solid #f0f0f0;font-size:13px';
        d.innerHTML = `<span style="font-size:18px">${r.icon}</span>
          <span style="flex:1">${r.name}</span>
          <span style="color:#888;font-size:11px">${r.state}</span>`;
        d.onclick = () => { sel = r.id; up(); };
        d.ondblclick = () => { if (r.live) { OS.focus(r.id); } };
        ls.appendChild(d);
      });
      if (!rows.length) ls.innerHTML = '<p style="color:#999;text-align:center;margin-top:40px">Aucune tâche.</p>';

      if (sel) {
        const w = OS.wins[sel], app = OS.apps[sel];
        if (w) {
          info.innerHTML = `<b>${app ? app.name : sel}</b><br>
            <small>ID : ${sel}</small><br>
            <small>État : ${w.el.classList.contains('min') ? 'Réduite' : 'Ouverte'}</small><br>
            <small>Position : ${w.el.offsetLeft} × ${w.el.offsetTop}</small><br>
            <small>Taille : ${w.el.offsetWidth} × ${w.el.offsetHeight}</small>`;
        } else {
          info.textContent = 'Application fermée.';
        }
      } else {
        info.textContent = 'Sélectionne une tâche pour voir les détails.';
      }
      stt.textContent = 'Double-clic : basculer vers la fenêtre · ⛔ : terminer la tâche';
    };

    box.querySelector('.k').onclick = () => {
      if (!sel) return alert('Sélectionne une tâche.');
      if (!OS.wins[sel]) return alert('Cette application est déjà fermée.');
      OS.close(sel); sel = null; up();
    };
    box.querySelector('.c').onclick = up;

    // rafraîchit régulièrement (toutes les 2s) pour suivre les ouvertures/fermetures
    const iv = setInterval(() => { if (!box.isConnected) return clearInterval(iv); up(); }, 2000);
    up();
  }
});
