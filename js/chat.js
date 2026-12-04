/* Je Code — clavardage d'équipe.

   Un panneau à droite de l'espace de travail, ouvert seulement quand l'élève
   travaille sur un projet à plusieurs ET que l'enseignant a ouvert le
   clavardage, pour sa classe et pour cette équipe.

   Rien n'est décidé ici : chaque envoi passe par le serveur, qui refuse un
   message trop long, trop rapide, contenant un mot interdit, ou envoyé dans un
   clavardage fermé. L'interface ne fait que montrer le refus. Un élève qui
   contournerait la page se heurterait exactement aux mêmes règles.

   L'enseignant utilise le même panneau depuis son espace, avec en plus le
   bouton pour fermer et sans le bouton pour signaler. */
(function (JC) {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = JC.esc;

  let projet = null;        // { id, titre, equipe }
  let dernier = 0;          // identifiant du dernier message reçu
  let messages = [];
  let ouvertPanneau = false;
  let nonLus = 0;
  let minuteur = null;
  let etat = { ouvert: false, classe_ouverte: false, equipe_fermee: false };
  let role = 'eleve';       // 'eleve' ou 'enseignant'
  /* Un refus doit rester lisible : l'actualisation toutes les 3 s ne doit pas
     l'effacer sous les yeux de l'élève. Il part quand l'élève corrige son texte
     ou qu'un message passe. */
  let refus = '';
  /* Chaque attache reçoit un numéro. Une réponse partie avant un changement
     d'équipe ou de rôle arrive parfois après : on la jette, sinon les messages
     se recopient par-dessus les nouveaux. */
  let generation = 0;
  let premiereLecture = true;
  /* Une seule lecture à la fois. Deux lectures lancées ensemble partent toutes
     deux du même « dernier » et ajoutent les mêmes messages : la liste double. */
  let enCours = false;

  const S = () => JC.Serveur;

  /* ---------- Le son d'un message qui arrive ----------
     Composé ici, pas repris d'une application existante : deux notes courtes
     qui montent, attaque douce, extinction rapide. Environ 200 ms.
     Il ne sonne que pour les messages des AUTRES, jamais pour les siens, et
     pas plus d'une fois par seconde : vingt-quatre élèves dans une classe,
     une rafale de messages ne doit pas devenir une sonnerie continue. */
  let audio = null, dernierSon = 0;
  function sonnerie() {
    if (JC.reglages.get('sonChat') === false) return;
    if (Date.now() - dernierSon < 1000) return;
    dernierSon = Date.now();
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      /* Un onglet laissé de côté suspend le contexte : on le réveille. */
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime;
      [[0, 784], [0.085, 1175]].forEach(([retard, hz]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(hz, t + retard);
        const d = t + retard;
        g.gain.setValueAtTime(0.0001, d);
        g.gain.exponentialRampToValueAtTime(0.22, d + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, d + 0.16);
        o.connect(g).connect(audio.destination);
        o.start(d); o.stop(d + 0.18);
      });
    } catch (_) { }
  }
  /* Le jeton de l'élève appartient au module serveur, pas à l'espace.
     Il était cherché au mauvais endroit : la requête partait sans « p_jeton »,
     et PostgREST répondait qu'il ne trouvait pas la fonction — le paramètre
     manquant change la signature cherchée. */
  const jeton = () => S().jeton();

  /* ---------- Fabrication du panneau ---------- */
  function panneau() {
    let p = $('#chatPan');
    if (p) return p;
    p = document.createElement('aside');
    p.id = 'chatPan'; p.className = 'chat-pan'; p.hidden = true;
    p.setAttribute('aria-label', 'Clavardage de l\'équipe');
    p.innerHTML =
      '<header class="chat-tete"><b id="chatTitre">Mon équipe</b>' +
      '<button type="button" id="chatSon" class="ico" aria-pressed="true" aria-label="Son des messages"></button>' +
      '<button type="button" id="chatFermerPan" class="ico" aria-label="Fermer le clavardage">✕</button></header>' +
      '<p class="chat-presents" id="chatPresents" aria-live="polite"></p>' +
      '<div class="chat-liste" id="chatListe" role="log" aria-live="polite" aria-relevant="additions"></div>' +
      '<p class="chat-avis" id="chatAvis" hidden></p>' +
      '<form class="chat-form" id="chatForm">' +
      '<label class="sr" for="chatTexte">Message à ton équipe</label>' +
      '<input id="chatTexte" type="text" maxlength="300" autocomplete="off" placeholder="Écris à ton équipe…">' +
      '<button type="submit" class="go" id="chatGo">Envoyer</button></form>';
    document.body.append(p);
    p.querySelector('#chatFermerPan').onclick = () => basculer(false);
    const bs = p.querySelector('#chatSon');
    const majSon = () => {
      const on = JC.reglages.get('sonChat') !== false;
      bs.textContent = on ? '🔔' : '🔕';
      bs.setAttribute('aria-pressed', String(on));
      bs.setAttribute('aria-label', on ? 'Son des messages activé' : 'Son des messages coupé');
      bs.title = on ? 'Couper le son des messages' : 'Remettre le son des messages';
    };
    bs.onclick = () => { JC.reglages.set('sonChat', JC.reglages.get('sonChat') === false); majSon(); if (JC.reglages.get('sonChat') !== false) { dernierSon = 0; sonnerie(); } };
    majSon();
    p.querySelector('#chatForm').onsubmit = envoyer;
    /* Dès que l'élève retouche son message, le refus n'a plus lieu d'être affiché. */
    p.querySelector('#chatTexte').addEventListener('input', () => { if (refus) { refus = ''; dessiner(); } });
    return p;
  }

  function bouton() {
    let b = $('#btnChat');
    if (b) return b;
    b = document.createElement('button');
    b.type = 'button'; b.id = 'btnChat'; b.className = 'ico chat-btn'; b.hidden = true;
    /* JC.icone rend toujours un <svg>, vide si le nom est inconnu : le repli ne
       peut pas se baser sur sa valeur de retour. On vérifie le jeu d'icônes. */
    b.innerHTML = '<span aria-hidden="true">' + (JC.icone ? JC.icone('chat') : '💬') + '</span><span class="chat-pastille" hidden></span>';
    b.setAttribute('aria-label', 'Clavardage de l\'équipe');
    b.onclick = () => basculer(!ouvertPanneau);
    const cible = $('#btnBt');
    if (cible && cible.parentElement) cible.parentElement.insertBefore(b, cible);
    else document.body.append(b);
    return b;
  }

  /* ---------- Affichage ---------- */
  function dessiner() {
    const l = $('#chatListe'); if (!l) return;
    const colle = l.scrollTop + l.clientHeight >= l.scrollHeight - 30;
    l.innerHTML = messages.length ? messages.map(ligne).join('')
      : '<p class="petit chat-vide">Personne n\'a encore écrit. Dis à ton équipe ce que tu fais.</p>';
    if (colle) l.scrollTop = l.scrollHeight;
    const avis = $('#chatAvis');
    const texte = refus || (!etat.classe_ouverte ? 'Ton enseignant a fermé le clavardage pour la classe.'
      : etat.equipe_fermee ? 'Ton enseignant a fermé le clavardage de ton équipe.' : '');
    avis.textContent = texte; avis.hidden = !texte;
    $('#chatTexte').disabled = !etat.ouvert && role === 'eleve';
    $('#chatGo').disabled = !etat.ouvert && role === 'eleve';
  }
  function ligne(m) {
    const q = m.enseignant ? ' chat-ens' : m.moi ? ' chat-moi' : '';
    const sig = m.signale ? '<span class="chat-sig" title="Signalé à l\'enseignant">signalé</span>' : '';
    /* Pas de bouton « signaler » sur son propre message ni pour l'enseignant. */
    const bs = role === 'eleve' && !m.moi && !m.signale
      ? '<button type="button" class="chat-signaler" data-msg="' + m.id + '">Signaler</button>' : '';
    return '<div class="chat-msg' + q + '"><b>' + esc(m.prenom) + '</b>' + sig +
      '<p>' + esc(m.texte) + '</p>' + bs + '</div>';
  }

  /* ---------- Échanges avec le serveur ---------- */
  async function rafraichir() {
    if (!projet) return;
    if (enCours) return;
    const mienne = generation;
    enCours = true;
    try {
      if (role === 'eleve' && !jeton()) { refus = 'Reconnecte-toi avec ton code de classe pour utiliser le clavardage.'; dessiner(); return; }
      const r = role === 'enseignant' ? await S().chatEnsLire(projet.id, dernier)
        : await S().chatLire(jeton(), projet.id, dernier);
      if (mienne !== generation) return;
      etat = r.etat || etat;
      const neufs = r.messages || [];
      if (neufs.length) {
        dernier = neufs[neufs.length - 1].id;
        messages = messages.concat(neufs).slice(-200);
        const desAutres = neufs.filter(m => !m.moi);
        /* Premier chargement : on ne sonne pas pour l'historique déjà écrit. */
        if (desAutres.length && !premiereLecture) sonnerie();
        if (!ouvertPanneau) { nonLus += desAutres.length; pastille(); }
      }
      premiereLecture = false;
      dessiner(); majBouton();
    } catch (x) {
      /* Une panne de réseau ne doit pas vider le panneau : on garde ce qu'on a. */
      const e = S().erreur(x);
      if (e.code === 'NON_MEMBRE') detacher();
    } finally { if (mienne === generation) enCours = false; }
  }
  async function envoyer(e) {
    e.preventDefault();
    const champ = $('#chatTexte'); const t = champ.value.trim();
    if (!t) return;
    const go = $('#chatGo');
    try {
      await JC.Confirme.autour(go, { pendant: 'Envoi…' }, () => role === 'enseignant'
        ? S().chatEnsEnvoyer(projet.id, t) : S().chatEnvoyer(jeton(), projet.id, t));
      champ.value = ''; refus = ''; await rafraichir();
    } catch (x) {
      refus = S().erreur(x).message;
      dessiner(); champ.focus(); champ.select();
    }
  }
  async function signaler(id) {
    try { await S().chatSignaler(jeton(), id); JC.app.toast('Message signalé à ton enseignant.'); dernier = 0; messages = []; await rafraichir(); }
    catch (x) { JC.app.toast(S().erreur(x).message); }
  }

  /* ---------- État du panneau ---------- */
  function pastille() {
    const b = $('#btnChat'); if (!b) return;
    const p = b.querySelector('.chat-pastille');
    p.hidden = !nonLus; p.textContent = nonLus > 9 ? '9+' : String(nonLus);
    b.setAttribute('aria-label', nonLus ? 'Clavardage de l\'équipe, ' + nonLus + ' nouveau(x) message(s)' : 'Clavardage de l\'équipe');
  }
  function majBouton() { const b = $('#btnChat'); if (b) b.hidden = !projet; }
  function basculer(ouvrir) {
    ouvertPanneau = !!ouvrir;
    const p = panneau(); p.hidden = !ouvertPanneau;
    document.body.classList.toggle('chat-ouvert', ouvertPanneau);
    if (ouvertPanneau) { nonLus = 0; pastille(); rafraichir(); $('#chatTexte').focus(); }
    cadence();
  }
  /* On interroge plus souvent quand le panneau est ouvert, moins sinon. */
  function cadence() {
    clearInterval(minuteur);
    if (!projet) return;
    minuteur = setInterval(rafraichir, ouvertPanneau ? 3000 : 12000);
  }

  function attacher(p, quiSuisJe) {
    role = quiSuisJe || 'eleve';
    /* À un seul membre, il n'y a personne à qui écrire. */
    if (role === 'eleve' && (!p || (p.equipe || 1) < 2)) return detacher();
    generation++; enCours = false; premiereLecture = true;
    projet = p; dernier = 0; messages = []; nonLus = 0; refus = '';
    panneau(); bouton(); majBouton(); pastille();
    $('#chatTitre').textContent = role === 'enseignant' ? (p.titre || 'Équipe') : 'Mon équipe';
    $('#chatTexte').placeholder = role === 'enseignant' ? 'Écrire à cette équipe…' : 'Écris à ton équipe…';
    rafraichir(); cadence();
  }
  function detacher() {
    generation++; enCours = false;
    projet = null; messages = []; dernier = 0; nonLus = 0;
    clearInterval(minuteur); minuteur = null;
    const p = $('#chatPan'); if (p) p.hidden = true;
    document.body.classList.remove('chat-ouvert');
    ouvertPanneau = false; majBouton();
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('.chat-signaler');
    if (b) signaler(Number(b.dataset.msg));
  });
  /* Qui est là, et qui écrit en ce moment. C'est ce qui évite les conflits :
     l'élève voit que son camarade travaille et attend, ou lui parle. */
  JC.bus.on('presence', ({ autres }) => {
    const z = $('#chatPresents'); if (!z) return;
    if (!autres || !autres.length) { z.textContent = 'Tu es seul sur le projet en ce moment.'; return; }
    const actifs = autres.filter(a => a.modifie).map(a => a.prenom);
    const la = autres.map(a => a.prenom);
    z.textContent = actifs.length
      ? (actifs.length === 1 ? actifs[0] + ' modifie le programme…' : actifs.join(' et ') + ' modifient le programme…')
      : la.join(', ') + (la.length > 1 ? ' sont là' : ' est là');
    z.classList.toggle('chat-actif', !!actifs.length);
  });
  JC.bus.on('projet-ouvert', p => attacher(p, 'eleve'));
  JC.bus.on('eleve-deconnecte', detacher);

  JC.Chat = { attacher, detacher, rafraichir, basculer, etat: () => etat };
})(window.JC);
