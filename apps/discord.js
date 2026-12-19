OS.register({
  id: 'discord', name: 'Discord', icon: '💬', w: 900, h: 600,
  render(box) {
    box.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;background:#36393f;color:#dcddde">
        <div style="display:flex;align-items:center;gap:12px;padding:6px 12px;background:#202225;border-bottom:1px solid #000;font-size:12px;flex:none">
          <b style="color:#7289da">DISCORD</b>
          <span style="margin-left:auto">👤 ${OS.user()}</span>
          <button class="open-real" style="background:#5865f2;color:#fff;border:0;padding:3px 8px;border-radius:3px;cursor:pointer;font-size:11px">Ouvrir dans un onglet</button>
        </div>
        <div style="flex:1;position:relative;min-height:0">
          <iframe src="https://discord.com/app"
            style="position:absolute;inset:0;width:100%;height:100%;border:0;background:#36393f"></iframe>
          <div class="fallback" hidden style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#36393f;color:#dcddde;text-align:center;padding:20px">
            <h2 style="font-weight:400;margin:0 0 10px">Discord bloque l'affichage intégré</h2>
            <p style="color:#b9bbbe;max-width:420px;margin:0 0 16px">
              Discord refuse d'être affiché dans une iframe.
            </p>
            <button class="open-real" style="background:#5865f2;color:#fff;border:0;padding:8px 16px;border-radius:4px;cursor:pointer;font-weight:600">
              Ouvrir Discord dans un nouvel onglet
            </button>
          </div>
        </div>
      </div>`;

    const iframe = box.querySelector('iframe');
    const fallback = box.querySelector('.fallback');

    let loaded = false;
    iframe.onload = () => { loaded = true; };
    setTimeout(() => {
      if (!loaded) { iframe.hidden = true; fallback.hidden = false; }
    }, 3000);

    box.querySelectorAll('.open-real').forEach(b => {
      b.onclick = () => window.open('https://discord.com/app', '_blank', 'noopener');
    });
  }
});
