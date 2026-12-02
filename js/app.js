/* Je Code — application : relie l'interface, les modes, le moteur, le
   simulateur, le Bluetooth et la sauvegarde. */
(function (JC) {
  'use strict';
  const $ = JC.$, $$ = JC.$$;
  if (JC.MEDIA_BLOCKLY === undefined) JC.MEDIA_BLOCKLY = 'vendor/blockly/media/';
  const MODES = { blocs: JC.ModeBlocs, fleches: JC.ModeFleches, trace: JC.ModeTrace, texte: JC.ModeTexte, voix: JC.ModeVoix, telecommande: JC.ModeTelecommande };
  const NOMS_MODES = { blocs: 'Blocs', fleches: 'Flèches', trace: 'Tracé', texte: 'Texte', voix: 'Voix', telecommande: 'Télécommande' };
  let courant = null, modeActif = 'blocs', profilId = 'dash', minuterie = null, edition = false, outil = 'mur', vueSim = null, enChargement = false;

  /* ---------- Outils d'interface ---------- */
  function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.m); toast.m = setTimeout(() => { el.hidden = true; }, 2800); }
  function message(titre, corpsHTML, boutons) {
    const d = $('#dlgMessage'); $('#msgTitre').textContent = titre; $('#msgCorps').innerHTML = corpsHTML;
    const pied = $('#msgPied'); pied.innerHTML = '';
    (boutons || [{ t: 'OK', cls: 'go' }]).forEach(b => {
      const x = document.createElement('button'); x.type = 'button'; x.textContent = b.t; if (b.cls) x.className = b.cls;
      x.onclick = () => { d.close(); b.fn && b.fn(); }; pied.append(x);
    });
    d.showModal();
  }
  function confirmer(q, ok) { message('Es-tu sûr ?', '<p>' + JC.esc(q) + '</p>', [{ t: 'Annuler' }, { t: 'Oui', cls: 'danger', fn: ok }]); }
  JC.app = { profil: () => JC.Robots[profilId] || JC.Robots.virtuel, confirmer, toast, message, aideTexte: l => aide('texte', l) };

  /* ---------- Journal ---------- */
  JC.bus.on('journal', ({ t, type }) => {
    if (!t) return; const j = $('#journal'), li = document.createElement('li'); li.textContent = t; if (type) li.className = type;
    j.append(li); while (j.children.length > 80) j.firstChild.remove(); j.scrollTop = j.scrollHeight;
  });
  JC.bus.on('variables', v => { const z = $('#vars'); const e = Object.entries(v); z.hidden = !e.length; z.innerHTML = e.map(([k, x]) => '<span>' + JC.esc(k) + ' = ' + JC.esc(JC.fmt(x)) + '</span>').join(''); });
  JC.bus.on('resultat', r => { const z = $('#resultat'); z.hidden = false; z.className = 'resultat' + (r.ok ? ' ok' : ''); z.textContent = r.msg; if (r.ok) JC.parler('Bravo !'); });
  JC.bus.on('sim-objet', () => { const m = JC.Sim.monde; if (m.but === 'collecte') JC.bus.emit('journal', { t: 'Étoile ramassée ! (' + JC.Sim.prises.size + ' sur ' + m.etoiles.length + ')', type: 'var' }); });
  JC.bus.on('sim-etape', n => JC.bus.emit('journal', { t: 'Destination ' + n + ' atteinte !', type: 'var' }));

  /* ---------- Modes ---------- */
  /* Profil élève : méthodes et niveau imposés par l'enseignant (JC.app.restreindre). */
  let restrictions = null;
  const permis = id => !restrictions || restrictions.modes.includes(id);
  function afficherMode(id) {
    if (!permis(id)) id = restrictions.modes.includes(modeActif) ? modeActif : restrictions.modes[0];
    if (MODES[modeActif] && MODES[modeActif].quitter && id !== modeActif) MODES[modeActif].quitter();
    modeActif = id;
    $$('.onglets [role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.mode === id));
    $$('.mode-zone').forEach(z => { z.hidden = z.dataset.zone !== id; });
    const m = MODES[id]; m.redimensionner && setTimeout(() => m.redimensionner(), 0);
    $('#btnExec').disabled = $('#btnPas').disabled = id === 'telecommande';
    $('#btnConvertir').disabled = id === 'telecommande';
    if (courant) courant.modeActif = id;
    apercu();
  }
  /* Aperçu du trajet prévu dans le simulateur. */
  function apercu() {
    JC.Sim.fantome = null;
    if (modeActif === 'telecommande' || JC.Moteur.etat !== 'arret') return;
    try { const r = MODES[modeActif].versIR(); if (r.prog) JC.Sim.fantome = JC.Sim.planifier(r.prog); } catch (e) { /* aperçu facultatif */ }
  }

  /* ---------- Conversion entre les méthodes ---------- */
  const CIBLES = { blocs: ['fleches', 'texte'], fleches: ['blocs', 'texte'], trace: ['fleches', 'blocs', 'texte'], texte: ['blocs', 'fleches'], voix: ['blocs', 'fleches', 'texte'] };
  function menuConvertir() {
    if (restrictions) return;   /* profil élève : pas de conversion */
    const menu = $('#menuConvertir'), b = $('#btnConvertir');
    if (!menu.hidden) { menu.hidden = true; return; }
    const cibles = (CIBLES[modeActif] || []).filter(permis);
    menu.innerHTML = cibles.map(c => '<button type="button" role="menuitem" data-cible="' + c + '">' + NOMS_MODES[NOMS_MODES[c] ? c : c] + '</button>').join('') || '<span class="petit">Rien à convertir ici.</span>';
    const r = b.getBoundingClientRect(); menu.style.top = (r.bottom + 4) + 'px'; menu.style.left = Math.max(8, r.right - 220) + 'px'; menu.hidden = false;
  }
  function convertir(cible) {
    $('#menuConvertir').hidden = true;
    const src = MODES[modeActif].versIR();
    if (!src.prog) { message('Conversion impossible', '<p>' + JC.esc(src.erreur || 'Le programme est vide.') + '</p>'); return; }
    if (JC.IR.estVide(src.prog)) { message('Rien à convertir', '<p>Ton programme est vide pour le moment.</p>'); return; }
    const go = () => {
      const limites = (src.avis || []).concat(MODES[cible].depuisIR(src.prog) || []);
      afficherMode(cible); sauverBientot();
      if (limites.length) message('Conversion vers ' + NOMS_MODES[cible], '<p>La conversion est faite, avec ces limites :</p><ul class="limites">' + limites.map(l => '<li>' + JC.esc(l) + '</li>').join('') + '</ul>');
      else toast('Converti en ' + NOMS_MODES[cible].toLowerCase() + ' : le comportement est le même.');
    };
    const dejaPlein = (() => { try { const r = MODES[cible].versIR(); return r.prog && !JC.IR.estVide(r.prog); } catch (_) { return false; } })();
    if (dejaPlein) confirmer('Le mode ' + NOMS_MODES[cible] + ' contient déjà un programme. Il sera remplacé.', go); else go();
  }

  /* ---------- Exécution ---------- */
  async function executer(pasAPas) {
    if (JC.Moteur.etat !== 'arret') { if (pasAPas) JC.Moteur.pasSuivant(); else JC.Moteur.reprendre(); return; }
    const r = MODES[modeActif].versIR();
    if (!r.prog) { message('Le programme ne peut pas démarrer', '<p>' + JC.esc(r.erreur) + '</p>'); return; }
    if (JC.IR.estVide(r.prog)) { toast('Ton programme est vide : ajoute des instructions !'); return; }
    (r.avis || []).forEach(a => JC.bus.emit('journal', { t: a, type: 'alerte' }));
    $('#resultat').hidden = true; JC.Sim.reinit(); JC.Sim.fantome = null; $('#vars').hidden = true;
    await JC.Moteur.executer(r.prog, { profil: JC.app.profil(), pasAPas, surNoeud: src => MODES[modeActif].surligner(src) });
    MODES[modeActif].surligner(null); apercu();
  }
  JC.bus.on('moteur', e => {
    const marche = e !== 'arret';
    $('#btnExec').textContent = e === 'pause' || (marche && JC.Moteur.pasAPas) ? '▶ Reprendre' : '▶ Exécuter';
    $('#btnExec').disabled = modeActif === 'telecommande' || (e === 'execution' && !JC.Moteur.pasAPas);
    $('#btnPause').disabled = !marche; $('#btnPause').setAttribute('aria-pressed', e === 'pause');
    $('#btnArret').disabled = !marche; $('#btnPas').textContent = marche ? 'Pas suivant' : 'Pas à pas';
    $$('.onglets [role=tab], #btnConvertir, #selEnv, #btnEditer').forEach(b => { b.disabled = marche; });
    if (!marche) $('#btnConvertir').disabled = modeActif === 'telecommande';
  });
  function arretUrgence() {
    const etait = JC.Moteur.arreter(); MODES.telecommande.quitter();
    JC.Sim.conduite = { v: 0, w: 0 };
    const r = JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null; if (r) r.arreter();
    if (etait || r) toast('Arrêt d\'urgence : tout est arrêté.');
  }

  /* ---------- Robots et Bluetooth ---------- */
  function choisirRobot(id, silencieux) {
    const p = JC.Robots[id]; if (!p || p.statut === 'avenir') return;
    if (JC.Bluetooth.connecte() && JC.Bluetooth.profil && JC.Bluetooth.profil.id !== id) JC.Bluetooth.deconnecter();
    profilId = id; if (courant) courant.robot = id;
    $('#nomRobot').textContent = p.nom; JC.Sim.apparence = p.apparence;
    $('.pr-ico').style.background = { dash: '#3b8cf2', dot: '#1d6fe0', sprkplus: '#38bdf8', sprk: '#38bdf8' }[id] || '#7c3aed';
    JC.ModeBlocs.adapter(JC.reglages.get('niveau'), p); JC.ModeTelecommande.adapter();
    const cs = p.capacites.capteurs || [];
    $('#boutonsSim').hidden = !['bouton', 'bruit', 'souleve'].some(x => cs.includes(x));
    $$('#boutonsSim [data-b]').forEach(b => { b.hidden = !cs.includes('bouton'); });
    $$('#boutonsSim [data-sim]').forEach(b => { b.hidden = !cs.includes(b.dataset.sim); });
    majBt(); if (!silencieux) { toast('Robot choisi : ' + p.nom); sauverBientot(); }
  }
  function dlgRobots() {
    $('#cartesRobots').innerHTML = JC.ORDRE_ROBOTS.map(id => {
      const p = JC.Robots[id], et = p.statut === 'disponible' ? '<span class="etiq">Bluetooth</span>' : p.statut === 'simulation' ? '<span class="etiq sim">Simulation</span>' : p.statut === 'experimental' ? '<span class="etiq exp">Expérimental — à tester</span>' : '<span class="etiq avenir">À venir</span>';
      return '<button type="button" class="carte-robot" data-robot="' + id + '" aria-pressed="' + (id === profilId) + '"' + (p.statut === 'avenir' ? ' disabled' : '') + '>' + et + '<b>' + JC.esc(p.nom) + '</b><small>' + JC.esc(p.fabricant) + '</small><span class="desc">' + JC.esc(p.description) + '</span></button>';
    }).join('');
    $('#dlgRobot').showModal();
  }
  const ETAPES = ['nonconnecte', 'recherche', 'detecte', 'connexion', 'connecte'];
  function majBt() {
    const B = JC.Bluetooth, p = JC.app.profil(), c = B.connecte();
    $('#btnBt').dataset.etat = B.etat; $('#txtBt').textContent = c ? B.nomAppareil() + ' connecté' : B.etat === 'nonconnecte' ? 'Non connecté' : B.libelle();
    const band = $('#bandeauMode'); band.classList.toggle('reel', c);
    band.textContent = c ? 'Robot réel : ' + B.nomAppareil() + ', avec le simulateur' : 'Simulation seulement : aucun robot réel connecté';
    $('#btNom').textContent = c ? B.nomAppareil() : p.nom; $('#btModele').textContent = p.nom + ' (' + p.fabricant + ')';
    $('#btEtat').textContent = B.libelle() + (B.message ? ' — ' + B.message : '');
    $('#btStatut').textContent = !p.bluetooth ? 'Ce robot n\'utilise pas le Bluetooth.' : c ? 'Connecté et prêt' : B.etat === 'erreur' ? 'Erreur' : 'Non connecté';
    $('#etapesBt').innerHTML = ETAPES.map(e => '<li class="' + (e === B.etat ? 'ici' : '') + '">' + B.libelle(e) + '</li>').join('') + (B.etat === 'erreur' || B.etat === 'deconnexion' ? '<li class="' + (B.etat === 'erreur' ? 'err' : 'ici') + '">' + B.libelle() + '</li>' : '');
    $('#btConnecter').disabled = !p.bluetooth || ['recherche', 'connexion', 'detecte'].includes(B.etat);
    $('#btConnecter').textContent = c ? 'Connecter un autre robot' : 'Rechercher et connecter';
    $('#btDeconnecter').disabled = !c && B.etat !== 'deconnexion';
    $('#capteursReels').hidden = !c;
    $('#btCalib').disabled = !c; $('#btLireBatt').disabled = !c || !p.capacites.batterie;
    $('#btTestLum').disabled = !c || !p.capacites.lumieres.length; $('#btTestOeil').disabled = !c || !(p.capacites.competences || []).includes('oeil');
    if (JC.Batterie) JC.Batterie.afficher();
  }
  JC.bus.on('bt', ({ etat, message: m }) => {
    majBt();
    if (etat === 'connecte') { JC.bus.emit('journal', { t: 'Robot réel connecté : ' + JC.Bluetooth.nomAppareil(), type: 'debut' }); }
    if (etat === 'erreur') JC.bus.emit('journal', { t: m, type: 'erreur' });
  });
  JC.bus.on('robot-perdu', () => { if (JC.Moteur.etat !== 'arret') { JC.Moteur.arreter(); JC.bus.emit('journal', { t: 'Connexion perdue : le programme est arrêté par sécurité.', type: 'erreur' }); } });
  async function dlgBt() {
    majBt(); const p = JC.app.profil();
    if (!p.bluetooth) $('#btDispo').textContent = 'Robot de simulation : pas de connexion nécessaire.';
    else { const d = await JC.Bluetooth.disponible(p); $('#btDispo').textContent = d.ok ? 'Bluetooth disponible dans ce navigateur' : d.raison; }
    $('#dlgBt').showModal();
  }
  setInterval(() => {
    if (!JC.Bluetooth.connecte() || !JC.Bluetooth.connecteur.capteurs) return;
    const c = JC.Bluetooth.connecteur.capteurs(); $('#cpG').textContent = c.gauche; $('#cpD').textContent = c.droite; $('#cpA').textContent = c.arriere;
  }, 250);

  /* ---------- Environnements ---------- */
  function remplirEnv() {
    $('#selEnv').innerHTML = JC.ENVIRONNEMENTS.map(e => '<option value="' + e.id + '">' + JC.esc(e.nom) + '</option>').join('') + '<option value="perso">Mon parcours</option>';
  }
  function chargerMonde(m) { JC.Sim.charger(m); $('#selEnv').value = JC.ENVIRONNEMENTS.some(e => e.id === m.id) ? m.id : 'perso'; $('#consigne').textContent = m.consigne || ''; $('#selBut').value = m.but; $('#selTaille').value = m.l + 'x' + m.h; $('#resultat').hidden = true; apercu(); }
  function modifierMonde(fn) {
    const m = JC.copie(JC.Sim.monde); fn(m);
    if (m.id !== 'perso') { m.id = 'perso'; m.nom = 'Mon parcours'; m.consigne = 'Parcours personnalisé.'; }
    courant.monde = m; chargerMonde(m); sauverBientot();
  }
  function cliqueEdition(e) {
    if (!edition) return;
    const r = e.currentTarget.getBoundingClientRect(); const [x, y] = vueSim.versMonde(e.clientX - r.left, e.clientY - r.top);
    poserOutil(Math.floor(x), Math.floor(y));
  }
  /* Clavier : flèches pour déplacer le curseur de case, Entrée ou Espace pour poser l'outil. */
  let curseurEd = null;
  function clavierEdition(e) {
    if (!edition) return;
    const m = JC.Sim.monde, d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!curseurEd) curseurEd = { x: m.depart.x, y: m.depart.y };
    if (d) { e.preventDefault(); e.stopPropagation(); curseurEd = { x: JC.clamp(curseurEd.x + d[0], 0, m.l - 1), y: JC.clamp(curseurEd.y + d[1], 0, m.h - 1) }; }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); poserOutil(curseurEd.x, curseurEd.y); }
  }
  function poserOutil(cx, cy) {
    const m0 = JC.Sim.monde; if (cx < 0 || cy < 0 || cx >= m0.l || cy >= m0.h) return;
    curseurEd = { x: cx, y: cy };
    const k = cx + ',' + cy;
    modifierMonde(m => {
      const retirer = () => { m.murs = m.murs.filter(z => z !== k); m.etoiles = m.etoiles.filter(z => z !== k); m.arrivees = m.arrivees.filter(z => z !== k); delete m.sol[k]; };
      const estDepart = m.depart.x === cx && m.depart.y === cy;
      if (outil === 'gomme') retirer();
      else if (outil === 'depart') { retirer(); m.depart = { x: cx, y: cy, dir: m.depart.dir || 0 }; }
      else if (estDepart) { m.depart.dir = ((m.depart.dir || 0) + 90) % 360; }
      else if (outil === 'mur') { const deja = m.murs.includes(k); retirer(); if (!deja) m.murs.push(k); }
      else if (outil === 'etoile') { const deja = m.etoiles.includes(k); retirer(); if (!deja) m.etoiles.push(k); }
      else if (outil === 'arrivee') { const deja = m.arrivees.includes(k); retirer(); if (!deja) m.arrivees.push(k); }
      else if (outil.startsWith('sol-')) { const c = outil.slice(4); const deja = m.sol[k] === c; m.murs = m.murs.filter(z => z !== k); delete m.sol[k]; if (!deja) m.sol[k] = c; }
    });
  }

  /* ---------- Programmes ---------- */
  function collecter() {
    if (!courant) return;
    courant.nom = $('#nomProg').value.trim() || 'Mon programme';
    Object.entries(MODES).forEach(([id, m]) => { const e = m.etat(); if (e !== null && e !== undefined) courant.modes[id] = e; });
    courant.modeActif = modeActif; courant.robot = profilId; courant.niveau = JC.reglages.get('niveau'); courant.monde = JC.Sim.monde;
    try { const r = MODES[modeActif].versIR(); courant.programme = r.prog || null; } catch (_) { }
  }
  async function sauver(silencieux) {
    if (!courant) return; collecter();
    try { await JC.Stockage.ecrire(courant); localStorage.setItem('jecode.dernier', courant.id); $('#etatSauve').textContent = 'Enregistré'; JC.bus.emit('programme-sauve', courant); if (!silencieux) toast('Programme enregistré dans ce navigateur.'); }
    catch (e) { $('#etatSauve').textContent = 'Non enregistré'; message('Enregistrement impossible', '<p>' + JC.esc(e.message) + '</p><p>Utilise « Exporter » pour garder une copie.</p>'); }
  }
  function sauverBientot() { if (enChargement) return; $('#etatSauve').textContent = 'Modifications…'; clearTimeout(minuterie); minuterie = setTimeout(() => sauver(true), 1200); }
  function ouvrirProgramme(p) {
    enChargement = true; courant = p;
    $('#nomProg').value = p.nom;
    if (p.niveau && p.niveau !== JC.reglages.get('niveau')) appliquerNiveau(p.niveau, true);
    choisirRobot(JC.Robots[p.robot] && JC.Robots[p.robot].statut !== 'avenir' ? p.robot : 'dash', true);
    chargerMonde(p.monde || JC.mondeDepuisCarte('simple'));
    Object.entries(MODES).forEach(([id, m]) => m.charger(p.modes[id]));
    afficherMode(MODES[p.modeActif] ? p.modeActif : 'blocs');
    $('#journal').innerHTML = ''; $('#etatSauve').textContent = 'Enregistré';
    enChargement = false;
    JC.bus.emit('programme-ouvert', p);
    try { localStorage.setItem('jecode.dernier', p.id); } catch (_) { }
  }
  async function nouveau(nom) {
    if (courant) await sauver(true);
    const p = JC.Stockage.nouveau(nom || 'Mon programme', profilId, JC.reglages.get('niveau'), JC.mondeDepuisCarte(JC.reglages.get('niveau') === 'debutant' ? 'simple' : 'obstacles'));
    ouvrirProgramme(p); await sauver(true); toast('Nouveau programme créé.');
  }
  async function dlgProgs() {
    if (courant) await sauver(true);
    const liste = await JC.Stockage.lister();
    const date = s => { try { return new Date(s).toLocaleString('fr-CA', { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return ''; } };
    $('#listeProgs').innerHTML = liste.length ? liste.map(p => '<div class="prog-ligne' + (courant && p.id === courant.id ? ' actuel' : '') + '" data-id="' + JC.esc(p.id) + '"><div><b>' + JC.esc(p.nom) + '</b><small>' +
      JC.esc((JC.Robots[p.robot] || {}).nom || p.robot) + ' · ' + JC.esc(NOMS_MODES[p.modeActif] || '') + ' · modifié le ' + JC.esc(date(p.meta.modifie)) + '</small></div><div class="actions">' +
      '<button type="button" data-a="ouvrir" class="go">Ouvrir</button><button type="button" data-a="renommer">Renommer</button><button type="button" data-a="dupliquer">Dupliquer</button><button type="button" data-a="exporter">Exporter</button><button type="button" data-a="supprimer" class="danger">Supprimer</button></div></div>').join('')
      : '<p class="petit">Aucun programme enregistré pour le moment.</p>';
    if (!$('#dlgProgs').open) $('#dlgProgs').showModal();
  }
  function demanderNom(titre, defaut, fn) {
    message(titre, '<label class="champ">Nom <input id="champNom" class="nom-prog" style="width:100%" maxlength="60" value="' + JC.esc(defaut) + '"></label>',
      [{ t: 'Annuler' }, { t: 'OK', cls: 'go', fn: () => fn(($('#champNom').value || '').trim() || defaut) }]);
    setTimeout(() => { const c = $('#champNom'); c.focus(); c.select(); c.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#msgPied .go').click(); } }; }, 50);
  }

  /* ---------- Niveau ---------- */
  function appliquerNiveau(n, silencieux) {
    if (restrictions && restrictions.niveau) n = restrictions.niveau;
    JC.reglages.set('niveau', n);
    document.body.classList.toggle('debutant', n === 'debutant');
    $$('[data-niveau]').forEach(b => b.setAttribute('aria-pressed', b.dataset.niveau === n));
    JC.ModeBlocs.adapter(n, JC.app.profil());
    if (n === 'debutant' && JC.ModeTexte.forcerFrancais) JC.ModeTexte.forcerFrancais();
    if (!silencieux) { toast(n === 'debutant' ? 'Mode 4 à 7 ans : grands blocs simples et flèches.' : 'Mode 8 à 12 ans : tout le langage.'); sauverBientot(); }
  }

  /* ---------- Aide ---------- */
  function aide(sujet, langue) {
    const texte = sujet === 'texte';
    if (texte && langue === 'py') {
      $('#aideCorps').innerHTML = `
      <p>Le Python de Je Code est un vrai Python, limité aux instructions utiles pour le robot. Décale de <b>4 espaces</b> ce qui est à l'intérieur d'une boucle, d'un <code>if</code> ou d'une fonction.</p>
      <table><tr><th>Fonction</th><th>Exemple</th></tr>
      <tr><td>Se déplacer</td><td><code>avancer(2)</code> · <code>reculer(1)</code> · <code>avancer_pendant(3)</code> · <code>avancer(2, vitesse='rapide')</code></td></tr>
      <tr><td>Tourner</td><td><code>tourner_droite(90)</code> · <code>tourner_gauche(45)</code> · <code>demi_tour()</code></td></tr>
      <tr><td>Attendre</td><td><code>attendre(2)</code></td></tr>
      <tr><td>Boucles</td><td><code>for _ in range(4):</code> · <code>for i in range(1, 5):</code> · <code>while not obstacle_devant():</code> · <code>while True:</code></td></tr>
      <tr><td>Conditions</td><td><code>if obstacle_devant():</code> … <code>elif objet():</code> … <code>else:</code></td></tr>
      <tr><td>Capteurs</td><td><code>obstacle_devant()</code>, <code>obstacle_derriere()</code>, <code>objet()</code>, <code>choc()</code>, <code>bouton(1)</code>, <code>couleur_sol() == 'bleu'</code>, <code>distance_devant()</code></td></tr>
      <tr><td>Variables</td><td><code>pas = 1</code> · <code>pas += 1</code> · <code>hasard(1, 6)</code></td></tr>
      <tr><td>Lumières et sons</td><td><code>lumiere('tout', 'vert')</code> · <code>eteindre()</code> · <code>son('chat')</code> · <code>dire("Bonjour")</code> · <code>print(pas)</code> · <code>tete('gauche')</code> · <code>visage('cligne')</code> · <code>animation('toupie')</code></td></tr>
      <tr><td>Fonctions</td><td><code>def carre():</code> (sans paramètres), puis <code>carre()</code></td></tr>
      <tr><td>Événements</td><td><code>@quand_bouton(1)</code> ou <code>@quand_obstacle</code>, puis <code>def reaction():</code></td></tr>
      <tr><td>Arrêter</td><td><code>arreter()</code> (les roues) · <code>fin()</code></td></tr></table>
      <p class="petit">Pas encore permis : les listes, les paramètres de fonctions, <code>return</code> et les classes.</p>`;
      $('#dlgAide h2').textContent = 'Les instructions Python';
      $('#dlgAide').showModal(); return;
    }
    $('#aideCorps').innerHTML = texte ? `
      <p>Écris une instruction par ligne. Les majuscules et les accents sont facultatifs. Un <code>#</code> commence un commentaire.</p>
      <table><tr><th>Instruction</th><th>Exemple</th></tr>
      <tr><td>Avancer, reculer</td><td><code>AVANCE DE 3 CASES</code> · <code>RECULE DE 1 CASE</code> · <code>AVANCE PENDANT 2 SECONDES</code></td></tr>
      <tr><td>Tourner</td><td><code>TOURNE À DROITE</code> · <code>TOURNE À GAUCHE DE 45 DEGRÉS</code> · <code>DEMI-TOUR</code></td></tr>
      <tr><td>Attendre</td><td><code>ATTENDS 2 SECONDES</code> · <code>ATTENDS JUSQU'À BOUTON 1</code></td></tr>
      <tr><td>Répéter</td><td><code>RÉPÈTE 4 FOIS</code> … <code>FIN</code> · <code>RÉPÈTE TOUJOURS</code> … <code>FIN</code></td></tr>
      <tr><td>Conditions</td><td><code>SI OBSTACLE DEVANT ALORS TOURNE À GAUCHE</code><br><code>SI COULEUR BLEU ALORS</code> … <code>SINON</code> … <code>FIN</code><br><code>TANT QUE PAS OBSTACLE DEVANT</code> … <code>FIN</code></td></tr>
      <tr><td>Capteurs</td><td><code>OBSTACLE DEVANT</code>, <code>OBSTACLE DERRIÈRE</code>, <code>OBJET</code>, <code>COULEUR ROUGE</code>, <code>BOUTON 1</code>, avec <code>PAS</code>, <code>ET</code>, <code>OU</code></td></tr>
      <tr><td>Lumières et sons</td><td><code>ALLUME TOUT EN VERT</code> · <code>ÉTEINS TOUT</code> · <code>SON CHAT</code> · <code>DIS "Bonjour"</code> · <code>TÊTE À GAUCHE</code> · <code>ANIMATION TOUPIE</code></td></tr>
      <tr><td>Variables</td><td><code>MÉMORISE pas = 1</code> · <code>AJOUTE 1 À pas</code> · <code>AVANCE DE pas CASES</code> · <code>HASARD 1 À 6</code></td></tr>
      <tr><td>Mes blocs</td><td><code>BLOC carre</code> … <code>FIN</code>, puis <code>FAIS carre</code></td></tr>
      <tr><td>Événements</td><td><code>QUAND BOUTON 1</code> … <code>FIN</code> · <code>QUAND OBSTACLE</code> … <code>FIN</code></td></tr>
      <tr><td>Arrêter</td><td><code>ARRÊTE</code> (les roues) · <code>FIN DU PROGRAMME</code></td></tr></table>`
      : `
      <p><b>1. Choisis ton robot</b> en haut à gauche, puis <b>connecte-le</b> avec le bouton Bluetooth (Chrome sur Chromebook, Windows ou macOS).</p>
      <p><b>2. Choisis une méthode</b> : Blocs, Flèches, Tracé (dessine le chemin), Texte, Voix (dis ta séquence) ou Télécommande. Chaque onglet garde son propre travail.</p>
      <p><b>3. Essaie dans le simulateur</b> avec ▶ Exécuter. « Pas à pas » exécute une instruction à la fois. Le bandeau indique toujours si le robot réel est utilisé.</p>
      <p><b>4. Convertis</b> ton programme vers une autre méthode avec « Convertir vers… » : un tracé devient des flèches, des flèches deviennent des blocs, des blocs deviennent du texte.</p>
      <p><b>5. Choisis un parcours</b> (labyrinthe, collecte d'étoiles, destinations…) ou crée le tien avec « Modifier ». Une case du simulateur correspond à ${JC.reglages.get('caseCm')} cm sur le plancher (modifiable dans les réglages).</p>
      <p><b>Arrêt d'urgence :</b> le bouton rouge STOP en haut, ou la touche Échap, arrête tout immédiatement.</p>
      <p class="petit">Je Code n'est pas un produit de Wonder Workshop. La connexion à Dash utilise un protocole documenté par des projets libres.</p>`;
    $('#dlgAide h2').textContent = texte ? 'Les instructions du mode Texte' : 'Comment utiliser Je Code';
    $('#dlgAide').showModal();
  }

  /* ---------- Réglages ---------- */
  function dlgReglages() {
    if (restrictions) return;   /* profil élève : aucun réglage */
    $('#rgCase').value = JC.reglages.get('caseCm'); $('#rgVitesse').value = String(JC.reglages.get('vitesseSim'));
    $('#rgSeuil').value = JC.reglages.get('seuil'); $('#rgSeuilVal').textContent = JC.reglages.get('seuil');
    $('#rgVoix').checked = JC.reglages.get('voix'); $('#rgVoixEnLigne').checked = !!JC.reglages.get('voixEnLigne'); $('#rgIntro').checked = JC.reglages.get('intro') !== false; $('#rgInverser').checked = JC.reglages.get('inverser'); $('#rgSonAlertes').checked = JC.reglages.get('sonAlertes');
    majBt(); $('#dlgReglages').showModal();
  }

  /* API utilisée par l'atelier (défis, partage, enseignant) */
  Object.assign(JC.app, {
    modes: MODES, modeActif: () => modeActif, courant: () => courant, collecter, sauver, afficherMode, choisirRobot, chargerMonde, appliquerNiveau,
    dlgReglages: () => dlgReglages(),
    /* r = { modes: [...], niveau, python } ou null pour tout libérer. */
    restreindre(r) {
      restrictions = r && Array.isArray(r.modes) && r.modes.length ? r : null;
      $$('.onglets [role=tab]').forEach(b => { b.hidden = !permis(b.dataset.mode); });
      if (restrictions) { if (restrictions.niveau) appliquerNiveau(restrictions.niveau, true); if (restrictions.python === false && JC.ModeTexte.forcerFrancais) JC.ModeTexte.forcerFrancais(); afficherMode(modeActif); }
      document.body.classList.toggle('sans-python', !!(restrictions && restrictions.python === false));
    },
    restrictions: () => restrictions, demanderNom,
    async nouveauProgramme(p) { if (courant) await sauver(true); ouvrirProgramme(p); await sauver(true); }
  });

  /* ---------- Démarrage ---------- */
  async function demarrer() {
    remplirEnv();
    vueSim = new JC.Vue($('#toileSim'));
    JC.Sim.charger(JC.mondeDepuisCarte('simple'));
    Object.entries(MODES).forEach(([id, m]) => m.monter($('.mode-zone[data-zone="' + id + '"]')));
    appliquerNiveau(JC.reglages.get('niveau'), true);

    /* événements de l'interface */
    $('.onglets').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (b && !b.disabled) { afficherMode(b.dataset.mode); sauverBientot(); } });
    $('#btnConvertir').onclick = e => { e.stopPropagation(); menuConvertir(); };
    $('#menuConvertir').addEventListener('click', e => { const b = e.target.closest('[data-cible]'); if (b) convertir(b.dataset.cible); });
    document.addEventListener('click', e => { if (!e.target.closest('.convertir')) $('#menuConvertir').hidden = true; });
    $('#btnExec').onclick = () => executer(false);
    $('#btnPas').onclick = () => executer(true);
    $('#btnPause').onclick = () => { if (JC.Moteur.etat === 'pause') JC.Moteur.reprendre(); else JC.Moteur.pause(); };
    $('#btnArret').onclick = () => JC.Moteur.arreter();
    $('#btnRaz').onclick = () => { if (JC.Moteur.etat !== 'arret') JC.Moteur.arreter(); JC.Sim.reinit(); $('#resultat').hidden = true; apercu(); };
    $('#btnUrgence').onclick = arretUrgence;
    $('#btnRobot').onclick = () => { $('#dlgBt').close(); dlgRobots(); };
    $('#btCalib').onclick = () => { $('#dlgBt').close(); JC.Atelier && JC.Atelier.calibrer(); };
    /* Tests sur le robot réel : chaque lumière, une à la fois, pour vérifier laquelle s'allume. */
    const testMsg = t => { $('#btTestMsg').textContent = t; };
    $('#btTestLum').onclick = async () => {
      const r = JC.Bluetooth.connecteur, parts = JC.app.profil().capacites.lumieres.filter(k => k !== 'tout');
      const NOMS = { oreilles: 'les oreilles en vert', cou: 'l\'avant (cou) en rouge', tete: 'le dessus de la tête en bleu' }, C = { oreilles: 'vert', cou: 'rouge', tete: 'bleu' };
      await r.lumiere('tout', JC.COULEURS.eteint);
      for (const k of parts) { testMsg('Maintenant : ' + NOMS[k] + '.'); JC.parler(NOMS[k]); await r.lumiere(k, JC.COULEURS[C[k]]); await JC.attendre(2200); await r.lumiere(k, JC.COULEURS.eteint); }
      testMsg('Test terminé. Si une lumière ne s\'est pas allumée, note laquelle.');
    };
    $('#btTestOeil').onclick = async () => {
      const r = JC.Bluetooth.connecteur;
      testMsg('Une seule lumière de l\'œil fait le tour, en commençant en haut.'); JC.parler('Regarde l\'œil du robot.');
      for (let i = 0; i < 12; i++) { await r.oeilMasque(1 << i); await JC.attendre(450); }
      await r.oeilMasque(8191);
      testMsg('Test terminé. A-t-elle commencé en haut et tourné comme les aiguilles d\'une montre (vu de face) ?');
    };
    $('#btLireBatt').onclick = () => { $('#btBatterie').textContent = 'Lecture…'; JC.Batterie.lire(); };
    const menuProg = $('#menuProg');
    $('#btnMenuProg').onclick = e => { e.stopPropagation(); const o = menuProg.hidden; menuProg.hidden = !o; $('#btnMenuProg').setAttribute('aria-expanded', o); };
    menuProg.addEventListener('click', () => { menuProg.hidden = true; $('#btnMenuProg').setAttribute('aria-expanded', false); });
    document.addEventListener('click', e => { if (!e.target.closest('.menu-prog')) { menuProg.hidden = true; $('#btnMenuProg').setAttribute('aria-expanded', false); } });
    $('#cartesRobots').addEventListener('click', e => { const b = e.target.closest('[data-robot]'); if (b && !b.disabled) { choisirRobot(b.dataset.robot); $('#dlgRobot').close(); } });
    $('#btnBt').onclick = dlgBt;
    $('#btConnecter').onclick = () => JC.Bluetooth.rechercher(JC.app.profil());
    $('#btDeconnecter').onclick = () => JC.Bluetooth.deconnecter();
    $$('[data-niveau]').forEach(b => { b.onclick = () => { if (restrictions) return; appliquerNiveau(b.dataset.niveau); if (b.dataset.niveau === 'debutant' && modeActif === 'texte') afficherMode('fleches'); }; });
    $('#nomProg').addEventListener('input', sauverBientot);
    $('#btnEnr').onclick = () => sauver(false);
    $('#btnProgs').onclick = dlgProgs;
    $('#progNouveau').onclick = () => { $('#dlgProgs').close(); demanderNom('Nouveau programme', 'Mon programme', nom => nouveau(nom)); };
    $('#progEnrSous').onclick = () => { $('#dlgProgs').close(); demanderNom('Enregistrer sous', (courant ? courant.nom : 'Programme') + ' (copie)', async nom => { collecter(); const c = JC.copie(courant); c.id = JC.uid(); c.nom = nom; c.meta.cree = new Date().toISOString(); ouvrirProgramme(c); await sauver(false); }); };
    $('#progImporter').onclick = () => $('#fichierImport').click();
    $('#fichierImport').onchange = async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try { const p = await JC.Stockage.importer(f); $('#dlgProgs').close(); ouvrirProgramme(p); toast('Programme importé : ' + p.nom); }
      catch (err) { message('Importation impossible', '<p>' + JC.esc(err.message) + '</p>'); }
    };
    $('#listeProgs').addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('[data-id]').dataset.id; const p = await JC.Stockage.lire(id); if (!p) return;
      switch (b.dataset.a) {
        case 'ouvrir': await sauver(true); $('#dlgProgs').close(); ouvrirProgramme(p); toast('Programme ouvert : ' + p.nom); break;
        case 'renommer': $('#dlgProgs').close(); demanderNom('Renommer', p.nom, async nom => { p.nom = nom; await JC.Stockage.ecrire(p); if (courant && courant.id === p.id) { courant.nom = nom; $('#nomProg').value = nom; } dlgProgs(); }); break;
        case 'dupliquer': { const c = JC.copie(p); c.id = JC.uid(); c.nom = p.nom + ' (copie)'; await JC.Stockage.ecrire(c); dlgProgs(); break; }
        case 'exporter': JC.Stockage.exporter(p); break;
        case 'supprimer': $('#dlgProgs').close(); confirmer('Supprimer « ' + p.nom + ' » ? Cette action est définitive.', async () => {
          await JC.Stockage.supprimer(id);
          if (courant && courant.id === id) { courant = null; const reste = await JC.Stockage.lister(); if (reste.length) ouvrirProgramme(reste[0]); else await nouveau(); }
          dlgProgs();
        }); break;
      }
    });
    $('#btnReglages').onclick = () => { if (!restrictions) dlgReglages(); };
    $('#rgCase').onchange = e => JC.reglages.set('caseCm', JC.clamp(JC.nb(e.target.value, 20), 5, 100));
    $('#rgVitesse').onchange = e => JC.reglages.set('vitesseSim', JC.nb(e.target.value, 1));
    $('#rgSeuil').oninput = e => { JC.reglages.set('seuil', +e.target.value); $('#rgSeuilVal').textContent = e.target.value; };
    $('#rgVoix').onchange = e => JC.reglages.set('voix', e.target.checked);
    $('#rgVoixEnLigne').onchange = e => JC.reglages.set('voixEnLigne', e.target.checked);
    $('#rgIntro').onchange = e => JC.reglages.set('intro', e.target.checked);
    $('#rgInverser').onchange = e => JC.reglages.set('inverser', e.target.checked);
    $('#rgSonAlertes').onchange = e => JC.reglages.set('sonAlertes', e.target.checked);
    $('#btnAide').onclick = () => aide('general');
    $('#selEnv').onchange = e => {
      const v = e.target.value;
      if (v === 'perso') { modifierMonde(() => { }); edition = false; basculerEdition(true); return; }
      courant.monde = JC.mondeDepuisCarte(v); chargerMonde(courant.monde); sauverBientot();
    };
    const basculerEdition = force => {
      edition = force !== undefined ? force : !edition; $('#btnEditer').setAttribute('aria-pressed', edition);
      $('#outilsEnv').hidden = !edition; $('.simu').classList.toggle('edition', edition); $('#btnEditer').textContent = edition ? 'Terminé' : 'Modifier';
    };
    $('#btnEditer').onclick = () => basculerEdition();
    $('#outilsEnv').addEventListener('click', e => { const b = e.target.closest('[data-outil]'); if (!b) return; outil = b.dataset.outil; $$('[data-outil]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#selBut').onchange = e => modifierMonde(m => { m.but = e.target.value; });
    $('#selTaille').onchange = e => modifierMonde(m => {
      const [l, h] = e.target.value.split('x').map(Number); m.l = l; m.h = h;
      const dans = k => { const [x, y] = k.split(',').map(Number); return x < l && y < h; };
      m.murs = m.murs.filter(dans); m.etoiles = m.etoiles.filter(dans); m.arrivees = m.arrivees.filter(dans);
      Object.keys(m.sol).forEach(k => { if (!dans(k)) delete m.sol[k]; });
      m.depart.x = Math.min(m.depart.x, l - 1); m.depart.y = Math.min(m.depart.y, h - 1);
    });
    $('#toileSim').addEventListener('pointerdown', cliqueEdition);
    $('#toileSim').addEventListener('keydown', clavierEdition);
    vueSim.surcouche = (cx, X, Y, c) => {
      if (!edition || !curseurEd || document.activeElement !== $('#toileSim')) return;
      cx.strokeStyle = '#17713f'; cx.lineWidth = 3; cx.strokeRect(X(curseurEd.x) + 2, Y(curseurEd.y) + 2, c - 4, c - 4);
    };
    $('#boutonsSim').addEventListener('pointerdown', e => {
      const s = e.target.closest('[data-sim]');
      if (s) { const k = s.dataset.sim; JC.Sim[k] = true; JC.Sim.dire(k === 'bruit' ? 'Clap !' : 'Je suis soulevé !'); setTimeout(() => { JC.Sim[k] = false; }, k === 'bruit' ? 700 : 1500); return; }
      const b = e.target.closest('[data-b]'); if (!b) return; const n = +b.dataset.b;
      JC.Sim.boutons[n] = true; JC.Sim.dire('Bouton ' + (n ? n : 'principal') + ' !'); setTimeout(() => { JC.Sim.boutons[n] = false; }, 700);
    });
    JC.bus.on('modifie', () => { if (!enChargement) { sauverBientot(); clearTimeout(apercu.m); apercu.m = setTimeout(apercu, 150); } });
    JC.bus.on('reglages', ({ k }) => { if (k === 'caseCm') apercu(); });

    /* clavier : Échap = arrêt d'urgence ; raccourcis des modes */
    const clavier = e => {
      if (e.key === 'Escape' && e.type === 'keydown') { arretUrgence(); return; }
      if (document.querySelector('dialog[open]')) return;
      const cible = e.target; if (cible.closest && cible.closest('input, textarea, select, .blocklyWidgetDiv, .injectionDiv')) return;
      if (e.ctrlKey && e.key.toLowerCase() === 's' && e.type === 'keydown') { e.preventDefault(); sauver(false); return; }
      const m = MODES[modeActif]; if (m.clavier && (e.type === 'keydown' || modeActif === 'telecommande')) m.clavier(e);
    };
    addEventListener('keydown', clavier); addEventListener('keyup', clavier);
    new ResizeObserver(() => { const m = MODES[modeActif]; m.redimensionner && m.redimensionner(); }).observe($('#travail'));
    addEventListener('beforeunload', () => { if (courant) { collecter(); JC.Stockage.ecrire(courant); } });

    /* programme de départ */
    let p = null; try { const id = localStorage.getItem('jecode.dernier'); if (id) p = await JC.Stockage.lire(id); } catch (_) { }
    if (p) ouvrirProgramme(p); else await nouveau('Mon premier programme');
    majBt(); JC.bus.emit('moteur', 'arret');
    /* Première visite : la visite guidée est lancée par JC.Espace après le choix du rôle. */
    (window.JCIntro || Promise.resolve()).then(() => JC.Espace ? JC.Espace.demarrer().catch(e => { console.error('Accueil :', e); $('#accueil').hidden = true; }) : ($('#accueil').hidden = true));

    /* application installable (PWA) */
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service worker :', e));
    }
    let invite = null;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; $('#btnInstaller').hidden = false; });
    $('#btnInstaller').onclick = async () => { if (!invite) return; invite.prompt(); await invite.userChoice; invite = null; $('#btnInstaller').hidden = true; };
    window.__jecode = { MODES, executer, convertir, afficherMode, ouvrirProgramme, sauver, courant: () => courant, choisirRobot, appliquerNiveau, chargerMonde };
    if (JC.Alertes) { try { JC.Alertes.init(); } catch (e) { console.error('Alertes :', e); } }
    if (JC.Atelier) { try { await JC.Atelier.init(); } catch (e) { console.error('Atelier :', e); } }
    if (JC.Duo) { JC.Duo.init(); $('#btnDuo').onclick = () => JC.Duo.ouvrir(); }
    $('#btnVisite').onclick = () => { $('#dlgAide').close(); JC.Visite.demarrer(); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})(window.JC);
