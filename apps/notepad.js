OS.register({
  id: 'notepad', name: 'Bloc-notes', icon: '📝', w: 560, h: 400,
  render(box, win, arg) {
    box.innerHTML = `
      <div class="tb">
        <button class="n">Nouveau</button>
        <button class="s">Enregistrer sous…</button>
        <span class="f" style="flex:1;text-align:right;color:#666;font-size:12px"></span>
      </div>
      <textarea style="flex:1;border:0;outline:0;resize:none;padding:8px;font:14px Consolas,monospace"></textarea>
      <div class="st" style="padding:3px 8px;font-size:11px;color:#666;border-top:1px solid #ddd;background:#f7f7f7;text-align:right"></div>`;

    const t = box.querySelector('textarea'), f = box.querySelector('.f'), stt = box.querySelector('.st');
    let cur = null;

    const upd = () => {
      stt.textContent = `${t.value.length} caractère${t.value.length > 1 ? 's' : ''}`;
    };

    const load = n => {
      cur = n;
      if (n) OS.fs.touch(n);
      t.value = n ? (OS.fs.d.f[n] ?? '') : getCfg('notepad', '');
      f.textContent = n || 'Sans titre';
      upd();
    };

    const neu = () => {
      cur = null;
      t.value = '';
      setCfg('notepad', '');
      f.textContent = 'Sans titre';
      upd();
    };

    win.onarg = n => n ? load(n) : neu();
    arg ? load(arg) : arg === '' ? neu() : load(null);

    // sauvegarde auto : fichier nommé -> fichier, sinon brouillon
    t.oninput = () => {
      if (cur && cur in OS.fs.d.f) {
        OS.fs.d.f[cur] = t.value;
        OS.fs.save();
      } else {
        cur = null;
        f.textContent = 'Sans titre';
        setCfg('notepad', t.value);
      }
      upd();
    };

    box.querySelector('.n').onclick = neu;

    box.querySelector('.s').onclick = () => {
      const n = (prompt('Nom du fichier', cur || 'note.txt') || '').trim();
      if (!n) return;
      if (n in OS.fs.d.f && n !== cur && !confirm('Remplacer ' + n + ' ?')) return;
      OS.fs.d.f[n] = t.value;
      OS.fs.save();
      load(n);
    };
  }
});
