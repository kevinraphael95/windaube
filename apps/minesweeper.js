OS.register({
  id: 'minesweeper', name: 'Démineur', icon: '💣', w: 420, h: 520,
  render(box) {
    box.style.cssText = 'display:flex;flex-direction:column;background:#c0c0c0;font:13px "Segoe UI",sans-serif;user-select:none';
    box.innerHTML = `
      <div class="tb" style="gap:6px;background:#f3f3f3">
        <button class="lvl">Niveau : Facile ▾</button>
        <button class="new">🙂 Nouvelle partie</button>
      </div>
      <div class="hud" style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:#c0c0c0;border-bottom:1px solid #999">
        <div style="background:#000;color:#f00;font:bold 20px Consolas,monospace;padding:2px 8px;min-width:56px;text-align:center" class="mines">💣 010</div>
        <button class="smile" style="font-size:22px;background:#f3f3f3;border:2px outset #fff;width:40px;height:40px">🙂</button>
        <div style="background:#000;color:#f00;font:bold 20px Consolas,monospace;padding:2px 8px;min-width:56px;text-align:center" class="timer">⏱ 000</div>
      </div>
      <div class="gridwrap" style="flex:1;overflow:auto;padding:8px;display:flex;justify-content:center;align-items:flex-start">
        <div class="grid" style="display:grid;gap:1px;background:#999;border:2px inset #fff;padding:2px"></div>
      </div>
      <div class="st" style="padding:4px 10px;font-size:11px;color:#333;background:#e6e6e6;border-top:1px solid #999"></div>`;

    const $$ = s => box.querySelector(s);
    const grid = $$('.grid'), minesEl = $$('.mines'), timerEl = $$('.timer'), smile = $$('.smile'), stt = $$('.st');

    const LEVELS = {
      Facile:  { c: 9,  r: 9,  m: 10 },
      Moyen:   { c: 16, r: 16, m: 40 },
      Expert:  { c: 30, r: 16, m: 99 }
    };

    let level = getCfg('mine-level', 'Facile');
    if (!LEVELS[level]) level = 'Facile';
    let W = 0, H = 0, M = 0;
    let cells = [], started = false, over = false, won = false, flags = 0, revealed = 0;
    let t0 = 0, timer = null, firstClick = true;

    const pad3 = n => String(Math.min(999, Math.max(0, n))).padStart(3, '0');

    const stopTimer = () => { if (timer) clearInterval(timer); timer = null; };
    const startTimer = () => {
      t0 = Date.now();
      timer = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000);
        timerEl.textContent = '⏱ ' + pad3(s);
      }, 250);
    };

    const saveState = () => {
      if (over || firstClick) return;
      setCfg('mine-state', {
        level, W, H, M, flags, revealed, started,
        cells: cells.map(c => ({ m: c.m, r: c.r, f: c.f }))
      });
      setCfg('mine-time', timer ? Math.floor((Date.now() - t0) / 1000) : 0);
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

    const placeMines = (sx, sy) => {
      const safe = new Set([idx(sx, sy)]);
      neigh(sx, sy).forEach(n => safe.add(idx(n.x, n.y)));
      const spots = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!safe.has(idx(x, y))) spots.push([x, y]);
      // Fisher-Yates
      for (let i = spots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [spots[i], spots[j]] = [spots[j], spots[i]];
      }
      for (let k = 0; k < M && k < spots.length; k++) {
        const [x, y] = spots[k];
        cells[idx(x, y)].m = true;
      }
      cells.forEach(c => { if (!c.m) c.n = neigh(c.x, c.y).filter(n => n.m).length; });
    };

    const draw = () => {
      grid.style.gridTemplateColumns = `repeat(${W}, 26px)`;
      grid.innerHTML = '';
      cells.forEach(c => {
        const d = document.createElement('div');
        d.dataset.i = c.y * W + c.x;
        d.style.cssText = 'width:26px;height:26px;display:flex;align-items:center;justify-content:center;font:bold 14px "Segoe UI",sans-serif;cursor:pointer;border:2px outset #fff;background:#c0c0c0;color:#000';
        if (c.r) {
          d.style.border = '1px solid #999';
          d.style.background = c.m && over && !won ? '#f00' : '#d9d9d9';
          if (c.m) { d.textContent = '💣'; }
          else if (c.n) {
            d.textContent = c.n;
            d.style.color = ['', '#00f', '#008000', '#f00', '#000080', '#800000', '#008080', '#000', '#808080'][c.n] || '#000';
          }
        } else if (c.f) {
          d.textContent = '🚩';
        }
        if (won && c.m && !c.f) { d.textContent = '🚩'; d.style.background = '#d9d9d9'; }
        d.oncontextmenu = e => { e.preventDefault(); flag(c); };
        d.onclick = () => reveal(c);
        grid.appendChild(d);
      });
      minesEl.textContent = '💣 ' + pad3(M - flags);
      stt.textContent = over ? (won ? '🎉 Gagné !' : '💥 Perdu… Clique sur 🙂 pour recommencer.') : (firstClick ? 'Clique sur une case pour commencer.' : 'Clic gauche : révéler · clic droit : drapeau');
    };

    const checkWin = () => {
      if (revealed === W * H - M) {
        won = true; over = true; stopTimer();
        smile.textContent = '😎';
        clearState();
        draw();
      }
    };

    const reveal = c => {
      if (over || c.f || c.r) return;
      if (firstClick) {
        firstClick = false; started = true;
        placeMines(c.x, c.y);
        startTimer();
      }
      if (c.m) {
        over = true; stopTimer(); smile.textContent = '😵';
        cells.forEach(x => { if (x.m) { x.r = true; } });
        c.r = true;
        clearState();
        draw();
        return;
      }
      const flood = stack => {
        while (stack.length) {
          const cur = stack.pop();
          if (cur.r || cur.f) continue;
          cur.r = true; revealed++;
          if (!cur.n) neigh(cur.x, cur.y).forEach(n => { if (!n.r && !n.f) stack.push(n); });
        }
      };
      flood([c]);
      checkWin();
      draw();
      saveState();
    };

    const flag = c => {
      if (over || c.r) return;
      c.f = !c.f;
      flags += c.f ? 1 : -1;
      draw();
      saveState();
    };

    const newGame = (lvl) => {
      if (lvl) {
        level = lvl;
        setCfg('mine-level', level);
      }
      clearState();
      stopTimer();
      const L = LEVELS[level];
      W = L.c; H = L.r; M = L.m;
      cells = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) cells.push({ x, y, m: false, r: false, f: false, n: 0 });
      started = false; over = false; won = false; flags = 0; revealed = 0; firstClick = true;
      smile.textContent = '🙂';
      timerEl.textContent = '⏱ 000';
      draw();
    };

    const restore = () => {
      const s = getCfg('mine-state', null);
      if (!s || !s.cells || !s.W || !s.H) return false;
      level = LEVELS[s.level] ? s.level : 'Facile';
      W = s.W; H = s.H; M = s.M; flags = s.flags || 0; revealed = s.revealed || 0;
      cells = s.cells.map((c, i) => ({
        x: i % W, y: Math.floor(i / W),
        m: !!c.m, r: !!c.r, f: !!c.f,
        n: 0
      }));
      if (!cells.every(c => 'n' in c)) {
        // recalcule les nombres
        cells.forEach(c => { c.n = c.m ? 0 : neigh(c.x, c.y).filter(n => n.m).length; });
      }
      firstClick = false; started = true; over = false; won = false;
      const t = getCfg('mine-time', 0) || 0;
      t0 = Date.now() - t * 1000;
      timer = setInterval(() => {
        const s2 = Math.floor((Date.now() - t0) / 1000);
        timerEl.textContent = '⏱ ' + pad3(s2);
      }, 250);
      timerEl.textContent = '⏱ ' + pad3(t);
      draw();
      return true;
    };

    $$('.new').onclick = () => newGame();
    $$('.lvl').onclick = e => {
      const r = e.currentTarget.getBoundingClientRect();
      OS.menu(Object.keys(LEVELS).map(k => [k + ' (' + LEVELS[k].c + '×' + LEVELS[k].r + ', ' + LEVELS[k].m + ' mines)' + (k === level ? ' ✓' : ''), () => newGame(k)]), r.left, r.bottom);
    };
    smile.onclick = () => newGame();

    if (!restore()) newGame();
  }
});
