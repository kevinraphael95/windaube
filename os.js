// Noyau du simulateur. Une appli = OS.register({...}) — voir apps/about.js
const OS = { apps: {}, wins: {}, tasks: {}, z: 10, walls: [
  ['Bleu', 'radial-gradient(ellipse at 75% 65%,#5cc0ff,#0078d7 38%,#062a5c 85%)'],
  ['Nuit', 'linear-gradient(135deg,#0b1020,#26325c)'],
  ['Forêt', 'linear-gradient(135deg,#0b3d2e,#3fa56b)'],
  ['Crépuscule', 'linear-gradient(135deg,#2b1055,#d4527b)']] };
const $ = s => document.querySelector(s);

// --- persistance : 2 clés seulement ---
const K_CFG = 'windaube-cfg', K_FS = 'windaube-fs';
const readCfg = () => { try { return JSON.parse(localStorage.getItem(K_CFG)) || {}; } catch (e) { return {}; } };
const writeCfg = c => { try { localStorage.setItem(K_CFG, JSON.stringify(c)); } catch (e) {} };
const getCfg = (k, d) => { const v = readCfg()[k]; return v === undefined ? d : v; };
const setCfg = (k, v) => { const c = readCfg(); c[k] = v; writeCfg(c); };
const readFs = () => { try { return JSON.parse(localStorage.getItem(K_FS)); } catch (e) { return null; } };
const writeFs = d => { try { localStorage.setItem(K_FS, JSON.stringify(d)); } catch (e) {} };

OS.register = app => { OS.apps[app.id] = app; };

// système de fichiers virtuel : f = documents, t = corbeille, r = récents
OS.fs = {
  d: readFs() || { f: { 'fichier1.txt': 'Bonjour !', 'fichier2.txt': '' }, t: {} },
  save() { writeFs(this.d); dispatchEvent(new Event('fs')); },
  del(n) { this.d.t[n] = this.d.f[n]; delete this.d.f[n]; this.save(); },
  restore(n) { let m = n; while (m in this.d.f) m = 'copie de ' + m; this.d.f[m] = this.d.t[n]; delete this.d.t[n]; this.save(); },
  purge(n) { delete this.d.t[n]; this.save(); },
  touch(n) { const r = (this.d.r || []).filter(x => x !== n); r.unshift(n); this.d.r = r.slice(0, 20); writeFs(this.d); }
};

// sauvegarde / chargement de tous les réglages dans un fichier settings.json
OS.exportCfg = () => {
  const o = { cfg: readCfg(), fs: OS.fs.d };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' }));
  a.download = 'settings.json'; a.click();
};
OS.importCfg = (o, reload = true) => {
  if (o && o.cfg) writeCfg(o.cfg);
  if (o && o.fs) { OS.fs.d = o.fs; writeFs(o.fs); }
  if (reload) location.reload();
};

// appelle f() tout de suite puis à chaque changement de fichiers, tant que box est affichée
OS.onFs = (box, f) => { const h = () => box.isConnected ? f() : removeEventListener('fs', h); addEventListener('fs', h); f(); };
OS.user = () => getCfg('user', 'kévin');
OS.setUser = n => setCfg('user', n.trim() || 'kévin');
OS.setWall = i => { setCfg('wall', i); document.documentElement.style.setProperty('--wp', OS.walls[i][1]); };

OS.open = (id, arg) => {
  const app = OS.apps[id]; if (!app) return;
  const old = OS.wins[id];
  if (old) { old.el.classList.remove('min'); OS.focus(id); if (arg !== undefined && old.onarg) old.onarg(arg); return; }
  const el = document.createElement('div');
  el.className = 'win';
  const n = Object.keys(OS.wins).length % 8;
  Object.assign(el.style, { width: Math.min(app.w || 480, innerWidth - 16) + 'px', height: Math.min(app.h || 340, innerHeight - 56) + 'px', left: 80 + n * 28 + 'px', top: 40 + n * 28 + 'px' });
  el.innerHTML = `<div class="bar"><span>${app.icon}</span><b>${app.name}</b><button class="m">—</button><button class="z">▢</button><button class="x">✕</button></div><div class="body"></div>`;
  $('#desktop').appendChild(el);
  
  const task = OS.tasks[id]; 
  if (task) task.classList.add('open');
  
  const win = { id, el, task, close: () => OS.close(id) };
  OS.wins[id] = win;
  app.render(el.querySelector('.body'), win, arg);
  el.addEventListener('pointerdown', () => OS.focus(id));
  el.querySelector('.x').onclick = win.close;
  el.querySelector('.m').onclick = () => { el.classList.add('min'); OS.focus(null); };
  el.querySelector('.z').onclick = () => el.classList.toggle('max');
  const bar = el.querySelector('.bar');
  bar.ondblclick = e => { if (e.target === bar || e.target.tagName === 'B') el.classList.toggle('max'); };
  bar.onpointerdown = e => {
    if (e.target.tagName === 'BUTTON' || el.classList.contains('max')) return;
    const dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop;
    bar.setPointerCapture(e.pointerId);
    bar.onpointermove = m => { el.style.left = m.clientX - dx + 'px'; el.style.top = Math.max(0, m.clientY - dy) + 'px'; };
    bar.onpointerup = () => { bar.onpointermove = null; };
  };
  OS.focus(id);
};

OS.focus = id => {
  for (const k in OS.wins) {
    const on = k === id;
    OS.wins[k].el.classList.toggle('focus', on);
    if (OS.tasks[k]) OS.tasks[k].classList.toggle('active', on);
  }
  if (id) OS.wins[id].el.style.zIndex = ++OS.z;
};
OS.close = id => { const w = OS.wins[id]; if (!w) return; w.el.remove(); if (w.task) w.task.classList.remove('open', 'active'); delete OS.wins[id]; };
OS.closeAll = () => Object.keys(OS.wins).forEach(OS.close);

// menu contextuel générique : items = [[label, fonction], ...] ; up = s'ouvre vers le haut
OS.menu = (items, x, y, up) => {
  const m = $('#ctx'); m.innerHTML = '';
  items.forEach(([t, f]) => { const d = document.createElement('div'); d.textContent = t; d.onclick = () => { m.hidden = true; f(); }; m.appendChild(d); });
  m.hidden = false;
  m.style.left = Math.min(x, innerWidth - m.offsetWidth) + 'px';
  m.style.top = Math.max(0, Math.min(up ? y - m.offsetHeight : y, innerHeight - 40 - m.offsetHeight)) + 'px';
};

// alimentation : sleep | off | restart | lock | signout
OS.power = a => {
  if (a === 'off' || a === 'restart' || a === 'signout') OS.closeAll();
  if (a === 'sleep') return OS.screen('sleep');
  if (a === 'lock' || a === 'signout') return OS.screen('lock');
  OS.screen('wait', a === 'off' ? 'Arrêt en cours…' : 'Redémarrage…');
  setTimeout(() => OS.screen(a === 'off' ? 'off' : 'boot'), 2200);
};
OS.powerItems = [['Mettre en veille', () => OS.power('sleep')], ['Arrêter', () => OS.power('off')], ['Redémarrer', () => OS.power('restart')]];

// écrans plein écran : boot | lock | login | welcome | wait | sleep | off
OS.screen = (n, t) => {
  const s = $('#screen');
  $('#start').hidden = true; $('#startbtn').classList.remove('on'); $('#ctx').hidden = true;
  if (!n) { s.hidden = true; return; }
  const sp = '<div class="spin"></div>';
  s.hidden = false; s.className = n; s.onclick = null;
  s.innerHTML = {
    lock: '<div class="lt"><b id="lt"></b><span id="ld"></span></div>',
    login: `<div class="av">👤</div><h2>${OS.user()}</h2><form><input type="password" placeholder="Mot de passe" autocomplete="off"><button title="Se connecter">→</button></form><button type="button" class="pwr" title="Marche/Arrêt">⏻</button>`,
    welcome: `<h2>Bienvenue</h2>${sp}`,
    wait: `<h2>${t}</h2>${sp}`,
    boot: `<div class="logo"><i></i><i></i><i></i><i></i></div>${sp}`,
    sleep: '', off: '<small>Cliquer pour rallumer</small>'
  }[n];
  OS.tick();
  if (n === 'lock') s.onclick = () => OS.screen('login');
  if (n === 'sleep') s.onclick = () => OS.screen('lock');
  if (n === 'off') s.onclick = () => OS.screen('boot');
  if (n === 'boot') setTimeout(() => OS.screen('lock'), 2000);
  if (n === 'login') {
    s.querySelector('input').focus();
    s.querySelector('form').onsubmit = e => { e.preventDefault(); OS.screen('welcome'); setTimeout(() => OS.screen(null), 1800); };
    s.querySelector('.pwr').onclick = e => { const r = e.target.getBoundingClientRect(); OS.menu(OS.powerItems, r.left - 150, r.top, true); };
  }
};

OS.tick = () => {
  const d = new Date(), h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  $('#clock').innerHTML = h + '<br>' + d.toLocaleDateString('fr-FR');
  if ($('#lt')) { $('#lt').textContent = h; $('#ld').textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }
};

OS.boot = () => {
  OS.setWall(+getCfg('wall', 0));
  const start = $('#start');
  const toggle = v => { start.hidden = !(v ?? start.hidden); $('#startbtn').classList.toggle('on', !start.hidden); if (!start.hidden) $('#usr span').textContent = OS.user(); };
  let pos = getCfg('icons', {}) || {};
  let idx = 0;
  // icônes de bureau déplaçables (alignées sur une grille, positions sauvegardées)
  const icon = (id, ic, name, f) => {
    const d = document.createElement('div'); d.className = 'icon'; d.innerHTML = `<span>${ic}</span>${name}`;
    const rows = Math.max(1, Math.floor((innerHeight - 56) / 94)), i = idx++;
    const p = pos[id] || [8 + Math.floor(i / rows) * 86, 8 + (i % rows) * 94];
    d.style.left = p[0] + 'px'; d.style.top = p[1] + 'px';
    d.ondblclick = f;
    let moved = false;
    d.onpointerdown = e => {
      if (e.button) return;
      moved = false;
      const ox = e.clientX - d.offsetLeft, oy = e.clientY - d.offsetTop, sx = e.clientX, sy = e.clientY;
      d.setPointerCapture(e.pointerId);
      d.onpointermove = m => {
        if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 5) return;
        moved = true; d.classList.add('drag');
        d.style.left = m.clientX - ox + 'px'; d.style.top = m.clientY - oy + 'px';
      };
      d.onpointerup = () => {
        d.onpointermove = d.onpointerup = null; d.classList.remove('drag');
        if (!moved) return;
        const x = Math.max(0, Math.min(innerWidth - 84, Math.round((d.offsetLeft - 8) / 86) * 86 + 8));
        const y = Math.max(0, Math.min(innerHeight - 132, Math.round((d.offsetTop - 8) / 94) * 94 + 8));
        d.style.left = x + 'px'; d.style.top = y + 'px';
        pos[id] = [x, y]; setCfg('icons', pos);
      };
    };
    d.onclick = () => { if (!moved && matchMedia('(pointer:coarse)').matches) f(); };
    $('#desktop').appendChild(d);
  };
  
  for (const a of Object.values(OS.apps)) {
    icon(a.id, a.icon, a.name, () => OS.open(a.id));
    const t = document.createElement('div'); t.className = 'tile'; t.innerHTML = `<span>${a.icon}</span>${a.name}`;
    t.onclick = () => { OS.open(a.id); toggle(false); };
    $('#tiles .grid').appendChild(t);
    const b = document.createElement('button'); b.className = 'task'; b.textContent = a.icon; b.title = a.name;
    b.onclick = () => {
      const w = OS.wins[a.id]; if (!w) return OS.open(a.id);
      if (w.el.classList.contains('min') || !w.el.classList.contains('focus')) { w.el.classList.remove('min'); OS.focus(a.id); }
      else { w.el.classList.add('min'); OS.focus(null); }
    };
    $('#tasks').appendChild(b); OS.tasks[a.id] = b;
  }
  $('#startbtn').onclick = () => toggle();
  $('#search').onclick = () => toggle(true);
  $('#hb').onclick = () => start.classList.toggle('wide');
  $('#set').onclick = () => { OS.open('settings'); toggle(false); };
  const side = (id, items) => $(id).onclick = e => { const r = e.currentTarget.getBoundingClientRect(); OS.menu(items, $('#rail').offsetWidth, r.bottom, true); };
  side('#usr', [['Verrouiller', () => OS.power('lock')], ['Se déconnecter', () => OS.power('signout')]]);
  side('#pwb', OS.powerItems);
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('#ctx')) $('#ctx').hidden = true;
    if (!e.target.closest('#start,#startbtn,#search,#ctx')) toggle(false);
  });
  $('#desktop').oncontextmenu = e => {
    if (e.target.closest('.win')) return;
    e.preventDefault();
    OS.menu([['Actualiser', () => { const d = $('#desktop'); d.style.opacity = 0; setTimeout(() => d.style.opacity = 1, 90); }],
      ['Paramètres d’affichage', () => OS.open('settings')], ['Personnaliser', () => OS.open('settings')]], e.clientX, e.clientY);
  };
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('#ctx').hidden = true; toggle(false); }
    if ($('#screen').className === 'lock') OS.screen('login');
  });
  OS.tick(); setInterval(OS.tick, 10000);
  OS.screen('boot');
};
