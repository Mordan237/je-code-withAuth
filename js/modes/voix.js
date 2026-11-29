/* Je Code — mode 6 : programmation par la voix.
   L'élève dit sa séquence (« avance de 2 cases, puis tourne à droite »).
   La phrase est transformée en langage texte Je Code, puis analysée par le
   même analyseur que le mode Texte : le programme est donc identique,
   convertible en blocs et exécutable comme les autres.

   Vie privée : par défaut, la reconnaissance se fait SUR L'APPAREIL
   (Web Speech API, processLocally). Si le français n'est pas installé sur
   l'appareil, rien n'est envoyé ailleurs : l'élève peut écrire sa phrase.
   L'enseignant peut permettre la reconnaissance en ligne (service du
   navigateur, Google pour Chrome) dans les réglages. */
(function (JC) {
  'use strict';
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const LANGUES = ['fr-CA', 'fr-FR'];

  /* ---------- Phrase parlée → lignes du langage texte ---------- */
  const NB = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
    treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100 };
  const UNITES = /^(cases?|carres?|pas|fois|secondes?|degres?|tours?)$/;
  function nombres(s) {
    const t = s.split(' '), out = [];
    for (let i = 0; i < t.length; i++) {
      if (!(t[i] in NB)) { out.push(t[i]); continue; }
      if ((t[i] === 'un' || t[i] === 'une') && !(UNITES.test(t[i + 1] || '') || out[out.length - 1] === 'de')) { out.push(t[i]); continue; }
      let total = 0, j = i;
      for (; j < t.length; j++) {
        const w = t[j];
        if (w === 'et' && t[j + 1] in NB && j > i) continue;
        if (!(w in NB)) break;
        if (w === 'cent' || w === 'cents') total = (total || 1) * 100;
        else if (w === 'quatre' && /^vingts?$/.test(t[j + 1] || '')) { total += 80; j++; }
        else total += NB[w];
      }
      out.push(String(total)); i = j - 1;
    }
    return out.join(' ');
  }
  const COULEURS = { rouges: 'rouge', vertes: 'vert', verte: 'vert', verts: 'vert', bleue: 'bleu', bleues: 'bleu', bleus: 'bleu', violette: 'violet', violettes: 'violet', violets: 'violet',
    blanche: 'blanc', blanches: 'blanc', blancs: 'blanc', jaunes: 'jaune', roses: 'rose', oranges: 'orange', noire: 'noir' };
  const CRIS = { miaule: 'chat', aboie: 'chien', jappe: 'chien', rugis: 'lion', rugit: 'lion', klaxonne: 'klaxon', hennis: 'cheval' };
  const compact = x => JC.norm(x).replace(/\bde (?=[aeiouy])/g, 'd').replace(/[^a-z0-9]/g, '');
  function visage(reste) {
    const c = compact(reste); if (!c) return null;
    const v = JC.visages(); return Object.keys(v).find(k => compact(k) === c || compact(v[k].nom) === c) || null;
  }

  /* Une phrase (un morceau entre « puis », « et », virgules…) → 0, 1 ou plusieurs lignes. */
  function morceau(orig) {
    const brut = orig.trim(); if (!brut) return [];
    const dis = brut.match(/^(?:dis|dit|dire|parle|répète après moi)\s+(.+)$/i);
    if (dis) return ['DIS « ' + dis[1].replace(/["«»“”]/g, '').trim() + ' »'];
    let s = JC.norm(brut).replace(/[’`]/g, "'").replace(/\b([dlj]|qu)'/g, (m, a) => ({ d: 'de ', l: 'le ', j: 'je ', qu: 'que ' })[a]).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    /* Mots de politesse et d'introduction. */
    for (let k = 0; k < 4; k++) s = s.replace(/^(?:et|puis|ensuite|apres|alors|maintenant|de abord|dabord|ok|bon|hey|eh|dash|dot|robot|le robot|mon robot|je veux que tu|il faut que tu|tu dois|tu vas|tu peux|peux tu|est ce que tu peux|on va|il faut)(?: |$)/, '');
    s = s.replace(/ ?(?:s il te plait|s il vous plait|stp|svp|merci)\b/g, '').trim();
    if (!s) return [];
    s = nombres(s);
    let m;
    /* Fin d'une boucle. */
    if (/^(?:fin|fin de la boucle|fin de la repetition|fin du repete|fin de repete|ferme la boucle|arrete de repeter|c est tout|termine la boucle)$/.test(s)) return ['FIN'];
    /* « … 3 fois » à la fin : boucle autour de l'action. */
    if ((m = s.match(/^(?!repet|refai|recommenc)(.+?) (\d+) fois$/))) return ['RÉPÈTE ' + m[2] + ' FOIS', ...morceau(m[1]), 'FIN'];
    /* Verbes : formes et synonymes. */
    s = s.replace(/^(?:va|vas|aller|allez|roule|roules)(?: tout droit| en avant| devant| vers le avant)?(?= |$)/, 'avance')
      .replace(/^(?:va|vas) en arriere/, 'recule').replace(/^avan\w*/, 'avance').replace(/^recul\w*/, 'recule')
      .replace(/^(?:tourn|vir)\w*/, 'tourne').replace(/^(?:attend|patient)\w*|^pause/, 'attends').replace(/^(?:allum\w*|mets?|met)(?= )/, 'allume')
      .replace(/^etein\w*|^eteind\w*/, 'eteins').replace(/^(?:repet|refai|recommenc)\w*/, 'repete');
    s = s.replace(/ tout droit/, '').replace(/\b(?:vite|rapide)$/, 'rapidement').replace(/\b(?:doucement|lent)$/, 'lentement');
    /* Avancer / reculer. */
    if ((m = s.match(/^(avance|recule)(?: (?:de )?(\d+)(?: (?:cases?|carres?|pas))?)?(?: (lentement|rapidement))?$/))) return [(m[1] === 'avance' ? 'AVANCE' : 'RECULE') + (m[2] ? ' DE ' + m[2] + ' CASE' + (m[2] > 1 ? 'S' : '') : '') + (m[3] ? ' ' + m[3].toUpperCase() : '')];
    if ((m = s.match(/^(avance|recule) pendant (\d+) secondes?$/))) return [m[1].toUpperCase() + ' PENDANT ' + m[2] + ' SECONDE' + (m[2] > 1 ? 'S' : '')];
    /* Tourner. */
    if (/^(?:fais |fait )?(?:un )?demi tour$/.test(s)) return ['DEMI-TOUR'];
    if (/^(?:fais |fait )?(?:un )?tour complet$|^tourne sur toi meme$/.test(s)) return ['TOURNE À DROITE DE 360 DEGRÉS'];
    if ((m = s.match(/^tourne (?:de (\d+) degres )?(?:a |vers la |sur la )?(droite|gauche)(?: de (\d+)(?: degres?)?)?$/))) return ['TOURNE À ' + m[2].toUpperCase() + ((m[1] || m[3]) ? ' DE ' + (m[1] || m[3]) + ' DEGRÉS' : '')];
    /* Tête. */
    if ((m = s.match(/^(?:regarde|tourne la tete|tourne ta tete|tete)(?: a| au| en| vers le| vers la)? (gauche|droite|haut|bas|centre|milieu|devant)$/))) return ['TÊTE À ' + ({ milieu: 'centre', devant: 'centre' }[m[1]] || m[1]).toUpperCase()];
    if (/^(?:leve|monte) (?:la|ta) tete$/.test(s)) return ['TÊTE EN HAUT'];
    if (/^(?:baisse|descends) (?:la|ta) tete$/.test(s)) return ['TÊTE EN BAS'];
    /* Attendre. */
    if (/^attends(?: un peu| un moment)?$/.test(s)) return ['ATTENDS 1 SECONDE'];
    if ((m = s.match(/^attends (?:pendant )?(\d+) (?:secondes?)?$|^attends (?:pendant )?(\d+)$/))) { const n = m[1] || m[2]; return ['ATTENDS ' + n + ' SECONDE' + (n > 1 ? 'S' : '')]; }
    /* Lumières. */
    if ((m = s.match(/^allume (?:(tout|toutes les lumieres|les lumieres|tes lumieres|les oreilles|tes oreilles|ses oreilles|le cou|ton cou|le avant|la tete|ta tete|le dessus(?: de (?:la|ta) tete)?) )?(?:en )?(\w+)$/))) {
      const p = m[1] ? (/oreilles/.test(m[1]) ? ' LES OREILLES' : /cou|avant/.test(m[1]) ? ' LE COU' : /tete|dessus/.test(m[1]) ? ' LA TÊTE' : ' TOUT') : '';
      return ['ALLUME' + p + ' EN ' + (COULEURS[m[2]] || m[2]).toUpperCase()];
    }
    if ((m = s.match(/^allume (?:les|tes) lumieres (\w+)$/))) return ['ALLUME TOUT EN ' + (COULEURS[m[1]] || m[1]).toUpperCase()];
    if ((m = s.match(/^eteins(?: (tout|toutes les lumieres|les lumieres|tes lumieres|les oreilles|tes oreilles|le cou|la tete|ta tete))?$/))) return ['ÉTEINS' + (m[1] ? (/oreilles/.test(m[1]) ? ' LES OREILLES' : /cou/.test(m[1]) ? ' LE COU' : /tete/.test(m[1]) ? ' LA TÊTE' : ' TOUT') : '')];
    /* Sons. */
    if ((m = s.match(/^(?:joue |fais |fait )?(?:le |un )?(?:son|bruit|cri) (?:du |de la |de le |de |d )?(.+)$/))) return ['SON ' + m[1].toUpperCase()];
    if (CRIS[s]) return ['SON ' + CRIS[s].toUpperCase()];
    /* Visage (œil). */
    if (/^(?:cligne|clignes)(?: des yeux| de le oeil| les yeux)?$|^(?:fais |fait )?un clin de oeil$/.test(s)) return ['VISAGE CLIGNE'];
    if ((m = s.match(/^(?:fais |fait |montre |mets )?(?:le |la |un |une |ton )?(?:visage|tete|face|air) (.+)$/)) && visage(m[1])) return ['VISAGE ' + visage(m[1]).toUpperCase()];
    if ((m = s.match(/^(?:sois|fais le|fais la|fais|fait|deviens) (.+)$/)) && visage(m[1])) return ['VISAGE ' + visage(m[1]).toUpperCase()];
    /* Boucle : « répète 3 fois » (+ éventuellement l'action dans la même phrase). */
    if ((m = s.match(/^repete (\d+) fois(?: (.+))?$/))) return ['RÉPÈTE ' + m[1] + ' FOIS', ...(m[2] ? morceau(m[2]) : [])];
    if (/^arrete(?: toi)?$|^stop$/.test(s)) return ['ARRÊTE'];
    /* Inconnu : on garde la phrase, l'analyseur dira ce qui ne va pas. */
    return [s];
  }
  const mot = w => '(?<![a-zà-ÿœ])' + w + '(?![a-zà-ÿœ])';
  const SEPARATEURS = new RegExp('\\s*(?:[,.;!?\\n]|' + ['et puis', 'et après', 'et ensuite', 'après ça', 'après', 'ensuite', 'puis', 'et'].map(mot).join('|') + ')\\s*', 'i');
  function phraseVersLignes(phrase) {
    return String(phrase || '').split(SEPARATEURS).filter(x => x && x.trim()).flatMap(x => morceau(x).map(l => ({ l, dit: x.trim() })));
  }

  /* ---------- État du mode ---------- */
  let el, phrases = [], ecoute = false, rec = null, reco = { mode: 'verif' }, finale = '';
  const lignes = () => phrases.flatMap(p => p.lignes);
  const ouvertes = ls => ls.reduce((n, x) => n + (/^RÉPÈTE/.test(x.l) ? 1 : x.l === 'FIN' ? -1 : 0), 0);
  function texteComplet(ls) { const t = ls.map(x => x.l); for (let k = ouvertes(ls); k > 0; k--) t.push('FIN'); return t.join('\n'); }
  function analyser(ls) { return JC.Langage.analyser(texteComplet(ls)); }

  /* Description d'une liste d'instructions, à lire ou à afficher. */
  function decrireListe(liste, enFrancais) {
    return liste.map(i => {
      if (i.op === 'repeter') { const d = 'Répète ' + (i.n === null ? 'toujours' : JC.fmt(i.n) + ' fois') + ' : ' + decrireListe(i.corps, true).join(', puis ') + (enFrancais ? ' (fin de la boucle)' : ''); return d; }
      try { return JC.IR.decrire(i, i); } catch (_) { return i.op; }
    });
  }
  function rendreArbre(liste) {
    return liste.map(i => i.op === 'repeter'
      ? '<li data-src="' + i.src + '"><b>Répète ' + (i.n === null ? 'toujours' : JC.esc(JC.fmt(i.n)) + ' fois') + '</b><ol>' + rendreArbre(i.corps) + '</ol></li>'
      : '<li data-src="' + i.src + '">' + JC.esc((() => { try { return JC.IR.decrire(i, i); } catch (_) { return i.op; } })()) + '</li>').join('');
  }
  function rendre() {
    if (!el) return;
    const ls = lignes(), r = analyser(ls);
    el.querySelector('.vx-liste').innerHTML = ls.length && r.prog ? rendreArbre(r.prog.principal) : '';
    el.querySelector('.vx-vide').hidden = !!ls.length;
    const errs = (r.erreurs || []).map(e => { const x = ls[e.ligne - 1]; return '<li>Je n\'ai pas compris : « ' + JC.esc(x ? x.dit : '') + ' ». <span class="petit">' + JC.esc(e.message.replace(/^Ligne \d+ : /, '')) + '</span></li>'; });
    if (ouvertes(ls) > 0) errs.push('<li class="info">La boucle RÉPÈTE est encore ouverte : dis « fin de la boucle » pour la fermer. Sinon, elle se fermera à la fin du programme.</li>');
    el.querySelector('.vx-erreurs').innerHTML = errs.join('');
    el.querySelector('.vx-texte').textContent = texteComplet(ls) || '(vide)';
    el.querySelectorAll('[data-a=annuler],[data-a=effacer],[data-a=repeter]').forEach(b => { b.disabled = !ls.length; });
  }
  function modifie() { rendre(); JC.bus.emit('modifie', 'voix'); }

  /* Le robot « répète » : la voix française de l'ordinateur lit ce qui a été compris. */
  function repeter(ls, ensuite) {
    const r = analyser(ls);
    let t;
    if (r.erreurs && r.erreurs.length) { const x = ls[r.erreurs[0].ligne - 1]; t = 'Je n\'ai pas compris : ' + (x ? x.dit : '') + '.'; ensuite = null; }
    else t = 'J\'ai compris : ' + decrireListe(r.prog.principal, true).join(', puis ').replace(/°/g, ' degrés').replace(/ s\b/g, ' secondes') + '.';
    const robot = JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null, peutLum = robot && JC.app.profil().capacites.lumieres.includes('oreilles');
    if (peutLum) robot.lumiere('oreilles', JC.COULEURS.blanc);
    JC.Sim.dire && JC.Sim.dire(t.length > 60 ? t.slice(0, 57) + '…' : t);
    const fin = () => { if (peutLum) robot.lumiere('oreilles', JC.Sim.lumieres.oreilles || [0, 80, 255]); ensuite && ensuite(); };
    if (JC.reglages.get('voix')) JC.parler(t, fin); else fin();
  }
  function ajouterPhrase(dit) {
    dit = String(dit || '').trim(); if (!dit) return;
    const ls = phraseVersLignes(dit); if (!ls.length) return;
    phrases.push({ dit, lignes: ls }); modifie();
    const err = analyser(ls).erreurs || []; if (err.length) noter(err.map(e => (ls[e.ligne - 1] || {}).dit).filter(Boolean), dit);
    const auto = JC.reglages.get('vxAuto');
    if (JC.reglages.get('vxRepete') !== false) repeter(ls, auto ? executer : null); else if (auto) executer();
  }
  function executer() { const b = document.getElementById('btnExec'); if (b && !b.disabled && JC.Moteur.etat === 'arret' && !(analyser(lignes()).erreurs || []).length) b.click(); }

  /* ---------- Phrases non comprises (pour enrichir le vocabulaire) ----------
     Gardées seulement dans ce navigateur ; l'enseignant peut les consulter,
     les copier ou les effacer dans les réglages. */
  const CLE_JOURNAL = 'jecode.voixIncomprises';
  const journal = () => { try { return JSON.parse(localStorage.getItem(CLE_JOURNAL)) || []; } catch (_) { return []; } };
  function noter(morceaux, phrase) {
    const j = journal(); morceaux.forEach(m => j.push({ morceau: m, phrase, date: new Date().toISOString().slice(0, 10) }));
    try { localStorage.setItem(CLE_JOURNAL, JSON.stringify(j.slice(-300))); } catch (_) { }
  }
  function ouvrirJournal() {
    let d = document.getElementById('dlgPhrases');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'dlgPhrases'; d.className = 'dlg large';
      d.innerHTML = '<form method="dialog"><h2>Phrases non comprises</h2><p class="petit">Ce que les élèves ont dit (ou écrit) dans le mode Voix et que Je Code n\'a pas compris, sur cet ordinateur seulement. Envoyez cette liste au développeur pour ajouter ces façons de dire.</p>' +
        '<ol class="vx-journal"></ol><div class="dlg-pied"><button type="button" data-j="copier">Copier la liste</button><button type="button" data-j="effacer" class="danger">Effacer</button><button value="ok" class="go">Fermer</button></div></form>';
      document.body.appendChild(d);
      d.addEventListener('click', async e => {
        const b = e.target.closest('[data-j]'); if (!b) return;
        if (b.dataset.j === 'copier') { const t = journal().map(x => x.date + ' — « ' + x.morceau + ' »  (phrase : ' + x.phrase + ')').join('\n'); try { await navigator.clipboard.writeText(t || '(vide)'); JC.app.toast('Liste copiée.'); } catch (_) { JC.app.toast('Copie impossible : sélectionnez la liste à la main.'); } }
        if (b.dataset.j === 'effacer') { try { localStorage.removeItem(CLE_JOURNAL); } catch (_) { } remplir(); }
      });
    }
    const remplir = () => { const j = journal(); d.querySelector('.vx-journal').innerHTML = j.length ? j.slice().reverse().map(x => '<li><b>« ' + JC.esc(x.morceau) + ' »</b> <span class="petit">' + JC.esc(x.date) + ' — phrase : ' + JC.esc(x.phrase) + '</span></li>').join('') : '<li class="petit">Aucune phrase pour l\'instant.</li>'; };
    remplir(); d.showModal();
  }
  const bJ = document.getElementById('rgPhrases'); if (bJ) bJ.onclick = ouvrirJournal;

  /* ---------- Reconnaissance vocale ---------- */
  const enLignePermis = () => !!JC.reglages.get('voixEnLigne');
  async function dispoLocale(lang) {
    try {
      if (typeof SR.available === 'function') return await SR.available({ langs: [lang], processLocally: true });
      if (typeof SR.availableOnDevice === 'function') return await SR.availableOnDevice(lang);
    } catch (_) { }
    return 'inconnu';
  }
  async function verifier() {
    if (!SR) return { mode: 'absent' };
    const localPossible = 'processLocally' in SR.prototype;
    let telech = null;
    if (localPossible) for (const lang of LANGUES) {
      const d = await dispoLocale(lang);
      if (d === 'available') return { mode: 'local', lang };
      if ((d === 'downloadable' || d === 'downloading') && !telech) telech = { mode: 'telecharger', lang, encours: d === 'downloading' };
    }
    if (telech && !enLignePermis()) return telech;
    if (enLignePermis()) return { mode: 'enligne', lang: 'fr-CA', telech };
    return telech || { mode: 'indisponible' };
  }
  async function majReco() {
    reco = await verifier();
    if (!el) return;
    const z = el.querySelector('.vx-etat'), b = el.querySelector('.vx-bouton'), dl = el.querySelector('[data-a=installer]');
    const T = {
      local: 'La voix est comprise sur cet appareil : rien n\'est envoyé sur Internet.',
      enligne: 'Attention : la voix est envoyée au service en ligne du navigateur (Google pour Chrome) pour être comprise. Permis par l\'enseignant dans les réglages.',
      telecharger: reco.encours ? 'Le français est en cours de téléchargement sur cet appareil… Réessaie dans un moment.' : 'Le français doit être téléchargé une fois sur cet appareil. Ensuite, la voix restera sur l\'appareil.',
      indisponible: 'La reconnaissance du français sur cet appareil n\'est pas disponible dans ce navigateur. Écris ta phrase ci-dessous. (L\'enseignant peut permettre la reconnaissance en ligne dans les réglages.)',
      absent: 'Ce navigateur ne sait pas reconnaître la voix. Utilise Google Chrome, ou écris ta phrase ci-dessous.'
    };
    z.textContent = T[reco.mode] || '';
    z.className = 'vx-etat ' + (reco.mode === 'local' ? 'ok' : reco.mode === 'enligne' ? 'avertir' : '');
    b.disabled = !(reco.mode === 'local' || reco.mode === 'enligne');
    dl.hidden = reco.mode !== 'telecharger' || reco.encours;
  }
  async function installer() {
    const d = el.querySelector('[data-a=installer]'); d.disabled = true; el.querySelector('.vx-etat').textContent = 'Téléchargement du français sur cet appareil…';
    try {
      const ok = typeof SR.install === 'function' ? await SR.install({ langs: [reco.lang], processLocally: true }) : await SR.installOnDevice(reco.lang);
      if (ok === false) throw new Error('refus');
    } catch (_) { el.querySelector('.vx-etat').textContent = 'Le téléchargement n\'a pas fonctionné. Vérifie la connexion Internet et réessaie.'; d.disabled = false; return; }
    d.disabled = false; majReco();
  }
  const ERREURS = {
    'not-allowed': 'Le micro est bloqué. Clique sur l\'icône à gauche de l\'adresse et autorise le micro.',
    'service-not-allowed': 'La reconnaissance vocale est bloquée sur cet appareil.',
    'no-speech': 'Je n\'ai rien entendu. Approche-toi du micro et réessaie.',
    'audio-capture': 'Aucun micro trouvé sur cet appareil.',
    network: 'Le service en ligne n\'est pas joignable. Vérifie la connexion Internet.',
    'language-not-supported': 'Le français n\'est pas disponible pour la reconnaissance sur cet appareil.'
  };
  function entendu(t, final) { const z = el.querySelector('.vx-entendu'); z.textContent = t ? (final ? '« ' + t + ' »' : t + '…') : ''; z.classList.toggle('provisoire', !final); }
  function etatBouton() {
    const b = el.querySelector('.vx-bouton'); b.setAttribute('aria-pressed', ecoute); b.classList.toggle('ecoute', ecoute);
    b.querySelector('span').textContent = ecoute ? 'J\'écoute… (appuie pour arrêter)' : 'Appuie et parle';
  }
  function ecouter() {
    if (ecoute) { try { rec.stop(); } catch (_) { } return; }
    if (!(reco.mode === 'local' || reco.mode === 'enligne')) return;
    rec = new SR(); rec.lang = reco.lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    if (reco.mode === 'local') rec.processLocally = true;
    finale = '';
    rec.onresult = e => {
      let prov = ''; finale = '';
      for (let k = 0; k < e.results.length; k++) { const x = e.results[k][0].transcript; if (e.results[k].isFinal) finale += x; else prov += x; }
      entendu((finale + ' ' + prov).trim(), !prov);
    };
    rec.onerror = e => { if (e.error !== 'aborted') { const t = ERREURS[e.error] || 'La reconnaissance vocale a eu un problème (' + e.error + ').'; el.querySelector('.vx-entendu').textContent = t; JC.app.toast && JC.app.toast(t); } };
    rec.onend = () => { ecoute = false; etatBouton(); if (finale.trim()) { entendu(finale.trim(), true); ajouterPhrase(finale); } };
    try { rec.start(); ecoute = true; entendu('', false); } catch (_) { ecoute = false; }
    etatBouton();
  }

  const EXEMPLES = ['Avance de 2 cases', 'Tourne à droite', 'Recule lentement', 'Fais un demi-tour', 'Répète 4 fois avance d\'une case puis tourne à gauche, fin de la boucle',
    'Allume les oreilles en vert', 'Éteins tout', 'Dis bonjour les amis', 'Joue le son du chat', 'Regarde à gauche', 'Fais le visage surpris', 'Attends 2 secondes'];
  const MICRO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M8.5 21h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  JC.ModeVoix = {
    id: 'voix', nom: 'Voix', phraseVersLignes,
    monter(conteneur) {
      el = conteneur;
      conteneur.innerHTML = `
        <div class="vx">
          <section class="vx-micro" aria-label="Parler au robot">
            <button type="button" class="vx-bouton" aria-pressed="false" disabled>${MICRO}<span>Appuie et parle</span></button>
            <p class="vx-entendu" aria-live="polite"></p>
            <p class="vx-etat" role="status">Vérification du micro et du français…</p>
            <button type="button" data-a="installer" hidden>Télécharger le français sur cet appareil</button>
            <form class="vx-ecrire"><label for="vxEcrit">Ou écris ta phrase</label><div class="dlg-barre"><input id="vxEcrit" autocomplete="off" placeholder="ex. : avance de 3 cases puis tourne à droite"><button>Ajouter</button></div></form>
            <div class="vx-options">
              <label class="coche"><input type="checkbox" data-opt="vxRepete"> Le robot répète ce qu'il a compris</label>
              <label class="coche"><input type="checkbox" data-opt="vxAuto"> Exécuter tout de suite après</label>
            </div>
            <details class="vx-aide"><summary>Ce que tu peux dire</summary><ul>${EXEMPLES.map(x => '<li><button type="button" class="lien" data-ex="' + JC.esc(x) + '">« ' + JC.esc(x) + ' »</button></li>').join('')}</ul>
              <p class="petit">Sépare tes actions avec « puis », « et », « ensuite » ou une petite pause. Pour une boucle, dis « répète 3 fois », tes actions, puis « fin de la boucle ».</p></details>
          </section>
          <section class="vx-prog" aria-label="Mon programme">
            <div class="vx-entete"><h3>Mon programme</h3>
              <button type="button" data-a="repeter">Le robot répète tout</button><button type="button" data-a="annuler">Annuler la dernière phrase</button><button type="button" data-a="effacer" class="danger">Tout effacer</button></div>
            <p class="vx-vide petit">Ton programme est vide. Appuie sur le micro et dis ta séquence au robot.</p>
            <ol class="vx-liste"></ol>
            <ul class="vx-erreurs" aria-live="polite"></ul>
            <details><summary>Voir en langage texte</summary><pre class="vx-texte"></pre></details>
          </section>
        </div>`;
      conteneur.querySelector('.vx-bouton').addEventListener('click', ecouter);
      conteneur.querySelector('.vx-ecrire').addEventListener('submit', e => { e.preventDefault(); const i = conteneur.querySelector('#vxEcrit'); ajouterPhrase(i.value); i.value = ''; });
      conteneur.querySelectorAll('[data-opt]').forEach(c => { const k = c.dataset.opt; c.checked = k === 'vxRepete' ? JC.reglages.get(k) !== false : !!JC.reglages.get(k); c.onchange = () => JC.reglages.set(k, c.checked); });
      conteneur.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.ex) ajouterPhrase(b.dataset.ex);
        const a = b.dataset.a;
        if (a === 'installer') installer();
        if (a === 'repeter') repeter(lignes());
        if (a === 'annuler') { phrases.pop(); modifie(); }
        if (a === 'effacer') JC.app.confirmer('Effacer tout le programme dicté ?', () => { phrases = []; modifie(); });
      });
      JC.bus.on('reglages', ({ k }) => { if (k === 'voixEnLigne') majReco(); });
      rendre(); majReco();
    },
    etat: () => ({ phrases }),
    charger(e) { phrases = e && Array.isArray(e.phrases) ? e.phrases : []; rendre(); },
    versIR() {
      const ls = lignes(); if (!ls.length) return { prog: null, erreur: 'Ton programme est vide : appuie sur le micro et dis ta séquence.' };
      const r = analyser(ls);
      if (r.erreurs && r.erreurs.length) { const x = ls[r.erreurs[0].ligne - 1]; return { prog: null, erreur: 'Je n\'ai pas compris : « ' + (x ? x.dit : '') + ' ». Annule cette phrase et redis-la autrement.' }; }
      return { prog: r.prog };
    },
    depuisIR(prog) {
      const t = JC.IR.versTexte(prog).split('\n').filter(x => x.trim());
      phrases = [{ dit: 'Programme converti', lignes: t.map(l => ({ l: l.trim(), dit: l.trim() })) }]; modifie();
      return prog.evenements.length || Object.keys(prog.procedures).length ? ['Les événements et les blocs nommés ne se disent pas à la voix : vérifie le programme.'] : [];
    },
    surligner(src) { if (!el) return; el.querySelectorAll('.vx-liste li').forEach(li => li.classList.toggle('actif', +li.dataset.src === src)); },
    quitter() { if (ecoute) try { rec.abort(); } catch (_) { } }
  };
})(window.JC);
