OS.register({
  id: 'calc', name: 'Calculatrice', icon: '🧮', w: 320, h: 480,
  render(box) {
    box.style.cssText = 'background:#e6e6e6;outline:0;user-select:none;display:flex;flex-direction:column';
    box.tabIndex = 0;
    box.innerHTML = `
      <div class="c-top" style="padding:12px 16px 4px;text-align:right;font-size:12px;color:#666;height:20px;overflow:hidden"></div>
      <div class="c-d" style="padding:0 16px 10px;text-align:right;font-size:42px;font-weight:300;background:transparent;min-height:64px;overflow:hidden;white-space:nowrap">0</div>
      <div class="c-g" style="flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:3px"></div>`;

    const top = box.querySelector('.c-top'), d = box.querySelector('.c-d'), g = box.querySelector('.c-g');
    let s = '', mem = 0;

    const style = (k, bg) => {
      const b = document.createElement('button');
      b.textContent = k;
      b.style.cssText = `border:0;border-radius:4px;background:${bg};font-size:18px;cursor:pointer;transition:background .12s,transform .06s;color:#000`;
      b.onmouseenter = () => { b.style.background = bg === '#fff' ? '#e8e8e8' : 'rgba(0,0,0,.08)'; };
      b.onmouseleave = () => { b.style.background = bg; };
      b.onmousedown = () => { b.style.transform = 'scale(.96)'; };
      b.onmouseup = b.onmouseleave = () => { b.style.transform = ''; b.style.background = bg; };
      b.onclick = () => { press(k); box.focus(); };
      return b;
    };

    const press = k => {
      if (s === 'Erreur') s = '';
      if (k === 'C') { s = ''; top.textContent = ''; }
      else if (k === '⌫') s = s.slice(0, -1);
      else if (k === '±') s = s.startsWith('-') ? s.slice(1) : s && '-' + s;
      else if (k === '=') {
        const e = s.replace(/\b0+(?=\d)/g, '');
        if (e && /^[\d+\-*/.() ]+$/.test(e)) {
          try {
            const r = Function('return ' + e)();
            top.textContent = s + ' =';
            s = isFinite(r) ? String(+r.toFixed(10)) : 'Erreur';
          } catch (x) { s = 'Erreur'; top.textContent = ''; }
        } else if (e) { s = 'Erreur'; top.textContent = ''; }
      } else {
        s += k === '%' ? '/100' : k;
      }
      d.textContent = s || '0';
    };

    const keys = [
      ['%', '#fff'], ['CE', '#fff'], ['C', '#fff'], ['⌫', '#fff'],
      ['1/x', '#fff'], ['x²', '#fff'], ['√', '#fff'], ['/', '#fff'],
      ['7', '#fafafa'], ['8', '#fafafa'], ['9', '#fafafa'], ['*', '#fafafa'],
      ['4', '#fafafa'], ['5', '#fafafa'], ['6', '#fafafa'], ['-', '#fafafa'],
      ['1', '#fafafa'], ['2', '#fafafa'], ['3', '#fafafa'], ['+', '#fafafa'],
      ['±', '#fafafa'], ['0', '#fafafa'], ['.', '#fafafa'], ['=', '#0067c0']
    ];
    keys.forEach(([k, bg]) => g.appendChild(style(k, bg)));
    // bouton = blanc/bleu
    const eq = g.lastChild; eq.style.color = '#fff'; eq.style.fontWeight = '600';

    const inv = k => {
      if (k === 'CE') return 'C';
      if (k === '1/x') { if (s) { try { s = String(+(1 / Function('return ' + s)()).toFixed(10)); } catch (e) { s = 'Erreur'; } } }
      else if (k === 'x²') { if (s) { try { s = String(+(Function('return ' + s)() ** 2).toFixed(10)); } catch (e) { s = 'Erreur'; } } }
      else if (k === '√') { if (s) { try { s = String(+(Math.sqrt(Function('return ' + s)())).toFixed(10)); } catch (e) { s = 'Erreur'; } } }
      else press(k);
      d.textContent = s || '0';
    };
    g.querySelectorAll('button').forEach(b => {
      if (['1/x', 'x²', '√', 'CE'].includes(b.textContent)) b.onclick = () => { inv(b.textContent); box.focus(); };
    });

    box.onkeydown = e => {
      const k = e.key === 'Enter' ? '=' : e.key === 'Escape' ? 'C' : e.key === 'Backspace' ? '⌫' : e.key;
      if (k.length === 1 ? '0123456789+-*/.%()='.includes(k) : k === '⌫') { e.preventDefault(); press(k); }
    };
    box.focus();
  }
});
