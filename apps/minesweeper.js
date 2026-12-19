OS.register({
  id: 'minesweeper', name: 'Démineur', icon: '💣', w: 440, h: 560,
  render(box) {
    box.style.cssText = 'display:flex;flex-direction:column;background:#c0c0c0;font:13px "Segoe UI",sans-serif;user-select:none;-webkit-user-select:none';
    const BEV_OUT = 'border:3px solid;border-color:#fff #808080 #808080 #fff';
    const BEV_IN = 'border:3px solid;border-color:#808080 #fff #fff #808080';
    box.innerHTML = `
      <div class="tb" style="gap:6px;background:#f3f3f3">
        <button class="lvl">Niveau : Facile ▾</button>
      </div>
      <div style="flex:1;overflow:auto;padding:6px;background:#c0c0c0">
        <div class="panel" style="${BEV_OUT};padding:6px;display:inline-block;min-width:calc(100% - 18px);box-sizing:content-box">
          <div class="hud" style="${BEV_IN};display:flex;align-items:center;justify-content:space-between;padding:4px 6px;margin-bottom:6px;background:#c0c0c0">
            <div class="mines" style="${BEV_IN};background:#000;padding:1px;line-height:0"></div>
            <button class="smile" style="${BEV_OUT};width:42px;height:42px;padding:0;background:#c0c0c0;cursor:pointer;line-height:0"></button>
            <div class="timer" style="${BEV_IN};background:#000;padding:1px;line-height:0"></div>
          </div>
          <div style="display:flex;justify-content:center">
            <div class="grid" style="${BEV_IN};display:grid;background:#808080;touch-action:manipulation"></div>
          </div>
        </div>
      </div>
      <div class="st" style="padding:4px 10px;font-size:11px;color:#333;background:#e6e6e6;border-top:1px solid #999"></div>`;

    const $$ = s => box.querySelector(s);
    const grid = $$('.grid'), minesEl = $$('.mines'), timerEl = $$('.timer'), smile = $$('.smile'), stt = $$('.st'), lvlBtn = $$('.lvl');

    const LEVELS = {
      Facile: { c: 9,  r: 9,  m: 10, s: 34 },
      Moyen:  { c: 16, r: 16, m: 40, s: 26 },
      Expert: { c: 30, r: 16, m: 99, s: 22 }
    };
    const NUM_COL = ['', '#0000ff', '#008000', '#ff0000', '#000080', '#800000', '#008080', '#000000', '#808080'];

    /* ---------- SVG ---------- */
    const SEG_POLY = {
      a: '2,1 11,1 9,3 4,3', b: '12,2 12,10 10,9 10,4', c: '12,12 12,21 10,19 10,13',
      d: '2,22 11,22 9,20 4,20', e: '1,12 1,21 3,19 3,13', f: '1,2 1,10 3,9 3,4',
      g: '2,11.5 3.5,10 9.5,10 11,11.5 9.5,13 3.5,13'
    };
    const SEG_ON = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
    const digit = ch => {
      const on = SEG_ON[ch] || '';
      return '<svg width="20" height="36" viewBox="0 0 13 23" style="display:inline-block;margin:0 1px">' +
        Object.keys(SEG_POLY).map(k => `<polygon points="${SEG_POLY[k]}" fill="${on.includes(k) ? '#ff0000' : '#3a0000'}"/>`).join('') + '</svg>';
    };
    const led = n => {
      n = Math.max(-99, Math.min(999, n));
      const s = n < 0 ? '-' + String(-n).padStart(2, '0') : String(n).padStart(3, '0');
      return s.split('').map(digit).join('');
    };

    const FLAG = '<svg viewBox="0 0 16 16" width="100%" height="100%"><polygon points="9,2 9,8 3,5" fill="#f00"/><rect x="8.5" y="2" width="1.5" height="9" fill="#000"/><rect x="5" y="11" width="7" height="2" fill="#000"/><rect x="3" y="13" width="11" height="2" fill="#000"/></svg>';
    const MINE = '<svg viewBox="0 0 16 16" width="100%" height="100%"><g stroke="#000" stroke-width="1.4"><line x1="2" y1="8" x2="14" y2="8"/><line x1="8" y1="2" x2="8" y2="14"/><line x1="3.8" y1="3.8" x2="12.2" y2="12.2"/><line x1="12.2" y1="3.8" x2="3.8" y2="12.2"/></g><circle cx="8" cy="8" r="4.5" fill="#000"/><rect x="5.5" y="5.5" width="2" height="2" fill="#fff"/></svg>';
    const WRONG = '<svg viewBox="0 0 16 16" width="100%" height="100%"><g stroke="#000" stroke-width="1.4"><line x1="2" y1="8" x2="14" y2="8"/><line x1="8" y1="2" x2="8" y2="14"/><line x1="3.8" y1="3.8" x2="12.2" y2="12.2"/><line x1="12.2" y1="3.8" x2="3.8" y2="12.2"/></g><circle cx="8" cy="8" r="4.5" fill="#000"/><g stroke="#f00" stroke-width="1.8"><line x1="2" y1="2" x2="14" y2="14"/><line x1="14" y1="2" x2="2" y2="14"/></g></svg>';

    const face = k => {
      let eyes = '<circle cx="6" cy="7" r="1" fill="#000"/><circle cx="10" cy="7" r="1" fill="#000"/>';
      let mouth = '<path d="M4.8 9.8 Q8 12.8 11.2 9.8" stroke="#000" fill="none" stroke-width="1"/>';
      if (k === 'oh') mouth = '<circle cx="8" cy="11" r="1.3" fill="#000"/>';
      if (k === 'win') {
        eyes = '<rect x="3.2" y="5.6" width="4.2" height="2.6" fill="#000"/><rect x="8.6" y="5.6" width="4.2" height="2.6" fill="#000"/><line x1="7.4" y1="6.4" x2="8.6" y2="6.4" stroke="#000"/>';
      }
      if (k === 'dead') {
        eyes = '<g stroke="#000" stroke-width="1"><line x1="4.8" y1="5.8" x2="7.2" y2="8.2"/><line x1="7.2" y1="5.8" x2="4.8" y2="8.2"/><line x1="8.8" y1="5.8" x2="11.2" y2="8.2"/><line x1="11.2" y1="5.8" x2="8.8" y2="8.2"/></g>';
        mouth = '<path d="M4.8 12 Q8 9 11.2 12" stroke="#000" fill="none" stroke-width="1"/>';
      }
      return `<svg viewBox="0 0 16 16" width="30" height="30"><circle cx="8" cy="8" r="7" fill="#ffff00" stroke="#000" stroke-width="1"/>${eyes}${mouth}</svg>`;
    };
    const setFace = k => { smile.innerHTML = face(k); };

    /* ---------- état ---------- */
    let level = getCfg('mine-level', 'Facile');
    if (!LEVELS[level]) level = 'Facile';
    let W = 0, H = 0, M = 0, S = 30;
    let cells = [], over = false, won = false, flags = 0, revealed = 0;
    let t0 = 0, timer = null, firstClick = true;

    const elapsed = () => Math.floor((Date.now() - t0) / 1000);
    const stopTimer = () => { if (timer) clearInterval(timer); timer = null; };
    const tick = () => {
      if (!box.isConnected) { stopTimer(); return; }
      timerEl.innerHTML = led(elapsed());
    };
    const startTimer = (from = 0) => {
      stopTimer();
      t0 = Date.now() - from * 1000;
      timer = setInterval(tick, 250);
      tick();
    };

    const saveState = () => {
      if (over || firstClick) return;
      setCfg('mine-state', {
        level, W, H, M, flags, revealed,
        cells: cells.map(c => ({ m: c.m, r: c.r, f: c.f }))
      });
      setCfg('mine-time', timer ? elapsed() : 0);
    };
    const clearState = () => { setCfg('mine-state', null); setCfg('mine-time', 0); };

    const idx = (x, y) => y * W + x;
    const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
    const neigh = (x, y) => {
      const r = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (inb(nx, ny)) r.push(cells[idx(nx, ny)]);
      }
      return r;
    };
    const computeNumbers = () => cells.forEach(c => { c.n = c.m ? 0 : neigh(c.x, c.y).filter(n => n.m).length; });

    const placeMines = (sx, sy) => {
      const safe = new Set([idx(sx, sy)]);
      neigh(sx, sy).forEach(n => safe.add(idx(n.x, n.y)));
      const spots = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!safe.has(idx(x, y))) spots.push([x, y]);
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      for (let k = 0; k < M && k < spots.length; k++) cells[idx(spots[k][0], spots[k][1])].m = true;
      computeNumbers();
    };

    /* ---------- rendu ---------- */
    const draw = () => {
      grid.style.gridTemplateColumns = `repeat(${W}, ${S}px)`;
      const fs = Math.round(S * 0.62);
      const pad = Math.max(2, Math.round(S * 0.14));
      let html = '';
      for (const c of cells) {
        let style = `width:${S}px;height:${S}px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:bold ${fs}px "Segoe UI",Arial,sans-serif;cursor:default;padding:${pad}px;`;
        let inner = '';
        const showMine = over && !won && c.m && !c.f;
        const wrongFlag = over && !won && c.f && !c.m;
        if (c.r && !c.m) {
          style += 'border-top:1px solid #808080;border-left:1px solid #808080;background:#c0c0c0;';
          if (c.n) { style += `color:${NUM_COL[c.n]};`; inner = c.n; }
        } else if (showMine) {
          style += 'border-top:1px solid #808080;border-left:1px solid #808080;background:' + (c.boom ? '#f00' : '#c0c0c0') + ';';
          inner = MINE;
        } else if (wrongFlag) {
          style += 'border-top:1px solid #808080;border-left:1px solid #808080;background:#c0c0c0;';
          inner = WRONG;
        } else {
          style += 'border:3px solid;border-color:#fff #808080 #808080 #fff;background:#c0c0c0;';
          if (c.f || (won && c.m)) inner = FLAG;
        }
        html += `<div data-i="${idx(c.x, c.y)}" style="${style}">${inner}</div>`;
      }
      grid.innerHTML = html;
      minesEl.innerHTML = led(M - flags);
      stt.textContent = over
        ? (won ? '🎉 Gagné !' : '💥 Perdu… Clique sur le visage pour recommencer.')
        : (firstClick ? 'Clique sur une case pour commencer.' : 'Clic gauche : révéler · clic droit : drapeau · clic sur un chiffre : révéler autour');
    };

    /* ---------- logique ---------- */
    const checkWin = () => {
      if (revealed === W * H - M) {
        won = true; over = true; stopTimer();
        flags = M;
        setFace('win');
        clearState();
      }
    };

    const reveal = c => {
      if (over || c.f || c.r) return;
      if (firstClick) {
        firstClick = false;
        placeMines(c.x, c.y);
        startTimer();
      }
      if (c.m) {
        over = true; stopTimer(); setFace('dead');
        c.boom = true;
        clearState();
        draw();
        return;
      }
      const stack = [c];
      while (stack.length) {
        const cur = stack.pop();
        if (cur.r || cur.f) continue;
        cur.r = true; revealed++;
        if (!cur.n) neigh(cur.x, cur.y).forEach(n => { if (!n.r && !n.f) stack.push(n); });
      }
      checkWin();
      draw();
      saveState();
    };

    const flag = c => {
      if (over || c.r || firstClick) return;
      c.f = !c.f;
      flags += c.f ? 1 : -1;
      draw();
      saveState();
    };

    const chord = c => {
      if (over || !c.r || !c.n) return;
      const nb = neigh(c.x, c.y);
      if (nb.filter(n => n.f).length !== c.n) return;
      nb.forEach(n => { if (!n.r && !n.f) reveal(n); });
    };

    const newGame = lvl => {
      if (lvl) { level = lvl; setCfg('mine-level', level); }
      clearState();
      stopTimer();
      const L = LEVELS[level];
      W = L.c; H = L.r; M = L.m; S = L.s;
      cells = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells.push({ x, y, m: false, r: false, f: false, n: 0, boom: false });
      over = false; won = false; flags = 0; revealed = 0; firstClick = true;
      lvlBtn.textContent = 'Niveau : ' + level + ' ▾';
      setFace('ok');
      timerEl.innerHTML = led(0);
      draw();
    };

    const restore = () => {
      const s = getCfg('mine-state', null);
      if (!s || !s.cells || !s.W || !s.H) return false;
      level = LEVELS[s.level] ? s.level : 'Facile';
      const L = LEVELS[level];
      W = s.W; H = s.H; M = s.M; S = L.s;
      flags = s.flags || 0; revealed = s.revealed || 0;
      cells = s.cells.map((c, i) => ({ x: i % W, y: Math.floor(i / W), m: !!c.m, r: !!c.r, f: !!c.f, n: 0, boom: false }));
      computeNumbers();
      firstClick = false; over = false; won = false;
      lvlBtn.textContent = 'Niveau : ' + level + ' ▾';
      setFace('ok');
      startTimer(getCfg('mine-time', 0) || 0);
      draw();
      return true;
    };

    /* ---------- événements ---------- */
    const cellOf = e => {
      const el = e.target.closest && e.target.closest('[data-i]');
      return el ? cells[+el.dataset.i] : null;
    };

    let longFired = false, pressTimer = null;
    grid.addEventListener('pointerdown', e => {
      if (over) return;
      if (e.button === 0 || e.pointerType === 'touch') setFace('oh');
      longFired = false;
      if (e.pointerType === 'touch') {
        const c = cellOf(e);
        if (!c) return;
        pressTimer = setTimeout(() => { longFired = true; flag(c); if (navigator.vibrate) navigator.vibrate(30); }, 400);
      }
    });
    const endPress = () => { clearTimeout(pressTimer); if (!over) setFace('ok'); };
    grid.addEventListener('pointerup', endPress);
    grid.addEventListener('pointerleave', endPress);
    grid.addEventListener('pointercancel', endPress);

    grid.addEventListener('click', e => {
      if (longFired) { longFired = false; return; }
      const c = cellOf(e);
      if (!c) return;
      if (c.r) chord(c); else reveal(c);
    });
    grid.addEventListener('contextmenu', e => {
      e.preventDefault();
      const c = cellOf(e);
      if (c) flag(c);
    });
    grid.addEventListener('auxclick', e => {
      if (e.button !== 1) return;
      e.preventDefault();
      const c = cellOf(e);
      if (c) chord(c);
    });

    lvlBtn.onclick = e => {
      const r = e.currentTarget.getBoundingClientRect();
      OS.menu(Object.keys(LEVELS).map(k => [
        k + ' (' + LEVELS[k].c + '×' + LEVELS[k].r + ', ' + LEVELS[k].m + ' mines)' + (k === level ? ' ✓' : ''),
        () => newGame(k)
      ]), r.left, r.bottom);
    };
    smile.onclick = () => newGame();

    if (!restore()) newGame();
  }
});
