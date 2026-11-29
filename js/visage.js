/* Je Code — l'œil de Dash et Dot comme un petit visage.
   L'œil a 12 lumières blanches en cercle (la n° 0 en haut, puis dans le sens
   des aiguilles d'une montre, selon morseapi). Ce module dessine l'anneau,
   joue les animations (simulateur + robot réel) et ouvre l'atelier où la
   classe crée ses propres animations. Les animations créées sont gardées
   sur cet ordinateur (réglage « visages »). */
(function (JC) {
  'use strict';
  const MAX_IMAGES = 24;
  const VITESSES = { lente: 450, moyenne: 250, rapide: 120 };

  /* Anneau de 12 lumières. interactif = boutons que l'on peut allumer et éteindre. */
  function anneau(masque, opts) {
    const o = opts || {}, cls = 'oeil-anneau' + (o.petit ? ' petit' : '') + (o.interactif ? ' actif' : '');
    let h = '<div class="' + cls + '"' + (o.interactif ? ' role="group" aria-label="' + (o.label || 'Les 12 lumières de l\'œil') + '"' : ' aria-hidden="true"') + '>';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, x = 50 + 39 * Math.sin(a), y = 50 - 39 * Math.cos(a), on = (masque >> i) & 1;
      const st = 'left:' + x.toFixed(1) + '%;top:' + y.toFixed(1) + '%';
      h += o.interactif
        ? '<button type="button" class="led' + (on ? ' on' : '') + '" data-led="' + i + '" aria-pressed="' + !!on + '" aria-label="Lumière ' + (i + 1) + '" style="' + st + '"></button>'
        : '<span class="led' + (on ? ' on' : '') + '" style="' + st + '"></span>';
    }
    return h + '</div>';
  }
  function majAnneau(racine, masque) {
    racine.querySelectorAll('[data-led]').forEach(b => { const on = !!((masque >> +b.dataset.led) & 1); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }

  const robot = () => JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null;
  const aOeil = () => ((JC.app.profil().capacites || {}).competences || []).includes('oeil');
  /* Affiche une image : simulateur toujours, robot réel s'il est connecté et a un œil. */
  function montrer(m) { JC.Sim.oeil = m; const r = robot(); if (r && r.oeilMasque && aOeil()) r.oeilMasque(m); }

  let jeton = 0;
  async function jouer(def) {
    const moi = ++jeton;
    for (const m of def.images) { if (moi !== jeton) return; montrer(m); await JC.attendre(def.ms || 250); }
  }
  const arreter = () => { jeton++; };

  /* ----- Atelier du visage ----- */
  let dlg, images = [], choisi = -1, courant = 8191, edition = null;
  const pop = m => { let n = 0; for (let i = 0; i < 12; i++) n += (m >> i) & 1; return n; };
  const slug = t => JC.norm(t).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30);

  function construire() {
    dlg = document.createElement('dialog'); dlg.id = 'dlgVisage'; dlg.className = 'dlg large';
    dlg.innerHTML = `<form method="dialog">
      <h2>Atelier du visage</h2>
      <p class="petit">Clique sur les lumières pour dessiner une image de l'œil, puis ajoute-la à ton animation. L'œil est montré comme quand tu regardes le robot en face.</p>
      <div class="av-haut">
        <div class="av-grand">${anneau(courant, { interactif: true })}</div>
        <div class="av-outils">
          <button type="button" data-o="tout">Tout allumer</button>
          <button type="button" data-o="rien">Tout éteindre</button>
          <button type="button" data-o="inverse">Inverser</button>
          <button type="button" data-o="tourne">Faire tourner ↻</button>
          <button type="button" data-o="ajouter" class="go">Ajouter l'image</button>
          <button type="button" data-o="remplacer">Remplacer l'image choisie</button>
          <button type="button" data-o="retirer">Retirer l'image choisie</button>
        </div>
      </div>
      <h3>Mon animation</h3>
      <div class="av-bande" role="listbox" aria-label="Images de l'animation"></div>
      <div class="dlg-barre">
        <label class="champ-ligne">Vitesse <select id="avVitesse"><option value="lente">lente</option><option value="moyenne" selected>moyenne</option><option value="rapide">rapide</option></select></label>
        <label class="champ-ligne">Nom <input id="avNom" maxlength="30" placeholder="ex. : clin d'œil" autocomplete="off"></label>
      </div>
      <div class="dlg-barre"><button type="button" data-o="essayer">Essayer</button><button type="button" data-o="enregistrer" class="go">Enregistrer</button><button type="button" data-o="nouveau">Nouvelle animation</button></div>
      <p class="petit" id="avMsg" role="status" aria-live="polite"></p>
      <h3>Visages de la classe</h3>
      <div class="av-liste"></div>
      <div class="dlg-barre"><button value="ok">Fermer</button></div>
    </form>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#avNom').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); enregistrer(); rendre(); } });
    dlg.addEventListener('click', e => {
      const led = e.target.closest('[data-led]');
      if (led && led.closest('.av-grand')) { courant ^= 1 << +led.dataset.led; majAnneau(dlg.querySelector('.av-grand'), courant); montrer(courant); return; }
      const im = e.target.closest('[data-im]'); if (im) { choisi = +im.dataset.im; courant = images[choisi]; rendre(); montrer(courant); return; }
      const b = e.target.closest('[data-o],[data-jouer],[data-modif],[data-suppr]'); if (!b) return;
      const o = b.dataset.o;
      if (o === 'tout') courant = 4095; if (o === 'rien') courant = 0; if (o === 'inverse') courant = ~courant & 4095;
      if (o === 'tourne') courant = ((courant << 1) | (courant >> 11 & 1)) & 4095;
      if (o === 'ajouter') { if (images.length >= MAX_IMAGES) msg('Une animation peut avoir ' + MAX_IMAGES + ' images au maximum.'); else { images.push(courant); choisi = images.length - 1; } }
      if (o === 'remplacer') { if (choisi < 0) msg('Choisis d\'abord une image dans la bande.'); else images[choisi] = courant; }
      if (o === 'retirer') { if (choisi < 0) msg('Choisis d\'abord une image dans la bande.'); else { images.splice(choisi, 1); choisi = Math.min(choisi, images.length - 1); } }
      if (o === 'essayer') { if (!images.length) msg('Ajoute au moins une image.'); else jouer({ images, ms: VITESSES[dlg.querySelector('#avVitesse').value] }); }
      if (o === 'nouveau') { images = []; choisi = -1; edition = null; dlg.querySelector('#avNom').value = ''; msg(''); }
      if (o === 'enregistrer') enregistrer();
      if (b.dataset.jouer) jouer(JC.visages()[b.dataset.jouer]);
      if (b.dataset.modif) { const v = JC.visages()[b.dataset.modif]; images = v.images.slice(0, MAX_IMAGES).map(m => m & 4095); choisi = 0; courant = images[0] ?? 4095; edition = JC.VISAGES_BASE[b.dataset.modif] ? null : b.dataset.modif; dlg.querySelector('#avNom').value = JC.VISAGES_BASE[b.dataset.modif] ? '' : v.nom; dlg.querySelector('#avVitesse').value = Object.keys(VITESSES).reduce((a, k) => Math.abs(VITESSES[k] - v.ms) < Math.abs(VITESSES[a] - v.ms) ? k : a, 'moyenne'); msg(JC.VISAGES_BASE[b.dataset.modif] ? 'Copie de « ' + v.nom + ' » : donne-lui un nouveau nom.' : 'Tu modifies « ' + v.nom + ' ».'); }
      if (b.dataset.suppr) { const p = Object.assign({}, JC.reglages.get('visages') || {}); const n = (p[b.dataset.suppr] || {}).nom; if (confirmer('Supprimer le visage « ' + n + ' » ?')) { delete p[b.dataset.suppr]; JC.reglages.set('visages', p); msg('Visage supprimé.'); } }
      if (o && ['tout', 'rien', 'inverse', 'tourne'].includes(o)) montrer(courant);
      rendre();
    });
  }
  const confirmer = t => { try { return window.confirm(t); } catch (_) { return true; } };
  const msg = t => { dlg.querySelector('#avMsg').textContent = t; };
  function enregistrer() {
    const nom = dlg.querySelector('#avNom').value.trim();
    if (!images.length) return msg('Ajoute au moins une image avant d\'enregistrer.');
    if (!nom) { dlg.querySelector('#avNom').focus(); return msg('Donne un nom à ton animation.'); }
    const k = edition || slug(nom); if (!k) return msg('Choisis un nom avec des lettres ou des chiffres.');
    if (JC.VISAGES_BASE[k]) return msg('« ' + nom + ' » est déjà un visage de base : choisis un autre nom.');
    const p = Object.assign({}, JC.reglages.get('visages') || {});
    if (!edition && p[k] && !confirmer('Le visage « ' + p[k].nom + ' » existe déjà. Le remplacer ?')) return;
    p[k] = { nom, ms: VITESSES[dlg.querySelector('#avVitesse').value], images: images.slice() };
    JC.reglages.set('visages', p); edition = k;
    msg('Enregistré. Dans les blocs : « visage : ' + nom + ' ». En texte : VISAGE ' + k.toUpperCase() + '. En Python : visage(\'' + k + '\').');
    JC.bus.emit('visages-change');
  }
  function rendre() {
    majAnneau(dlg.querySelector('.av-grand'), courant);
    dlg.querySelector('.av-bande').innerHTML = images.length
      ? images.map((m, i) => '<button type="button" role="option" class="av-im" data-im="' + i + '" aria-selected="' + (i === choisi) + '" aria-label="Image ' + (i + 1) + '">' + anneau(m, { petit: true }) + '<span>' + (i + 1) + '</span></button>').join('')
      : '<p class="petit">Aucune image pour l\'instant. Dessine l\'œil puis clique sur « Ajouter l\'image ».</p>';
    const perso = JC.reglages.get('visages') || {};
    dlg.querySelector('.av-liste').innerHTML = Object.entries(JC.visages()).map(([k, v]) =>
      '<div class="av-ligne">' + anneau(v.images.reduce((a, m) => pop(m) > pop(a) ? m : a, 0), { petit: true }) + '<b>' + JC.esc(v.nom) + '</b>' + (perso[k] ? '' : '<span class="petit">de base</span>') +
      '<button type="button" data-jouer="' + k + '">Jouer</button><button type="button" data-modif="' + k + '">' + (perso[k] ? 'Modifier' : 'Copier') + '</button>' +
      (perso[k] ? '<button type="button" data-suppr="' + k + '">Supprimer</button>' : '') + '</div>').join('');
  }
  function ouvrirAtelier() {
    if (!dlg) construire();
    courant = (JC.Sim.oeil ?? 4095) & 4095; rendre(); msg(robot() && aOeil() ? 'Le robot réel montre chaque changement.' : 'Aucun robot connecté : seul le simulateur montre l\'œil.');
    dlg.showModal();
  }

  JC.Visage = { anneau, majAnneau, jouer, arreter, montrer, ouvrirAtelier };
})(window.JC);
