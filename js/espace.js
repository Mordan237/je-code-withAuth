/* Je Code — accès par rôle.
   Accueil : élève / enseignant / sans compte.
   Élève : code de classe → prénom → code en images ; ne voit que les défis planifiés ;
           ses résultats sont envoyés à l'enseignant.
   Enseignant : classes, élèves (cartes de connexion), planification par dates, résultats. */
(function (JC) {
  'use strict';
  const $ = JC.$, esc = JC.esc, S = () => JC.Serveur;
  const IMAGES = [['🐶', 'chien'], ['🐱', 'chat'], ['🦊', 'renard'], ['🐸', 'grenouille'], ['🐢', 'tortue'], ['🦉', 'hibou'], ['🐝', 'abeille'], ['🐟', 'poisson'], ['🦁', 'lion']];
  const AVATARS = ['🚀', '🌟', '🎈', '🌈', '⚽', '🎨', '🎸', '🍀', '🌙', '🔥', '💎', '🍎'];
  const NOMS_MODES = { blocs: 'Blocs', fleches: 'Flèches', trace: 'Tracé', texte: 'Texte', voix: 'Voix', telecommande: 'Télécommande' };
  const img = n => IMAGES[(+n - 1 + 9) % 9];
  const imagesDe = code => String(code).split('-').map(n => img(n));
  const avatar = n => AVATARS[(+n || 0) % AVATARS.length];
  const auj = () => new Date().toISOString().slice(0, 10);
  const dans = j => { const d = new Date(); d.setDate(d.getDate() + j); return d.toISOString().slice(0, 10); };
  const dateFr = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }) : '';
  const role = { type: null, eleve: null, classe: null, defis: [] };

  /* =============================== ACCUEIL =============================== */
  let acc;
  function construireAccueil() {
    acc = document.createElement('div'); acc.id = 'accueil'; acc.className = 'accueil'; acc.hidden = true;
    acc.setAttribute('role', 'dialog'); acc.setAttribute('aria-modal', 'true'); acc.setAttribute('aria-labelledby', 'accTitre');
    acc.innerHTML = `<div class="acc-boite">
      <div class="acc-tete"><img src="icons/icone.svg" alt="" width="56" height="56"><div><h1 id="accTitre">Je Code</h1><p>Programme ton robot en français</p></div></div>
      <div class="acc-corps"></div>
      <p class="acc-demo" hidden>Mode démo : aucun serveur n'est configuré. Les classes et les résultats restent sur cet ordinateur. <span class="petit">(Classe démo : code DEMO42 — Léa : 🐶🐱🦊 — enseignant : demo@jecode.local / demo1234)</span></p>
    </div>`;
    document.body.appendChild(acc);
    acc.addEventListener('click', clicAccueil);
    acc.addEventListener('submit', soumettreAccueil);
  }
  function etape(nom, donnees) {
    acc.dataset.etape = nom; const c = acc.querySelector('.acc-corps'), d = donnees || {};
    acc.querySelector('.acc-demo').hidden = !S().demo;
    if (nom === 'choix') c.innerHTML = `<div class="acc-choix">
        <button type="button" class="acc-carte" data-a="eleve"><span class="acc-ico" aria-hidden="true">🎒</span><b>Je suis élève</b><small>J'ai un code de classe</small></button>
        <button type="button" class="acc-carte" data-a="enseignant"><span class="acc-ico" aria-hidden="true">🍎</span><b>Je suis enseignant ou enseignante</b><small>Planifier et suivre ma classe</small></button>
      </div><button type="button" class="acc-lien" data-a="libre">Essayer sans compte (rien n'est envoyé à l'enseignant)</button>`;
    if (nom === 'code') c.innerHTML = `<form class="acc-form" data-f="code"><label for="accCode">Le code de ta classe</label>
        <input id="accCode" class="acc-code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(d.code || '')}" placeholder="ex. : K7P2QM" required>
        <p class="acc-err" role="alert"></p><div class="acc-boutons"><button type="button" data-a="choix">Retour</button><button class="go">Continuer</button></div></form>`;
    if (nom === 'nom') c.innerHTML = `<h2>${esc(d.classe.nom)} — qui es-tu ?</h2><div class="acc-noms">${d.classe.eleves.map(e => `<button type="button" class="acc-nom" data-eleve="${esc(e.id)}"><span aria-hidden="true">${avatar(e.avatar)}</span>${esc(e.prenom)}</button>`).join('') || '<p>Aucun élève dans cette classe pour l\'instant.</p>'}</div>
        <div class="acc-boutons"><button type="button" data-a="eleve">Changer de code</button></div>`;
    if (nom === 'images') c.innerHTML = `<h2><span aria-hidden="true">${avatar(d.eleve.avatar)}</span> ${esc(d.eleve.prenom)}, touche tes 3 images dans l'ordre</h2>
        <div class="acc-cases" aria-live="polite">${[0, 1, 2].map(i => `<span class="acc-case" data-i="${i}"></span>`).join('')}</div>
        <div class="acc-images">${IMAGES.map(([e, n], i) => `<button type="button" class="acc-img" data-img="${i + 1}" aria-label="${n}"><span aria-hidden="true">${e}</span></button>`).join('')}</div>
        <p class="acc-err" role="alert"></p><div class="acc-boutons"><button type="button" data-a="effacer">Effacer</button><button type="button" data-a="nomRetour">Ce n'est pas moi</button></div>`;
    if (nom === 'enseignant') c.innerHTML = `<form class="acc-form" data-f="ens"><h2>Espace enseignant</h2>
        <label for="accCourriel">Courriel</label><input id="accCourriel" type="email" autocomplete="email" required value="${esc(d.courriel || '')}">
        <label for="accMdp">Mot de passe</label><input id="accMdp" type="password" autocomplete="current-password" minlength="8" required>
        <p class="acc-err" role="alert"></p>
        <div class="acc-boutons"><button type="button" data-a="choix">Retour</button><button type="button" data-a="creer">Créer un compte</button><button class="go">Se connecter</button></div>
        <button type="button" class="acc-lien" data-a="oubli">Mot de passe oublié ?</button></form>`;
    if (nom === 'nouveauMdp') c.innerHTML = `<form class="acc-form" data-f="mdp"><h2>Nouveau mot de passe</h2><label for="accMdp2">Mot de passe (8 caractères ou plus)</label><input id="accMdp2" type="password" autocomplete="new-password" minlength="8" required><p class="acc-err" role="alert"></p><div class="acc-boutons"><button class="go">Enregistrer</button></div></form>`;
    if (nom === 'attente') c.innerHTML = `<p class="acc-attente">${esc(d.texte || 'Un instant…')}</p>`;
    acc.hidden = false;
    setTimeout(() => { const f = acc.querySelector('input:not([type=hidden]), .acc-carte, .acc-nom, .acc-img'); f && f.focus(); }, 30);
  }
  const errAcc = t => { const z = acc.querySelector('.acc-err'); if (z) z.textContent = t; };
  let tmp = {};
  async function clicAccueil(e) {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'choix') etape('choix');
    if (a === 'eleve') etape('code', { code: S().codeClasse() });
    if (a === 'enseignant') etape('enseignant');
    if (a === 'libre') { try { localStorage.setItem('jecode.role', 'libre'); } catch (_) { } fermerAccueil(); entrerLibre(); }
    if (b.dataset.eleve) { tmp.eleve = tmp.classe.eleves.find(x => x.id === b.dataset.eleve); tmp.images = []; etape('images', tmp); }
    if (a === 'nomRetour') etape('nom', tmp);
    if (a === 'effacer') { tmp.images = []; majCases(); errAcc(''); }
    if (b.dataset.img && tmp.images.length < 3) {
      tmp.images.push(b.dataset.img); majCases();
      if (tmp.images.length === 3) {
        errAcc('');
        try { await S().ouvrirSessionEleve(tmp.code, tmp.eleve.id, tmp.images.join('-')); fermerAccueil(); await entrerEleve(); }
        catch (x) { errAcc(S().erreur(x).message); tmp.images = []; setTimeout(majCases, 500); }
      }
    }
    if (a === 'creer' || a === 'oubli') {
      const c = $('#accCourriel').value.trim(), m = $('#accMdp').value;
      if (!c) { errAcc('Écrivez votre courriel.'); $('#accCourriel').focus(); return; }
      try {
        if (a === 'oubli') { await S().oubli(c); errAcc('Un courriel vous a été envoyé pour choisir un nouveau mot de passe.'); return; }
        if (m.length < 8) { errAcc('Choisissez un mot de passe de 8 caractères ou plus.'); $('#accMdp').focus(); return; }
        const r = await S().creerCompte(c, m);
        if (r.confirmer) { errAcc('Compte créé. Ouvrez le courriel reçu pour confirmer votre adresse, puis connectez-vous.'); return; }
        await apresConnexionEnseignant();
      } catch (x) { errAcc(S().erreur(x).message); }
    }
  }
  function majCases() { acc.querySelectorAll('.acc-case').forEach((c, i) => { const n = tmp.images[i]; c.textContent = n ? img(n)[0] : ''; c.classList.toggle('plein', !!n); }); }
  async function soumettreAccueil(e) {
    e.preventDefault(); const f = e.target.dataset.f;
    if (f === 'code') {
      const code = $('#accCode').value.trim().toUpperCase(); if (code.length < 4) return errAcc('Le code a 6 caractères.');
      try { const c = await S().classeParCode(code); if (!c) return errAcc('Ce code de classe n\'existe pas. Vérifie chaque lettre.'); tmp = { code, classe: c }; etape('nom', tmp); }
      catch (x) { errAcc(S().erreur(x).message); }
    }
    if (f === 'ens') { try { await S().connexion($('#accCourriel').value.trim(), $('#accMdp').value); await apresConnexionEnseignant(); } catch (x) { errAcc(S().erreur(x).message); } }
    if (f === 'mdp') { try { await S().changerMotDePasse($('#accMdp2').value); await apresConnexionEnseignant(); } catch (x) { errAcc(S().erreur(x).message); } }
  }
  function fermerAccueil() { acc.hidden = true; }

  /* =============================== ÉLÈVE =============================== */
  async function entrerEleve() {
    const p = await S().monProfil(); if (!p) throw new Error('session');
    role.type = 'eleve'; role.eleve = p.eleve; role.classe = p.classe;
    document.body.classList.add('mode-eleve'); document.body.classList.remove('mode-enseignant');
    const par = p.classe.parametres || {};
    const onglets = Array.isArray(par.onglets) && par.onglets.length ? par.onglets : Object.keys(NOMS_MODES);
    document.querySelectorAll('.onglets [role=tab]').forEach(b => { b.hidden = !onglets.includes(b.dataset.mode); });
    if (!onglets.includes(JC.app.modeActif())) JC.app.afficherMode(onglets[0]);
    if (p.classe.niveau && p.classe.niveau !== JC.reglages.get('niveau')) JC.app.appliquerNiveau(p.classe.niveau, true);
    document.querySelectorAll('[data-niveau]').forEach(b => { b.disabled = true; });
    majPuce();
    await chargerDefisEleve();
    S().vider();
    if (!premiereVisite() && !JC.Defis.externe.defis.every(d => d.planif.reussi)) setTimeout(() => { JC.Atelier.cartesDefis(); $('#dlgDefis').showModal(); }, 400);
  }
  async function chargerDefisEleve() {
    let liste = [];
    try { liste = await S().mesDefis(); } catch (x) { const e = S().erreur(x); JC.app.toast(e.message); if (e.code === 'SESSION_EXPIREE') return deconnexionEleve(); }
    const defis = [], progres = {};
    (liste || []).forEach(p => {
      const base = JC.Defis.LISTE.find(d => d.id === p.defi_id) || JC.Defis.classe().find(d => d.id === p.defi_id) || p.defi;
      if (!base) return;
      const d = Object.assign({}, base, { planif: p }); if (p.consigne) d.consigne = p.consigne;
      defis.push(d); progres[d.id] = { reussi: p.reussi, etoile: p.etoile };
    });
    JC.Defis.externe = { defis, progres };
    role.defis = defis;
  }
  async function deconnexionEleve() {
    if (JC.Visite) JC.Visite.arreter();
    await S().fermerSessionEleve(); JC.Defis.externe = null;
    role.type = null; document.body.classList.remove('mode-eleve');
    document.querySelectorAll('.onglets [role=tab]').forEach(b => { b.hidden = false; });
    document.querySelectorAll('[data-niveau]').forEach(b => { b.disabled = false; });
    majPuce(); etape('code', { code: S().codeClasse() });
  }
  /* Résultat d'un défi évalué → serveur (file d'attente si hors ligne). */
  JC.bus.on('defi-evalue', async ({ defi, r, prog }) => {
    if (role.type !== 'eleve' || !defi || !defi.planif) return;
    try {
      const rep = await S().envoyer({ defi: defi.id, reussi: r.ok, etoile: r.ok && r.etoile, nb: r.nb, programme: prog });
      if (rep) { JC.Defis.externe.progres[defi.id] = { reussi: rep.reussi, etoile: rep.etoile }; defi.planif.reussi = rep.reussi; }
      if (r.ok) JC.app.toast(rep ? 'Résultat envoyé à ton enseignant.' : 'Pas de connexion : le résultat sera envoyé plus tard.');
    } catch (_) { }
  });
  JC.bus.on('serveur-hors-ligne', n => JC.app.toast(n + ' résultat(s) en attente : ils seront envoyés au retour d\'Internet.'));

  /* Bouton de compte dans l'en-tête. */
  function majPuce() {
    const b = $('#btnCompte'); if (!b) return;
    b.hidden = false;
    if (role.type === 'eleve') { b.innerHTML = '<span aria-hidden="true">' + avatar(role.eleve.avatar) + '</span><span class="cp-txt">' + esc(role.eleve.prenom) + '</span>'; b.title = 'Mon compte : ' + role.classe.nom; }
    else if (role.type === 'enseignant') { b.innerHTML = '<span aria-hidden="true">🍎</span><span class="cp-txt">Espace enseignant</span>'; b.title = 'Retour à l\'espace enseignant'; }
    else { b.innerHTML = '<span aria-hidden="true">👤</span><span class="cp-txt">Se connecter</span>'; b.title = 'Se connecter comme élève ou enseignant'; }
  }
  function clicCompte() {
    if (role.type === 'enseignant') return ouvrirEspace();
    if (role.type === 'eleve') return JC.app.message('Mon compte', '<p><span style="font-size:28px">' + avatar(role.eleve.avatar) + '</span> <b>' + esc(role.eleve.prenom) + '</b> — ' + esc(role.classe.nom) + '</p>' +
      (S().enAttente() ? '<p class="petit">' + S().enAttente() + ' résultat(s) en attente d\'envoi.</p>' : '') + '<div class="dlg-barre"><button type="button" onclick="JC.Espace.mesDefis()">Mes défis</button><button type="button" class="danger" onclick="JC.Espace.deconnexion()">Se déconnecter</button></div>');
    etape('choix');
  }
  function entrerLibre() { role.type = null; majPuce(); premiereVisite(); }
  /* Visite guidée à la toute première ouverture (élève ou sans compte). Renvoie vrai si elle démarre. */
  function premiereVisite() {
    let vu = true; try { vu = !!localStorage.getItem('jecode.vu') || (JC.Visite && JC.Visite.dejaFaite()); localStorage.setItem('jecode.vu', '1'); } catch (_) { }
    if (!vu && JC.Visite) { JC.Visite.demarrer(); return true; }
    return false;
  }

  /* =============================== ENSEIGNANT =============================== */
  let esp, ens = { classes: [], classe: null, onglet: 'eleves', eleves: [], planif: [], resultats: [] };
  async function apresConnexionEnseignant() {
    try { await S().inscrire(''); } catch (x) { await S().deconnexion(); throw x; }
    try { localStorage.setItem('jecode.role', 'enseignant'); } catch (_) { }
    role.type = 'enseignant'; document.body.classList.add('mode-enseignant'); document.body.classList.remove('mode-eleve');
    fermerAccueil(); majPuce(); await ouvrirEspace();
  }
  function construireEspace() {
    esp = document.createElement('section'); esp.id = 'espaceEns'; esp.className = 'espace-ens'; esp.hidden = true; esp.setAttribute('aria-label', 'Espace enseignant');
    esp.innerHTML = `<header class="ee-tete"><img src="icons/icone.svg" alt="" width="34" height="34"><h1>Espace enseignant</h1><span class="ee-qui"></span>
        <button type="button" data-e="app">Ouvrir l'application</button><button type="button" data-e="sortir">Se déconnecter</button></header>
      <div class="ee-corps"><nav class="ee-classes" aria-label="Mes classes"></nav><main class="ee-classe"></main></div>`;
    document.body.appendChild(esp);
    esp.addEventListener('click', clicEspace);
    esp.addEventListener('change', changeEspace);
    esp.addEventListener('submit', soumettreEspace);
  }
  async function ouvrirEspace() {
    if (JC.Visite) JC.Visite.arreter();
    if (!esp) construireEspace();
    esp.hidden = false; document.body.classList.add('espace-ouvert');
    const s = await S().session(); esp.querySelector('.ee-qui').textContent = s ? s.courriel : '';
    await chargerClasses();
  }
  async function chargerClasses(choisir) {
    try { ens.classes = (await S().classes()).filter(c => !c.archivee || c.id === choisir); } catch (x) { return JC.app.toast(S().erreur(x).message); }
    if (choisir) ens.classe = ens.classes.find(c => c.id === choisir) || null;
    else if (!ens.classe || !ens.classes.some(c => c.id === ens.classe.id)) ens.classe = ens.classes[0] || null;
    else ens.classe = ens.classes.find(c => c.id === ens.classe.id);
    rendreClasses(); await chargerClasse();
  }
  function rendreClasses() {
    esp.querySelector('.ee-classes').innerHTML = '<h2>Mes classes</h2>' + ens.classes.map(c => `<button type="button" class="ee-cl${ens.classe && c.id === ens.classe.id ? ' actif' : ''}" data-classe="${esc(c.id)}" aria-current="${ens.classe && c.id === ens.classe.id}"><b>${esc(c.nom)}</b><small>Code ${esc(c.code)} · ${c.niveau === 'debutant' ? '4–7 ans' : '8–12 ans'}</small></button>`).join('') +
      `<form class="ee-nouvelle" data-f="classe"><label for="eeNomClasse">Nouvelle classe</label><input id="eeNomClasse" maxlength="60" placeholder="ex. : 5e année B" required>
       <select id="eeNiveauClasse" aria-label="Niveau"><option value="avance">8–12 ans</option><option value="debutant">4–7 ans</option></select><button class="go">Créer la classe</button></form>`;
  }
  async function chargerClasse() {
    const z = esp.querySelector('.ee-classe');
    if (!ens.classe) { z.innerHTML = '<div class="ee-vide"><h2>Bienvenue !</h2><p>Créez votre première classe à gauche. Vous obtiendrez un code de classe à donner aux élèves.</p></div>'; return; }
    try {
      const id = ens.classe.id;
      [ens.eleves, ens.planif, ens.resultats] = await Promise.all([S().eleves(id), S().planification(id), S().resultats(id)]);
    } catch (x) { return JC.app.toast(S().erreur(x).message); }
    rendreClasse();
  }
  const ONGLETS = { eleves: 'Élèves', planif: 'Planification', resultats: 'Résultats', reglages: 'Réglages de la classe' };
  function rendreClasse() {
    const c = ens.classe, z = esp.querySelector('.ee-classe');
    z.innerHTML = `<div class="ee-entete"><div><h2>${esc(c.nom)}</h2><p class="petit">${ens.eleves.length} élève(s) · ${ens.planif.length} défi(s) planifié(s)</p></div>
        <div class="ee-code" title="Code de classe"><small>Code de classe</small><b>${esc(c.code)}</b></div>
        <button type="button" data-e="projeter">Projeter le code</button><button type="button" data-e="cartes">Imprimer les cartes</button></div>
      <div class="ee-onglets" role="tablist">${Object.entries(ONGLETS).map(([k, n]) => `<button type="button" role="tab" data-onglet="${k}" aria-selected="${ens.onglet === k}">${n}</button>`).join('')}</div>
      <div class="ee-panneau">${({ eleves: vueEleves, planif: vuePlanif, resultats: vueResultats, reglages: vueReglages })[ens.onglet]()}</div>`;
  }
  /* ----- Élèves ----- */
  function vueEleves() {
    return `<form class="ee-ajout" data-f="eleves"><label for="eePrenoms">Ajouter des élèves : un prénom par ligne (pas de nom de famille)</label>
        <textarea id="eePrenoms" rows="4" placeholder="Léa\nOmar\nZoé B."></textarea><button class="go">Ajouter</button></form>` +
      (ens.eleves.length ? `<table class="ee-table"><thead><tr><th>Élève</th><th>Code en images</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${ens.eleves.map(e => `<tr class="${e.actif ? '' : 'inactif'}">
        <td><span aria-hidden="true">${avatar(e.avatar)}</span> ${esc(e.prenom)}${e.actif ? '' : ' <span class="petit">(désactivé)</span>'}</td>
        <td class="ee-imgs">${imagesDe(e.code_images).map(([m, n]) => `<span title="${n}">${m}</span>`).join('')} <span class="petit">${imagesDe(e.code_images).map(x => x[1]).join(', ')}</span></td>
        <td class="ee-actions"><button type="button" data-code="${esc(e.id)}">Nouveau code</button><button type="button" data-actif="${esc(e.id)}">${e.actif ? 'Désactiver' : 'Réactiver'}</button><button type="button" class="danger" data-suppr="${esc(e.id)}">Retirer</button></td></tr>`).join('')}</tbody></table>`
        : '<p class="petit">Aucun élève pour l\'instant.</p>');
  }
  /* ----- Planification ----- */
  const titreDefi = p => { const d = JC.Defis.trouver(p.defi_id) || p.defi; return d ? d : { titre: p.defi_id, notion: '', niveau: '' }; };
  function vuePlanif() {
    const lignes = ens.planif.slice().sort((a, b) => (a.ordre - b.ordre) || String(a.debut || '').localeCompare(String(b.debut || '')));
    const statut = p => !p.debut || p.debut <= auj() ? (p.fin && p.fin < auj() ? 'terminé' : 'visible') : 'à venir';
    return `<div class="ee-barre"><button type="button" class="go" data-e="choisir">Ajouter des défis…</button><p class="petit">Les élèves voient un défi à partir de sa date de début. Après la date de fin, il reste visible et marqué « En retard » s'il n'est pas réussi.</p></div>` +
      (lignes.length ? `<table class="ee-table ee-planif"><thead><tr><th>Ordre</th><th>Défi</th><th>Début</th><th>Fin</th><th>Statut</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${lignes.map((p, i) => { const d = titreDefi(p); return `<tr>
        <td class="ee-ordre"><button type="button" data-monter="${esc(p.id)}" aria-label="Monter" ${i ? '' : 'disabled'}>↑</button><button type="button" data-descendre="${esc(p.id)}" aria-label="Descendre" ${i < lignes.length - 1 ? '' : 'disabled'}>↓</button></td>
        <td><b>${esc(d.titre)}</b><br><span class="petit">${esc(d.notion || '')} · ${d.niveau === 'debutant' ? '4–7 ans' : '8–12 ans'} · ${JC.Defis.attentes(d).join(', ')}</span></td>
        <td><input type="date" data-debut="${esc(p.id)}" value="${esc(p.debut || '')}" aria-label="Date de début"></td>
        <td><input type="date" data-fin="${esc(p.id)}" value="${esc(p.fin || '')}" aria-label="Date de fin"></td>
        <td><span class="ee-statut ${statut(p).replace(/\W/g, '')}">${statut(p)}</span></td>
        <td><button type="button" class="danger" data-retirer="${esc(p.id)}">Retirer</button></td></tr>`; }).join('')}</tbody></table>`
        : '<p class="petit">Aucun défi planifié. Cliquez sur « Ajouter des défis… ».</p>');
  }
  function choisirDefis() {
    const deja = new Set(ens.planif.map(p => p.defi_id)), tous = JC.Defis.tous();
    const groupes = ['debutant', 'avance'].map(n => {
      const l = tous.filter(d => d.niveau === n); const parNotion = {};
      l.forEach(d => { const k = d.notion || 'Défi de la classe'; (parNotion[k] = parNotion[k] || []).push(d); });
      return `<h3 class="sel-niveau">${n === 'debutant' ? '4–7 ans' : '8–12 ans'}</h3>` + Object.entries(parNotion).map(([no, ds]) => `<fieldset class="sel-groupe"><legend>${esc(no)}</legend>${ds.map(d => `<label class="coche"><input type="checkbox" value="${esc(d.id)}" ${deja.has(d.id) ? 'checked disabled' : ''}> ${esc(d.titre)} <span class="petit">${JC.Defis.attentes(d).join(', ')}</span></label>`).join('')}</fieldset>`).join('');
    }).join('');
    let dlg = $('#dlgChoixDefis'); if (dlg) dlg.remove();
    dlg = document.createElement('dialog'); dlg.id = 'dlgChoixDefis'; dlg.className = 'dlg large';
    dlg.innerHTML = `<form method="dialog"><h2>Ajouter des défis à « ${esc(ens.classe.nom)} »</h2>
      <div class="dlg-barre"><label class="champ-ligne">Du <input type="date" id="cdDebut" value="${auj()}"></label><label class="champ-ligne">au <input type="date" id="cdFin" value="${dans(7)}"></label><span class="petit">(fin facultative)</span></div>
      <div class="selection">${groupes}</div>
      <div class="dlg-pied"><button value="annuler">Annuler</button><button type="button" class="go" id="cdAjouter">Ajouter les défis cochés</button></div></form>`;
    document.body.appendChild(dlg); dlg.showModal();
    dlg.querySelector('#cdAjouter').onclick = async () => {
      const ids = [...dlg.querySelectorAll('input[type=checkbox]:checked:not(:disabled)')].map(i => i.value);
      if (!ids.length) return JC.app.toast('Cochez au moins un défi.');
      const debut = dlg.querySelector('#cdDebut').value || null, fin = dlg.querySelector('#cdFin').value || null;
      let ordre = ens.planif.reduce((m, p) => Math.max(m, p.ordre), 0);
      const lignes = ids.map(id => { const d = JC.Defis.trouver(id); return { classe_id: ens.classe.id, defi_id: id, defi: String(id).startsWith('c-') ? d : null, debut, fin, ordre: ++ordre }; });
      try { await S().planifier(lignes); dlg.close(); JC.app.toast(ids.length + ' défi(s) planifié(s).'); await chargerClasse(); } catch (x) { JC.app.toast(S().erreur(x).message); }
    };
  }
  /* ----- Résultats ----- */
  function vueResultats() {
    const pl = ens.planif.slice().sort((a, b) => a.ordre - b.ordre);
    if (!pl.length || !ens.eleves.length) return '<p class="petit">Les résultats apparaîtront ici quand des défis seront planifiés et que les élèves les essaieront.</p>';
    const R = {}; ens.resultats.forEach(r => { R[r.eleve_id + '|' + r.defi_id] = r; });
    const cellule = (e, p) => { const r = R[e.id + '|' + p.defi_id]; if (!r) return '<td class="rc vide" title="Pas encore essayé">·</td>';
      const t = r.reussi ? (r.etoile ? '★' : '✓') : '…'; return `<td class="rc ${r.reussi ? (r.etoile ? 'etoile' : 'ok') : 'essai'}"><button type="button" data-prog="${esc(r.id)}" title="${r.reussi ? 'Réussi' : 'Pas encore réussi'} — ${r.essais} essai(s)${r.nb_instructions ? ' — ' + r.nb_instructions + ' instruction(s)' : ''}">${t}<small>${r.essais}</small></button></td>`; };
    const pct = p => { const n = ens.eleves.filter(e => (R[e.id + '|' + p.defi_id] || {}).reussi).length; return Math.round(100 * n / ens.eleves.length); };
    return `<div class="ee-barre"><button type="button" data-e="actualiser">Actualiser</button><button type="button" data-e="csv">Exporter (tableur)</button>
        <p class="petit">★ réussi avec étoile · ✓ réussi · … essayé sans réussir (le petit nombre = essais) · clic : voir le programme de l'élève.</p></div>
      <div class="ee-grille-zone"><table class="ee-table ee-grille"><thead><tr><th>Élève</th>${pl.map(p => `<th class="rot" title="${esc(titreDefi(p).titre)}"><span>${esc(titreDefi(p).titre)}</span></th>`).join('')}<th>Réussis</th></tr></thead>
      <tbody>${ens.eleves.filter(e => e.actif).map(e => `<tr><th scope="row"><span aria-hidden="true">${avatar(e.avatar)}</span> ${esc(e.prenom)}</th>${pl.map(p => cellule(e, p)).join('')}<td class="rc-total">${pl.filter(p => (R[e.id + '|' + p.defi_id] || {}).reussi).length} / ${pl.length}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th>Classe</th>${pl.map(p => `<td class="rc-pct">${pct(p)} %</td>`).join('')}<td></td></tr></tfoot></table></div>`;
  }
  function voirProgramme(id) {
    const r = ens.resultats.find(x => x.id === id); if (!r) return;
    const e = ens.eleves.find(x => x.id === r.eleve_id), d = JC.Defis.trouver(r.defi_id) || {};
    let texte = '(programme non disponible)';
    try { if (r.programme) texte = JC.IR.versTexte(r.programme); } catch (_) { }
    JC.app.message(esc((e || {}).prenom || '') + ' — ' + esc(d.titre || r.defi_id), `<p>${r.reussi ? (r.etoile ? '★ Réussi avec étoile' : '✓ Réussi') : 'Pas encore réussi'} · ${r.essais} essai(s)${r.nb_instructions ? ' · ' + r.nb_instructions + ' instruction(s)' : ''} · ${new Date(r.mis_a_jour).toLocaleString('fr-CA')}</p><p class="petit">${r.reussi ? 'Programme réussi :' : 'Dernier essai :'}</p><pre class="ee-prog">${esc(texte)}</pre>`);
  }
  function exporterCSV() {
    const pl = ens.planif.slice().sort((a, b) => a.ordre - b.ordre), R = {}; ens.resultats.forEach(r => { R[r.eleve_id + '|' + r.defi_id] = r; });
    const q = v => '"' + String(v).replace(/"/g, '""') + '"';
    const lignes = [['Élève'].concat(pl.map(p => titreDefi(p).titre)).map(q).join(';')].concat(ens.eleves.map(e => [q(e.prenom)].concat(pl.map(p => { const r = R[e.id + '|' + p.defi_id]; return q(!r ? '' : r.reussi ? (r.etoile ? 'Réussi ★' : 'Réussi') : 'Essayé (' + r.essais + ')'); })).join(';')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + lignes.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'Je Code — ' + ens.classe.nom + ' — résultats.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  /* ----- Réglages de la classe ----- */
  function vueReglages() {
    const c = ens.classe, par = c.parametres || {}, on = Array.isArray(par.onglets) && par.onglets.length ? par.onglets : Object.keys(NOMS_MODES);
    return `<form class="ee-reglages" data-f="reglages">
      <label class="champ">Nom de la classe <input id="erNom" maxlength="60" value="${esc(c.nom)}"></label>
      <label class="champ">Niveau des élèves <select id="erNiveau"><option value="avance"${c.niveau === 'avance' ? ' selected' : ''}>8–12 ans</option><option value="debutant"${c.niveau === 'debutant' ? ' selected' : ''}>4–7 ans</option></select></label>
      <fieldset class="exiges"><legend>Méthodes de programmation permises aux élèves</legend>${Object.entries(NOMS_MODES).map(([k, n]) => `<label class="coche"><input type="checkbox" name="erOnglet" value="${k}"${on.includes(k) ? ' checked' : ''}> ${n}</label>`).join('')}</fieldset>
      <div class="dlg-barre"><button class="go">Enregistrer</button></div></form>
      <div class="ee-danger"><h3>Fin d'année</h3><p class="petit">Archiver : les élèves ne peuvent plus se connecter, les résultats sont gardés. Supprimer : tout est effacé définitivement.</p>
      <div class="dlg-barre"><button type="button" data-e="archiver">${c.archivee ? 'Désarchiver' : 'Archiver la classe'}</button><button type="button" class="danger" data-e="supprimerClasse">Supprimer la classe…</button></div></div>`;
  }
  /* ----- Cartes de connexion et projection ----- */
  const adresse = () => location.href.split('#')[0];
  function projeter() {
    const c = ens.classe, lien = adresse() + '#classe=' + c.code; let qr = '';
    try { const q = qrcode(0, 'M'); q.addData(lien); q.make(); qr = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: 'Code QR de la classe' }); } catch (_) { }
    JC.app.message('Code de la classe', `<div class="ee-projo"><p>Ouvre Je Code, choisis « Je suis élève », puis écris :</p><b class="ee-projo-code">${esc(c.code)}</b><div class="ee-projo-qr">${qr}</div><p class="petit">${esc(lien)}</p></div>`);
  }
  function imprimerCartes() {
    const c = ens.classe, el = ens.eleves.filter(e => e.actif); if (!el.length) return JC.app.toast('Ajoutez d\'abord des élèves.');
    const carte = e => `<div class="carte"><div class="h"><b>Je Code</b><span>${esc(c.nom)}</span></div><div class="p">${avatar(e.avatar)} ${esc(e.prenom)}</div>
      <div class="c">Code de classe : <b>${esc(c.code)}</b></div><div class="i">${imagesDe(e.code_images).map(([m, n], k) => `<span><em>${k + 1}</em>${m}<small>${n}</small></span>`).join('')}</div>
      <div class="u">${esc(adresse())}</div></div>`;
    const css = '@page{size:letter;margin:10mm}body{font-family:Arial,sans-serif;margin:0}.g{display:grid;grid-template-columns:1fr 1fr;gap:6mm}.carte{border:2px dashed #888;border-radius:10px;padding:8px 10px;break-inside:avoid;display:grid;gap:4px}' +
      '.h{display:flex;justify-content:space-between;color:#17713f;font-size:13px}.p{font-size:22px;font-weight:700}.c{font-size:14px}.c b{font-size:18px;letter-spacing:2px}.i{display:flex;gap:10px}.i span{display:grid;justify-items:center;border:1px solid #ccc;border-radius:8px;padding:4px 8px;font-size:30px;position:relative}.i em{position:absolute;top:2px;left:5px;font-size:11px;font-style:normal;color:#666}.i small{font-size:11px}.u{font-size:9px;color:#666;word-break:break-all}';
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Cartes — ${esc(c.nom)}</title><style>${css}</style></head><body><div class="g">${el.map(carte).join('')}</div></body></html>`;
    let f = $('#cadreCartes'); if (f) f.remove(); f = document.createElement('iframe'); f.id = 'cadreCartes'; f.title = 'Impression'; f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f); f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (_) { } }, 300);
  }
  /* ----- Événements de l'espace ----- */
  async function action(fn, msg) { try { await fn(); if (msg) JC.app.toast(msg); await chargerClasse(); } catch (x) { JC.app.toast(S().erreur(x).message); } }
  async function clicEspace(e) {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, a = d.e;
    if (a === 'app') { esp.hidden = true; document.body.classList.remove('espace-ouvert'); majPuce(); }
    if (a === 'sortir') { await S().deconnexion(); try { localStorage.removeItem('jecode.role'); } catch (_) { } role.type = null; document.body.classList.remove('mode-enseignant', 'espace-ouvert'); esp.hidden = true; majPuce(); etape('choix'); }
    if (d.classe) { ens.classe = ens.classes.find(c => c.id === d.classe); rendreClasses(); await chargerClasse(); }
    if (d.onglet) { ens.onglet = d.onglet; rendreClasse(); }
    if (a === 'projeter') projeter();
    if (a === 'cartes') imprimerCartes();
    if (a === 'choisir') choisirDefis();
    if (a === 'actualiser') { await chargerClasse(); JC.app.toast('Résultats à jour.'); }
    if (a === 'csv') exporterCSV();
    if (d.prog) voirProgramme(d.prog);
    if (d.code) { const el = ens.eleves.find(x => x.id === d.code); JC.app.confirmer('Donner un nouveau code en images à ' + el.prenom + ' ? Il faudra lui donner une nouvelle carte.', () => action(() => S().nouveauCodeImages(d.code), 'Nouveau code créé.')); }
    if (d.actif) { const el = ens.eleves.find(x => x.id === d.actif); action(() => S().majEleve(el.id, { actif: !el.actif })); }
    if (d.suppr) { const el = ens.eleves.find(x => x.id === d.suppr); JC.app.confirmer('Retirer ' + el.prenom + ' et effacer ses résultats ?', () => action(() => S().supprimerEleve(el.id), 'Élève retiré.')); }
    if (d.retirer) action(() => S().retirerPlanif(d.retirer), 'Défi retiré de la planification.');
    if (d.monter || d.descendre) {
      const l = ens.planif.slice().sort((x, y) => x.ordre - y.ordre), i = l.findIndex(p => p.id === (d.monter || d.descendre)), j = d.monter ? i - 1 : i + 1;
      [l[i], l[j]] = [l[j], l[i]];
      action(() => S().planifier(l.map((p, k) => ({ classe_id: p.classe_id, defi_id: p.defi_id, defi: p.defi, debut: p.debut, fin: p.fin, ordre: k + 1 }))));
    }
    if (a === 'archiver') action(async () => { await S().majClasse(ens.classe.id, { archivee: !ens.classe.archivee }); await chargerClasses(ens.classe.id); }, ens.classe.archivee ? 'Classe désarchivée.' : 'Classe archivée.');
    if (a === 'supprimerClasse') JC.app.confirmer('Supprimer définitivement « ' + ens.classe.nom + ' », ses élèves et tous leurs résultats ?', async () => { try { await S().supprimerClasse(ens.classe.id); ens.classe = null; await chargerClasses(); JC.app.toast('Classe supprimée.'); } catch (x) { JC.app.toast(S().erreur(x).message); } });
  }
  async function changeEspace(e) {
    const t = e.target, p = t.dataset.debut || t.dataset.fin; if (!p) return;
    const l = ens.planif.find(x => x.id === p); if (!l) return;
    const champ = t.dataset.debut ? 'debut' : 'fin';
    action(() => S().planifier([{ classe_id: l.classe_id, defi_id: l.defi_id, defi: l.defi, debut: champ === 'debut' ? (t.value || null) : l.debut, fin: champ === 'fin' ? (t.value || null) : l.fin, ordre: l.ordre }]));
  }
  async function soumettreEspace(e) {
    e.preventDefault(); const f = e.target.dataset.f;
    if (f === 'classe') { const nom = $('#eeNomClasse').value.trim(); if (!nom) return; try { const c = await S().creerClasse(nom, $('#eeNiveauClasse').value); ens.onglet = 'eleves'; await chargerClasses(c.id); JC.app.toast('Classe créée. Code : ' + c.code); } catch (x) { JC.app.toast(S().erreur(x).message); } }
    if (f === 'eleves') { const l = $('#eePrenoms').value.split(/\n|,/).map(x => x.trim()).filter(Boolean); if (!l.length) return; action(() => S().ajouterEleves(ens.classe.id, l), l.length + ' élève(s) ajouté(s). Imprimez les cartes de connexion.'); }
    if (f === 'reglages') {
      const onglets = [...esp.querySelectorAll('[name=erOnglet]:checked')].map(i => i.value); if (!onglets.length) return JC.app.toast('Gardez au moins une méthode.');
      const nom = $('#erNom').value.trim() || ens.classe.nom;
      try { await S().majClasse(ens.classe.id, { nom, niveau: $('#erNiveau').value, parametres: Object.assign({}, ens.classe.parametres, { onglets }) }); await chargerClasses(ens.classe.id); JC.app.toast('Réglages enregistrés.'); } catch (x) { JC.app.toast(S().erreur(x).message); }
    }
  }

  /* =============================== DÉMARRAGE =============================== */
  JC.Espace = {
    role: () => role.type,
    deconnexion: () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); return deconnexionEleve(); },
    mesDefis: () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); chargerDefisEleve().then(() => { JC.Atelier.cartesDefis(); $('#dlgDefis').showModal(); }); },
    async demarrer() {
      construireAccueil();
      const b = $('#btnCompte'); if (b) b.onclick = clicCompte;
      S().surRecuperation && S().surRecuperation(() => etape('nouveauMdp'));
      const lien = location.hash.match(/^#classe=([A-Za-z0-9]{4,8})$/);
      if (lien) { history.replaceState(null, '', adresse()); etape('code', { code: lien[1].toUpperCase() }); return; }
      if (S().jeton()) { try { etape('attente', { texte: 'Connexion à ta classe…' }); await entrerEleve(); fermerAccueil(); return; } catch (x) { etape('code', { code: S().codeClasse() }); errAcc(S().erreur(x).message); return; } }
      let s = null; try { s = await S().session(); } catch (_) { }
      if (s) { try { role.type = 'enseignant'; document.body.classList.add('mode-enseignant'); majPuce(); await ouvrirEspace(); return; } catch (_) { } }
      let r = null; try { r = localStorage.getItem('jecode.role'); } catch (_) { }
      if (r === 'libre') { entrerLibre(); return; }
      etape('choix');
    }
  };
})(window.JC);
