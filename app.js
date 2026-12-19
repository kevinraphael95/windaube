// Pour ajouter une appli : crée apps/ton-appli.js puis ajoute 'ton-appli' ici.
const APPS = ['about', 'browser', 'calculator', 'discord', 'explorer', 'minesweeper', 'notepad', 'paint', 'recycle', 'settings', 'steam', 'taskmgr', 'vidplayer'];

const tryLoad = src => new Promise(ok => {
  const s = document.createElement('script');
  s.src = src;
  s.onload = () => ok(true);
  s.onerror = () => { s.remove(); ok(false); };
  document.body.appendChild(s);
});
// cherche apps/nom.js, puis nom.js à la racine (au cas où le fichier n'est pas rangé dans apps/)
const loadApp = async n => {
  if (!(await tryLoad(`apps/${n}.js`)) && !(await tryLoad(`${n}.js`))) console.warn('Appli introuvable : ' + n + '.js (ni dans apps/, ni à la racine)');
};

(async () => {
  for (const n of APPS) await loadApp(n);
  // 1er lancement : on lit settings.json (dossier du site) comme réglages de départ
  if (!getCfg('init', '')) {
    try {
      const r = await fetch('settings.json');
      if (r.ok) OS.importCfg(await r.json(), false);
    } catch (e) {}
    setCfg('init', '1');
  }
  OS.boot();
})();
