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
  const NOMS_MODES = { blocs: 'Blocs', fleches: 'Flèches', trace: 'Tracé', texte: 'Texte', voix: 'Voix', telecommande: 'Télécommande', microbit: 'micro:bit' };
  const img = n => IMAGES[(+n - 1 + 9) % 9];
  const imagesDe = code => String(code).split('-').map(n => img(n));
  const avatar = n => AVATARS[(+n || 0) % AVATARS.length];
  /* Emoji choisi par l'élève, sinon l'avatar attribué au hasard. */
  const visage = e => (e && e.emoji) || avatar(e && e.avatar);
  const EMOJIS = ['🦊', '🐼', '🐨', '🐯', '🦁', '🐸', '🐙', '🦄', '🐢', '🦉', '🐝', '🦋', '🐬', '🐳', '🦖', '🐲', '🚀', '🛸', '🌟', '🌈', '🔥', '⚡', '🍀', '🌻', '🍉', '🍕', '🍩', '⚽', '🏀', '🎨', '🎸', '🎮', '🤖', '👾', '💎', '🎈'];
  const ICONES_MODE = { blocs: '🧩', fleches: '➡️', trace: '✏️', texte: '⌨️', voix: '🎤', telecommande: '🎮', microbit: '🔳' };
  const auj = () => new Date().toISOString().slice(0, 10);
  const dans = j => { const d = new Date(); d.setDate(d.getDate() + j); return d.toISOString().slice(0, 10); };
  const dateFr = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }) : '';
  const role = { type: null, eleve: null, classe: null, defis: [] };
  /* Sessions retrouvées au démarrage : proposées sur l'écran de choix, jamais ouvertes d'office. */
  const reprise = { eleve: null, ens: null };

  /* =============================== ACCUEIL =============================== */
  let acc;
  function construireAccueil() {
    acc = document.getElementById('accueil') || document.createElement('div'); acc.id = 'accueil'; acc.className = 'accueil';
    acc.setAttribute('role', 'dialog'); acc.setAttribute('aria-modal', 'true'); acc.setAttribute('aria-labelledby', 'accTitre');
    acc.innerHTML = `<div class="acc-boite">
      <div class="acc-tete"><img src="icons/icone.svg" alt="" width="56" height="56"><div><h1 id="accTitre">Je Code</h1><p>Programme ton robot en français</p></div></div>
      <div class="acc-corps"></div>
      <p class="acc-demo" hidden>Mode démo : aucun serveur n'est configuré. Les classes et les résultats restent sur cet ordinateur. <span class="petit">(Classe démo : code DEMO42 — Léa : 🐶🐱🦊 — enseignant : demo@jecode.local / demo1234)</span></p>
    </div>`;
    if (!acc.parentNode) document.body.appendChild(acc);
    acc.addEventListener('click', clicAccueil);
    acc.addEventListener('submit', soumettreAccueil);
    /* Vérification à la sortie du champ : on ne gronde pas l'élève pendant qu'il tape. */
    acc.addEventListener('focusout', e => {
      const i = e.target; if (!(i instanceof HTMLInputElement) || !i.value.trim()) return;
      if (i.id === 'accCode' && i.value.trim().length < 6) return errAcc('Le code de classe a 6 caractères.', i);
      if (i.type === 'email' && !i.checkValidity()) return errAcc('Cette adresse courriel est incomplète.', i);
      if (i.id === 'accMdp2' && i.value.length < 8) return errAcc('Le mot de passe doit avoir 8 caractères ou plus.', i);
      if (i.getAttribute('aria-invalid')) errAcc('');
    }, true);
  }
  function etape(nom, donnees) {
    acc.dataset.etape = nom; const c = acc.querySelector('.acc-corps'), d = donnees || {};
    acc.querySelector('.acc-demo').hidden = !S().demo;
    if (nom === 'choix') c.innerHTML = `<div class="acc-choix">
        <div class="acc-col"><button type="button" class="acc-carte" data-a="eleve"><span class="acc-ico${reprise.eleve ? '' : ' trait'}" aria-hidden="true">${reprise.eleve ? visage(reprise.eleve.eleve) : JC.icone('sac')}</span><b>Je suis élève</b>
          <small>${reprise.eleve ? 'Continuer : ' + esc(reprise.eleve.eleve.prenom) + ' — ' + esc(reprise.eleve.classe.nom) : 'J\'ai un code de classe'}</small></button>
          ${reprise.eleve ? '<button type="button" class="acc-lien" data-a="autreEleve">Ce n\'est pas moi</button>' : ''}</div>
        <div class="acc-col"><button type="button" class="acc-carte" data-a="enseignant"><span class="acc-ico trait" aria-hidden="true">${JC.icone('tableau')}</span><b>Je suis enseignant ou enseignante</b>
          <small>${reprise.ens ? 'Continuer : ' + esc(reprise.ens.courriel) : 'Planifier et suivre ma classe'}</small></button>
          ${reprise.ens ? '<button type="button" class="acc-lien" data-a="autreEns">Changer de compte</button>' : ''}</div>
      </div><button type="button" class="acc-lien" data-a="libre">Essayer sans compte (rien n'est envoyé à l'enseignant)</button>`;
    if (nom === 'code') c.innerHTML = `<form class="acc-form" data-f="code"><label for="accCode">Le code de ta classe</label>
        <input id="accCode" class="acc-code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(d.code || '')}" placeholder="ex. : K7P2QM" required>
        <p class="acc-err" role="alert"></p><div class="acc-boutons"><button type="button" data-a="choix">Retour</button><button class="go">Continuer</button></div></form>`;
    if (nom === 'nom') c.innerHTML = `<h2>${esc(d.classe.nom)} — qui es-tu ?</h2><div class="acc-noms">${d.classe.eleves.map(e => `<button type="button" class="acc-nom" data-eleve="${esc(e.id)}"><span aria-hidden="true">${visage(e)}</span>${esc(e.prenom)}</button>`).join('') || '<p>Aucun élève dans cette classe pour l\'instant.</p>'}</div>
        <div class="acc-boutons"><button type="button" data-a="eleve">Changer de code</button></div>`;
    if (nom === 'images') c.innerHTML = `<h2><span aria-hidden="true">${visage(d.eleve)}</span> ${esc(d.eleve.prenom)}, touche tes 3 images dans l'ordre</h2>
        <div class="acc-cases" aria-live="polite">${[0, 1, 2].map(i => `<span class="acc-case" data-i="${i}" data-n="${i + 1}"></span>`).join('')}</div>
        <div class="acc-images">${IMAGES.map(([e, n], i) => `<button type="button" class="acc-img" data-img="${i + 1}" aria-label="${n}"><span aria-hidden="true">${e}</span></button>`).join('')}</div>
        <p class="acc-err" role="alert"></p><div class="acc-boutons"><button type="button" data-a="effacer">Effacer</button><button type="button" data-a="nomRetour">Ce n'est pas moi</button></div>`;
    if (nom === 'enseignant') c.innerHTML = `<form class="acc-form" data-f="ens"><h2>Espace enseignant</h2>
        <label for="accCourriel">Courriel</label><input id="accCourriel" type="email" autocomplete="email" required value="${esc(d.courriel || '')}">
        <label for="accMdp">Mot de passe</label><input id="accMdp" type="password" autocomplete="current-password" minlength="8" required>
        <p class="acc-err" role="alert"></p>
        <div class="acc-boutons"><button type="button" data-a="choix">Retour</button><button type="button" data-a="creer">Créer un compte</button><button class="go">Se connecter</button></div>
        <button type="button" class="acc-lien" data-a="oubli">Mot de passe oublié ?</button></form>`;
    if (nom === 'nouveauMdp') c.innerHTML = `<form class="acc-form" data-f="mdp"><h2>Nouveau mot de passe</h2><label for="accMdp2">Mot de passe (8 caractères ou plus)</label><input id="accMdp2" type="password" autocomplete="new-password" minlength="8" required><p class="acc-err" role="alert"></p><div class="acc-boutons"><button class="go">Enregistrer</button></div></form>`;
    if (nom === 'emoji') c.innerHTML = `<h2>${esc(d.prenom)}, choisis l'emoji qui te représente</h2>
        <p class="petit">Il apparaîtra à côté de ton prénom.${d.premier ? '' : ''}</p>
        <div class="acc-emojis" role="radiogroup" aria-label="Emojis">${EMOJIS.map(e => `<button type="button" class="acc-emo" data-emoji="${e}" role="radio" aria-checked="false"><span aria-hidden="true">${e}</span></button>`).join('')}</div>
        <p class="acc-err" role="alert"></p>${d.annulable ? '<div class="acc-boutons"><button type="button" data-a="emojiAnnuler">Annuler</button></div>' : ''}`;
    if (nom === 'attente') c.innerHTML = `<p class="acc-attente">${esc(d.texte || 'Un instant…')}</p>`;
    acc.hidden = false;
    setTimeout(() => { const f = acc.querySelector('input:not([type=hidden]), .acc-carte, .acc-nom, .acc-img'); f && f.focus(); }, 30);
  }
  /* État d'erreur : le message, le champ marqué fautif et le lien entre les deux. */
  const errAcc = (t, champ) => {
    const z = acc.querySelector('.acc-err'); if (!z) return;
    z.textContent = t;
    if (!z.id) z.id = 'accErr';
    const cible = champ || acc.querySelector('.acc-form input');
    acc.querySelectorAll('input').forEach(i => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
    if (t && cible) { cible.setAttribute('aria-invalid', 'true'); cible.setAttribute('aria-describedby', z.id); cible.focus(); }
  };
  /* Bouton occupé : désactivé pendant l'envoi, pour qu'un double clic n'envoie pas deux fois. */
  function occupe(form, actif, libelle) { JC.Confirme.occupe(form && form.querySelector('button.go'), actif, libelle); }
  const boutonGo = form => form && form.querySelector('button.go');
  /* L'anneau d'attente va DANS le bouton ; le crochet, lui, se pose sur la rangée
     entière : « Se connecter » fait 122 px, le mot « Connecté » n'y tiendrait pas.
     La rangée s'efface d'un bloc et le cercle prend sa place. */
  const zoneGo = form => form && (form.querySelector('.acc-boutons') || form.querySelector('.dlg-barre') || form.querySelector('button.go'));
  /* Cherchés au moment de s'en servir : l'onglet Réglages est redessiné à chaque chargement. */
  const bGoReglages = () => esp.querySelector('.ee-reglages button.go');
  const zoneReglages = () => esp.querySelector('.ee-reglages .dlg-barre') || bGoReglages();
  let tmp = {};
  async function clicAccueil(e) {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'choix') etape('choix');
    if (a === 'eleve') {
      if (reprise.eleve && S().jeton()) { etape('attente', { texte: 'Connexion à ta classe…' }); try { await entrerEleve(); if (acc.dataset.etape === 'attente') fermerAccueil(); } catch (x) { reprise.eleve = null; etape('code', { code: S().codeClasse() }); errAcc(S().erreur(x).message); } }
      else etape('code', { code: S().codeClasse() });
    }
    if (a === 'enseignant') { if (reprise.ens) { etape('attente', { texte: 'Ouverture de votre espace…' }); try { await apresConnexionEnseignant(); } catch (x) { reprise.ens = null; etape('enseignant'); errAcc(S().erreur(x).message); } } else etape('enseignant'); }
    if (a === 'autreEleve') { await S().fermerSessionEleve(); reprise.eleve = null; etape('code', { code: S().codeClasse() }); }
    if (a === 'autreEns') { await S().deconnexion(); reprise.ens = null; etape('enseignant'); }
    if (a === 'libre') { try { localStorage.setItem('jecode.role', 'libre'); } catch (_) { } fermerAccueil(); entrerLibre(); }
    if (b.dataset.eleve) { tmp.eleve = tmp.classe.eleves.find(x => x.id === b.dataset.eleve); tmp.images = []; etape('images', tmp); }
    if (a === 'nomRetour') etape('nom', tmp);
    if (a === 'emojiAnnuler') fermerAccueil();
    if (b.dataset.emoji) {
      try { await S().choisirEmoji(S().jeton(), b.dataset.emoji); role.eleve.emoji = b.dataset.emoji; role.eleve.avatar_choisi = true; fermerAccueil(); majPuce(); if (tmp.apresEmoji) { const f = tmp.apresEmoji; tmp.apresEmoji = null; f(); } else JC.app.toast('Nouvel emoji : ' + b.dataset.emoji); }
      catch (x) { errAcc(S().erreur(x).message); }
    }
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
    e.preventDefault(); const form = e.target, f = form.dataset.f;
    if (f === 'code') {
      const code = $('#accCode').value.trim().toUpperCase();
      if (code.length < 4) return errAcc('Le code de classe a 6 caractères.', $('#accCode'));
      occupe(form, true, 'Vérification…');
      try { const c = await S().classeParCode(code); if (!c) { occupe(form, false); return errAcc('Ce code de classe n\'existe pas. Vérifie chaque lettre.', $('#accCode')); } tmp = { code, classe: c }; etape('nom', tmp); }
      catch (x) { occupe(form, false); errAcc(S().erreur(x).message, $('#accCode')); }
    }
    if (f === 'ens') {
      occupe(form, true, 'Connexion…');
      try {
        await S().connexion($('#accCourriel').value.trim(), $('#accMdp').value);
        /* La session EST ouverte : le crochet se dessine pendant que l'espace se charge,
           il n'ajoute donc aucune attente. */
        JC.Confirme.reussite(zoneGo(form), 'Connecté');
        await apresConnexionEnseignant();
      }
      catch (x) { occupe(form, false); errAcc(S().erreur(x).message, $('#accCourriel')); }
    }
    if (f === 'mdp') {
      occupe(form, true, 'Enregistrement…');
      try { await S().changerMotDePasse($('#accMdp2').value); JC.Confirme.reussite(zoneGo(form), 'Enregistré'); await apresConnexionEnseignant(); }
      catch (x) { occupe(form, false); errAcc(S().erreur(x).message, $('#accMdp2')); }
    }
  }

  function fermerAccueil() { acc.hidden = true; }

  /* =============================== ÉLÈVE =============================== */
  async function entrerEleve() {
    const p = await S().monProfil(); if (!p) throw new Error('session');
    role.type = 'eleve'; role.eleve = p.eleve; role.classe = p.classe;
    document.body.classList.add('mode-eleve'); document.body.classList.remove('mode-enseignant');
    const par = p.classe.parametres || {}, niveau = p.eleve.niveau || p.classe.niveau || 'avance';
    /* Méthodes et niveau viennent du serveur ; l'élève ne peut pas les changer. */
    JC.app.restreindre({ modes: p.eleve.modes && p.eleve.modes.length ? p.eleve.modes : Object.keys(NOMS_MODES), niveau, python: niveau === 'avance' && par.python !== false,
      microbit: Array.isArray(p.eleve.microbit) && p.eleve.microbit.length ? p.eleve.microbit : (niveau === 'debutant' ? ['blocs'] : null) });
    document.querySelectorAll('dialog[open]').forEach(d => { if (d.id === 'dlgReglages') d.close(); });
    brancherProjets();
    majPuce();
    if (!p.eleve.avatar_choisi) { tmp.apresEmoji = suiteEleve; etape('emoji', { prenom: p.eleve.prenom }); return; }
    await suiteEleve();
  }
  async function suiteEleve() {
    await chargerDefisEleve();
    S().vider();
    await ouvrirProjetDeDepart();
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
    await envoyerProjet(true, true).catch(() => { });
    if (projet) S().presencePartir(J(), projet.id).catch(() => { });
    arreterSuivi(); projet = null;
    await S().fermerSessionEleve(); reprise.eleve = null; JC.Defis.externe = null; JC.app.restreindre(null);
    role.type = null; document.body.classList.remove('mode-eleve');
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
    if (role.type === 'eleve') { b.innerHTML = '<span aria-hidden="true">' + visage(role.eleve) + '</span><span class="cp-txt">' + esc(role.eleve.prenom) + '</span><span class="cp-sous">Mon espace ▾</span>'; b.title = 'Mes projets, mes défis, mes paramètres — ' + role.classe.nom; b.setAttribute('aria-haspopup', 'menu'); }
    else if (role.type === 'enseignant') { b.innerHTML = JC.icone('tableau') + '<span class="cp-txt">Espace enseignant</span>'; b.title = 'Retour à l\'espace enseignant'; }
    else { b.innerHTML = '<span aria-hidden="true">👤</span><span class="cp-txt">Se connecter</span>'; b.title = 'Se connecter comme élève ou enseignant'; }
  }
  function clicCompte() {
    if (role.type === 'enseignant') return ouvrirEspace();
    if (role.type === 'eleve') return menuEleve();
    etape('choix');
  }
  function entrerLibre() { role.type = null; majPuce(); premiereVisite(); }
  /* Visite guidée à la toute première ouverture (élève ou sans compte). Renvoie vrai si elle démarre. */
  function premiereVisite() {
    let vu = true; try { vu = !!localStorage.getItem('jecode.vu') || (JC.Visite && JC.Visite.dejaFaite()); localStorage.setItem('jecode.vu', '1'); } catch (_) { }
    if (!vu && JC.Visite) { JC.Visite.demarrer(); return true; }
    return false;
  }

  /* =============================== PROJETS DE L'ÉLÈVE =============================== */
  /* Le projet ouvert est gardé sur le serveur. Chaque enregistrement local (JC.app) est envoyé
     après une courte pause ; un contrôle de version prévient si un camarade a modifié entre-temps. */
  let projet = null, suivi = null, envoiMinuterie = null, derniereSig = '', branche = false, progsOrig = null;
  const J = () => S().jeton();
  let baseContenu = null;   /* contenu au dernier accord avec le serveur */
  let maDemande = null, derniereExecution = null;
  const contenuDe = c => { const x = JC.copie(c); delete x.serveur; delete x.id; delete x.meta; return x; };
  const signature = c => { try { return JSON.stringify([c.modes, c.modeActif, c.monde, c.robot, c.nom]); } catch (_) { return ''; } };
  const apercuDe = c => { try { if (c.modeActif === 'microbit') return JC.ModeMicrobit.texte(c.modes && c.modes.microbit); return c.programme ? JC.IR.versTexte(c.programme) : ''; } catch (_) { return ''; } };
  const etat = t => { const z = $('#etatSauve'); if (z) z.textContent = t; };

  function brancherProjets() {
    if (branche) return; branche = true;
    JC.bus.on('programme-sauve', c => {
      if (role.type !== 'eleve' || !projet || !c || !c.serveur || c.serveur.id !== projet.id) return;
      derniereActivite = Date.now(); cadenceSuivi();
      clearTimeout(envoiMinuterie); envoiMinuterie = setTimeout(() => envoyerProjet(false), 1200);
    });
    const b = $('#btnProgs'); progsOrig = b.onclick;
    b.onclick = () => role.type === 'eleve' ? ouvrirMonEspace() : progsOrig && progsOrig();
    addEventListener('online', () => { if (projet) envoyerProjet(false); });
    addEventListener('beforeunload', () => { if (projet) { envoyerProjet(true); S().presencePartir(J(), projet.id).catch(() => { }); } });
  }
  async function ouvrirProjetDeDepart() {
    let liste = [];
    try { liste = await S().mesProjets(J()); } catch (x) { JC.app.toast(S().erreur(x).message); return; }
    let dernier = null; try { dernier = localStorage.getItem('jecode.dernierProjet.' + role.eleve.id); } catch (_) { }
    const cible = liste.find(p => p.id === dernier) || liste.find(p => p.statut === 'en_cours');
    if (cible) return ouvrirProjet(cible.id, true);
    await nouveauProjet('Mon premier projet', true);
  }
  async function ouvrirProjet(id, silencieux) {
    if (projet) await envoyerProjet(true).catch(() => { });
    let r; try { r = await S().projetOuvrir(J(), id); } catch (x) { return JC.app.toast(S().erreur(x).message); }
    const base = JC.Stockage.nouveau(r.titre, 'dash', role.eleve.niveau || 'avance', JC.mondeDepuisCarte('obstacles'));
    const p = Object.assign(base, r.contenu || {}, { id: 'srv-' + r.id, nom: r.titre, serveur: { id: r.id, version: r.version } });
    if (!p.modes) p.modes = {};
    projet = { id: r.id, version: r.version, titre: r.titre, statut: r.statut, equipe: r.equipe || 1 };
    /* Le clavardage n'a de sens qu'à plusieurs : il s'attache ici, se détache ailleurs. */
    JC.bus.emit('projet-ouvert', { id: r.id, titre: r.titre, equipe: r.equipe || 1 });
    derniereSig = signature(p);
    await JC.app.nouveauProgramme(p);
    derniereSig = signature(JC.app.courant());
    /* Ce que mon camarade et moi avons en commun à cet instant : c'est la
       référence qui permettra de distinguer SON changement du MIEN. */
    baseContenu = contenuDe(JC.app.courant());
    try { localStorage.setItem('jecode.dernierProjet.' + role.eleve.id, r.id); } catch (_) { }
    etat('Enregistré dans la classe');
    demarrerSuivi();
    if (!silencieux) JC.app.toast('Projet ouvert : ' + r.titre);
  }
  /* Projet créé avec un contenu de départ (ex. : micro:bit à partir d'une application modèle). */
  async function nouveauProjetAvec(titre, depart) {
    if (projet) await envoyerProjet(true).catch(() => { });
    const niv = role.eleve.niveau || 'avance';
    const p = Object.assign(JC.Stockage.nouveau(titre, 'dash', niv, JC.mondeDepuisCarte(niv === 'debutant' ? 'simple' : 'obstacles')), depart);
    try { const r = await S().projetCreer(J(), titre, contenuDe(p), ''); await ouvrirProjet(r.id, true); JC.app.toast('Nouveau projet : ' + titre); }
    catch (x) { JC.app.toast(S().erreur(x).message); }
  }
  async function nouveauProjet(titre, silencieux) {
    if (projet) await envoyerProjet(true).catch(() => { });
    const niv = role.eleve.niveau || 'avance';
    const p = JC.Stockage.nouveau(titre, 'dash', niv, JC.mondeDepuisCarte(niv === 'debutant' ? 'simple' : 'obstacles'));
    const modes = JC.app.restrictions() ? JC.app.restrictions().modes : Object.keys(NOMS_MODES);
    p.modeActif = modes.includes(niv === 'debutant' ? 'fleches' : 'blocs') ? (niv === 'debutant' ? 'fleches' : 'blocs') : modes[0];
    try {
      const r = await S().projetCreer(J(), titre, contenuDe(p), '');
      await ouvrirProjet(r.id, true);
      if (!silencieux) JC.app.toast('Nouveau projet : ' + titre);
    } catch (x) { JC.app.toast(S().erreur(x).message); }
  }
  async function envoyerProjet(immediat, sortie) {
    clearTimeout(envoiMinuterie);
    const c = JC.app.courant(); if (!projet || !c || !c.serveur || c.serveur.id !== projet.id) return;
    if (!immediat) JC.app.collecter(); else try { JC.app.collecter(); } catch (_) { }
    const sig = signature(c);
    if (c.nom && c.nom !== projet.titre) { projet.titre = c.nom; S().projetModifier(J(), projet.id, c.nom, null).catch(() => { }); }
    if (sig === derniereSig) return;
    etat('Envoi…');
    let r;
    try { r = await S().projetEnregistrer(J(), projet.id, contenuDe(c), apercuDe(c), projet.version, false); }
    catch (x) { const e = S().erreur(x); etat(e.code === 'RESEAU' ? 'Hors ligne : sera envoyé plus tard' : 'Non envoyé'); if (e.code !== 'RESEAU') JC.app.toast(e.message); return; }
    if (r.conflit) { if (!sortie) await fusionnerAvecLeServeur(r); return; }   /* à la déconnexion, on ne bloque pas l'élève */
    projet.version = r.version; c.serveur.version = r.version; derniereSig = sig; baseContenu = contenuDe(c); etat('Enregistré dans la classe');
  }
  /* Avant de demander quoi que ce soit à l'élève, on essaie de réconcilier.
     Neuf fois sur dix les deux ont touché des choses différentes et il n'y a
     rien à demander : le travail des deux est gardé. */
  async function fusionnerAvecLeServeur(r) {
    const c = JC.app.courant();
    let sien;
    try { const o = await S().projetOuvrir(J(), projet.id); sien = o.contenu || {}; projet.version = o.version; }
    catch (_) { return conflit(r); }
    if (!baseContenu) return conflit(r);
    const f = JC.Fusion.fusionner(baseContenu, contenuDe(c), sien);
    if (f.conflits.length) return conflit(r, f, sien);
    await appliquer(f.contenu, 'Fusionné avec le travail de ' + (r.modifie_par || 'ton camarade') + '.');
  }
  /* Charge un contenu fusionné dans l'application, puis l'enregistre comme
     version faisant foi. `forcer` est légitime ici : on vient d'intégrer la
     version du serveur, on ne l'écrase pas, on la complète. */
  async function appliquer(contenu, message) {
    const c = JC.app.courant();
    const p = Object.assign(JC.copie(c), contenu, { id: c.id, nom: contenu.nom || c.nom, serveur: { id: projet.id, version: projet.version } });
    await JC.app.nouveauProgramme(p);
    const n = JC.app.courant();
    try {
      const w = await S().projetEnregistrer(J(), projet.id, contenuDe(n), apercuDe(n), projet.version, true);
      projet.version = w.version; n.serveur.version = w.version;
      derniereSig = signature(n); baseContenu = contenuDe(n);
      etat('Enregistré dans la classe');
      if (message) JC.app.toast(message);
    } catch (x) { JC.app.toast(S().erreur(x).message); }
  }
  let conflitEnCours = null;
  function conflit(r, f, sien) {
    etat('À vérifier');
    conflitEnCours = f ? { f, sien } : null;
    const qui = esc(r.modifie_par || 'Un camarade');
    if (!f) {
      return JC.app.message('Projet modifié par ' + qui,
        '<p><b>' + qui + '</b> a aussi modifié ce projet pendant que tu travaillais.</p><p>Que veux-tu faire ?</p>' +
        '<div class="dlg-barre"><button type="button" class="go" onclick="JC.Espace._conflit(\'charger\')">Voir sa version</button><button type="button" onclick="JC.Espace._conflit(\'garder\')">Garder la mienne</button></div>' +
        '<p class="petit">« Garder la mienne » remplace sa version par la tienne. Parlez-vous avant de choisir !</p>');
    }
    /* Fusion partielle : on ne demande que pour ce qui se contredit vraiment. */
    const ou = JC.Fusion.decrire(f.conflits);
    JC.app.message('Un désaccord avec ' + qui,
      '<p>Le reste de votre travail a été rassemblé automatiquement. Il reste ' + (ou.length > 1 ? 'des endroits' : 'un endroit') + ' où vous avez changé la même chose :</p>' +
      '<ul class="petit">' + ou.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<div class="dlg-barre"><button type="button" class="go" onclick="JC.Espace._conflit(\'mien\')">Garder le mien à ces endroits</button>' +
      '<button type="button" onclick="JC.Espace._conflit(\'sien\')">Prendre le sien</button></div>' +
      '<p class="petit">Dans les deux cas, tout ce que vous avez fait ailleurs est conservé. Parlez-vous avant de choisir !</p>');
  }
  async function resoudreConflit(choix) {
    $('#dlgMessage').close();
    if (choix === 'mien' && conflitEnCours) { const f = conflitEnCours.f; conflitEnCours = null; return appliquer(f.contenu, 'Fusionné : ton choix a été gardé aux endroits en désaccord.'); }
    if (choix === 'sien' && conflitEnCours) {
      const { f, sien } = conflitEnCours; conflitEnCours = null;
      /* Même fusion, mais en inversant les deux côtés : ce qui se contredit
         prend la valeur du camarade, le reste est identique. */
      const inverse = JC.Fusion.fusionner(baseContenu, sien, contenuDe(JC.app.courant()));
      return appliquer(inverse.contenu, 'Fusionné : la version de ton camarade a été gardée aux endroits en désaccord.');
    }
    if (choix === 'charger') { derniereSig = ''; return ouvrirProjet(projet.id, true); }
    const c = JC.app.courant();
    try { const r = await S().projetEnregistrer(J(), projet.id, contenuDe(c), apercuDe(c), projet.version, true); projet.version = r.version; c.serveur.version = r.version; derniereSig = signature(c); etat('Enregistré dans la classe'); }
    catch (x) { JC.app.toast(S().erreur(x).message); }
  }
  /* Un camarade a-t-il enregistré une nouvelle version ?
     Toutes les 3 s tant que l'équipe travaille, puis on se calme : au-delà de
     deux minutes sans le moindre changement, toutes les 15 s. Interroger
     souvent pendant une séance coûte peu — « projet_version » ne renvoie qu'un
     numéro — et c'est ce qui fait qu'un camarade voit la modification tout de
     suite au lieu d'attendre un quart de minute. */
  const VITE = 3000, LENT = 15000, CALME = 120000;
  let derniereActivite = Date.now(), cadenceActuelle = 0;
  function cadenceSuivi() {
    const voulue = Date.now() - derniereActivite < CALME ? VITE : LENT;
    if (voulue === cadenceActuelle) return;
    cadenceActuelle = voulue;
    clearInterval(suivi);
    suivi = setInterval(verifierVersion, voulue);
  }
  async function verifierVersion() {
    cadenceSuivi();
    if (!projet || document.hidden || JC.Moteur.etat !== 'arret') return;
    const c = JC.app.courant(); if (!c || !c.serveur || c.serveur.id !== projet.id) return;
    /* Un seul aller-retour : je signale ma présence ET j'apprends la version.
       « Je modifie » est vrai tant que ma dernière frappe date de moins de 6 s. */
    const jeModifie = Date.now() - derniereActivite < 6000 && signature(c) !== derniereSig;
    const ex = maDemande; maDemande = null;
    let v;
    try { v = await S().presence(J(), projet.id, jeModifie, ex); }
    catch (_) { try { v = await S().projetVersion(J(), projet.id); } catch (_) { return; } }
    if (v.autres) JC.bus.emit('presence', { autres: v.autres });
    /* Une demande d'exécution d'un camarade : on ne la rejoue qu'une fois. */
    if (v.execution && v.execution.id && v.execution.id !== derniereExecution) {
      derniereExecution = v.execution.id;
      JC.bus.emit('execution-camarade', v.execution);
    }
    if (v.version <= projet.version) return;
    derniereActivite = Date.now(); cadenceSuivi();
    JC.app.collecter();
    if (signature(c) !== derniereSig) return envoyerProjet(false);   /* modifications locales : l'envoi détectera le conflit */
    await ouvrirProjet(projet.id, true);
    JC.app.toast((v.modifie_par || 'Un camarade') + ' a modifié le projet : version à jour.');
  }
  function demarrerSuivi() {
    arreterSuivi();
    derniereActivite = Date.now(); cadenceActuelle = 0; cadenceSuivi();
    /* Revenir sur l'onglet, c'est le moment où l'écart se voit le plus :
       on regarde tout de suite au lieu d'attendre le prochain tour. */
    document.addEventListener('visibilitychange', auRetour);
    addEventListener('focus', auRetour);
  }
  /* Quand J'APPUIE sur Exécuter : on prévient tout de suite plutôt que
     d'attendre le prochain battement, pour que l'écart reste court. */
  JC.bus.on('demande-execution', () => {
    if (!projet) return;
    maDemande = { id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7), at: new Date().toISOString() };
    derniereExecution = maDemande.id;   /* ne pas se rejouer soi-même */
    verifierVersion();
  });
  function auRetour() { if (projet && !document.hidden) { derniereActivite = Date.now(); cadenceSuivi(); verifierVersion(); } }
  function arreterSuivi() {
    clearInterval(suivi); suivi = null; cadenceActuelle = 0;
    document.removeEventListener('visibilitychange', auRetour);
    removeEventListener('focus', auRetour);
  }

  /* ----- Menu sous le prénom de l'élève ----- */
  function menuEleve() {
    let m = $('#menuCompte');
    if (!m) {
      m = document.createElement('div'); m.id = 'menuCompte'; m.className = 'menu menu-compte'; m.setAttribute('role', 'menu'); m.hidden = true; document.body.appendChild(m);
      m.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; m.hidden = true;
        ({ projets: ouvrirMonEspace, defis: JC.Espace.mesDefis, parametres: ouvrirParametres, badges: () => { JC.Atelier.cartesDefis(); $('#dlgDefis').showModal(); const z = document.querySelector('.badges-zone'); z && z.scrollIntoView(); }, sortir: JC.Espace.deconnexion })[b.dataset.m](); });
      document.addEventListener('click', e => { if (!m.hidden && !e.target.closest('#menuCompte, #btnCompte')) m.hidden = true; });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') m.hidden = true; });
    }
    if (!m.hidden) { m.hidden = true; return; }
    m.innerHTML = `<button type="button" role="menuitem" data-m="projets">${JC.icone('dossier')}Mes projets</button>
      <button type="button" role="menuitem" data-m="defis">${JC.icone('etoile')}Mes défis</button>
      <button type="button" role="menuitem" data-m="badges">${JC.icone('medaille')}Mes badges</button>
      <button type="button" role="menuitem" data-m="parametres">${JC.icone('reglages')}Mes paramètres</button>
      <button type="button" role="menuitem" data-m="sortir">${JC.icone('sortie')}Se déconnecter</button>`;
    const r = $('#btnCompte').getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - 250, r.left)) + 'px'; m.hidden = false;
    m.querySelector('button').focus();
  }
  /* ----- Mes paramètres : apparence et confort, jamais la programmation ----- */
  function ouvrirParametres() {
    const par = role.classe.parametres || {}, peutEmoji = par.emojiModifiable !== false, R = JC.reglages;
    let d = $('#dlgParametres'); if (d) d.remove();
    d = document.createElement('dialog'); d.id = 'dlgParametres'; d.className = 'dlg';
    const coche = (id, k, texte, def) => `<label class="coche"><input type="checkbox" data-r="${k}" id="${id}"${(R.get(k) === undefined ? def : R.get(k)) ? ' checked' : ''}> ${texte}</label>`;
    d.innerHTML = `<form method="dialog"><h2>Mes paramètres</h2>
      <div class="mp-emoji"><span class="me-emoji" aria-hidden="true">${visage(role.eleve)}</span><div><b>${esc(role.eleve.prenom)}</b><p class="petit">${esc(role.classe.nom)}</p></div></div>
      <fieldset class="mp-section"><legend>Mon icône</legend>${peutEmoji
        ? `<div class="acc-emojis" role="radiogroup" aria-label="Choisis ton icône">${EMOJIS.map(e => `<button type="button" class="acc-emo" data-emo="${e}" role="radio" aria-checked="${e === role.eleve.emoji}"><span aria-hidden="true">${e}</span></button>`).join('')}</div>`
        : '<p class="petit">Ton enseignant a choisi de garder les icônes telles quelles pour l\'instant.</p>'}</fieldset>
      <fieldset class="mp-section"><legend>Affichage</legend>
        ${coche('mpGrand', 'grand', 'Grands boutons (écran tactile, tablette)', false)}
        <label class="champ">Vitesse du robot dans le simulateur <select data-r="vitesseSim"><option value="0.5">Lente</option><option value="1">Normale</option><option value="2">Rapide</option></select></label>
        ${coche('mpIntro', 'intro', 'Animation au démarrage de Je Code', true)}</fieldset>
      <fieldset class="mp-section"><legend>Sons et voix</legend>
        ${coche('mpVoix', 'voix', 'Le robot parle avec la voix de l\'ordinateur', true)}
        ${coche('mpLecture', 'lecture', 'Lire les consignes à voix haute', false)}
        ${coche('mpSon', 'sonAlertes', 'Petits sons (réussite, alertes)', true)}</fieldset>
      <p class="petit">Ces choix restent sur cet appareil. Les façons de programmer sont choisies par ton enseignant.</p>
      <div class="dlg-pied"><button value="ok" class="go">Fermer</button></div></form>`;
    document.body.appendChild(d);
    const v = d.querySelector('[data-r=vitesseSim]'); v.value = String(R.get('vitesseSim') || 1); if (!v.value) v.value = '1';
    d.addEventListener('change', e => {
      const t = e.target, k = t.dataset.r; if (!k) return;
      R.set(k, t.type === 'checkbox' ? t.checked : JC.nb(t.value, 1));
      if (k === 'grand') { document.body.classList.toggle('grand', t.checked); const ws = JC.ModeBlocs.ws && JC.ModeBlocs.ws(); if (ws) ws.setScale(t.checked ? 1.25 : (R.get('niveau') === 'debutant' ? 1.1 : .85)); }
    });
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-emo]'); if (!b) return;
      try { await S().choisirEmoji(J(), b.dataset.emo); role.eleve.emoji = b.dataset.emo; role.eleve.avatar_choisi = true;
        d.querySelectorAll('[data-emo]').forEach(x => x.setAttribute('aria-checked', x === b)); d.querySelector('.me-emoji').textContent = b.dataset.emo; majPuce(); JC.app.toast('Nouvelle icône : ' + b.dataset.emo); }
      catch (x) { JC.app.toast(S().erreur(x).message); }
    });
    d.showModal();
  }

  /* ----- Mon espace : profil et projets ----- */
  let espaceOnglet = 'en_cours';
  async function ouvrirMonEspace() {
    await envoyerProjet(true).catch(() => { });
    let liste = [];
    try { liste = await S().mesProjets(J()); } catch (x) { JC.app.toast(S().erreur(x).message); }
    const par = role.classe.parametres || {};
    let d = $('#dlgMonEspace'); if (!d) { d = document.createElement('dialog'); d.id = 'dlgMonEspace'; d.className = 'dlg large'; document.body.appendChild(d); d.addEventListener('click', clicMonEspace); }
    const groupes = { en_cours: liste.filter(p => p.statut === 'en_cours'), termine: liste.filter(p => p.statut === 'termine'), equipe: liste.filter(p => (p.membres || []).length > 1) };
    const NOMS = { en_cours: 'En cours', termine: 'Terminés', equipe: 'En équipe' };
    const carte = p => {
      const autres = (p.membres || []).filter(m => m.id !== role.eleve.id);
      return `<article class="pj-carte${projet && p.id === projet.id ? ' actuel' : ''}"><div class="pj-ico" aria-hidden="true">${JC.iconeMode(p.icone) || JC.icone('dossier')}</div>
        <div class="pj-info"><b>${esc(p.titre)}</b><small>Créé le ${new Date(p.cree).toLocaleDateString('fr-CA', { day: 'numeric', month: 'long', year: 'numeric' })} · modifié le ${new Date(p.mis_a_jour).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' })}${p.modifie_par && autres.length ? ' par ' + esc(p.modifie_par) : ''}</small>
        <span class="pj-etat">${p.statut === 'termine' ? 'Terminé' : 'En cours'}${projet && p.id === projet.id ? ' · ouvert maintenant' : ''}</span>
        ${autres.length ? `<span class="pj-membres">Avec ${autres.map(m => `<span>${visage(m)} ${esc(m.prenom)}</span>`).join(', ')}</span>` : ''}</div>
        <div class="pj-actions"><button type="button" class="go" data-p="ouvrir" data-id="${esc(p.id)}">Ouvrir</button>
        <button type="button" data-p="statut" data-id="${esc(p.id)}" data-statut="${p.statut === 'termine' ? 'en_cours' : 'termine'}">${p.statut === 'termine' ? 'Reprendre' : 'Marquer terminé'}</button>
        <button type="button" data-p="renommer" data-id="${esc(p.id)}" data-titre="${esc(p.titre)}">Renommer</button>
        ${par.collaboration && p.proprietaire ? `<button type="button" data-p="inviter" data-id="${esc(p.id)}">Inviter…</button>` : ''}
        <button type="button" class="danger" data-p="${p.proprietaire ? 'supprimer' : 'quitter'}" data-id="${esc(p.id)}" data-titre="${esc(p.titre)}">${p.proprietaire ? 'Supprimer' : 'Quitter'}</button></div></article>`;
    };
    d.innerHTML = `<form method="dialog"><div class="me-tete"><span class="me-emoji" aria-hidden="true">${visage(role.eleve)}</span><div><h2>${esc(role.eleve.prenom)}</h2><p class="petit">${esc(role.classe.nom)}</p></div>
        <button type="button" data-p="parametres">Mes paramètres</button><span class="me-espace"></span><button type="button" data-p="defis">Mes défis</button><button type="button" data-p="sortir" class="danger">Se déconnecter</button></div>
      <div class="me-barre"><div class="ee-onglets" role="tablist">${Object.entries(NOMS).map(([k, n]) => `<button type="button" role="tab" data-onglet-pj="${k}" aria-selected="${espaceOnglet === k}">${n} <span class="petit">(${groupes[k].length})</span></button>`).join('')}</div>
        <span class="me-boutons">${JC.app.restrictions() && JC.app.restrictions().modes.includes('microbit') ? '<button type="button" data-p="microbit">+ Projet micro:bit</button>' : ''}<button type="button" class="go" data-p="nouveau">+ Nouveau projet</button></span></div>
      <div class="pj-liste">${groupes[espaceOnglet].map(carte).join('') || `<p class="petit">${espaceOnglet === 'equipe' ? (par.collaboration ? 'Aucun projet en équipe. Crée un projet puis clique sur « Inviter… ».' : 'Le travail en équipe n\'est pas ouvert par ton enseignant.') : 'Aucun projet ici pour l\'instant.'}</p>`}</div>
      <div class="dlg-pied"><button value="ok">Fermer</button></div></form>`;
    if (!d.open) d.showModal();
  }
  async function clicMonEspace(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ongletPj) { espaceOnglet = b.dataset.ongletPj; return ouvrirMonEspace(); }
    const a = b.dataset.p, id = b.dataset.id, d = $('#dlgMonEspace');
    if (a === 'ouvrir') { d.close(); return ouvrirProjet(id); }
    if (a === 'microbit') { d.close(); return JC.ModeMicrobit.galerie(); }
    if (a === 'nouveau') return JC.app.demanderNom ? JC.app.demanderNom('Nouveau projet', 'Mon projet', nom => { d.close(); nouveauProjet(nom); }) : (d.close(), nouveauProjet('Mon projet'));
    if (a === 'statut') { try { await S().projetModifier(J(), id, null, b.dataset.statut); if (projet && projet.id === id) projet.statut = b.dataset.statut; if (b.dataset.statut === 'termine') JC.celebrer && JC.celebrer(true); } catch (x) { JC.app.toast(S().erreur(x).message); } return ouvrirMonEspace(); }
    if (a === 'renommer') return JC.app.demanderNom('Renommer le projet', b.dataset.titre, async nom => { try { await S().projetModifier(J(), id, nom, null); if (projet && projet.id === id) { projet.titre = nom; $('#nomProg').value = nom; JC.app.courant().nom = nom; } } catch (x) { JC.app.toast(S().erreur(x).message); } ouvrirMonEspace(); });
    if (a === 'supprimer' || a === 'quitter') return JC.app.confirmer((a === 'supprimer' ? 'Supprimer définitivement « ' : 'Quitter le projet « ') + b.dataset.titre + ' » ?', async () => {
      try { await S().projetQuitter(J(), id); if (projet && projet.id === id) { projet = null; arreterSuivi(); await ouvrirProjetDeDepart(); } } catch (x) { JC.app.toast(S().erreur(x).message); } ouvrirMonEspace(); });
    if (a === 'inviter') return inviter(id);
    if (a === 'parametres') { d.close(); return ouvrirParametres(); }
    if (a === 'defis') { d.close(); return JC.Espace.mesDefis(); }
    if (a === 'sortir') { d.close(); return JC.Espace.deconnexion(); }
  }
  async function inviter(id) {
    let cam = []; try { cam = await S().camarades(J()); } catch (x) { return JC.app.toast(S().erreur(x).message); }
    if (!cam.length) return JC.app.toast('Aucun camarade à inviter pour l\'instant.');
    JC.app.message('Inviter des camarades', '<p>Coche les camarades qui travailleront avec toi. Ils verront ce projet dans leur espace.</p><div class="inv-liste">' +
      cam.map(c => `<label class="coche"><input type="checkbox" value="${esc(c.id)}"> <span aria-hidden="true">${visage(c)}</span> ${esc(c.prenom)}</label>`).join('') +
      '</div><div class="dlg-barre"><button type="button" class="go" onclick="JC.Espace._inviter(\'' + esc(id) + '\')">Inviter</button></div>');
  }
  async function confirmerInvitation(id) {
    const ids = [...document.querySelectorAll('#dlgMessage .inv-liste input:checked')].map(i => i.value);
    $('#dlgMessage').close(); if (!ids.length) return;
    try { const r = await S().projetInviter(J(), id, ids); JC.app.toast(r.ajoutes + ' camarade(s) invité(s).'); } catch (x) { JC.app.toast(S().erreur(x).message); }
    ouvrirMonEspace();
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
      [ens.eleves, ens.planif, ens.resultats, ens.projets, ens.mots, ens.signales] = await Promise.all([
        S().eleves(id), S().planification(id), S().resultats(id), S().projetsClasse(id).catch(() => []),
        S().motsClasse(id).catch(() => []), S().chatSignales(id).catch(() => [])]);
    } catch (x) { return JC.app.toast(S().erreur(x).message); }
    rendreClasse();
  }
  const ONGLETS = { eleves: 'Élèves', planif: 'Planification', resultats: 'Résultats', projets: 'Projets', reglages: 'Réglages de la classe' };
  function rendreClasse() {
    const c = ens.classe, z = esp.querySelector('.ee-classe');
    z.innerHTML = `<div class="ee-entete"><div><h2>${esc(c.nom)}</h2><p class="petit">${ens.eleves.length} élève(s) · ${ens.planif.length} défi(s) planifié(s)</p></div>
        <div class="ee-code" title="Code de classe"><small>Code de classe</small><b>${esc(c.code)}</b></div>
        <button type="button" data-e="projeter">Projeter le code</button><button type="button" data-e="cartes">Imprimer les cartes</button></div>
      <div class="ee-onglets" role="tablist">${Object.entries(ONGLETS).map(([k, n]) => `<button type="button" role="tab" data-onglet="${k}" aria-selected="${ens.onglet === k}">${n}</button>`).join('')}</div>
      <div class="ee-panneau">${({ eleves: vueEleves, planif: vuePlanif, resultats: vueResultats, projets: vueProjets, reglages: vueReglages })[ens.onglet]()}</div>`;
  }
  /* ----- Élèves ----- */
  function vueEleves() {
    return `<form class="ee-ajout" data-f="eleves"><label for="eePrenoms">Ajouter des élèves : un prénom par ligne (pas de nom de famille)</label>
        <textarea id="eePrenoms" rows="4" placeholder="Léa\nOmar\nZoé B."></textarea><button class="go">Ajouter</button></form>` +
      (ens.eleves.length ? `<table class="ee-table"><thead><tr><th>Élève</th><th>Niveau et méthodes</th><th>Code en images</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${ens.eleves.map(e => `<tr class="${e.actif ? '' : 'inactif'}">
        <td><span aria-hidden="true">${visage(e)}</span> ${esc(e.prenom)}${e.actif ? '' : ' <span class="petit">(désactivé)</span>'}${e.avatar_choisi ? '' : ' <span class="petit">(emoji à choisir)</span>'}</td>
        <td class="petit">${resumeEleve(e)}</td>
        <td class="ee-imgs">${imagesDe(e.code_images).map(([m, n]) => `<span title="${n}">${m}</span>`).join('')} <span class="petit">${imagesDe(e.code_images).map(x => x[1]).join(', ')}</span></td>
        <td class="ee-actions"><button type="button" data-fiche="${esc(e.id)}">Modifier</button><button type="button" data-code="${esc(e.id)}">Nouveau code</button><button type="button" data-actif="${esc(e.id)}">${e.actif ? 'Désactiver' : 'Réactiver'}</button><button type="button" class="danger" data-suppr="${esc(e.id)}">Retirer</button></td></tr>`).join('')}</tbody></table>`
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
      <tbody>${ens.eleves.filter(e => e.actif).map(e => `<tr><th scope="row"><span aria-hidden="true">${visage(e)}</span> ${esc(e.prenom)}</th>${pl.map(p => cellule(e, p)).join('')}<td class="rc-total">${pl.filter(p => (R[e.id + '|' + p.defi_id] || {}).reussi).length} / ${pl.length}</td></tr>`).join('')}</tbody>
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
      <fieldset class="exiges"><legend>Adaptation et langages</legend>
        <label class="coche"><input type="checkbox" id="erAuto"${par.niveauAuto ? ' checked' : ''}> Adapter automatiquement les méthodes au niveau de chaque élève (4–7 ans : pas de mode Texte)</label>
        <label class="coche"><input type="checkbox" id="erPython"${par.python !== false ? ' checked' : ''}> Permettre Python (mode Texte et micro:bit, 8–12 ans)</label>
        <label class="champ">Langages dans l'éditeur micro:bit <select id="erMicrobit">
          <option value="auto"${!par.microbitLangages || par.microbitLangages === 'auto' ? ' selected' : ''}>Selon le niveau : 4–7 ans en blocs, 8–12 ans blocs, JavaScript et Python</option>
          <option value="blocs"${par.microbitLangages === 'blocs' ? ' selected' : ''}>Blocs seulement, pour tous</option>
          <option value="tous"${par.microbitLangages === 'tous' ? ' selected' : ''}>Blocs, JavaScript et Python, pour tous</option></select></label></fieldset>
      <fieldset class="exiges"><legend>Profil et travail en équipe</legend>
        <label class="coche"><input type="checkbox" id="erEmoji"${par.emojiModifiable !== false ? ' checked' : ''}> Les élèves peuvent changer leur emoji après le premier choix</label>
        <label class="coche"><input type="checkbox" id="erCollab"${par.collaboration ? ' checked' : ''}> Les élèves peuvent inviter des camarades dans leurs projets</label>
        <label class="coche"><input type="checkbox" id="erChat"${par.chat ? ' checked' : ''}> Les équipes peuvent clavarder pendant qu'elles travaillent</label>
        <p class="petit">Vous lisez tous les messages dans l'onglet Projets, vous pouvez y répondre et fermer le clavardage d'une équipe. Les messages s'effacent au bout de sept jours, sauf un signalement que vous n'avez pas encore traité. Le filtre de mots bloque les insultes les plus courantes : c'est un garde-fou, pas une garantie.</p>
        <label class="champ">Mots refusés dans votre classe, séparés par des virgules<input type="text" id="erMots" value="${esc((ens.mots || []).join(', '))}" placeholder="en plus de la liste de base"></label></fieldset>
      <p class="petit">Un élève ne voit jamais ces réglages. Pour un élève en particulier, utilisez « Modifier » dans l'onglet Élèves.</p>
      <div class="dlg-barre"><button class="go">Enregistrer</button></div></form>
      <div class="ee-danger"><h3>Fin d'année</h3><p class="petit">Archiver : les élèves ne peuvent plus se connecter, les résultats sont gardés. Supprimer : tout est effacé définitivement.</p>
      <div class="dlg-barre"><button type="button" data-e="archiver">${c.archivee ? 'Désarchiver' : 'Archiver la classe'}</button><button type="button" class="danger" data-e="supprimerClasse">Supprimer la classe…</button></div></div>`;
  }
  /* ----- Réglages d'un élève (calcul identique à modes_effectifs côté serveur) ----- */
  const TOUS_MODES = Object.keys(NOMS_MODES), JEUNES = ['blocs', 'fleches', 'trace', 'voix', 'telecommande', 'microbit'];
  function modesDe(e) {
    const par = ens.classe.parametres || {};
    if (Array.isArray(e.modes) && e.modes.length) return TOUS_MODES.filter(m => e.modes.includes(m));
    let b = Array.isArray(par.onglets) && par.onglets.length ? par.onglets : TOUS_MODES;
    if (par.niveauAuto && (e.niveau || ens.classe.niveau) === 'debutant') b = b.filter(m => JEUNES.includes(m));
    b = TOUS_MODES.filter(m => b.includes(m)); return b.length ? b : ['fleches'];
  }
  function resumeEleve(e) {
    const niv = e.niveau || ens.classe.niveau;
    return (niv === 'debutant' ? '4–7 ans' : '8–12 ans') + (e.niveau ? ' (choisi)' : '') + ' · ' + modesDe(e).map(m => NOMS_MODES[m]).join(', ') + (Array.isArray(e.modes) && e.modes.length ? ' (choisies)' : '');
  }
  function ficheEleve(id) {
    const e = ens.eleves.find(x => x.id === id); if (!e) return;
    const perso = Array.isArray(e.modes) && e.modes.length;
    let d = $('#dlgFicheEleve'); if (d) d.remove();
    d = document.createElement('dialog'); d.id = 'dlgFicheEleve'; d.className = 'dlg';
    d.innerHTML = `<form method="dialog"><h2><span aria-hidden="true">${visage(e)}</span> ${esc(e.prenom)}</h2>
      <label class="champ">Prénom <input id="feNom" maxlength="40" value="${esc(e.prenom)}"></label>
      <label class="champ">Niveau <select id="feNiveau"><option value="">Celui de la classe (${ens.classe.niveau === 'debutant' ? '4–7 ans' : '8–12 ans'})</option><option value="debutant"${e.niveau === 'debutant' ? ' selected' : ''}>4–7 ans</option><option value="avance"${e.niveau === 'avance' ? ' selected' : ''}>8–12 ans</option></select></label>
      <fieldset class="exiges"><legend>Méthodes de programmation</legend>
        <label class="coche"><input type="radio" name="feQuelles" value="classe"${perso ? '' : ' checked'}> Celles de la classe</label>
        <label class="coche"><input type="radio" name="feQuelles" value="perso"${perso ? ' checked' : ''}> Seulement celles-ci :</label>
        <div class="fe-modes">${TOUS_MODES.map(m => `<label class="coche"><input type="checkbox" name="feMode" value="${m}"${(perso ? e.modes : modesDe(e)).includes(m) ? ' checked' : ''}> ${NOMS_MODES[m]}</label>`).join('')}</div></fieldset>
      <fieldset class="exiges"><legend>Emoji</legend><p class="petit">Actuel : <span style="font-size:22px">${visage(e)}</span> ${e.avatar_choisi ? '(choisi par l\'élève)' : '(pas encore choisi)'}</p>
        <label class="coche"><input type="checkbox" id="feEmoji"> Lui redemander de choisir son emoji à la prochaine connexion</label></fieldset>
      <p class="acc-err" id="feErr" role="alert"></p>
      <div class="dlg-pied"><button value="annuler">Annuler</button><button type="button" class="go" id="feOk">Enregistrer</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    d.querySelector('.fe-modes').addEventListener('change', () => { d.querySelector('[name=feQuelles][value=perso]').checked = true; });
    d.querySelector('#feOk').onclick = async () => {
      const quelles = d.querySelector('[name=feQuelles]:checked').value, modes = [...d.querySelectorAll('[name=feMode]:checked')].map(i => i.value);
      if (quelles === 'perso' && !modes.length) { d.querySelector('#feErr').textContent = 'Cochez au moins une méthode.'; return; }
      const champs = { prenom: d.querySelector('#feNom').value.trim().slice(0, 40) || e.prenom, niveau: d.querySelector('#feNiveau').value || null, modes: quelles === 'perso' ? modes : null };
      if (d.querySelector('#feEmoji').checked) Object.assign(champs, { avatar_choisi: false });
      try {
        await JC.Confirme.autour(d.querySelector('#feOk'), { pendant: 'Enregistrement…', reussi: 'Enregistré', zone: d.querySelector('.dlg-pied') }, () => S().majEleve(e.id, champs));
        /* Le dialogue se ferme après le crochet : fermer tout de suite l'effacerait. */
        setTimeout(() => d.close(), 620);
        JC.app.toast('Profil de ' + champs.prenom + ' enregistré. Il s\'appliquera à sa prochaine connexion.');
        await chargerClasse();
      } catch (x) { d.querySelector('#feErr').textContent = S().erreur(x).message; }
    };
  }
  /* ----- Projets de la classe ----- */
  function vueProjets() {
    const P = ens.projets || [], nom = id => { const e = ens.eleves.find(x => x.id === id); return e ? visage(e) + ' ' + esc(e.prenom) : '—'; };
    const sig = vueSignales();
    if (!P.length) return sig + '<p class="petit">Aucun projet pour l\'instant. Les projets créés par les élèves (seuls ou en équipe) apparaîtront ici.</p>';
    return sig + `<div class="ee-barre"><button type="button" data-e="actualiser">Actualiser</button><p class="petit">${P.length} projet(s) · ${P.filter(p => (p.membres || []).length > 1).length} en équipe.</p></div>
      <table class="ee-table"><thead><tr><th>Projet</th><th>Élèves</th><th>Statut</th><th>Créé</th><th>Modifié</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${P.map(p => `<tr>
        <td><span aria-hidden="true">${ICONES_MODE[p.icone] || '🤖'}</span> <b>${esc(p.titre)}</b></td>
        <td>${(p.membres || []).map(nom).join('<br>')}${(p.membres || []).length > 1 ? '<br><span class="petit">créé par ' + nom(p.proprietaire) + '</span>' : ''}</td>
        <td><span class="pj-statut ${p.statut}">${p.statut === 'termine' ? 'Terminé' : 'En cours'}</span></td>
        <td class="petit">${new Date(p.cree).toLocaleDateString('fr-CA')}</td><td class="petit">${new Date(p.mis_a_jour).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' })}${p.modifie_par ? '<br>par ' + nom(p.modifie_par) : ''}</td>
        <td class="ee-actions"><button type="button" data-voirpj="${esc(p.id)}">Voir</button>${(p.membres || []).length > 1 ? `<button type="button" data-chatpj="${esc(p.id)}">Clavardage</button>` : ''}<button type="button" class="danger" data-supprpj="${esc(p.id)}">Supprimer</button></td></tr>`).join('')}</tbody></table>`;
  }
  /* Un message signalé par un élève passe devant tout le reste. */
  function vueSignales() {
    const L = ens.signales || [];
    if (!L.length) return '';
    return `<section class="ee-signales"><h3>${L.length} message${L.length > 1 ? 's' : ''} signalé${L.length > 1 ? 's' : ''} par des élèves</h3>${L.map(m => `
      <article><p class="petit">${esc(m.titre || 'Projet')} · signalé par ${esc(m.par || 'un élève')} · ${new Date(m.cree).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' })}</p>
        <blockquote><b>${esc(m.prenom)}</b> : ${esc(m.texte)}</blockquote>
        <div class="ee-actions"><button type="button" data-chatpj="${esc(m.projet)}">Voir l'échange</button>
          <button type="button" data-traitersig="${m.id}">J'ai réglé la situation</button>
          <button type="button" class="danger" data-effacersig="${m.id}">Effacer le message</button></div></article>`).join('')}
      <p class="petit">Un message signalé est conservé tant que vous ne l'avez pas classé, même après sept jours.</p></section>`;
  }

  /* L'enseignant ouvre le clavardage d'une équipe : il lit tout, répond, et ferme.
     C'est le même panneau que l'élève, en mode enseignant. */
  async function ouvrirChatEquipe(id) {
    const p = (ens.projets || []).find(x => x.id === id); if (!p) return;
    JC.Chat.attacher({ id: p.id, titre: p.titre, equipe: (p.membres || []).length }, 'enseignant');
    JC.Chat.basculer(true);
    barreChatEnseignant(p);
  }
  /* L'historique d'une équipe, dans un fichier que l'enseignant peut garder,
     imprimer ou joindre à un signalement. Les messages s'effaçant au bout de
     sept jours, c'est le seul moyen d'en conserver une trace. */
  async function exporterChat(p) {
    try {
      const r = await S().chatEnsLire(p.id, 0);
      const M = r.messages || [];
      if (!M.length) return JC.app.toast('Aucun message à exporter pour cette équipe.');
      const lignes = ['Je Code — clavardage d\'équipe',
        'Classe : ' + ens.classe.nom, 'Projet : ' + p.titre,
        'Exporté le ' + new Date().toLocaleString('fr-CA', { dateStyle: 'long', timeStyle: 'short' }),
        'Messages : ' + M.length, ''];
      for (const m of M) {
        lignes.push('[' + new Date(m.cree).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'medium' }) + '] '
          + m.prenom + (m.enseignant ? ' (enseignant)' : '') + (m.signale ? ' [SIGNALÉ]' : '') + ' : ' + m.texte);
      }
      lignes.push('', 'Les messages de plus de sept jours ont déjà été effacés, sauf un signalement non traité.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([lignes.join('\n')], { type: 'text/plain;charset=utf-8' }));
      a.download = 'Clavardage — ' + ens.classe.nom + ' — ' + p.titre.replace(/[\\/:*?"<>|]/g, '-') + '.txt';
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      JC.app.toast(M.length + ' message(s) exporté(s).');
    } catch (x) { JC.app.toast(S().erreur(x).message); }
  }
  function barreChatEnseignant(p) {
    const pan = document.querySelector('#chatPan'); if (!pan) return;
    let b = pan.querySelector('.chat-ens-barre');
    if (!b) { b = document.createElement('div'); b.className = 'chat-ens-barre'; pan.querySelector('.chat-tete').after(b); }
    const ferme = !!JC.Chat.etat().equipe_fermee;
    b.innerHTML = '<button type="button" class="' + (ferme ? 'go' : 'danger') + '" data-chatbascule="' + esc(p.id) + '">' +
      (ferme ? 'Rouvrir le clavardage de cette équipe' : 'Fermer le clavardage de cette équipe') + '</button>' +
      '<button type="button" data-chatexport="' + esc(p.id) + '">Exporter la conversation</button>' +
      '<p class="petit">' + (ferme ? 'Les élèves ne peuvent plus écrire. Vous, oui.' : 'Vous lisez tout ce que cette équipe s\'écrit.') + '</p>';
    b.querySelector('[data-chatexport]').onclick = () => exporterChat(p);
    b.querySelector('[data-chatbascule]').onclick = async () => {
      try { await S().chatFermer(p.id, !ferme); await JC.Chat.rafraichir(); barreChatEnseignant(p); JC.app.toast(ferme ? 'Clavardage rouvert.' : 'Clavardage fermé pour cette équipe.'); }
      catch (x) { JC.app.toast(S().erreur(x).message); }
    };
  }
  /* On n'envoie que les différences : un mot ajouté, un mot retiré. */
  async function majMots(voulus) {
    const avant = (ens.mots || []).slice();
    const norm = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
    const apres = voulus.map(norm).filter(m => m.length >= 2);
    for (const m of apres) if (!avant.includes(m)) await S().motsModifier(ens.classe.id, m, true);
    for (const m of avant) if (!apres.includes(m)) await S().motsModifier(ens.classe.id, m, false);
  }
  function voirProjet(id) {
    const p = (ens.projets || []).find(x => x.id === id); if (!p) return;
    JC.app.message(esc(p.titre), `<p>${(p.membres || []).map(m => { const e = ens.eleves.find(x => x.id === m); return e ? visage(e) + ' ' + esc(e.prenom) : ''; }).join(', ')} · ${p.statut === 'termine' ? 'Terminé' : 'En cours'} · version ${p.version}</p>
      <p class="petit">Méthode : ${NOMS_MODES[p.icone] || '—'} · ${p.icone === 'microbit' ? 'Programme micro:bit (code MakeCode) :' : 'Programme (langage texte) :'}</p><pre class="ee-prog">${esc(p.apercu || '(programme vide ou non convertible en texte)')}</pre>`);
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
    const carte = e => `<div class="carte"><div class="h"><b>Je Code</b><span>${esc(c.nom)}</span></div><div class="p">${visage(e)} ${esc(e.prenom)}</div>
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
    if (a === 'sortir') { await S().deconnexion(); reprise.ens = null; try { localStorage.removeItem('jecode.role'); } catch (_) { } role.type = null; document.body.classList.remove('mode-enseignant', 'espace-ouvert'); esp.hidden = true; majPuce(); etape('choix'); }
    if (d.classe) { ens.classe = ens.classes.find(c => c.id === d.classe); rendreClasses(); await chargerClasse(); }
    if (d.onglet) { ens.onglet = d.onglet; rendreClasse(); }
    if (a === 'projeter') projeter();
    if (a === 'cartes') imprimerCartes();
    if (a === 'choisir') choisirDefis();
    if (a === 'actualiser') { await chargerClasse(); JC.app.toast('Résultats à jour.'); }
    if (a === 'csv') exporterCSV();
    if (d.prog) voirProgramme(d.prog);
    if (d.fiche) ficheEleve(d.fiche);
    if (d.voirpj) voirProjet(d.voirpj);
    if (d.chatpj) ouvrirChatEquipe(d.chatpj);
    if (d.traitersig) action(() => S().chatTraiter(Number(d.traitersig), false), 'Signalement classé.');
    if (d.effacersig) JC.app.confirmer('Effacer ce message ? Il disparaîtra pour toute l\'équipe.', () => action(() => S().chatTraiter(Number(d.effacersig), true), 'Message effacé.'));
    if (d.supprpj) { const pj = ens.projets.find(x => x.id === d.supprpj); JC.app.confirmer('Supprimer le projet « ' + pj.titre + ' » ? Les élèves ne le verront plus.', () => action(() => S().supprimerProjet(pj.id), 'Projet supprimé.')); }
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
      const champs = { nom, niveau: $('#erNiveau').value, parametres: Object.assign({}, ens.classe.parametres, { onglets, niveauAuto: $('#erAuto').checked, python: $('#erPython').checked, microbitLangages: $('#erMicrobit').value, emojiModifiable: $('#erEmoji').checked, collaboration: $('#erCollab').checked, chat: $('#erChat').checked }) };
      try {
        /* Le rechargement fait partie de l'enregistrement : le bouton reste occupé
           jusqu'à ce que l'écran montre vraiment les réglages du serveur. La zone est
           cherchée à la fin, car `chargerClasses` a remplacé l'ancien bouton. */
        const motsVoulus = ($('#erMots').value || '').split(',').map(x => x.trim()).filter(Boolean);
        await JC.Confirme.autour(bGoReglages(), { pendant: 'Enregistrement…', reussi: 'Enregistré', zone: () => zoneReglages() },
          async () => { await S().majClasse(ens.classe.id, champs); await majMots(motsVoulus); await chargerClasses(ens.classe.id); });
      } catch (x) { JC.app.toast(S().erreur(x).message); }
    }
  }

  /* =============================== DÉMARRAGE =============================== */
  JC.Espace = {
    nouveauProjetAvec,
    role: () => role.type,
    _conflit: c => resoudreConflit(c),
    _inviter: id => confirmerInvitation(id),
    /* Appelé par « Travail en groupes » : inviter là où l'équipe se forme. */
    inviter: () => { if (projet) return inviter(projet.id); espaceOnglet = 'equipe'; ouvrirMonEspace(); },
    projetOuvert: () => projet && { id: projet.id, titre: projet.titre, equipe: projet.equipe || 1 },
    monEspace: () => ouvrirMonEspace(),
    parametres: () => ouvrirParametres(),
    projet: () => projet,
    deconnexion: () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); return deconnexionEleve(); },
    mesDefis: () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); chargerDefisEleve().then(() => { JC.Atelier.cartesDefis(); $('#dlgDefis').showModal(); }); },
    async demarrer() {
      construireAccueil();
      const b = $('#btnCompte'); if (b) b.onclick = clicCompte;
      S().surRecuperation && S().surRecuperation(() => etape('nouveauMdp'));
      const lien = location.hash.match(/^#classe=([A-Za-z0-9]{4,8})$/);
      if (lien) { history.replaceState(null, '', adresse()); etape('code', { code: lien[1].toUpperCase() }); return; }
      /* Toujours l'écran de choix d'abord ; une session encore valide devient « Continuer : … ». */
      etape('choix');
      const [pe, se] = await Promise.all([S().jeton() ? S().monProfil().catch(() => null) : null, S().session().catch(() => null)]);
      reprise.eleve = pe; reprise.ens = se;
      if ((pe || se) && acc.dataset.etape === 'choix' && !acc.hidden) etape('choix');
    }
  };
})(window.JC);
