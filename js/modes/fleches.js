/* Je Code — mode 2 : programmation par flèches (inspiré des robots de sol).
   Chaque tuile est une instruction ; un badge ×n la répète. On insère à
   l'endroit du curseur, on déplace par glisser-déposer ou avec les boutons. */
(function (JC) {
  'use strict';
  const ICONES = {
    av: '<path d="M24 8 L38 24 H29 V40 H19 V24 H10 Z"/>',
    re: '<path d="M24 40 L38 24 H29 V8 H19 V24 H10 Z"/>',
    ga: '<path d="M30 40 V24 a8 8 0 0 0 -8 -8 H18 V8 L4 20 L18 32 V24 h4 V40 Z"/>',
    dr: '<path d="M18 40 V24 a8 8 0 0 1 8 -8 H30 V8 L44 20 L30 32 V24 h-4 V40 Z"/>',
    dt: '<path d="M14 40 V20 a10 10 0 0 1 20 0 V26 H40 L30 38 L20 26 H26 V20 a2 2 0 0 0 -4 0 V40 Z"/>',
    dtg: '<path transform="matrix(-1 0 0 1 48 0)" d="M14 40 V20 a10 10 0 0 1 20 0 V26 H40 L30 38 L20 26 H26 V20 a2 2 0 0 0 -4 0 V40 Z"/>',
    att: '<circle cx="24" cy="26" r="14" fill="none" stroke="currentColor" stroke-width="5"/><path d="M24 18 V27 L30 31" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><rect x="19" y="5" width="10" height="5" rx="2"/>',
    stop: '<rect x="10" y="10" width="28" height="28" rx="6"/>'
  };
  /* Virages en fractions de tour : ¼ de tour = 90°, ½ tour = 180°. (« dt » = ½ tour à droite, gardé pour les anciens programmes.) */
  const NOMS = { av: 'Avancer', re: 'Reculer', ga: '¼ de tour à gauche', dr: '¼ de tour à droite', dtg: '½ tour à gauche', dt: '½ tour à droite', att: 'Attendre', stop: 'S\'arrêter' };
  const ANGLES = { ga: '90°', dr: '90°', dtg: '180°', dt: '180°' };
  const UNITE = { av: 'case', re: 'case', att: 's' };
  const svg = t => '<svg viewBox="0 0 48 48" aria-hidden="true" fill="currentColor">' + ICONES[t] + '</svg>';

  let el, liste = [], repetitions = 1, sel = -1, curseur = 0, actif = -1, glisse = -1;

  function rendre() {
    const tuiles = liste.map((f, i) => `
      ${curseur === i ? '<span class="fl-curseur" aria-hidden="true"></span>' : ''}
      <button class="fl-tuile fl-${f.t}${i === sel ? ' sel' : ''}${i === actif ? ' actif' : ''}" data-i="${i}" draggable="true" aria-label="${NOMS[f.t]}${f.n > 1 ? ' ' + f.n + ' fois' : ''}">
        ${svg(f.t)}<span class="fl-n">${f.t === 'stop' ? '' : (UNITE[f.t] ? f.n + ' ' + (UNITE[f.t] === 's' ? 's' : f.n > 1 ? 'cases' : 'case') : '×' + f.n)}</span>
      </button>`).join('');
    const s = liste[sel];
    el.querySelector('.fl-seq').innerHTML = tuiles + (curseur >= liste.length ? '<span class="fl-curseur" aria-hidden="true"></span>' : '') +
      (liste.length ? '' : '<p class="fl-vide">Touche une flèche ci-dessus pour commencer ta séquence.</p>');
    el.querySelector('.fl-outils').innerHTML = s ? `
      <span class="fl-titre">${NOMS[s.t]}</span>
      ${s.t !== 'stop' ? `<button data-a="moins" aria-label="Moins">−</button><b class="fl-val">${s.n}</b><button data-a="plus" aria-label="Plus">+</button>` : ''}
      <button data-a="gauche" aria-label="Déplacer vers la gauche">◀</button><button data-a="droite" aria-label="Déplacer vers la droite">▶</button>
      <button data-a="suppr" class="danger">Supprimer</button><button data-a="fermer">OK</button>`
      : `<span class="fl-aide">Touche une tuile pour la modifier. Touche un espace entre deux tuiles pour y insérer une flèche.</span>`;
    el.querySelector('#flRep').textContent = repetitions;
    el.querySelector('.fl-compte').textContent = liste.length + ' instruction' + (liste.length > 1 ? 's' : '');
  }
  function modifie() { rendre(); JC.bus.emit('modifie', 'fleches'); }

  const Mode = JC.ModeFleches = {
    id: 'fleches', nom: 'Flèches',
    monter(conteneur) {
      el = conteneur;
      conteneur.innerHTML = `
        <div class="fl">
          <div class="fl-palette" role="toolbar" aria-label="Flèches">
            ${Object.keys(NOMS).map(t => `<button class="fl-p fl-${t}" data-t="${t}"${ANGLES[t] ? ` title="${NOMS[t]} (${ANGLES[t]})"` : ''}>${svg(t)}<span>${NOMS[t]}</span>${ANGLES[t] ? `<small class="fl-angle">${ANGLES[t]}</small>` : ''}</button>`).join('')}
          </div>
          <div class="fl-cadre">
            <div class="fl-entete"><b>Ma séquence</b><span class="fl-compte"></span>
              <span class="fl-rep">Répéter toute la séquence <button data-r="-1" aria-label="Moins">−</button><b id="flRep">1</b><button data-r="1" aria-label="Plus">+</button> fois</span>
              <button class="fl-effacer" data-a="tout">Tout effacer</button></div>
            <div class="fl-seq" aria-live="polite"></div>
            <div class="fl-outils"></div>
          </div>
        </div>`;
      conteneur.querySelector('.fl-palette').addEventListener('click', e => {
        const b = e.target.closest('[data-t]'); if (!b) return;
        const t = b.dataset.t, prec = liste[curseur - 1];
        if (document.body.classList.contains('debutant')) JC.lire(NOMS[t]);
        if (prec && prec.t === t && t !== 'stop' && prec.n < 9 && sel === -1) prec.n++;
        else { liste.splice(curseur, 0, { t, n: 1 }); curseur++; }
        sel = -1; modifie();
      });
      const seq = conteneur.querySelector('.fl-seq');
      seq.addEventListener('click', e => {
        const t = e.target.closest('.fl-tuile');
        if (t) { const i = +t.dataset.i; sel = sel === i ? -1 : i; curseur = i + 1; rendre(); return; }
        /* clic dans un espace : placer le curseur au plus proche */
        const tuiles = [...seq.querySelectorAll('.fl-tuile')]; let pos = liste.length;
        for (const tu of tuiles) { const r = tu.getBoundingClientRect(); if (e.clientY < r.bottom && e.clientX < r.left + r.width / 2) { pos = +tu.dataset.i; break; } }
        curseur = pos; sel = -1; rendre();
      });
      seq.addEventListener('dragstart', e => { const t = e.target.closest('.fl-tuile'); if (t) { glisse = +t.dataset.i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', t.dataset.i); } catch (_) { } } });
      seq.addEventListener('dragover', e => { if (glisse >= 0) e.preventDefault(); });
      seq.addEventListener('drop', e => {
        e.preventDefault(); if (glisse < 0) return;
        const t = e.target.closest('.fl-tuile'); let dest = t ? +t.dataset.i : liste.length;
        const [x] = liste.splice(glisse, 1); if (dest > glisse) dest--; liste.splice(dest, 0, x);
        sel = dest; curseur = dest + 1; glisse = -1; modifie();
      });
      seq.addEventListener('dragend', () => { glisse = -1; });
      conteneur.querySelector('.fl-outils').addEventListener('click', e => {
        const a = e.target.closest('[data-a]'); if (!a) return; const s = liste[sel]; if (!s) return;
        switch (a.dataset.a) {
          case 'plus': s.n = Math.min(9, s.n + 1); break;
          case 'moins': s.n = Math.max(1, s.n - 1); break;
          case 'gauche': if (sel > 0) { [liste[sel - 1], liste[sel]] = [liste[sel], liste[sel - 1]]; sel--; } break;
          case 'droite': if (sel < liste.length - 1) { [liste[sel + 1], liste[sel]] = [liste[sel], liste[sel + 1]]; sel++; } break;
          case 'suppr': liste.splice(sel, 1); curseur = sel; sel = -1; break;
          case 'fermer': sel = -1; rendre(); return;
        }
        modifie();
      });
      conteneur.querySelector('.fl-entete').addEventListener('click', e => {
        const r = e.target.closest('[data-r]');
        if (r) { repetitions = JC.clamp(repetitions + +r.dataset.r, 1, 20); modifie(); }
        if (e.target.closest('[data-a="tout"]') && liste.length) JC.app.confirmer('Effacer toute la séquence ?', () => { liste = []; sel = -1; curseur = 0; repetitions = 1; modifie(); });
      });
      rendre();
    },
    etat: () => ({ fleches: JC.copie(liste), repetitions }),
    charger(etat) { liste = (etat && etat.fleches) ? JC.copie(etat.fleches) : []; repetitions = (etat && etat.repetitions) || 1; sel = -1; curseur = liste.length; if (el) rendre(); },
    versIR() {
      const corps = liste.map((f, i) => {
        switch (f.t) {
          case 'av': return { op: 'avancer', n: f.n, sens: 1, unite: 'case', src: i };
          case 're': return { op: 'avancer', n: f.n, sens: -1, unite: 'case', src: i };
          case 'ga': return { op: 'tourner', deg: -90 * f.n, src: i };
          case 'dr': return { op: 'tourner', deg: 90 * f.n, src: i };
          case 'dt': return { op: 'tourner', deg: 180 * f.n, src: i };
          case 'dtg': return { op: 'tourner', deg: -180 * f.n, src: i };
          case 'att': return { op: 'attendre', s: f.n, src: i };
          case 'stop': return { op: 'stop', src: i };
        }
      });
      const prog = JC.IR.vide();
      prog.principal = repetitions > 1 ? [{ op: 'repeter', n: repetitions, corps, src: -1 }] : corps;
      return { prog, avis: [] };
    },
    depuisIR(prog) {
      const r = JC.IR.versFleches(prog);
      liste = r.fleches; repetitions = r.repetitions; sel = -1; curseur = liste.length; if (el) rendre();
      return r.limites;
    },
    surligner(src) { actif = typeof src === 'number' ? src : -1; if (el) { el.querySelectorAll('.fl-tuile').forEach(t => t.classList.toggle('actif', +t.dataset.i === actif)); } },
    clavier(e) {
      const map = { ArrowUp: 'av', ArrowDown: 're', ArrowLeft: 'ga', ArrowRight: 'dr' };
      if (map[e.key] && el) { e.preventDefault(); el.querySelector('.fl-p[data-t="' + map[e.key] + '"]').click(); return true; }
      if ((e.key === 'Backspace' || e.key === 'Delete') && liste.length && el) { e.preventDefault(); const i = sel >= 0 ? sel : curseur - 1; if (i >= 0) { liste.splice(i, 1); curseur = i; sel = -1; modifie(); } return true; }
      return false;
    }
  };
})(window.JC);
