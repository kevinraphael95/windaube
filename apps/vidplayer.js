OS.register({
  id: 'player', name: 'Patate Player', icon: '🥔', w: 880, h: 560,
  render(box) {
    box.style.cssText = 'display:flex;flex-direction:column;position:relative;background:#fff;color:#000;font:13px "Segoe UI",sans-serif;outline:none;user-select:none';
    box.tabIndex = 0;
    box.innerHTML = `
      <style>
        .pp-b{background:none;border:0;font-size:15px;width:30px;height:28px;cursor:pointer;color:#333;border-radius:2px;padding:0;line-height:1}
        .pp-b:hover{background:#e5f3ff}.pp-b.on{background:#cce8ff}
        .pp-m{padding:4px 9px;cursor:default}.pp-m:hover{background:#e5f3ff}
        .pp-li{padding:5px 10px;cursor:default;font-size:12px;border-bottom:1px solid #eee;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .pp-li:hover{background:#e5f3ff}.pp-li.cur{color:#e65100;font-weight:600}
        .pp-fx label{display:flex;align-items:center;gap:8px;margin:6px 0}.pp-fx label span{width:78px}
      </style>
      <div class="mb" style="display:flex;background:#fff;border-bottom:1px solid #e5e5e5;padding:1px 2px">
        ${['Média', 'Lecture', 'Audio', 'Vidéo', 'Sous-titres', 'Outils', 'Vue', 'Aide'].map(n => `<span class="pp-m">${n}</span>`).join('')}
      </div>
      <div class="main" style="display:flex;flex:1;min-height:0">
        <div class="pl" style="display:none;width:250px;flex-direction:column;background:#fff;border-right:1px solid #ddd">
          <div style="padding:6px 10px;background:#f3f3f3;border-bottom:1px solid #ddd;font-weight:600">Liste de lecture</div>
          <div class="lst" style="flex:1;overflow:auto"></div>
          <div style="padding:4px;display:flex;gap:4px;background:#f3f3f3;border-top:1px solid #ddd">
            <button class="add" style="flex:1">＋ Ajouter</button>
            <button class="clr" title="Vider la liste">🗑</button>
          </div>
        </div>
        <div class="scr" style="flex:1;position:relative;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden;min-width:0">
          <video class="v" style="width:100%;height:100%;object-fit:contain;background:#000"></video>
          <div class="logo" style="position:absolute;font-size:120px;line-height:1;pointer-events:none">🥔</div>
          <div class="art" style="position:absolute;display:none;flex-direction:column;align-items:center;gap:10px;color:#aaa;text-align:center;padding:20px;pointer-events:none"></div>
        </div>
      </div>
      <div class="ctl" style="background:#f4f4f4;border-top:1px solid #ddd;padding:4px 8px 6px;left:0;right:0;bottom:0;transition:opacity .25s">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="tl" style="font-size:11px;color:#444;min-width:44px">--:--</span>
          <div class="sk" style="flex:1;height:16px;display:flex;align-items:center;cursor:pointer">
            <div style="height:6px;width:100%;background:#d0d0d0;border-radius:3px;overflow:hidden"><div class="pg" style="height:100%;width:0;background:#ff9800"></div></div>
          </div>
          <span class="tr" style="font-size:11px;color:#444;min-width:44px;text-align:right">--:--</span>
        </div>
        <div style="display:flex;align-items:center;gap:2px;margin-top:2px">
          <button class="pp-b play" title="Lecture (Espace)" style="font-size:17px">▶</button>
          <button class="pp-b prev" title="Précédent">⏮</button>
          <button class="pp-b stop" title="Stop">⏹</button>
          <button class="pp-b next" title="Suivant">⏭</button>
          <span style="width:10px"></span>
          <button class="pp-b fs" title="Plein écran (F)">⛶</button>
          <button class="pp-b fx" title="Effets et filtres">🎚</button>
          <span style="width:10px"></span>
          <button class="pp-b pls" title="Liste de lecture">☰</button>
          <button class="pp-b lp" title="Répéter">🔁</button>
          <button class="pp-b sh" title="Lecture aléatoire">🔀</button>
          <span class="nm" style="flex:1;margin:0 12px;color:#555;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span>
          <button class="pp-b mu" title="Muet (M)">🔊</button>
          <div class="vb" style="width:90px;height:16px;cursor:pointer;clip-path:polygon(0 100%,100% 100%,100% 0)"></div>
          <span class="vp" style="width:38px;font-size:11px;color:#555;text-align:right">80%</span>
        </div>
      </div>`;

    const $$ = s => box.querySelector(s);
    const v = $$('.v'), scr = $$('.scr'), lst = $$('.lst'), pl = $$('.pl'), logo = $$('.logo'), art = $$('.art'), ctl = $$('.ctl'), mb = $$('.mb');
    const pg = $$('.pg'), tl = $$('.tl'), tr = $$('.tr'), playBtn = $$('.play'), nm = $$('.nm');
    const winTitle = () => { const w = box.closest('.win'); return w && w.querySelector('.bar b'); };

    let media = [], cur = -1, stopped = true, loop = 0, shuffle = false, speed = 1, muted = false, fit = 'contain';
    let vol = +getCfg('player-vol', 0.8); if (!(vol >= 0 && vol <= 1)) vol = 0.8;
    let fsOn = false, idle = null;
    const fx = { b: 100, c: 100, s: 100 };

    const fmt = s => {
      if (!isFinite(s) || s < 0) return '--:--';
      s = Math.floor(s);
      const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
      const p = n => String(n).padStart(2, '0');
      return h ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`;
    };

    /* ---------- démos : WAV générés ---------- */
    const makeWav = (notes, dur, vibrato) => {
      const rate = 22050, n = Math.floor(notes.length * dur * rate), buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 2, true);
      const per = Math.floor(dur * rate);
      for (let i = 0; i < n; i++) {
        const k = Math.floor(i / per), t = (i % per) / rate, f = notes[k];
        const env = Math.min(1, t / 0.02) * Math.exp(-t * (vibrato ? 5 : 2.5));
        dv.setInt16(44 + i * 2, Math.sin(2 * Math.PI * f * t) * env * 0.4 * 32767, true);
      }
      return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    };
    const addDemos = () => {
      media.push({ name: 'Démo - bip doux (généré).wav', src: makeWav([660, 660], 0.6, false), own: true });
      media.push({ name: 'Démo - mélodie (générée).wav', src: makeWav([440, 523, 659, 784, 659, 523], 0.4, true), own: true });
      drawList();
    };

    /* ---------- affichage ---------- */
    const setTitle = t => { const b = winTitle(); if (b) b.textContent = t ? t + ' - Patate Player' : 'Patate Player'; nm.textContent = t || ''; };
    const drawList = () => {
      lst.innerHTML = '';
      if (!media.length) { lst.innerHTML = '<p style="color:#888;padding:10px;font-size:12px">Liste vide. Clique sur « Ajouter » ou glisse des fichiers ici.</p>'; return; }
      media.forEach((m, i) => {
        const d = document.createElement('div');
        d.className = 'pp-li' + (i === cur && !stopped ? ' cur' : '');
        d.textContent = (i === cur && !stopped ? '▶ ' : '♪ ') + m.name;
        d.title = m.name;
        d.ondblclick = () => load(i);
        d.oncontextmenu = e => {
          e.preventDefault();
          OS.menu([['Lire', () => load(i)], ['Retirer de la liste', () => removeAt(i)]], e.clientX, e.clientY);
        };
        lst.appendChild(d);
      });
    };
    const updateTime = () => {
      const d = v.duration, c = v.currentTime;
      if (stopped || !isFinite(d)) { pg.style.width = '0'; tl.textContent = stopped ? '--:--' : fmt(c); tr.textContent = '--:--'; return; }
      pg.style.width = (c / d * 100) + '%'; tl.textContent = fmt(c); tr.textContent = fmt(d);
    };
    const updateVol = () => {
      const p = muted ? 0 : vol * 100;
      $$('.vb').style.background = `linear-gradient(to right,#ff9800 ${p}%,#d0d0d0 ${p}%)`;
      $$('.vp').textContent = Math.round(p) + '%';
      $$('.mu').textContent = muted || vol === 0 ? '🔇' : '🔊';
    };
    const updateToggles = () => {
      $$('.lp').textContent = loop === 2 ? '🔂' : '🔁';
      $$('.lp').classList.toggle('on', loop > 0);
      $$('.sh').classList.toggle('on', shuffle);
      $$('.pls').classList.toggle('on', pl.style.display !== 'none');
      $$('.fx').classList.toggle('on', !!box.querySelector('.pp-fx'));
    };
    const applyFx = () => { v.style.filter = `brightness(${fx.b}%) contrast(${fx.c}%) saturate(${fx.s}%)`; };

    /* ---------- lecture ---------- */
    const clearTracks = () => v.querySelectorAll('track').forEach(t => t.remove());
    const load = (i, play = true) => {
      const m = media[i]; if (!m) return;
      cur = i; stopped = false; clearTracks();
      v.src = m.src; v.playbackRate = speed;
      art.style.display = 'none'; logo.style.display = 'none';
      setTitle(m.name); drawList();
      if (play) v.play().catch(() => {});
    };
    const stop = () => {
      v.pause(); v.removeAttribute('src'); v.load(); clearTracks();
      stopped = true; art.style.display = 'none'; logo.style.display = '';
      setTitle(''); updateTime(); drawList(); playBtn.textContent = '▶';
    };
    const toggle = () => {
      if (stopped || !v.getAttribute('src')) { if (media.length) load(cur < 0 ? 0 : cur); return; }
      if (v.paused) v.play().catch(() => {}); else v.pause();
    };
    const nextIdx = auto => {
      if (!media.length) return -1;
      if (shuffle && media.length > 1) { let r; do r = Math.floor(Math.random() * media.length); while (r === cur); return r; }
      if (cur < media.length - 1) return cur + 1;
      return (loop === 1 || !auto) ? 0 : -1;
    };
    const next = auto => { const n = nextIdx(auto === true); if (n >= 0) load(n); else stop(); };
    const prev = () => {
      if (!media.length) return;
      if (!stopped && v.currentTime > 3) { v.currentTime = 0; return; }
      load(cur > 0 ? cur - 1 : 0);
    };
    const seek = d => { if (!stopped && isFinite(v.duration)) v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + d)); };
    const removeAt = i => {
      const wasCur = i === cur;
      if (media[i].own || media[i].blob) { try { URL.revokeObjectURL(media[i].src); } catch (e) {} }
      media.splice(i, 1);
      if (wasCur) { cur = -1; stop(); } else if (i < cur) cur--;
      drawList();
    };
    const setVol = x => {
      vol = Math.max(0, Math.min(1, x)); muted = false;
      v.volume = vol; v.muted = false; setCfg('player-vol', vol); updateVol();
    };
    const setMute = () => { muted = !muted; v.muted = muted; updateVol(); };

    v.onplay = () => { playBtn.textContent = '⏸'; drawList(); };
    v.onpause = () => { playBtn.textContent = '▶'; };
    v.onloadedmetadata = () => {
      if (!v.videoWidth) {
        art.innerHTML = '<div style="font-size:84px;line-height:1">🎵</div><div style="font-size:15px;max-width:80%;word-break:break-word"></div>';
        art.lastChild.textContent = (media[cur] || {}).name || '';
        art.style.display = 'flex';
      }
      updateTime();
    };
    v.ontimeupdate = () => {
      if (!box.isConnected) { v.pause(); v.removeAttribute('src'); media.forEach(m => { if (m.own || m.blob) try { URL.revokeObjectURL(m.src); } catch (e) {} }); return; }
      updateTime();
    };
    v.ondurationchange = updateTime;
    v.onerror = () => {
      if (!v.getAttribute('src')) return;
      art.innerHTML = '<div style="font-size:60px;line-height:1">⚠️</div><div style="font-size:14px">Lecture impossible (format non pris en charge)</div>';
      art.style.display = 'flex';
    };
    v.onended = () => { if (loop === 2) { v.currentTime = 0; v.play().catch(() => {}); return; } next(true); };

    /* ---------- fichiers ---------- */
    const isMedia = f => /^(audio|video)\//.test(f.type) || /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|mp4|webm|mkv|mov|avi|m4v|ogv)$/i.test(f.name);
    const addFiles = fl => {
      const ok = [...fl].filter(isMedia);
      if (!ok.length) return;
      const first = media.length;
      ok.forEach(f => media.push({ name: f.name, src: URL.createObjectURL(f), blob: true }));
      drawList();
      if (stopped) load(first);
    };
    const pick = (accept, multi, dir, cb) => {
      const i = document.createElement('input');
      i.type = 'file'; if (accept) i.accept = accept; i.multiple = !!multi; if (dir) i.webkitdirectory = true;
      i.onchange = () => cb([...i.files]); i.click();
    };
    const openUrl = () => {
      const u = (prompt('Adresse du média (URL) :') || '').trim();
      if (!u) return;
      media.push({ name: u.split('/').pop() || u, src: u }); drawList();
      if (stopped) load(media.length - 1);
    };
    const addSub = () => pick('.srt,.vtt', false, false, async fl => {
      const f = fl[0]; if (!f || stopped) return;
      let t = await f.text();
      if (!/^\s*WEBVTT/.test(t)) t = 'WEBVTT\n\n' + t.replace(/\r/g, '').replace(/(\d+:\d+:\d+),(\d+)/g, '$1.$2');
      const url = URL.createObjectURL(new Blob([t], { type: 'text/vtt' }));
      clearTracks();
      const tk = document.createElement('track'); tk.kind = 'subtitles'; tk.label = f.name; tk.src = url; tk.default = true;
      v.appendChild(tk); tk.track.mode = 'showing';
    });
    const shot = () => {
      if (!v.videoWidth) return;
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'capture.png'; a.click(); });
    };
    const info = () => {
      if (stopped) return;
      alert(`${(media[cur] || {}).name}\nDurée : ${fmt(v.duration)}\n` + (v.videoWidth ? `Résolution : ${v.videoWidth}×${v.videoHeight}` : 'Audio uniquement'));
    };

    /* ---------- plein écran ---------- */
    const applyFs = () => {
      fsOn = document.fullscreenElement === box;
      mb.style.display = fsOn ? 'none' : 'flex';
      if (fsOn) { pl.style.display = 'none'; ctl.style.position = 'absolute'; }
      else { ctl.style.position = ''; ctl.style.opacity = 1; scr.style.cursor = ''; }
      updateToggles();
      if (fsOn) wake();
    };
    const wake = () => {
      if (!fsOn) return;
      ctl.style.opacity = 1; ctl.style.pointerEvents = ''; scr.style.cursor = '';
      clearTimeout(idle);
      idle = setTimeout(() => { if (fsOn && !v.paused) { ctl.style.opacity = 0; ctl.style.pointerEvents = 'none'; scr.style.cursor = 'none'; } }, 2500);
    };
    const fullscreen = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
    };
    document.addEventListener('fullscreenchange', function h() { if (!box.isConnected) return document.removeEventListener('fullscreenchange', h); applyFs(); });
    box.addEventListener('mousemove', wake);

    /* ---------- effets ---------- */
    const fxPanel = () => {
      const old = box.querySelector('.pp-fx');
      if (old) { old.remove(); return updateToggles(); }
      const p = document.createElement('div');
      p.className = 'pp-fx';
      p.style.cssText = 'position:absolute;top:34px;right:12px;z-index:4;background:#f0f0f0;border:1px solid #888;box-shadow:0 4px 16px rgba(0,0,0,.35);padding:10px 14px;width:290px';
      p.innerHTML = '<b>Effets et filtres vidéo</b>' +
        [['b', 'Luminosité'], ['c', 'Contraste'], ['s', 'Saturation']].map(([k, t]) => `<label><span>${t}</span><input type="range" min="0" max="200" value="${fx[k]}" data-k="${k}" style="flex:1"></label>`).join('') +
        '<div style="text-align:right;margin-top:8px"><button class="rs">Réinitialiser</button> <button class="cl">Fermer</button></div>';
      p.querySelectorAll('input').forEach(i => { i.oninput = () => { fx[i.dataset.k] = +i.value; applyFx(); }; });
      p.querySelector('.rs').onclick = () => { fx.b = fx.c = fx.s = 100; p.querySelectorAll('input').forEach(i => { i.value = 100; }); applyFx(); };
      p.querySelector('.cl').onclick = () => { p.remove(); updateToggles(); };
      box.appendChild(p); updateToggles();
    };

    /* ---------- menus ---------- */
    const togglePl = () => { pl.style.display = pl.style.display === 'none' ? 'flex' : 'none'; updateToggles(); };
    const cycleLoop = () => { loop = (loop + 1) % 3; updateToggles(); };
    const loopLbl = () => ['non', 'liste', 'un seul'][loop];
    const setSpeed = s => { speed = s; v.playbackRate = s; };
    const menus = [
      () => [['Ouvrir un fichier…', () => pick('audio/*,video/*', true, false, addFiles)], ['Ouvrir un dossier…', () => pick('', true, true, fl => addFiles(fl.sort((a, b) => a.webkitRelativePath.localeCompare(b.webkitRelativePath, 'fr', { numeric: true }))))], ['Ouvrir un flux réseau…', openUrl], ['Ajouter les démos', addDemos], ['Quitter', () => OS.close('player')]],
      () => [['Lecture / Pause', toggle], ['Stop', stop], ['Précédent', prev], ['Suivant', () => next()], ['Saut avant (10 s)', () => seek(10)], ['Saut arrière (10 s)', () => seek(-10)],
        ...[[0.5, '0,5×'], [1, 'normale'], [1.5, '1,5×'], [2, '2×']].map(([s, l]) => ['Vitesse : ' + l + (speed === s ? ' ✓' : ''), () => setSpeed(s)]),
        ['Répéter : ' + loopLbl(), cycleLoop], ['Aléatoire : ' + (shuffle ? 'oui' : 'non'), () => { shuffle = !shuffle; updateToggles(); }]],
      () => [['Volume +', () => setVol(vol + 0.05)], ['Volume −', () => setVol(vol - 0.05)], [muted ? 'Réactiver le son' : 'Muet', setMute]],
      () => [['Plein écran', fullscreen], ['Mode : ' + (fit === 'contain' ? 'ajuster à la fenêtre' : 'remplir'), () => { fit = fit === 'contain' ? 'cover' : 'contain'; v.style.objectFit = fit; }], ['Capture d’écran', shot]],
      () => [['Ajouter un fichier de sous-titres…', addSub], ['Désactiver les sous-titres', clearTracks]],
      () => [['Effets et filtres…', fxPanel], ['Informations sur le média', info]],
      () => [['Liste de lecture', togglePl], ['Plein écran', fullscreen]],
      () => [['À propos de Patate Player', () => alert('Patate Player 1.0\nInspiré de VLC, mais en version patate. 🥔')]]
    ];
    box.querySelectorAll('.pp-m').forEach((s, i) => {
      s.onclick = () => { const r = s.getBoundingClientRect(); OS.menu(menus[i](), r.left, r.bottom); };
    });

    /* ---------- contrôles ---------- */
    playBtn.onclick = toggle;
    $$('.prev').onclick = prev;
    $$('.next').onclick = () => next();
    $$('.stop').onclick = stop;
    $$('.fs').onclick = fullscreen;
    $$('.fx').onclick = fxPanel;
    $$('.pls').onclick = togglePl;
    $$('.lp').onclick = cycleLoop;
    $$('.sh').onclick = () => { shuffle = !shuffle; updateToggles(); };
    $$('.mu').onclick = setMute;
    $$('.add').onclick = () => pick('audio/*,video/*', true, false, addFiles);
    $$('.clr').onclick = () => { media.forEach(mm => { if (mm.own || mm.blob) try { URL.revokeObjectURL(mm.src); } catch (e) {} }); media = []; cur = -1; stop(); drawList(); };

    const drag = (el, f) => {
      el.onpointerdown = e => {
        el.setPointerCapture(e.pointerId); f(e);
        el.onpointermove = f; el.onpointerup = () => { el.onpointermove = el.onpointerup = null; };
      };
    };
    drag($$('.sk'), e => {
      if (stopped || !isFinite(v.duration)) return;
      const r = $$('.sk').getBoundingClientRect();
      v.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * v.duration;
    });
    drag($$('.vb'), e => {
      const r = $$('.vb').getBoundingClientRect();
      setVol((e.clientX - r.left) / r.width);
    });

    scr.onclick = () => toggle();
    scr.ondblclick = fullscreen;
    [scr, pl].forEach(t => {
      t.ondragover = e => e.preventDefault();
      t.ondrop = e => { e.preventDefault(); addFiles(e.dataTransfer.files); };
    });

    box.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
      const k = e.key.toLowerCase();
      if (e.key === ' ') toggle();
      else if (e.key === 'ArrowRight') seek(5);
      else if (e.key === 'ArrowLeft') seek(-5);
      else if (e.key === 'ArrowUp') setVol(vol + 0.05);
      else if (e.key === 'ArrowDown') setVol(vol - 0.05);
      else if (k === 'f') fullscreen();
      else if (k === 'm') setMute();
      else if (k === 'n') next();
      else if (k === 'p') prev();
      else if (k === 's') stop();
      else return;
      e.preventDefault();
    });
    box.addEventListener('pointerdown', e => { if (e.target.tagName !== 'INPUT') box.focus({ preventScroll: true }); });

    v.volume = vol;
    updateVol(); updateToggles(); updateTime();
    addDemos();
  }
});
