/* Je Code — visite guidée de la première ouverture.
   Une bulle montre une partie de l'écran à la fois. Certaines étapes
   attendent une action de l'élève (ajouter une flèche, exécuter).
   Échap ou « Passer » arrête la visite ; elle se relance depuis l'aide. */
(function (JC) {
  'use strict';
  let i = -1, voile, bulle, attente = null;
  const ETAPES = [
    { titre: 'Bienvenue dans Je Code !', texte: 'On fait ton premier programme ensemble ? Ça prend une minute.', ok: 'C\'est parti' },
    { cible: '.toile-sim', titre: 'Le simulateur', texte: 'Voici le robot. Ici, tu peux essayer ton programme, même sans vrai robot.' },
    { cible: '.fl-palette [data-t=av]', avant: () => JC.app.afficherMode('fleches'), titre: 'Ajoute une flèche', texte: 'Touche la flèche « Avance » pour l\'ajouter à ta séquence. Touche-la deux fois pour avancer de 2 cases.', attendre: 'modifie', ok: null },
    { cible: '#btnExec', titre: 'Exécute ton programme', texte: 'Appuie sur « Exécuter » et regarde le robot bouger dans le simulateur.', attendre: 'execution-terminee', ok: null },
    { cible: '.onglets', titre: '6 façons de programmer', texte: 'Blocs, flèches, tracé, texte, voix et télécommande. Ton programme peut passer d\'une façon à l\'autre avec « Convertir vers… ».' },
    { cible: '#btnBt', titre: 'Ton vrai robot', texte: 'Quand tu as un robot Dash, allume-le et connecte-le ici avec Bluetooth.' },
    { cible: '#btnDefis', titre: 'Les défis', texte: 'Relève des défis, gagne des étoiles et des badges. Bonne programmation !', ok: 'Terminer' }
  ];
  function construire() {
    voile = document.createElement('div'); voile.className = 'visite-voile'; voile.hidden = true;
    bulle = document.createElement('div'); bulle.className = 'visite-bulle'; bulle.hidden = true;
    bulle.setAttribute('role', 'dialog'); bulle.setAttribute('aria-modal', 'false'); bulle.setAttribute('aria-labelledby', 'visiteTitre');
    document.body.append(voile, bulle);
    bulle.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; if (b.dataset.v === 'suivant') aller(i + 1); else finir(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && i >= 0) finir(); });
    window.addEventListener('resize', () => i >= 0 && placer());
  }
  function placer() {
    const E = ETAPES[i], c = E.cible && document.querySelector(E.cible);
    if (!c) { voile.style.cssText = ''; voile.classList.add('plein'); bulle.style.cssText = 'left:50%;top:50%;transform:translate(-50%,-50%)'; return; }
    voile.classList.remove('plein');
    const r = c.getBoundingClientRect(), m = 6;
    Object.assign(voile.style, { left: (r.left - m) + 'px', top: (r.top - m) + 'px', width: (r.width + 2 * m) + 'px', height: (r.height + 2 * m) + 'px' });
    const bw = Math.min(340, innerWidth - 24), bh = bulle.offsetHeight || 170;
    let x = r.left + r.width / 2 - bw / 2, y = r.bottom + 14;
    if (y + bh > innerHeight - 10) y = r.top - bh - 14;
    if (y < 10) { y = Math.min(innerHeight - bh - 10, r.top + 10); x = r.right + 14 > innerWidth - bw ? r.left - bw - 14 : r.right + 14; }
    bulle.style.cssText = 'width:' + bw + 'px;left:' + JC.clamp(x, 12, innerWidth - bw - 12) + 'px;top:' + JC.clamp(y, 10, innerHeight - bh - 10) + 'px';
  }
  function aller(k) {
    if (attente) { JC.bus.off && JC.bus.off(attente.ev, attente.fn); attente = null; }
    if (k >= ETAPES.length) return finir();
    i = k; const E = ETAPES[i];
    document.querySelectorAll('dialog[open]').forEach(d => d.close());
    if (E.avant) E.avant();
    const ok = E.ok === undefined ? 'Suivant' : E.ok;
    bulle.innerHTML = '<p class="visite-etape">' + (i ? 'Étape ' + i + ' sur ' + (ETAPES.length - 1) : '') + '</p><h3 id="visiteTitre">' + JC.esc(E.titre) + '</h3><p>' + JC.esc(E.texte) + '</p>' +
      '<div class="visite-boutons"><button type="button" data-v="passer">' + (i ? 'Arrêter la visite' : 'Plus tard') + '</button>' + (ok ? '<button type="button" class="go" data-v="suivant">' + ok + '</button>' : '<span class="petit visite-attente">À toi !</span>') + '</div>';
    voile.hidden = bulle.hidden = false;
    setTimeout(() => { placer(); const b = bulle.querySelector('[data-v=suivant]') || bulle.querySelector('button'); b && b.focus({ preventScroll: true }); }, 60);
    if (JC.reglages.get('lecture') && JC.reglages.get('niveau') === 'debutant') JC.lire(E.titre + '. ' + E.texte);
    if (E.attendre) {
      let fait = false;
      const fn = () => { if (fait || ETAPES[i] !== E) return; fait = true; setTimeout(() => aller(i + 1), E.attendre === 'execution-terminee' ? 600 : 900); };
      attente = { ev: E.attendre, fn }; JC.bus.on(E.attendre, fn);
    }
  }
  function finir() {
    if (attente) { JC.bus.off && JC.bus.off(attente.ev, attente.fn); attente = null; }
    i = -1; voile.hidden = bulle.hidden = true;
    try { localStorage.setItem('jecode.visite', '1'); } catch (_) { }
  }
  JC.Visite = {
    demarrer() { if (!voile) construire(); aller(0); },
    actif: () => i >= 0,
    arreter: () => { if (i >= 0) finir(); },
    dejaFaite: () => { try { return !!localStorage.getItem('jecode.visite'); } catch (_) { return true; } }
  };
})(window.JC);
