/* Je Code — l'atelier : défis, calibration, partage, mode enseignant,
   présentation et accessibilité. S'appuie sur JC.app (voir app.js). */
(function (JC) {
  'use strict';
  const $ = JC.$, $$ = JC.$$;
  const NOMS_MODES = { blocs: 'Blocs', fleches: 'Flèches', trace: 'Tracé', texte: 'Texte', voix: 'Voix', telecommande: 'Télécommande', microbit: 'micro:bit' };
  let defiActif = null, filtre = 'tous', prediction = null, refDepart = null;
  const empreinte = prog => prog ? JSON.stringify(prog, (k, v) => k === 'src' ? undefined : v) : '';

  /* ================= DÉFIS ================= */
  function afficherBandeau(d) {
    defiActif = d || null; const b = $('#bandeauDefi'); b.hidden = !d;
    $('#consigne').hidden = !!d;
    if (!d) return;
    $('#bdTitre').textContent = d.titre;
    $('#bdConsigne').textContent = d.consigne;
    $('#bdIndice').textContent = d.indice || 'Pas d\'indice pour ce défi.';
    const ex = (d.exige || []).map(e => '<span class="puce">Utilise ' + JC.esc(JC.Defis.EXIGENCES[e]) + '</span>');
    if (d.retour) ex.push('<span class="puce">Reviens au départ</span>');
    if (d.cible) ex.push('<span class="puce etoile">★ si ' + d.cible + ' instruction' + (d.cible > 1 ? 's' : '') + ' ou moins</span>');
    const p = JC.Defis.progres()[d.id]; if (p && p.reussi) ex.push('<span class="puce ok">Déjà réussi' + (p.etoile ? ' ★' : '') + '</span>');
    ex.unshift(...JC.Defis.attentes(d).map(a => '<span class="puce curr" title="' + JC.esc(JC.Defis.CURRICULUM[a] || '') + '">Curriculum ' + a + '</span>'));
    if (d.max) ex.push('<span class="puce">' + d.max + ' instructions au maximum</span>');
    $('#bdExige').innerHTML = ex.join('');
    const z = $('#bdPredire'); z.hidden = !d.predire;
    if (d.predire) z.innerHTML = '<b>' + JC.esc(d.predire.question) + '</b><div class="bd-choix" role="radiogroup" aria-label="Ta prédiction">' + d.predire.choix.map(c => '<button type="button" role="radio" data-pred="' + JC.esc(c) + '" aria-checked="' + (prediction === c) + '">Case ' + JC.esc(c) + '</button>').join('') + '</div>';
  }
  function cartesDefis() {
    const prog = JC.Defis.progres();
    if (selection) return cartesSelection();
    const visibles = JC.Defis.visibles();
    let liste = filtre === 'classe' ? visibles.filter(d => String(d.id).startsWith('c-')) : visibles;
    const sel = $('#filtreNotion'), notions = [...new Set(JC.Defis.tous().map(d => d.notion || 'Défi de la classe'))].sort((a, b) => a.localeCompare(b, 'fr'));
    if (sel.options.length !== notions.length + 1) { const v = sel.value; sel.innerHTML = '<option value="">Toutes</option>' + notions.map(n => '<option>' + JC.esc(n) + '</option>').join(''); sel.value = v; }
    if (sel.value && !document.body.classList.contains('mode-eleve')) liste = liste.filter(d => (d.notion || 'Défi de la classe') === sel.value);
    const tous = visibles, reussis = tous.filter(d => prog[d.id] && prog[d.id].reussi).length, etoiles = tous.filter(d => prog[d.id] && prog[d.id].etoile).length;
    $('#defisResume').textContent = (JC.Defis.externe ? 'Mes défis de la classe' : JC.Defis.proposes() ? 'Défis proposés par l\'enseignant' : 'Défis ' + (JC.reglages.get('niveau') === 'debutant' ? '4–7 ans' : '8–12 ans')) + ' : ' + reussis + ' réussi(s) sur ' + tous.length + ', ' + etoiles + ' étoile(s).';
    $('#selectionBarre').hidden = true; $('.badges-zone').hidden = false;
    $('#defisBarre').style.width = (tous.length ? Math.round(100 * reussis / tous.length) : 0) + '%';
    /* Il reste… (effet de gradient d'objectif) et le prochain défi non terminé est signalé (effet Zeigarnik) */
    const reste = tous.length - reussis;
    $('#defisResume').textContent = tous.length ? (reste === 0 ? 'Tous les défis sont réussis : ' + reussis + ' sur ' + tous.length + ', ' + etoiles + ' étoile' + (etoiles > 1 ? 's' : '') + '.' : reussis + ' réussi' + (reussis > 1 ? 's' : '') + ' sur ' + tous.length + ' · encore ' + reste + ' pour finir la liste') : $('#defisResume').textContent;
    const prochain = liste.find(d => !(prog[d.id] && prog[d.id].reussi));
    $('#badges').innerHTML = JC.Defis.badges().map(b => '<div class="badge' + (b.obtenu ? ' obtenu' : '') + '" title="' + JC.esc(b.texte) + '">' + medaille(b) + '<b>' + JC.esc(b.nom) + '</b><span class="petit">' + (b.obtenu ? 'Obtenu' : JC.esc(b.texte)) + '</span></div>').join('');
    { const b = JC.Defis.badges(), ob = b.filter(x => x.obtenu).length, sm = document.querySelector('.badges-zone summary'); if (sm) sm.textContent = 'Mes badges · ' + ob + ' sur ' + b.length; }
    const C = JC.Defis.CURRICULUM;
    $('#curriculumTexte').innerHTML = '<p class="petit">' + JC.esc(C.titre) + '</p><dl><dt>C3.1</dt><dd>' + JC.esc(C['C3.1']) + '</dd><dt>C3.2</dt><dd>' + JC.esc(C['C3.2']) + '</dd></dl><p class="petit">Écrire son propre code : C3.1. Lire, prédire, déboguer ou modifier un code donné : C3.2.</p>';
    $('#cartesDefis').innerHTML = liste.length ? liste.map(d => {
      const p = prog[d.id] || {}, classe = String(d.id).startsWith('c-');
      return '<article class="carte-defi' + (p.reussi ? ' reussi' : '') + (prochain && d.id === prochain.id ? ' prochain' : '') + '">' + (prochain && d.id === prochain.id ? '<span class="cd-prochain">Ton prochain défi</span>' : '') + '<div class="cd-haut"><span class="etiq' + (d.niveau === 'debutant' ? ' jeune' : '') + '">' + (d.niveau === 'debutant' ? '4–7 ans' : '8–12 ans') + '</span><span class="etiq notion">' + JC.esc(d.notion || 'Défi de la classe') + '</span>' + JC.Defis.attentes(d).map(a => '<span class="etiq curr" title="' + JC.esc(JC.Defis.CURRICULUM[a]) + '">' + a + '</span>').join('') +
        (p.reussi ? '<span class="cd-statut">✓ Réussi' + (p.etoile ? ' ★' : '') + '</span>' : d.planif && d.planif.fin ? '<span class="cd-echeance' + (d.planif.fin < new Date().toISOString().slice(0, 10) ? ' retard' : '') + '">' + (d.planif.fin < new Date().toISOString().slice(0, 10) ? 'En retard' : 'Jusqu\'au ' + new Date(d.planif.fin + 'T12:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'long' })) + '</span>' : '') + '</div><b>' + JC.esc(d.titre) + '</b><p>' + JC.esc(d.consigne) + '</p>' +
        '<div class="cd-pied"><span class="petit">' + JC.esc(NOMS_MODES[d.mode] || '') + '</span>' + (classe ? '<button type="button" data-exporter="' + JC.esc(d.id) + '">Exporter</button><button type="button" data-retirer="' + JC.esc(d.id) + '" class="enseignant-seul">Retirer</button>' : '') +
        '<button type="button" data-fiche="' + JC.esc(d.id) + '">Fiche</button><button type="button" class="go" data-defi="' + JC.esc(d.id) + '">Commencer</button></div></article>';
    }).join('') : '<p class="petit">' + (filtre === 'classe' ? 'Aucun défi de la classe proposé.' : 'Aucun défi proposé pour l\'instant.') + '</p>';
  }
  /* ----- Sélection des défis proposés (enseignant) ----- */
  let selection = null;
  function cartesSelection() {
    const tous = JC.Defis.tous(), NIV = { debutant: '4–7 ans', avance: '8–12 ans' };
    $('#defisResume').textContent = 'Coche les défis que les élèves verront. ' + selection.size + ' défi(s) coché(s).';
    $('.badges-zone').hidden = true;
    const b = $('#selectionBarre'); b.hidden = false;
    b.innerHTML = '<button type="button" data-sel="niveau-debutant">Cocher tous les 4–7 ans</button><button type="button" data-sel="niveau-avance">Cocher tous les 8–12 ans</button><button type="button" data-sel="rien">Tout décocher</button>' +
      '<span class="sep"></span><button type="button" data-sel="annuler">Annuler</button><button type="button" data-sel="aucune">Pas de sélection (défis du niveau)</button><button type="button" class="go" data-sel="ok">Enregistrer la sélection</button>' +
      '<p class="petit">La sélection est gardée sur cet ordinateur. Pour les autres appareils, enregistrez-la puis utilisez « Lien pour les élèves ».' + (JC.Defis.classe().length ? ' Les défis de la classe doivent aussi être importés sur chaque appareil.' : '') + (verrou().nip ? '' : ' Conseil : définissez un NIP dans les réglages pour que les élèves ne puissent pas changer la sélection.') + '</p>';
    const groupes = ['debutant', 'avance'].map(n => {
      const l = tous.filter(d => d.niveau === n); if (!l.length) return '';
      const parNotion = {}; l.forEach(d => { const k = d.notion || 'Défi de la classe'; (parNotion[k] = parNotion[k] || []).push(d); });
      return '<h3 class="sel-niveau">' + NIV[n] + '</h3>' + Object.entries(parNotion).map(([no, ds]) => '<fieldset class="sel-groupe"><legend>' + JC.esc(no) + '</legend>' +
        ds.map(d => '<label class="coche"><input type="checkbox" data-coche="' + JC.esc(d.id) + '"' + (selection.has(d.id) ? ' checked' : '') + '> ' + JC.esc(d.titre) + ' <span class="petit">' + JC.Defis.attentes(d).join(', ') + '</span></label>').join('') + '</fieldset>').join('');
    }).join('');
    $('#cartesDefis').innerHTML = '<div class="selection">' + groupes + '</div>';
  }
  function ouvrirSelection() {
    const go = () => { selection = new Set(JC.Defis.proposes() || JC.Defis.visibles().map(d => d.id)); cartesDefis(); };
    if (verrou().nip) demanderNip('Choisir les défis proposés est réservé à l\'enseignant. Entre le NIP.', () => { if (!$('#dlgDefis').open) $('#dlgDefis').showModal(); go(); }); else go();
  }
  function lienDefis() {
    const l = JC.Defis.proposes(); if (!l) return null;
    return location.href.split('#')[0] + '#defis=' + l.filter(id => !String(id).startsWith('c-')).join(',');
  }
  function partagerSelection() {
    const lien = lienDefis(); if (!lien) return JC.app.toast('Enregistre d\'abord une sélection avec « Choisir les défis proposés ».');
    let qr = '';
    try { const q = qrcode(0, 'L'); q.addData(lien); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Code QR des défis proposés' }); } catch (_) { }
    JC.app.message('Lien pour les élèves', '<p>Chaque élève ouvre ce lien (ou scanne le code) une fois : Je Code ne lui montrera que les défis cochés.</p><p><input class="nom-prog" style="width:100%" readonly value="' + JC.esc(lien) + '"></p><div class="qr-defis">' + qr + '</div>');
    try { navigator.clipboard.writeText(lien).then(() => JC.app.toast('Lien copié.'), () => { }); } catch (_) { }
  }
  function lireLienDefis() {
    const m = location.hash.match(/^#defis=([a-z0-9,\-]*)$/i); if (!m) return false;
    const ids = m[1].split(',').filter(id => JC.Defis.trouver(id));
    history.replaceState(null, '', location.href.split('#')[0]);
    if (verrou().actif && JC.Defis.proposes()) { JC.app.toast('Le verrouillage enseignant est actif : la liste de défis n\'a pas été changée.'); return true; }
    JC.reglages.set('defisProposes', ids);
    JC.app.toast(ids.length + ' défi(s) proposé(s) par l\'enseignant.');
    return true;
  }
  async function commencerDefi(id) {
    const d = JC.Defis.trouver(id); if (!d) return;
    $('#dlgDefis').close();
    const niveau = d.niveau;
    if (niveau !== JC.reglages.get('niveau') && !verrou().actif) JC.app.appliquerNiveau(niveau, true);
    const robot = d.robot && JC.Robots[d.robot] ? d.robot : JC.app.profil().id;
    const p = JC.Stockage.nouveau('Défi — ' + d.titre, robot, JC.reglages.get('niveau'), JC.Defis.monde(d));
    p.defi = d.id; p.modeActif = d.mode || (niveau === 'debutant' ? 'fleches' : 'blocs');
    if (d.depart) p.modes[d.depart.mode] = JC.copie(d.depart.etat);
    await JC.app.nouveauProgramme(p);
    prediction = null; refDepart = d.predire ? empreinte(JC.app.modes[p.modeActif].versIR().prog) : null;
    afficherBandeau(d);
    JC.lire(d.titre + '. ' + d.consigne);
  }
  function verifier({ prog, termine }) {
    if (!defiActif || !termine || !prog) return;
    const ctx = { python: JC.app.modeActif() === 'texte' && JC.ModeTexte.langue() === 'py', prediction, modifie: !!refDepart && empreinte(prog) !== refDepart };
    const r = JC.Defis.evaluer(defiActif, prog, ctx);
    const z = $('#resultat'); z.hidden = false; z.className = 'resultat' + (r.ok ? ' ok' : '');
    if (r.ok) {
      z.innerHTML = '<b>Défi réussi !</b> ' + (r.etoile ? '★ Étoile gagnée' + (defiActif.cible ? ' : ' + r.nb + ' instruction(s).' : '.') : defiActif.cible ? 'Pour l\'étoile, essaie avec ' + defiActif.cible + ' instruction(s) ou moins (tu en as ' + r.nb + ').' : '');
      JC.lire('Défi réussi ! ' + (r.etoile ? 'Tu as gagné une étoile.' : ''));
      if (JC.Alertes) JC.Alertes.push({ type: 'succes', cle: 'defi', titre: 'Défi réussi : ' + defiActif.titre, texte: r.etoile ? 'Étoile gagnée !' : '' });
      if (r.nouveaux && r.nouveaux.length) { z.innerHTML += '<div class="nouveaux-badges">' + r.nouveaux.map(b => medaille(b) + '<span>Nouveau badge : <b>' + JC.esc(b.nom) + '</b></span>').join('') + '</div>'; JC.lire('Nouveau badge : ' + r.nouveaux.map(b => b.nom).join(', ')); }
      JC.celebrer && JC.celebrer(r.etoile);
      if (r.ok) JC.bus.emit('defi-evalue', { defi: defiActif, r, prog });
      afficherBandeau(defiActif);
    } else {
      z.innerHTML = '<b>Pas encore…</b> ' + r.msgs.map(JC.esc).join(' ');
      JC.bus.emit('defi-evalue', { defi: defiActif, r, prog });
    }
  }

  /* Médaille de badge : anneau de 12 points comme l'œil de Dash, rempli quand le badge est obtenu. */
  function medaille(b) {
    let pts = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; pts += '<circle cx="' + (24 + 15 * Math.sin(a)).toFixed(1) + '" cy="' + (24 - 15 * Math.cos(a)).toFixed(1) + '" r="2.6"/>'; }
    const ic = { premier: 'M24 16v16M20 20l4-4', cinq: 'M18 24l4 4 8-9', dix: 'M16 24h16M24 16v16', boucles: 'M18 24a6 6 0 1 0 6-6h-3m3-3-3 3 3 3', detective: 'M22 22m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M26 26l6 6', devin: 'M14 24s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM24 24h.01', econome: 'M24 15l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6-4.5-4.1 6-.7z', capteurs: 'M16 30a10 10 0 0 1 16 0M19 27a6 6 0 0 1 10 0M24 24v.01' }[b.id] || 'M18 24h12';
    return '<svg class="medaille" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" class="m-fond"/><g class="m-pts">' + pts + '</g><path d="' + ic + '" class="m-ic"/></svg>';
  }

  /* Célébration de réussite : les 12 lumières de l'œil de Dash s'envolent, petite mélodie. */
  JC.celebrer = function (etoile) {
    const z = document.querySelector('.toile-sim'); if (!z) return;
    const vieux = z.querySelector('.fete'); if (vieux) vieux.remove();
    const f = document.createElement('div'); f.className = 'fete'; f.setAttribute('aria-hidden', 'true');
    const C = ['#17713f', '#e7b25e', '#3fae6b', '#d97706'];
    let pts = ''; for (let i = 0; i < 24; i++) pts += '<i style="--a:' + (i * 15) + 'deg;--c:' + C[i % 4] + ';animation-delay:' + (i % 2 ? 80 : 0) + 'ms"></i>';
    f.innerHTML = '<div class="anneau">' + pts + '</div><div class="msg">' + (etoile ? '★ Réussi !' : 'Réussi !') + '</div>';
    z.appendChild(f); setTimeout(() => f.remove(), 2000);
    if (JC.reglages.get('sonAlertes') === false) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523, 659, 784, 1047].forEach((fr, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = fr; o.connect(g); g.connect(ctx.destination);
        const t = ctx.currentTime + i * .11; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.start(t); o.stop(t + .32); });
    } catch (_) { }
  };

  /* ================= FICHES IMPRIMABLES ================= */
  function carteSVG(m) {
    const t = 34, W = m.l * t, H = m.h * t; let s = '<svg viewBox="-2 -2 ' + (W + 4) + ' ' + (H + 4) + '" width="' + Math.min(Math.max(W, 300), 360) + '" xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif">';
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.l; x++) { const k = x + ',' + y, mur = m.murs.includes(k);
      s += '<rect x="' + x * t + '" y="' + y * t + '" width="' + t + '" height="' + t + '" fill="' + (mur ? '#334155' : m.sol && m.sol[k] ? '#bfdbfe' : '#fff') + '" stroke="#94a3b8"/>'; }
    m.etoiles.forEach(k => { const [x, y] = k.split(',').map(Number); s += '<text x="' + (x + .5) * t + '" y="' + (y + .5) * t + '" text-anchor="middle" dominant-baseline="central" font-size="22">★</text>'; });
    const numeros = m.but !== 'arrivee' && m.but !== 'collecte' && m.but !== 'trajet';
    m.arrivees.forEach((k, i) => { const [x, y] = k.split(',').map(Number), cx = (x + .5) * t, cy = (y + .5) * t;
      s += numeros ? '<circle cx="' + cx + '" cy="' + cy + '" r="12" fill="none" stroke="#15803d" stroke-width="2.5"/><text x="' + cx + '" y="' + cy + '" text-anchor="middle" dominant-baseline="central" font-size="15" font-weight="700" fill="#15803d">' + (i + 1) + '</text>'
        : '<path d="M' + (cx - 7) + ' ' + (cy + 11) + 'V' + (cy - 11) + 'l14 5-14 5" fill="#15803d" stroke="#15803d" stroke-width="2" stroke-linejoin="round"/>'; });
    const d = m.depart, cx = (d.x + .5) * t, cy = (d.y + .5) * t;
    s += '<g transform="translate(' + cx + ' ' + cy + ') rotate(' + (d.dir || 0) + ')"><circle r="12" fill="#2563eb"/><path d="M0-8 6 3H-6z" fill="#fff"/></g>';
    return s + '</svg>';
  }
  function texteDepart(d) {
    if (!d.depart) return '';
    const e = d.depart.etat;
    if (d.depart.mode === 'fleches') { const N = { av: '↑ avance', re: '↓ recule', ga: '↶ tourne à gauche', dr: '↷ tourne à droite', dt: '⟲ demi-tour', att: '⏱ attends' }; return e.fleches.map(f => N[f.t] + (f.n > 1 ? ' × ' + f.n : '')).join('\n'); }
    return (e.langue === 'py' ? e.py : e.fr).replace(/^#.*\n/, '');
  }
  function fiche(d) {
    const m = JC.Defis.monde(d), C = JC.Defis.CURRICULUM;
    const ex = (d.exige || []).map(e => 'Utilise ' + JC.Defis.EXIGENCES[e]).concat(d.retour ? ['Reviens au départ'] : [], d.max ? [d.max + ' instructions au maximum'] : [], d.cible ? ['★ si ' + d.cible + ' instruction(s) ou moins'] : []);
    const code = texteDepart(d);
    return '<section class="fiche"><header><span>Je Code — ' + (d.niveau === 'debutant' ? '4–7 ans' : '8–12 ans') + ' — ' + JC.esc(d.notion || 'Défi de la classe') + '</span><span>Nom : ______________________</span></header>' +
      '<h1>' + JC.esc(d.titre) + '</h1><p class="consigne">' + JC.esc(d.consigne) + '</p>' + (ex.length ? '<ul class="ex">' + ex.map(x => '<li>' + JC.esc(x) + '</li>').join('') + '</ul>' : '') +
      '<div class="corps"><div class="carte">' + carteSVG(m) + '<p class="leg">● départ (la pointe montre la direction)' + (m.arrivees.length ? (m.but === 'arrivee' || m.but === 'collecte' || m.but === 'trajet' ? ' — drapeau : arrivée' : ' — cases numérotées') : '') + (m.etoiles.length ? ' — ★ étoile à ramasser' : '') + '</p></div>' +
      '<div class="cote">' + (code ? '<h2>Le code donné</h2><pre>' + JC.esc(code) + '</pre>' : '') +
      (d.predire ? '<h2>Ma prédiction</h2><p>' + d.predire.choix.map(c => '☐ Case ' + JC.esc(c)).join('&nbsp;&nbsp;&nbsp;') + '</p><p>Pourquoi ? ______________________________<br><br>____________________________________</p>' : '') +
      '<h2>' + (d.predire ? 'Après l\'essai' : code ? 'Mon code corrigé' : 'Mon programme') + '</h2>' + '<div class="lignes">' + '<span></span>'.repeat(d.predire ? 4 : 9) + '</div></div></div>' +
      '<footer><span>Curriculum : ' + JC.Defis.attentes(d).map(a => '<b>' + a + '</b> ' + JC.esc(C[a])).join(' ') + '</span><span>Indice : ' + JC.esc(d.indice || '—') + '</span></footer></section>';
  }
  function imprimerFiches(liste) {
    liste = (liste || []).filter(Boolean); if (!liste.length) return JC.app.toast('Aucun défi à imprimer.');
    const css = '@page{size:letter;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#111;margin:0}.fiche{page-break-after:always;display:flex;flex-direction:column;gap:8px;min-height:250mm}.fiche:last-child{page-break-after:auto}' +
      'header{display:flex;justify-content:space-between;font-size:12px;color:#444;border-bottom:2px solid #15803d;padding-bottom:6px}h1{font-size:26px;margin:6px 0 0}.consigne{font-size:16px;margin:0}.ex{margin:0;padding-left:20px;font-size:14px}' +
      '.corps{display:flex;gap:18px;align-items:flex-start}.carte{flex:1.1}.carte svg{max-width:100%;height:auto}.leg{font-size:11px;color:#555;margin:4px 0}.cote{flex:1}h2{font-size:15px;margin:10px 0 6px;color:#15803d}pre{font:14px/1.5 Consolas,monospace;background:#f3f4f6;padding:8px;border-radius:6px;white-space:pre-wrap;margin:0}' +
      '.lignes span{display:block;border-bottom:1px solid #999;height:26px}footer{margin-top:auto;font-size:11px;color:#444;display:grid;gap:4px;border-top:1px solid #ccc;padding-top:6px}';
    const html = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Fiches de défis — Je Code</title><style>' + css + '</style></head><body>' + liste.map(fiche).join('') + '</body></html>';
    let f = document.getElementById('cadreImpression'); if (f) f.remove();
    f = document.createElement('iframe'); f.id = 'cadreImpression'; f.title = 'Impression'; f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f); f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_) { JC.app.toast('Impression impossible dans ce navigateur.'); } }, 250);
  }

  /* ================= CALIBRATION ================= */
  const robotConnecte = () => JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null;
  let minuterieCal = null;
  function ouvrirCalib() {
    const r = robotConnecte(), p = JC.app.profil();
    $('#calNonConnecte').hidden = !!r; $('#calCorps').classList.toggle('inactif', !r);
    $('#calCapteurs').hidden = !(p.capacites.capteurs || []).includes('obstacle');
    $('#calOrientation').hidden = !p.capacites.orientation;
    majEtatCal();
    clearInterval(minuterieCal);
    minuterieCal = setInterval(() => {
      const c = robotConnecte(); if (!c) return;
      const v = c.capteurs ? c.capteurs() : {};
      $('#clG').textContent = v.gauche ?? '–'; $('#clD').textContent = v.droite ?? '–'; $('#clA').textContent = v.arriere ?? '–';
      $('#clB').textContent = c.btn ? (c.btn.map((x, i) => x ? (i ? i : 'principal') : null).filter(x => x !== null).join(', ') || 'aucun') : '–';
    }, 200);
    $('#dlgCalib').showModal();
  }
  function majEtatCal() {
    const p = JC.app.profil(), c = JC.calib(p.id);
    $('#calEtat').textContent = 'Calibration actuelle de ' + p.nom + ' : distances × ' + JC.fmt(c.distance) + ', virages × ' + JC.fmt(c.rotation) + ' (1 = valeurs de départ). Une case = ' + JC.reglages.get('caseCm') + ' cm.';
  }

  /* ================= PARTAGE ================= */
  const b64url = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const deb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function compresser(texte) {
    if (!window.CompressionStream) return 'j' + b64url(new TextEncoder().encode(texte));
    const flux = new Blob([texte]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return 'z' + b64url(new Uint8Array(await new Response(flux).arrayBuffer()));
  }
  async function decompresser(s) {
    if (s[0] === 'j') return new TextDecoder().decode(deb64(s.slice(1)));
    const flux = new Blob([deb64(s.slice(1))]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(flux).text();
  }
  async function ouvrirPartage() {
    JC.app.collecter(); const c = JC.app.courant(); if (!c) return;
    const mode = JC.app.modeActif() === 'telecommande' ? 'blocs' : JC.app.modeActif();
    const paquet = { f: 'je-code-partage', v: 1, nom: c.nom, robot: c.robot, niveau: c.niveau, mode, etat: c.modes[mode], monde: c.monde, defi: c.defi };
    const code = await compresser(JSON.stringify(paquet));
    const lien = location.href.split('#')[0] + '#programme=' + code;
    $('#partLien').value = lien;
    const enLigne = location.protocol === 'https:' || location.protocol === 'http:';
    $('#partAvert').hidden = enLigne;
    $('#partAvert').textContent = 'Je Code est ouvert depuis un fichier : ce lien ne fonctionnera que sur cet ordinateur. Publie Je Code sur un site web (voir le README) pour partager par lien ou par code QR, ou utilise « Exporter le fichier ».';
    const z = $('#partQr');
    try {
      if (!window.qrcode) throw new Error('module QR absent');
      const q = qrcode(0, 'L'); q.addData(lien); q.make();
      z.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true, alt: 'Code QR du programme' });
    } catch (e) { z.innerHTML = '<p class="petit">Le programme est trop long pour un code QR (' + lien.length + ' caractères). Utilise le lien ou « Exporter le fichier ».</p>'; }
    $('#dlgPartage').showModal();
  }
  async function lireLienPartage() {
    const m = location.hash.match(/^#programme=(.+)$/); if (!m) return false;
    try {
      const o = JSON.parse(await decompresser(m[1]));
      if (o.f !== 'je-code-partage') throw new Error('format');
      const p = JC.Stockage.nouveau(o.nom + ' (reçu)', o.robot, o.niveau, o.monde);
      p.modeActif = o.mode; p.modes[o.mode] = o.etat; if (o.defi) p.defi = o.defi;
      history.replaceState(null, '', location.href.split('#')[0]);
      await JC.app.nouveauProgramme(p);
      JC.app.toast('Programme reçu : ' + o.nom);
      return true;
    } catch (e) { JC.app.message('Lien illisible', '<p>Ce lien de programme est incomplet ou abîmé.</p>'); return false; }
  }

  /* ================= MODE ENSEIGNANT ================= */
  const verrou = () => Object.assign({ actif: false, nip: '', onglets: Object.keys(NOMS_MODES), niveau: true, robot: true }, JC.reglages.get('verrou') || {});
  const hacher = s => { let h = 5381; for (const ch of String(s)) h = ((h << 5) + h + ch.charCodeAt(0)) | 0; return 'h' + (h >>> 0).toString(36); };
  function demanderNip(texte, ok) {
    $('#nipTexte').textContent = texte; $('#nipValeur').value = ''; $('#nipErreur').hidden = true;
    $('#nipOk').onclick = () => {
      if (hacher($('#nipValeur').value) === verrou().nip) { $('#dlgNip').close(); ok(); }
      else { $('#nipErreur').hidden = false; $('#nipValeur').select(); }
    };
    $('#nipValeur').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#nipOk').click(); } };
    $('#dlgNip').showModal(); setTimeout(() => $('#nipValeur').focus(), 50);
  }
  function appliquerVerrou() {
    const v = verrou(), on = v.actif;
    document.body.classList.toggle('verrouille', on);
    $('#cadenas').hidden = !on;
    $$('.onglets [role=tab]').forEach(b => { b.hidden = on && !v.onglets.includes(b.dataset.mode); });
    if (on && !v.onglets.includes(JC.app.modeActif()) && v.onglets.length) JC.app.afficherMode(v.onglets[0]);
    $$('[data-niveau]').forEach(b => { b.disabled = on && v.niveau; });
    $('#btnRobot').disabled = on && v.robot;
    $('#rgVerrouiller').hidden = on; $('#rgDeverrouiller').hidden = !on;
  }
  function remplirReglagesEnseignant() {
    const v = verrou();
    $('#rgOnglets').innerHTML = Object.entries(NOMS_MODES).map(([k, n]) => '<label class="coche"><input type="checkbox" value="' + k + '"' + (v.onglets.includes(k) ? ' checked' : '') + '> ' + n + '</label>').join('');
    $('#rgVerrNiveau').checked = v.niveau; $('#rgVerrRobot').checked = v.robot; $('#rgNip').value = '';
    $('#rgLecture').checked = JC.reglages.get('lecture'); $('#rgGrand').checked = JC.reglages.get('grand');
    appliquerVerrou();
  }

  /* ================= PRÉSENTATION ET ACCESSIBILITÉ ================= */
  function basculerPresentation() {
    const on = !document.body.classList.contains('presentation');
    document.body.classList.toggle('presentation', on);
    $('#btnPresenter').textContent = on ? 'Quitter la présentation' : 'Présenter au tableau';
    $('#btnMenuProg').firstChild.textContent = on ? 'Présentation ' : 'Programme ';
    try { if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); else if (!on && document.fullscreenElement) document.exitFullscreen(); } catch (_) { }
    setTimeout(() => { const m = JC.app.modes[JC.app.modeActif()]; m.redimensionner && m.redimensionner(); }, 120);
  }
  function appliquerGrand() {
    const g = JC.reglages.get('grand'); document.body.classList.toggle('grand', g);
    const ws = JC.ModeBlocs.ws && JC.ModeBlocs.ws(); if (ws) ws.setScale(g ? 1.25 : (JC.reglages.get('niveau') === 'debutant' ? 1.1 : .85));
  }

  /* ================= INITIALISATION ================= */
  JC.Atelier = {
    defiActif: () => defiActif, fiche, imprimerFiches, cartesDefis: () => cartesDefis(), commencerDefi: id => commencerDefi(id), medaille: b => medaille(b),
    calibrer: () => ouvrirCalib(),
    async init() {
      /* défis */
      $('#btnDefis').onclick = () => { cartesDefis(); $('#dlgDefis').showModal(); };
      $('#dlgDefis').addEventListener('click', e => {
        const f = e.target.closest('[data-filtre]'); if (f) { filtre = f.dataset.filtre; $$('[data-filtre]').forEach(x => x.setAttribute('aria-pressed', x === f)); cartesDefis(); }
        const d = e.target.closest('[data-defi]'); if (d) commencerDefi(d.dataset.defi);
        const fi = e.target.closest('[data-fiche]'); if (fi) imprimerFiches([JC.Defis.trouver(fi.dataset.fiche)]);
        const x = e.target.closest('[data-exporter]'); if (x) { const def = JC.Defis.trouver(x.dataset.exporter); exporterDefi(def); }
        const r = e.target.closest('[data-retirer]'); if (r) { JC.Defis.retirerClasse(r.dataset.retirer); cartesDefis(); }
      });
      $('#filtreNotion').onchange = cartesDefis;
      $('#defiChoisir').onclick = ouvrirSelection;
      $('#defiLien').onclick = partagerSelection;
      $('#dlgDefis').addEventListener('close', () => { selection = null; });
      $('#cartesDefis').addEventListener('change', e => { const c = e.target.closest('[data-coche]'); if (!c || !selection) return; if (c.checked) selection.add(c.dataset.coche); else selection.delete(c.dataset.coche); $('#defisResume').textContent = 'Coche les défis que les élèves verront. ' + selection.size + ' défi(s) coché(s).'; });
      $('#selectionBarre').addEventListener('click', e => {
        const b = e.target.closest('[data-sel]'); if (!b || !selection) return; const k = b.dataset.sel;
        if (k.startsWith('niveau-')) JC.Defis.tous().filter(d => d.niveau === k.slice(7)).forEach(d => selection.add(d.id));
        if (k === 'rien') selection.clear();
        if (k === 'annuler') selection = null;
        if (k === 'aucune') { JC.reglages.set('defisProposes', null); selection = null; JC.app.toast('Pas de sélection : chaque élève voit les défis de son niveau.'); }
        if (k === 'ok') { if (!selection.size) return JC.app.toast('Coche au moins un défi.'); JC.reglages.set('defisProposes', JC.Defis.tous().map(d => d.id).filter(id => selection.has(id))); selection = null; JC.app.toast('Sélection enregistrée.'); }
        cartesDefis();
      });
      $('#defiFiches').onclick = () => imprimerFiches([...document.querySelectorAll('#cartesDefis [data-defi]')].map(b => JC.Defis.trouver(b.dataset.defi)));
      $('#bdPredire').addEventListener('click', e => { const b = e.target.closest('[data-pred]'); if (!b) return; prediction = b.dataset.pred; $$('#bdPredire [data-pred]').forEach(x => x.setAttribute('aria-checked', x === b)); });
      $('#bdRecommencer').onclick = () => { if (defiActif) JC.app.confirmer('Recommencer ce défi depuis le début ?', () => commencerDefi(defiActif.id)); };
      $('#defiImporter').onclick = () => $('#fichierDefi').click();
      $('#fichierDefi').onchange = async e => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        try {
          const o = JSON.parse(await f.text()); if (o.format !== 'je-code-defi' || !o.defi || !o.defi.monde) throw new Error();
          o.defi.id = String(o.defi.id || '').startsWith('c-') ? o.defi.id : 'c-' + JC.uid();
          JC.Defis.ajouterClasse(o.defi); { const pr = JC.Defis.proposes(); if (pr) JC.reglages.set('defisProposes', pr.concat(o.defi.id)); } filtre = 'classe'; $$('[data-filtre]').forEach(x => x.setAttribute('aria-pressed', x.dataset.filtre === 'classe')); cartesDefis();
          JC.app.toast('Défi importé : ' + o.defi.titre);
        } catch (_) { JC.app.message('Importation impossible', '<p>Ce fichier n\'est pas un défi Je Code.</p>'); }
      };
      $('#defiCreer').onclick = () => {
        const ouvrir = () => {
          $('#cdTitre').value = ''; $('#cdConsigne').value = JC.Sim.monde.consigne || ''; $('#cdIndice').value = '';
          $('#cdNiveau').value = JC.reglages.get('niveau'); $('#cdMode').value = JC.app.modeActif() === 'telecommande' ? 'blocs' : JC.app.modeActif();
          $('#cdExige').innerHTML = Object.entries(JC.Defis.EXIGENCES).map(([k, t]) => '<label class="coche"><input type="checkbox" value="' + k + '"> ' + JC.esc(t) + '</label>').join('');
          $('#cdRetour').checked = false; $('#cdCible').value = 0; $('#dlgDefis').close(); $('#dlgCreerDefi').showModal();
        };
        if (verrou().nip) demanderNip('Créer un défi est réservé à l\'enseignant. Entre le NIP.', ouvrir); else ouvrir();
      };
      const creer = exporter => {
        const titre = $('#cdTitre').value.trim(), consigne = $('#cdConsigne').value.trim();
        if (!titre || !consigne) { JC.app.toast('Écris un titre et une consigne.'); return; }
        const m = JC.copie(JC.Sim.monde); m.nom = titre; m.consigne = consigne;
        const d = { id: 'c-' + JC.uid(), titre, consigne, indice: $('#cdIndice').value.trim(), niveau: $('#cdNiveau').value, mode: $('#cdMode').value, notion: 'Défi de la classe',
          exige: $$('#cdExige input:checked').map(i => i.value), retour: $('#cdRetour').checked, cible: JC.clamp(JC.nb($('#cdCible').value), 0, 99) || undefined, monde: m, auteur: 'classe' };
        JC.Defis.ajouterClasse(d); { const pr = JC.Defis.proposes(); if (pr) JC.reglages.set('defisProposes', pr.concat(d.id)); } $('#dlgCreerDefi').close(); if (exporter) exporterDefi(d);
        JC.app.toast('Défi ajouté aux défis de la classe.');
      };
      $('#cdEnregistrer').onclick = () => creer(false);
      $('#cdExporter').onclick = () => creer(true);
      $('#bdLire').onclick = () => { if (defiActif) { const l = JC.reglages.get('lecture'); JC.reglages.set('lecture', true); JC.lire(defiActif.titre + '. ' + defiActif.consigne); JC.reglages.set('lecture', l); } };
      $('#bdQuitter').onclick = () => { const c = JC.app.courant(); if (c) { delete c.defi; JC.app.sauver(true); } afficherBandeau(null); };
      JC.bus.on('execution-terminee', verifier);
      JC.bus.on('programme-ouvert', p => afficherBandeau(p && p.defi ? JC.Defis.trouver(p.defi) : null));

      /* calibration */
      $('#rgCalib').onclick = () => { $('#dlgReglages').close(); ouvrirCalib(); };
      $('#dlgCalib').addEventListener('close', () => clearInterval(minuterieCal));
      $('#calAvancer').onclick = () => {
        const r = robotConnecte(); if (!r) return; const p = JC.app.profil(), cal = JC.calib(p.id);
        const s = r.duree ? r.duree(50 * cal.distance, 'moyenne') : 50 / JC.VITESSES.moyenne;
        r.avancer(50 * cal.distance, s, 1, 'moyenne'); $('#calMesure').focus();
      };
      $('#calDistOk').onclick = () => {
        const mes = JC.nb($('#calMesure').value); if (mes < 5) { JC.app.toast('Entre la distance mesurée en cm.'); return; }
        const id = JC.app.profil().id; JC.enregistrerCalib(id, { distance: JC.clamp(JC.calib(id).distance * 50 / mes, .3, 3) }); majEtatCal(); JC.app.toast('Distance calibrée.');
      };
      $('#calTourner').onclick = () => { const r = robotConnecte(); if (!r) return; r.tourner(360 * JC.calib(JC.app.profil().id).rotation, 3); };
      $('#calRotOk').onclick = () => {
        const a = JC.nb($('#calAngle').value); if (a < 90) { JC.app.toast('Entre l\'angle observé (360 = un tour parfait).'); return; }
        const id = JC.app.profil().id; JC.enregistrerCalib(id, { rotation: JC.clamp(JC.calib(id).rotation * 360 / a, .3, 3) }); majEtatCal(); JC.app.toast('Virages calibrés.');
      };
      $('#calSeuil').onclick = () => {
        const r = robotConnecte(); if (!r || !r.capteurs) return; const v = r.capteurs(); const m = Math.max(v.gauche || 0, v.droite || 0);
        if (m < 8) { JC.app.toast('Le capteur ne voit rien : rapproche l\'objet.'); return; }
        JC.reglages.set('seuil', Math.max(5, m - 5)); JC.app.toast('Sensibilité réglée à ' + Math.max(5, m - 5) + '.');
      };
      $('#calOrCommencer').onclick = () => { const r = robotConnecte(); if (r && r.commencerOrientation) r.commencerOrientation(); };
      $('#calOrientation').addEventListener('click', e => { const b = e.target.closest('[data-or]'); if (!b) return; const r = robotConnecte(); if (r && r.orienter) r.orienter(+b.dataset.or); });
      $('#calOrFin').onclick = async () => { const r = robotConnecte(); if (r && r.finirOrientation) { await r.finirOrientation(); JC.app.toast('Orientation enregistrée : devant = loin de toi.'); } };
      $('#calBatterie').onclick = async () => {
        const r = robotConnecte(); if (!r || !r.batterie) return; $('#calBatterieTxt').textContent = 'Lecture…';
        const b = await r.batterie(); $('#calBatterieTxt').textContent = b ? 'Batterie ' + b.etat + ' (' + JC.fmt(b.volts) + ' V)' : 'Le robot n\'a pas répondu.';
      };
      $('#calRaz').onclick = () => { JC.enregistrerCalib(JC.app.profil().id, { distance: 1, rotation: 1 }); majEtatCal(); JC.app.toast('Calibration remise à zéro.'); };
      JC.bus.on('bt', ({ etat }) => {
        if (etat === 'connecte' && JC.app.profil().capacites.orientation) JC.app.message('Orienter la Sphero', '<p>Avant de programmer, indique à la Sphero où est « devant ». Ouvre l\'assistant et suis l\'étape « orientation ».</p>', [{ t: 'Plus tard' }, { t: 'Orienter maintenant', cls: 'go', fn: ouvrirCalib }]);
      });

      /* partage */
      $('#btnPartager').onclick = ouvrirPartage;
      $('#partCopier').onclick = async () => { try { await navigator.clipboard.writeText($('#partLien').value); JC.app.toast('Lien copié.'); } catch (_) { $('#partLien').select(); JC.app.toast('Sélectionne le lien et copie-le (Ctrl + C).'); } };
      $('#partExporter').onclick = () => { JC.app.collecter(); JC.Stockage.exporter(JC.app.courant()); };

      /* enseignant */
      const ouvrirReglages = JC.app.dlgReglages;
      $('#btnReglages').onclick = () => { if (verrou().actif) demanderNip('Les réglages sont verrouillés. Entre le NIP de l\'enseignant.', () => { remplirReglagesEnseignant(); ouvrirReglages(); }); else { remplirReglagesEnseignant(); ouvrirReglages(); } };
      $('#cadenas').onclick = () => $('#btnReglages').click();
      $('#rgVerrouiller').onclick = () => {
        const nip = $('#rgNip').value.trim(), v = verrou();
        if (!nip && !v.nip) { JC.app.toast('Choisis d\'abord un NIP (au moins 4 chiffres).'); $('#rgNip').focus(); return; }
        if (nip && nip.length < 4) { JC.app.toast('Le NIP doit avoir au moins 4 caractères.'); return; }
        const onglets = $$('#rgOnglets input:checked').map(i => i.value);
        if (!onglets.length) { JC.app.toast('Laisse au moins un onglet permis.'); return; }
        JC.reglages.set('verrou', { actif: true, nip: nip ? hacher(nip) : v.nip, onglets, niveau: $('#rgVerrNiveau').checked, robot: $('#rgVerrRobot').checked });
        appliquerVerrou(); $('#dlgReglages').close(); JC.app.toast('Verrouillage activé.');
      };
      $('#rgDeverrouiller').onclick = () => { JC.reglages.set('verrou', Object.assign(verrou(), { actif: false })); appliquerVerrou(); JC.app.toast('Verrouillage désactivé.'); };
      $('#rgLecture').onchange = e => JC.reglages.set('lecture', e.target.checked);
      $('#rgGrand').onchange = e => { JC.reglages.set('grand', e.target.checked); appliquerGrand(); };

      /* présentation */
      $('#btnPresenter').onclick = basculerPresentation;
      document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('presentation')) basculerPresentation(); });

      appliquerVerrou(); appliquerGrand();
      const c = JC.app.courant(); if (c && c.defi) afficherBandeau(JC.Defis.trouver(c.defi));
      lireLienDefis();
      await lireLienPartage();
      addEventListener('hashchange', () => { if (!lireLienDefis()) lireLienPartage(); });
    }
  };
  function exporterDefi(d) {
    const blob = new Blob([JSON.stringify({ format: 'je-code-defi', version: 1, defi: d }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'defi-' + (JC.norm(d.titre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'classe') + '.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
})(window.JC);
