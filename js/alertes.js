/* Je Code — alertes et batterie.
   Les alertes apparaissent en haut à droite et restent consultables avec la cloche.
   danger : reste affichée jusqu'à fermeture · attention : 10 s · info et succès : 6 s.
   La batterie est lue toutes les 60 secondes quand un robot réel est connecté. */
(function (JC) {
  'use strict';
  const $ = JC.$;
  const ICONES = {
    danger: '<path d="M12 3 2 21h20L12 3Z" fill="currentColor"/><path d="M12 10v5M12 18v.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
    attention: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 7v6M12 16.5v.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
    info: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 11v6M12 7.5v.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>',
    succes: '<circle cx="12" cy="12" r="10" fill="currentColor"/><path d="m7.5 12.5 3 3 6-6.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  const DUREES = { info: 6000, succes: 6000, attention: 10000, danger: 0 };
  const historique = [], vues = {};
  let nonLues = 0, audio = null;

  function bip(type) {
    if (!JC.reglages.get('sonAlertes') || (type !== 'danger' && type !== 'attention')) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = type === 'danger' ? 520 : 760; o.type = 'triangle';
      g.gain.setValueAtTime(.0001, audio.currentTime); g.gain.exponentialRampToValueAtTime(.18, audio.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + .35);
      o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + .4);
    } catch (_) { }
  }
  function carte(a) {
    const el = document.createElement('div');
    el.className = 'alerte ' + a.type; el.setAttribute('role', a.type === 'danger' ? 'alert' : 'status');
    el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[a.type] + '</svg><div><b>' + JC.esc(a.titre) + '</b>' + (a.texte ? '<p>' + JC.esc(a.texte) + '</p>' : '') + '</div>' +
      (a.action ? '<button type="button" class="al-action">' + JC.esc(a.action.t) + '</button>' : '') + '<button type="button" class="al-fermer" aria-label="Fermer l\'alerte">×</button>';
    el.querySelector('.al-fermer').onclick = () => fermer(a.cle);
    if (a.action) el.querySelector('.al-action').onclick = () => { fermer(a.cle); a.action.fn(); };
    return el;
  }
  function fermer(cle) { const v = vues[cle]; if (!v) return; clearTimeout(v.m); v.el.remove(); delete vues[cle]; }
  function majCloche() {
    const b = $('#btnAlertes'); if (!b) return;
    const badge = b.querySelector('.badge-n'); badge.textContent = nonLues > 9 ? '9+' : nonLues; badge.hidden = !nonLues;
    /* La cloche n'apparaît que s'il y a quelque chose à lire (rasoir d'Occam). */
    b.hidden = !nonLues && !historique.length;
    b.setAttribute('aria-label', 'Alertes' + (nonLues ? ' (' + nonLues + ' nouvelles)' : ''));
  }

  const A = JC.Alertes = {
    /* a = { type: 'danger'|'attention'|'info'|'succes', titre, texte?, cle?, action?: {t, fn} } */
    push(a) {
      a = Object.assign({ type: 'info', cle: a.titre }, a); a.heure = new Date();
      const prec = historique[0];
      if (prec && prec.cle === a.cle && a.heure - prec.heure < 15000 && vues[a.cle]) return;
      historique.unshift(a); historique.length = Math.min(historique.length, 40);
      nonLues++; majCloche(); bip(a.type);
      fermer(a.cle);
      const pile = $('#alertes'); if (!pile) return;
      const el = carte(a); pile.prepend(el);
      while (pile.children.length > 3) pile.lastChild.remove();
      vues[a.cle] = { el, m: DUREES[a.type] ? setTimeout(() => fermer(a.cle), DUREES[a.type]) : null };
    },
    fermerTout() { Object.keys(vues).forEach(fermer); },
    panneau() {
      const p = $('#panneauAlertes'); const ouvert = !p.hidden;
      if (ouvert) { p.hidden = true; return; }
      nonLues = 0; majCloche();
      p.innerHTML = '<div class="pa-tete"><b>Alertes récentes</b><button type="button" id="paVider">Effacer</button></div>' + (historique.length ? '<ul>' + historique.map(a =>
        '<li class="' + a.type + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONES[a.type] + '</svg><div><b>' + JC.esc(a.titre) + '</b>' + (a.texte ? '<span>' + JC.esc(a.texte) + '</span>' : '') +
        '<time>' + a.heure.toLocaleTimeString('fr-CA', { hour: '2-digit', minute: '2-digit' }) + '</time></div></li>').join('') + '</ul>' : '<p class="petit">Aucune alerte pour le moment.</p>');
      p.querySelector('#paVider').onclick = () => { historique.length = 0; A.fermerTout(); p.hidden = true; };
      p.hidden = false;
    },
    historique: () => historique.slice()
  };

  /* ---------- Batterie ---------- */
  const B = JC.Batterie = {
    etat: null, minuterie: null,
    async lire() {
      const r = JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null;
      if (!r || !r.batterie) { B.etat = null; B.afficher(); return null; }
      let e = null; try { e = await r.batterie(); } catch (_) { }
      if (!e && r.etatAlim) e = { etat: { 1: 'en charge', 2: 'bonne', 3: 'faible', 4: 'critique' }[r.etatAlim] };
      const avant = B.etat; B.etat = e || { inconnu: true }; B.afficher();
      if (e && !e.inconnu && (!avant || avant.etat !== e.etat)) {
        if (e.etat === 'critique') A.push({ type: 'danger', cle: 'batt', titre: 'Batterie presque vide', texte: 'Branche ou pose ' + JC.Bluetooth.nomAppareil() + ' sur son chargeur maintenant.' });
        else if (e.etat === 'faible') A.push({ type: 'attention', cle: 'batt', titre: 'Batterie faible', texte: JC.Bluetooth.nomAppareil() + ' devra bientôt être rechargé.' });
        else if (e.etat === 'en charge') A.push({ type: 'info', cle: 'batt', titre: 'Robot en charge' });
      }
      return B.etat;
    },
    texte(e) {
      if (!e) return '';
      if (e.inconnu) return 'Non transmis';
      if (e.pourcent != null) return e.pourcent + ' %';
      return { 'en charge': 'En charge', bonne: 'Bonne', faible: 'Faible', critique: 'Critique' }[e.etat] || 'Inconnue';
    },
    niveau(e) { if (!e || e.inconnu) return null; if (e.pourcent != null) return e.pourcent; return { 'en charge': 60, bonne: 80, faible: 20, critique: 6 }[e.etat] ?? null; },
    afficher() {
      const e = B.etat, z = $('#stBatt'); if (!z) return;
      const connecte = JC.Bluetooth.connecte(), n = B.niveau(e);
      z.hidden = !connecte;
      z.dataset.etat = !e || e.inconnu ? 'inconnu' : e.etat === 'critique' ? 'critique' : e.etat === 'faible' ? 'faible' : 'bon';
      z.querySelector('i').style.width = (n == null ? 0 : JC.clamp(n, 4, 100)) + '%';
      z.querySelector('small').textContent = B.texte(e);
      z.title = !e || e.inconnu ? 'Ce robot ne transmet pas son niveau de batterie à Je Code.' : 'Batterie : ' + B.texte(e) + (e.volts ? ' (' + JC.fmt(e.volts) + ' V)' : '');
      const d = $('#btBatterie'); if (d) d.textContent = connecte ? (e ? B.texte(e) + (e.volts ? ' (' + JC.fmt(e.volts) + ' V)' : '') + (e.inconnu ? ' — ce robot ne transmet pas sa batterie' : '') : 'Lecture…') : '—';
    }
  };

  /* ---------- Branchements ---------- */
  A.init = function () {
    $('#btnAlertes').onclick = e => { e.stopPropagation(); A.panneau(); };
    document.addEventListener('click', e => { const p = $('#panneauAlertes'); if (p && !p.hidden && !e.target.closest('#panneauAlertes, #btnAlertes')) p.hidden = true; });
    JC.bus.on('bt', ({ etat, message }) => {
      if (etat === 'connecte') { A.push({ type: 'succes', cle: 'bt', titre: 'Robot connecté', texte: JC.Bluetooth.nomAppareil() }); B.lire(); clearInterval(B.minuterie); B.minuterie = setInterval(B.lire, 60000); }
      if (etat === 'deconnexion') A.push({ type: 'attention', cle: 'bt', titre: 'Connexion perdue', texte: 'Je Code essaie de se reconnecter au robot. ' + (message || '') });
      if (etat === 'erreur') A.push({ type: 'danger', cle: 'bt', titre: 'Problème de connexion', texte: message, action: { t: 'Réessayer', fn: () => JC.$('#btnBt').click() } });
      if (etat === 'nonconnecte' || etat === 'erreur') { clearInterval(B.minuterie); B.etat = null; B.afficher(); }
    });
    JC.bus.on('batterie-change', () => B.lire());
    JC.bus.on('robot-perdu', () => { if (JC.Moteur.etat !== 'arret') A.push({ type: 'danger', cle: 'perdu', titre: 'Programme arrêté par sécurité', texte: 'La connexion au robot a été perdue pendant le programme.' }); });
    JC.bus.on('robot-choc', () => A.push({ type: 'info', cle: 'choc', titre: 'Le robot a heurté quelque chose' }));
    JC.bus.on('journal', ({ t, type }) => { if (type === 'erreur' && /^Oups/.test(t)) A.push({ type: 'attention', cle: 'err' + t, titre: 'Le programme s\'est arrêté', texte: t.replace(/^Oups : /, '') }); });
    /* Sécurité : si on soulève le robot pendant un programme, tout s'arrête. */
    setInterval(() => {
      const r = JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null;
      if (r && r.souleve && JC.Moteur.etat !== 'arret' && r.souleve()) {
        JC.Moteur.arreter(); A.push({ type: 'danger', cle: 'souleve', titre: 'Robot soulevé : programme arrêté', texte: 'Repose le robot sur le sol, puis relance le programme.' });
      }
    }, 300);
    B.afficher();
  };
})(window.JC);
