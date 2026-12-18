OS.register({
  id: 'player', name: 'Patate Player', icon: '🥔', w: 780, h: 520,
  render(box) {
    box.style.cssText = 'display:flex;flex-direction:column;background:#1e1e1e;color:#eee;font:13px "Segoe UI",sans-serif';
    box.innerHTML = `
      <div style="display:flex;gap:2px;padding:4px 6px;background:#2a2a2a;font-size:12px">
        <b style="color:#ff9800">▶ Patate Player</b>
        <span style="margin-left:auto;color:#888">Menu · Audio · Vidéo · Sous-titres · Outils · Affichage · Aide</span>
      </div>
      <div style="display:flex;flex:1;overflow:hidden">
        <div class="pl" style="width:220px;background:#252525;border-right:1px solid #111;display:flex;flex-direction:column">
          <div style="padding:6px 8px;background:#1b1b1b;font-weight:600;color:#bbb">Playlist</div>
          <div class="lst" style="flex:1;overflow:auto"></div>
          <div style="padding:4px;display:flex;gap:4px;background:#1b1b1b">
            <button class="add" style="flex:1">＋ Ajouter</button>
            <button class="clr">🗑</button>
          </div>
        </div>
        <div style="flex:1;display:flex;flex-direction:column;background:#000">
          <div class="scr" style="flex:1;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden">
            <div class="placeholder" style="color:#555;font-size:14px">Aucun média</div>
          </div>
          <div style="padding:6px 10px;background:#2a2a2a">
            <div class="bar" style="height:4px;background:#444;border-radius:2px;margin-bottom:6px;cursor:pointer;position:relative">
              <div class="prog" style="width:0%;height:100%;background:#ff9800;border-radius:2px"></div>
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              <button class="play" style="font-size:16px">▶</button>
              <button class="prev">⏮</button>
              <button class="next">⏭</button>
              <span class="time" style="color:#aaa;font-size:12px;min-width:90px">00:00 / 00:00</span>
              <span style="margin-left:auto;color:#aaa">🔊</span>
              <input type="range" class="vol" min="0" max="100" value="80" style="width:80px">
            </div>
          </div>
        </div>
      </div>`;

    const $$ = s => box.querySelector(s);
    const scr = $$('.scr'), lst = $$('.lst'), prog = $$('.prog'), bar = $$('.bar'),
          time = $$('.time'), playBtn = $$('.play'), vol = $$('.vol');
    let media = [], cur = -1, audio = null, vid = null, timer = null, playing = false;

    const fmt = s => {
      if (!isFinite(s)) return '00:00';
      s = Math.max(0, Math.floor(s));
      const m = Math.floor(s / 60), r = s % 60;
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    };

    const drawList = () => {
      lst.innerHTML = '';
      if (!media.length) { lst.innerHTML = '<p style="color:#666;padding:10px">Playlist vide</p>'; return; }
      media.forEach((m, i) => {
        const d = document.createElement('div');
        d.style.cssText = `padding:6px 10px;cursor:pointer;border-bottom:1px solid #1b1b1b;font-size:12px;color:${i === cur ? '#ff9800' : '#ccc'}`;
        d.textContent = (i === cur ? '▶ ' : '♪ ') + m.name;
        d.onclick = () => load(i);
        lst.appendChild(d);
      });
    };

    const stop = () => {
      if (audio) { audio.pause(); audio = null; }
      if (vid) { vid.pause(); vid = null; }
      playing = false; playBtn.textContent = '▶';
      if (timer) clearInterval(timer);
    };

    const load = i => {
      stop();
      cur = i; drawList();
      const m = media[i];
      scr.innerHTML = '';
      if (m.type === 'video') {
        vid = document.createElement('video');
        vid.src = m.src; vid.style.cssText = 'max-width:100%;max-height:100%;background:#000';
        vid.volume = vol.value / 100;
        scr.appendChild(vid);
        vid.onloadedmetadata = () => time.textContent = '00:00 / ' + fmt(vid.duration);
        vid.ontimeupdate = () => {
          const p = (vid.currentTime / vid.duration) * 100 || 0;
          prog.style.width = p + '%';
          time.textContent = fmt(vid.currentTime) + ' / ' + fmt(vid.duration);
        };
        vid.onended = () => next();
      } else if (m.type === 'audio') {
        audio = new Audio(m.src);
        audio.volume = vol.value / 100;
        scr.innerHTML = `<div style="color:#888;text-align:center"><div style="font-size:64px">🎵</div><div style="margin-top:10px">${m.name}</div></div>`;
        audio.onloadedmetadata = () => time.textContent = '00:00 / ' + fmt(audio.duration);
        audio.ontimeupdate = () => {
          const p = (audio.currentTime / audio.duration) * 100 || 0;
          prog.style.width = p + '%';
          time.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration);
        };
        audio.onended = () => next();
      } else {
        scr.innerHTML = `<div class="placeholder" style="color:#555">Aucun média</div>`;
        time.textContent = '00:00 / 00:00';
        prog.style.width = '0%';
      }
    };

    const toggle = () => {
      const el = vid || audio;
      if (!el) return;
      if (playing) { el.pause(); playing = false; playBtn.textContent = '▶'; }
      else { el.play(); playing = true; playBtn.textContent = '⏸'; }
    };

    const next = () => { if (cur < media.length - 1) load(cur + 1); else stop(); };
    const prev = () => { if (cur > 0) load(cur - 1); };

    playBtn.onclick = toggle;
    $$('.next').onclick = next;
    $$('.prev').onclick = prev;
    vol.oninput = () => {
      if (audio) audio.volume = vol.value / 100;
      if (vid) vid.volume = vol.value / 100;
    };
    bar.onclick = e => {
      const r = bar.getBoundingClientRect(), p = (e.clientX - r.left) / r.width;
      const el = vid || audio;
      if (el && isFinite(el.duration)) el.currentTime = p * el.duration;
    };

    $$('.add').onclick = () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'audio/*,video/*'; inp.multiple = true;
      inp.onchange = () => {
        [...inp.files].forEach(f => {
          media.push({ name: f.name, type: f.type.startsWith('video') ? 'video' : 'audio', src: URL.createObjectURL(f) });
        });
        drawList();
        if (cur < 0 && media.length) load(0);
      };
      inp.click();
    };
    $$('.clr').onclick = () => { stop(); media = []; cur = -1; drawList(); scr.innerHTML = '<div class="placeholder" style="color:#555">Aucun média</div>'; time.textContent = '00:00 / 00:00'; prog.style.width = '0%'; };

    // charge quelques démos audio synthétiques (Web Audio) pour que ce ne soit pas vide au départ
    const demos = [
      { name: 'Démo - bip doux (généré)', type: 'audio', src: null },
      { name: 'Démo - mélodie (générée)', type: 'audio', src: null }
    ];
    media.push(...demos);
    drawList();
    // si on clique sur une démo sans src, on joue un petit motif généré
    lst.addEventListener('click', e => {
      const i = media.findIndex(m => m.name === (e.target.textContent || '').replace(/^[▶♪] /, ''));
      if (i < 0) return;
      const m = media[i];
      if (m.src) return;
      stop(); cur = i; drawList();
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const notes = [440, 523, 659, 784, 659, 523];
        let t = ctx.currentTime;
        notes.forEach((f, k) => {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.frequency.value = f; o.type = 'sine';
          g.gain.setValueAtTime(0.001, t);
          g.gain.exponentialRampToValueAtTime(0.15, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
          o.connect(g).connect(ctx.destination);
          o.start(t); o.stop(t + 0.4); t += 0.35;
        });
        playing = true; playBtn.textContent = '⏸';
        const dur = notes.length * 0.35;
        const start = Date.now();
        timer = setInterval(() => {
          const e = (Date.now() - start) / 1000;
          const p = Math.min(100, e / dur * 100);
          prog.style.width = p + '%';
          time.textContent = fmt(e) + ' / ' + fmt(dur);
          if (e >= dur) { clearInterval(timer); playing = false; playBtn.textContent = '▶'; prog.style.width = '100%'; }
        }, 100);
      } catch (err) {}
    });
  }
});
