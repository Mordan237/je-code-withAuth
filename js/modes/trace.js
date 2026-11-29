/* Je Code — mode 3 : programmation par tracé.
   L'élève dessine le chemin avec la souris ou le doigt, à partir du point de
   départ. Le tracé est ensuite converti en « avancer » et « tourner ».
   Sur la grille : le chemin suit les cases (conversion exacte).
   Libre : le chemin est simplifié en segments droits (conversion approchée). */
(function (JC) {
  'use strict';
  let el, vue, type = 'grille', traits = [], refaire = [], enCours = null, actif = -1, analyse = null;

  const depart = () => { const d = JC.Sim.monde.depart; return [d.x + .5, d.y + .5]; };
  const points = () => { const p = [depart()]; traits.forEach(t => t.forEach(q => p.push(q))); return p; };

  /* Ramer-Douglas-Peucker : garde les points qui comptent. */
  function simplifier(pts, eps) {
    if (pts.length < 3) return pts.slice();
    const [a, b] = [pts[0], pts[pts.length - 1]]; let dmax = 0, idx = 0;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L;
      if (d > dmax) { dmax = d; idx = i; }
    }
    if (dmax > eps) { const g = simplifier(pts.slice(0, idx + 1), eps), d = simplifier(pts.slice(idx), eps); return g.slice(0, -1).concat(d); }
    return [a, b];
  }

  /* Convertit le chemin en instructions et repère les limites. */
  function analyser() {
    const pts = points(), monde = JC.Sim.monde, rotLibre = JC.app.profil().capacites.rotationLibre;
    const segs = []; let h = monde.depart.dir || 0; const instr = []; let approx = false;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      const len = Math.hypot(x1 - x0, y1 - y0); if (len < .12) continue;
      let ang = Math.atan2(x1 - x0, -(y1 - y0)) * 180 / Math.PI;
      let delta = ((ang - h) % 360 + 540) % 360 - 180;
      let deltaR = type === 'grille' || !rotLibre ? Math.round(delta / 90) * 90 : Math.round(delta / 5) * 5;
      if (deltaR === -180) deltaR = 180;
      let lenR = type === 'grille' ? Math.round(len) : Math.round(len * 10) / 10;
      const approche = Math.abs(deltaR - delta) > 2.5 || Math.abs(lenR - len) > .06;
      if (approche) approx = true;
      /* le segment traverse-t-il un mur ? */
      let bloque = false; const n = Math.ceil(len * 8);
      for (let k = 1; k <= n; k++) { const t = k / n; if (JC.Sim.bloque(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) { bloque = true; break; } }
      const s = { x0, y0, x1, y1, deltaR, lenR, approche, bloque, i: segs.length };
      segs.push(s); h += deltaR;
      if (deltaR) instr.push({ op: 'tourner', deg: deltaR, src: s.i });
      if (lenR > 0) instr.push({ op: 'avancer', n: lenR, sens: 1, unite: 'case', src: s.i });
    }
    /* fusionne les « avancer » consécutifs sans virage */
    const fusion = [];
    instr.forEach(i => { const p = fusion[fusion.length - 1]; if (p && p.op === 'avancer' && i.op === 'avancer') p.n = Math.round((p.n + i.n) * 10) / 10; else fusion.push(i); });
    analyse = { segs, instr: fusion, approx, bloques: segs.filter(s => s.bloque).length };
    return analyse;
  }

  function rendreListe() {
    const a = analyser(), L = el.querySelector('.tr-liste');
    const etiq = [];
    if (!a.segs.length) etiq.push('<span class="badge">Aucun tracé</span>');
    else {
      etiq.push('<span class="badge">' + (type === 'grille' ? 'Trajectoire sur grille' : 'Trajectoire libre') + '</span>');
      etiq.push(a.bloques ? '<span class="badge rouge">Non réalisable : traverse un mur</span>' : '<span class="badge vert">Réalisable par le robot</span>');
      if (a.approx) etiq.push('<span class="badge orange">Approximation nécessaire</span>');
    }
    el.querySelector('.tr-etat').innerHTML = etiq.join('');
    L.innerHTML = a.instr.length ? a.instr.map((i, k) => {
      const s = a.segs[i.src];
      const txt = i.op === 'tourner' ? 'Tourner à ' + (i.deg < 0 ? 'gauche' : 'droite') + ' de ' + Math.abs(i.deg) + '°' : 'Avancer de ' + JC.fmt(i.n) + ' case' + (i.n > 1 ? 's' : '');
      return '<li data-src="' + i.src + '" class="' + (s.bloque ? 'bloque' : '') + (i.src === actif ? ' actif' : '') + '"><span>' + (k + 1) + '.</span> ' + txt + (s.approche ? ' <em title="valeur arrondie">≈</em>' : '') + '</li>';
    }).join('') : '<li class="vide">Dessine un chemin en partant du robot (cercle pointillé).</li>';
    JC.bus.emit('modifie', 'trace');
  }

  function surcouche(cx, X, Y, c) {
    const pts = points();
    if (pts.length > 1) {
      cx.lineCap = cx.lineJoin = 'round';
      cx.strokeStyle = 'rgba(147,51,234,.35)'; cx.lineWidth = Math.max(6, c * .22);
      cx.beginPath(); pts.forEach(([x, y], i) => i ? cx.lineTo(X(x), Y(y)) : cx.moveTo(X(x), Y(y))); cx.stroke();
      (analyse ? analyse.segs : []).forEach(s => {
        if (!s.bloque && s.i !== actif) return;
        cx.strokeStyle = s.bloque ? '#dc2626' : '#16a34a'; cx.lineWidth = Math.max(4, c * .12);
        cx.beginPath(); cx.moveTo(X(s.x0), Y(s.y0)); cx.lineTo(X(s.x1), Y(s.y1)); cx.stroke();
      });
      cx.fillStyle = '#9333ea'; pts.forEach(([x, y], i) => { if (i) { cx.beginPath(); cx.arc(X(x), Y(y), Math.max(3, c * .07), 0, 7); cx.fill(); } });
      const [fx, fy] = pts[pts.length - 1]; cx.fillStyle = '#fff'; cx.strokeStyle = '#9333ea'; cx.lineWidth = 3;
      cx.beginPath(); cx.arc(X(fx), Y(fy), Math.max(6, c * .14), 0, 7); cx.fill(); cx.stroke();
    }
    const [dx, dy] = depart(); cx.strokeStyle = '#9333ea'; cx.setLineDash([5, 4]); cx.lineWidth = 2;
    cx.beginPath(); cx.arc(X(dx), Y(dy), c * .42, 0, 7); cx.stroke(); cx.setLineDash([]);
  }

  function ajouterPoint(p) {
    if (type === 'grille') {
      const cell = [Math.floor(p[0]) + .5, Math.floor(p[1]) + .5];
      const pts = points(); let der = pts[pts.length - 1];
      if (cell[0] < 0 || cell[1] < 0 || cell[0] > JC.Sim.monde.l || cell[1] > JC.Sim.monde.h) return;
      while (der[0] !== cell[0] || der[1] !== cell[1]) {
        const nx = der[0] !== cell[0] ? der[0] + Math.sign(cell[0] - der[0]) : der[0];
        const ny = der[0] !== cell[0] ? der[1] : der[1] + Math.sign(cell[1] - der[1]);
        const q = [nx, ny];
        /* annuler un retour en arrière immédiat (gomme naturelle) */
        const avant = enCours.length > 1 ? enCours[enCours.length - 2] : null;
        if (avant && avant[0] === q[0] && avant[1] === q[1]) enCours.pop(); else enCours.push(q);
        der = q;
      }
    } else {
      const pts = points(), der = pts[pts.length - 1];
      if (Math.hypot(p[0] - der[0], p[1] - der[1]) > .06) enCours.push([JC.clamp(p[0], 0, JC.Sim.monde.l), JC.clamp(p[1], 0, JC.Sim.monde.h)]);
    }
  }

  const Mode = JC.ModeTrace = {
    id: 'trace', nom: 'Tracé',
    monter(conteneur) {
      el = conteneur;
      conteneur.innerHTML = `
        <div class="tr">
          <div class="tr-barre">
            <div class="seg" role="radiogroup" aria-label="Type de tracé">
              <button data-type="grille" aria-pressed="true">Sur la grille</button><button data-type="libre" aria-pressed="false">Libre</button></div>
            <button data-a="annuler">↶ Annuler</button><button data-a="refaire">↷ Rétablir</button><button data-a="effacer" class="danger">Effacer</button>
            <span class="tr-etat"></span>
          </div>
          <div class="tr-corps">
            <div class="tr-toile"><canvas id="toileTrace" tabindex="0" aria-label="Zone de dessin du parcours. Au clavier : les flèches ajoutent une case au chemin, Retour arrière enlève la dernière."></canvas></div>
            <div class="tr-cote"><h3>Instructions générées</h3><ol class="tr-liste"></ol>
              <p class="petit">Les valeurs marquées ≈ ont été arrondies pour que le robot puisse les suivre. Un segment rouge traverse un mur.</p></div>
          </div>
        </div>`;
      vue = new JC.Vue(conteneur.querySelector('#toileTrace'), { fantome: false });
      vue.surcouche = surcouche;
      const cv = conteneur.querySelector('#toileTrace');
      cv.style.touchAction = 'none';
      cv.addEventListener('pointerdown', e => {
        if (JC.Moteur.etat !== 'arret') return;
        e.preventDefault(); cv.setPointerCapture(e.pointerId);
        const r = cv.getBoundingClientRect(); enCours = []; traits.push(enCours); refaire = [];
        ajouterPoint(vue.versMonde(e.clientX - r.left, e.clientY - r.top));
      });
      cv.addEventListener('pointermove', e => { if (!enCours) return; const r = cv.getBoundingClientRect(); ajouterPoint(vue.versMonde(e.clientX - r.left, e.clientY - r.top)); });
      const fin = () => {
        if (!enCours) return;
        if (type === 'libre' && enCours.length) { const pts = points(); const base = pts.length - enCours.length - 1; const s = simplifier(pts.slice(base), .14).slice(1); enCours.length = 0; s.forEach(q => enCours.push(q)); }
        if (!enCours.length) traits.pop();
        enCours = null; rendreListe();
      };
      cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
      /* Alternative au dessin : les flèches du clavier ajoutent une case au chemin. */
      cv.addEventListener('keydown', e => {
        const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
        if (JC.Moteur.etat !== 'arret') return;
        if (d) {
          e.preventDefault(); e.stopPropagation();
          const pts = points(), [x, y] = pts[pts.length - 1];
          const q = [Math.floor(x) + .5 + d[0], Math.floor(y) + .5 + d[1]];
          if (q[0] < 0 || q[1] < 0 || q[0] > JC.Sim.monde.l || q[1] > JC.Sim.monde.h) return;
          traits.push([q]); refaire = []; rendreListe();
        } else if (e.key === 'Backspace' && traits.length) { e.preventDefault(); e.stopPropagation(); refaire.push(traits.pop()); rendreListe(); }
      });
      conteneur.querySelector('.tr-barre').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.type && b.dataset.type !== type) {
          const changer = () => { type = b.dataset.type; traits = []; refaire = []; majType(); rendreListe(); };
          if (traits.length) JC.app.confirmer('Changer de type de tracé efface le dessin actuel. Continuer ?', changer); else changer();
        }
        if (b.dataset.a === 'annuler' && traits.length) { refaire.push(traits.pop()); rendreListe(); }
        if (b.dataset.a === 'refaire' && refaire.length) { traits.push(refaire.pop()); rendreListe(); }
        if (b.dataset.a === 'effacer' && traits.length) JC.app.confirmer('Effacer tout le tracé ?', () => { traits = []; refaire = []; rendreListe(); });
      });
      JC.bus.on('monde', () => { if (el) rendreListe(); });
      majType(); rendreListe();
    },
    etat: () => ({ type, traits: JC.copie(traits) }),
    charger(etat) { type = (etat && etat.type) || 'grille'; traits = (etat && etat.traits) ? JC.copie(etat.traits) : []; refaire = []; if (el) { majType(); rendreListe(); } },
    versIR() {
      const a = analyser(); const prog = JC.IR.vide(); prog.principal = JC.copie(a.instr);
      const avis = [];
      if (a.approx) avis.push('Le tracé libre a été arrondi (angles par 5°, distances au dixième de case) pour devenir des instructions.');
      if (a.bloques) avis.push(a.bloques + ' segment(s) traversent un mur : le robot sera bloqué à cet endroit.');
      return { prog, avis };
    },
    depuisIR() { return ['Un programme ne peut pas être transformé en dessin : le tracé n\'a pas été modifié.']; },
    surligner(src) { actif = typeof src === 'number' ? src : -1; if (el) el.querySelectorAll('.tr-liste li[data-src]').forEach(li => li.classList.toggle('actif', +li.dataset.src === actif)); },
    redimensionner() { }
  };
  function majType() { el.querySelectorAll('[data-type]').forEach(b => b.setAttribute('aria-pressed', b.dataset.type === type)); }
})(window.JC);
