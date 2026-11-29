/* Je Code — mode 5 : télécommande.
   Appui maintenu = le robot roule tant que le bouton est enfoncé.
   Appui simple sur les rotations = virage mesuré. La télécommande s'adapte
   aux capacités du robot choisi. Elle pilote le simulateur, et le robot réel
   quand il est connecté. */
(function (JC) {
  'use strict';
  const VIT = { lente: 100, moyenne: 200, rapide: 350 };
  let el, partie = 'tout', vitesse = 'moyenne', action = 'À l\'arrêt', dernier = { cle: '', t: 0 }, tenu = null;

  const robot = () => JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null;
  const casesParSec = () => JC.VITESSES[vitesse] / JC.reglages.get('caseCm');
  function etat(t) { action = t; if (el) el.querySelector('.tc-action').textContent = t; }
  /* Évite les commandes répétées sans le vouloir (double appui). */
  function antiRebond(cle) { const t = performance.now(); if (dernier.cle === cle && t - dernier.t < 300) return false; dernier = { cle, t }; return true; }

  function rouler(dir) {
    if (JC.Moteur.etat !== 'arret') JC.Moteur.arreter();
    JC.Sim.annulerTache();
    const r = robot(), v = VIT[vitesse];
    if (dir === 'av' || dir === 're') { const s = dir === 'av' ? 1 : -1; JC.Sim.conduite = { v: s * casesParSec(), w: 0 }; if (r) r.rouler(s * v); etat(dir === 'av' ? 'Avance' : 'Recule'); }
    else { const s = dir === 'dr' ? 1 : -1; JC.Sim.conduite = { v: 0, w: s * 90 * v / 200 }; if (r) r.pivoter(s * v * .75); etat(dir === 'dr' ? 'Tourne à droite' : 'Tourne à gauche'); }
  }
  function stop() { JC.Sim.conduite = { v: 0, w: 0 }; JC.Sim.annulerTache(); const r = robot(); if (r) r.arreter(); etat('À l\'arrêt'); }
  async function virage(deg) {
    if (!antiRebond('v' + deg)) return;
    if (JC.Moteur.etat !== 'arret') JC.Moteur.arreter();
    const r = robot(), s = Math.max(.4, Math.abs(deg) / 120);
    if (r) r.tourner(deg * JC.calib(JC.app.profil().id).rotation, s);
    etat('Virage de ' + Math.abs(deg) + '°');
    await JC.Sim.tourner(deg, s); etat('À l\'arrêt');
  }

  function rendreActions() {
    const cap = JC.app.profil().capacites, comp = cap.competences || []; const z = el.querySelector('.tc-perso'); let h = '';
    if (cap.tete) h += '<div class="tc-groupe"><h4>Tête</h4><div class="tc-puces">' + [['gauche', '◀ Gauche'], ['centre', 'Centre'], ['droite', 'Droite ▶'], ['haut', '▲ Haut'], ['bas', '▼ Bas']].map(([k, t]) => '<button data-tete="' + k + '">' + t + '</button>').join('') + '</div></div>';
    if (cap.lumieres.length) {
      const NOMS = { tout: 'Tout', oreilles: 'Oreilles', cou: 'Avant (cou)', tete: 'Dessus de la tête' };
      const parts = ['tout', 'oreilles', 'cou', 'tete'].filter(k => cap.lumieres.includes(k));
      if (!parts.includes(partie)) partie = 'tout';
      h += '<div class="tc-groupe"><h4>Lumières</h4>' + (parts.length > 1 ? '<div class="tc-puces tc-parties" role="radiogroup" aria-label="Quelle lumière ?">' + parts.map(k => '<button data-part="' + k + '" role="radio" aria-checked="' + (k === partie) + '">' + NOMS[k] + '</button>').join('') + '</div>' : '') +
        '<div class="tc-couleurs">' + Object.entries(JC.COULEURS).map(([k, c]) => '<button data-coul="' + k + '" aria-label="' + JC.NOMS_COULEURS[k] + '" title="' + JC.NOMS_COULEURS[k] + '" style="background:rgb(' + c.join(',') + ')"></button>').join('') + '</div>' +
        (comp.includes('queue') ? '<div class="tc-puces"><button data-queue aria-pressed="' + !!JC.Sim.queue + '">Lumière de la queue</button></div>' : '') + '</div>';
    }
    if (comp.includes('oeil')) {
      h += '<div class="tc-groupe tc-visage"><h4>Visage (l\'œil)</h4><div class="tc-oeil">' + JC.Visage.anneau((JC.Sim.oeil ?? 4095) & 4095, { interactif: true, label: 'Allume ou éteins les lumières de l\'œil' }) +
        '<div class="tc-puces"><button data-oeil="tout">Tout</button><button data-oeil="rien">Rien</button>' + Object.entries(JC.MOTIFS_OEIL).filter(([k]) => !['tout', 'eteint'].includes(k)).map(([k, t]) => '<button data-motif="' + k + '">' + t + '</button>').join('') + '</div></div>' +
        '<h5>Animations</h5><div class="tc-puces">' + Object.entries(JC.visages()).map(([k, v]) => '<button data-visage="' + k + '">' + JC.esc(v.nom) + '</button>').join('') + '</div>' +
        '<div class="tc-puces"><button data-atelier class="go">Créer une animation…</button></div></div>';
    }
    if (cap.sons) h += '<div class="tc-groupe"><h4>Sons</h4><div class="tc-puces">' + ['bonjour', 'youpi', 'ohnon', 'chat', 'chien', 'lion', 'sirene', 'klaxon', 'laser'].map(k => '<button data-son="' + k + '">' + JC.esc(JC.SONS[k]) + '</button>').join('') + '</div></div>';
    if (!h) h = '<p class="petit">Ce robot n\'a pas de commandes supplémentaires.</p>';
    z.innerHTML = h;
  }
  function majConnexion() {
    if (!el) return;
    const c = JC.Bluetooth.connecte();
    el.querySelector('.tc-led').className = 'tc-led ' + (c ? 'on' : JC.Bluetooth.etat === 'erreur' ? 'err' : '');
    el.querySelector('.tc-cible').textContent = c ? 'Robot réel : ' + JC.Bluetooth.nomAppareil() + ' (et simulateur)' : 'Simulateur seulement — aucun robot connecté';
  }

  JC.ModeTelecommande = {
    id: 'telecommande', nom: 'Télécommande',
    monter(conteneur) {
      el = conteneur;
      conteneur.innerHTML = `
        <div class="tc">
          <div class="tc-boitier">
            <div class="tc-ecran"><span class="tc-led"></span><div><b class="tc-cible"></b><span class="tc-action">À l'arrêt</span></div></div>
            <div class="tc-croix" aria-label="Directions">
              <button class="tc-d" data-d="av" aria-label="Avancer"><svg viewBox="0 0 48 48"><path d="M24 8 L40 28 H8 Z" fill="currentColor"/></svg></button>
              <button class="tc-d" data-d="ga" aria-label="Tourner à gauche"><svg viewBox="0 0 48 48"><path d="M8 24 L28 8 V40 Z" fill="currentColor"/></svg></button>
              <button class="tc-stop" data-stop aria-label="Stop">STOP</button>
              <button class="tc-d" data-d="dr" aria-label="Tourner à droite"><svg viewBox="0 0 48 48"><path d="M40 24 L20 8 V40 Z" fill="currentColor"/></svg></button>
              <button class="tc-d" data-d="re" aria-label="Reculer"><svg viewBox="0 0 48 48"><path d="M24 40 L40 20 H8 Z" fill="currentColor"/></svg></button>
            </div>
            <div class="tc-ligne" role="radiogroup" aria-label="Vitesse">
              <span>Vitesse</span>${['lente', 'moyenne', 'rapide'].map(v => `<button data-v="${v}" aria-pressed="${v === vitesse}">${v}</button>`).join('')}
            </div>
            <div class="tc-ligne"><span>Rotation</span>
              <button data-rot="-90">¼ gauche</button><button data-rot="90">¼ droite</button><button data-rot="180">Demi-tour</button><button data-rot="360">Tour complet</button></div>
            <p class="petit tc-aide">Garde un bouton de direction appuyé pour rouler. Clavier : flèches pour rouler, espace pour arrêter.</p>
          </div>
          <div class="tc-perso"></div>
        </div>`;
      const croix = conteneur.querySelector('.tc-croix'); croix.style.touchAction = 'none';
      croix.addEventListener('pointerdown', e => {
        const b = e.target.closest('[data-d]');
        if (e.target.closest('[data-stop]')) { stop(); return; }
        if (!b) return; e.preventDefault(); tenu = b; b.classList.add('appui'); try { b.setPointerCapture(e.pointerId); } catch (_) { }
        rouler(b.dataset.d);
      });
      const lacher = () => { if (tenu) { tenu.classList.remove('appui'); tenu = null; stop(); } };
      croix.addEventListener('pointerup', lacher); croix.addEventListener('pointercancel', lacher); croix.addEventListener('lostpointercapture', lacher);
      conteneur.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.v) { vitesse = b.dataset.v; conteneur.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
        if (b.dataset.rot) virage(+b.dataset.rot);
        const r = robot();
        if (b.dataset.tete) { JC.Sim.tete = { gauche: -40, droite: 40 }[b.dataset.tete] || 0; if (r) r.tete(b.dataset.tete); }
        if (b.dataset.part) { partie = b.dataset.part; conteneur.querySelectorAll('[data-part]').forEach(x => x.setAttribute('aria-checked', x === b)); }
        if (b.dataset.coul) { const c = JC.COULEURS[b.dataset.coul], et = b.dataset.coul === 'eteint'; (partie === 'tout' ? ['cou', 'oreilles', 'tete'] : [partie]).forEach(p => JC.Sim.lumieres[p] = et ? null : c); if (r) r.lumiere(partie, c); }
        if (b.hasAttribute('data-queue')) { JC.Sim.queue = !JC.Sim.queue; b.setAttribute('aria-pressed', JC.Sim.queue); if (r && r.queue) r.queue(JC.Sim.queue); }
        const oeil = m => { JC.Visage.arreter(); JC.Visage.montrer(m); JC.Visage.majAnneau(conteneur.querySelector('.tc-oeil'), m & 4095); };
        if (b.dataset.led !== undefined && b.closest('.tc-oeil')) oeil(((JC.Sim.oeil ?? 4095) & 4095) ^ (1 << +b.dataset.led));
        if (b.dataset.oeil) oeil(b.dataset.oeil === 'tout' ? 8191 : 0);
        if (b.dataset.motif) oeil(JC.YEUX[b.dataset.motif]);
        if (b.dataset.visage && antiRebond('vis' + b.dataset.visage)) { const v = JC.visages()[b.dataset.visage]; JC.Visage.jouer(v).then(() => { const z = conteneur.querySelector('.tc-oeil'); z && JC.Visage.majAnneau(z, (JC.Sim.oeil ?? 0) & 4095); }); }
        if (b.hasAttribute('data-atelier')) JC.Visage.ouvrirAtelier();
        if (b.dataset.son && antiRebond('s' + b.dataset.son)) {
          const k = b.dataset.son, t = JC.SONS[k]; JC.Sim.dire(t);
          if ((JC.reglages.get('voix') && JC.PAROLES.has(k)) || !r || !r.son(k)) JC.parler(t);
        }
      });
      JC.bus.on('bt', majConnexion); JC.bus.on('visages-change', () => el && rendreActions());
      rendreActions(); majConnexion();
    },
    adapter() { if (el) rendreActions(); },
    etat: () => null, charger() { },
    versIR: () => ({ prog: null, erreur: 'La télécommande pilote le robot en direct : il n\'y a pas de programme à exécuter.' }),
    depuisIR: () => ['La télécommande ne contient pas de programme.'],
    surligner() { },
    clavier(e) {
      const map = { ArrowUp: 'av', ArrowDown: 're', ArrowLeft: 'ga', ArrowRight: 'dr' };
      if (map[e.key]) { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) { rouler(map[e.key]); const b = el.querySelector('[data-d="' + map[e.key] + '"]'); b && b.classList.add('appui'); } if (e.type === 'keyup') { stop(); el.querySelectorAll('.appui').forEach(x => x.classList.remove('appui')); } return true; }
      if (e.key === ' ' && e.type === 'keydown') { e.preventDefault(); stop(); return true; }
      return false;
    },
    quitter() { stop(); }
  };
})(window.JC);
