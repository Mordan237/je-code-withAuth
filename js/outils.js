/* Je Code — outils communs.
   Toutes les parties de l'application partagent l'espace de noms global JC.
   Les fichiers sont des scripts classiques (pas de modules) pour fonctionner
   aussi en ouvrant index.html directement depuis le disque (file://). */
window.JC = window.JC || {};
(function (JC) {
  'use strict';

  /* Petit bus d'événements : les modules s'abonnent sans se connaître. */
  const abonnes = {};
  JC.bus = {
    on(nom, fn) { (abonnes[nom] = abonnes[nom] || []).push(fn); return () => this.off(nom, fn); },
    off(nom, fn) { abonnes[nom] = (abonnes[nom] || []).filter(f => f !== fn); },
    emit(nom, data) { (abonnes[nom] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(nom, e); } }); }
  };

  JC.$ = (sel, racine) => (racine || document).querySelector(sel);
  JC.$$ = (sel, racine) => Array.from((racine || document).querySelectorAll(sel));
  JC.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  JC.attendre = ms => new Promise(r => setTimeout(r, ms));
  JC.uid = () => Math.random().toString(36).slice(2, 10);
  JC.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  JC.nb = (v, d = 0) => { v = Number(v); return Number.isFinite(v) ? v : d; };
  const FORMAT_NB = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 2, useGrouping: false });
  JC.fmt = n => FORMAT_NB.format(Math.round(JC.nb(n) * 100) / 100);
  /* Sans accents, minuscules : pour comparer des mots tapés par les élèves. */
  JC.norm = s => String(s || '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  JC.copie = o => JSON.parse(JSON.stringify(o));

  /* Réglages persistants (dans ce navigateur seulement). */
  const DEFAUTS = { caseCm: 20, voix: true, inverser: false, vitesseSim: 1, niveau: 'avance', seuil: 30, lecture: true, grand: false, sonAlertes: true, sonChat: true, calib: {}, visages: {}, verrou: { actif: false, nip: '', onglets: ['blocs', 'fleches', 'trace', 'texte', 'voix', 'telecommande'], niveau: true, robot: true } };
  let reglages = Object.assign({}, DEFAUTS);
  try { Object.assign(reglages, JSON.parse(localStorage.getItem('jecode.reglages') || '{}')); } catch (_) { }
  JC.reglages = {
    get: k => reglages[k],
    set(k, v) { reglages[k] = v; try { localStorage.setItem('jecode.reglages', JSON.stringify(reglages)); } catch (_) { } JC.bus.emit('reglages', { k, v }); },
    tout: () => Object.assign({}, reglages)
  };

  /* Couleurs disponibles pour les lumières et le sol. */
  JC.COULEURS = {
    rouge: [255, 0, 0], orange: [255, 110, 0], jaune: [255, 205, 0], vert: [0, 200, 60], bleu: [0, 80, 255],
    violet: [140, 0, 255], rose: [255, 60, 160], blanc: [255, 255, 255], eteint: [0, 0, 0]
  };
  JC.NOMS_COULEURS = { rouge: 'rouge', orange: 'orange', jaune: 'jaune', vert: 'vert', bleu: 'bleu', violet: 'violet', rose: 'rose', blanc: 'blanc', eteint: 'éteint' };
  JC.VITESSES = { lente: 10, moyenne: 20, rapide: 35 }; /* cm par seconde */

  /* Voix française de l'ordinateur (synthèse vocale du navigateur). */
  function voixFr() {
    try { const v = speechSynthesis.getVoices(); return v.find(x => /^fr[-_]CA/i.test(x.lang)) || v.find(x => /^fr/i.test(x.lang)); } catch (_) { return null; }
  }
  JC.parler = function (texte, fini) {
    if (!window.speechSynthesis || !JC.reglages.get('voix')) { fini && fini(); return; }
    try {
      const u = new SpeechSynthesisUtterance(String(texte).replace(/[()…]/g, ''));
      u.lang = 'fr-CA'; const v = voixFr(); if (v) u.voice = v;
      if (fini) u.onend = u.onerror = fini;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (_) { fini && fini(); }
  };
  /* Lecture à voix haute des consignes (réglage « lecture », indépendant de la voix du robot). */
  JC.lire = function (texte) {
    if (!window.speechSynthesis || !JC.reglages.get('lecture')) return;
    try { const u = new SpeechSynthesisUtterance(String(texte)); u.lang = 'fr-CA'; const v = voixFr(); if (v) u.voice = v; u.rate = .95; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (_) { }
  };
  JC.taireVoix = () => { try { speechSynthesis.cancel(); } catch (_) { } };
  try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => speechSynthesis.getVoices(); } catch (_) { }

  /* Sons : clé -> texte affiché et dit en français. Les connecteurs savent
     quel son réel jouer sur leur robot (voir robots/dash.js). */
  JC.SONS = {
    bonjour: 'Bonjour !', aurevoir: 'Au revoir !', ohnon: 'Oh non !', youpi: 'Youpi !', tada: 'Ta-da !', daccord: "D'accord !", hein: 'Hein ?',
    chat: 'Miaou !', chien: 'Ouaf ouaf !', lion: 'Grrraou !', elephant: 'Pouiiin !', cheval: 'Hiiii !', chevre: 'Bêêê !', dinosaure: 'Rôôôar !',
    sirene: 'Pin-pon !', klaxon: 'Tuuut !', train: 'Tchou tchou !', helicoptere: 'Tchop tchop !', bip: 'Bip !', laser: 'Piou piou !'
  };
  JC.PAROLES = new Set(['bonjour', 'aurevoir', 'ohnon', 'youpi', 'tada', 'daccord', 'hein']);
  JC.NOMS_SONS = {
    bonjour: 'bonjour', aurevoir: 'au revoir', ohnon: 'oh non', youpi: 'youpi', tada: 'ta-da', daccord: "d'accord", hein: 'hein',
    chat: 'chat', chien: 'chien', lion: 'lion', elephant: 'éléphant', cheval: 'cheval', chevre: 'chèvre', dinosaure: 'dinosaure',
    sirene: 'sirène', klaxon: 'klaxon', train: 'train', helicoptere: 'hélicoptère', bip: 'bip', laser: 'laser'
  };
  /* Œil de Dash et Dot : 12 lumières blanches en cercle (morseapi : la n° 0 est
     en haut, puis dans le sens des aiguilles d'une montre). Un motif = un nombre
     dont chaque bit allume une lumière. */
  JC.MOTIFS_OEIL = { tout: 'tout allumé', sourire: 'sourire', alterne: 'un sur deux', haut: 'regard vers le haut', croix: 'croix', point: 'petit point', eteint: 'éteint' };
  JC.YEUX = { tout: 8191, eteint: 0, sourire: 496, alterne: 1365, haut: 3079, croix: 585, point: 64 };
  const bits = l => l.reduce((m, i) => m | (1 << (((i % 12) + 12) % 12)), 0);
  const tour = Array.from({ length: 12 }, (_, i) => bits([i]));
  /* Animations du visage : une suite d'images de l'œil, chacune affichée « ms » millisecondes. */
  JC.VISAGES_BASE = {
    cligne: { nom: 'cligne de l\'œil', ms: 140, images: [8191, 0, 8191] },
    tourne: { nom: 'tourne en rond', ms: 90, images: [...tour, 8191] },
    content: { nom: 'content', ms: 260, images: [496, 8191, 496, 8191, 496] },
    surpris: { nom: 'surpris', ms: 160, images: [64, bits([5, 6, 7]), bits([4, 5, 6, 7, 8]), 8191] },
    endormi: { nom: 'endormi', ms: 380, images: [8191, 496, bits([5, 6, 7]), 64, 0] },
    cherche: { nom: 'cherche', ms: 220, images: [bits([0, 1, 2]), bits([2, 3, 4]), bits([0, 1, 2]), bits([10, 11, 0]), bits([8, 9, 10]), bits([10, 11, 0]), 3079] },
    coeur: { nom: 'bat comme un cœur', ms: 200, images: [8191, 0, 8191, 0, 0, 8191] },
    reveil: { nom: 'se réveille', ms: 200, images: [0, 64, bits([5, 6, 7]), 496, 8191] }
  };
  JC.bitsOeil = bits;
  /* Visages de la classe (créés dans l'atelier du visage, gardés sur cet ordinateur). */
  JC.visages = () => Object.assign({}, JC.VISAGES_BASE, JC.reglages.get('visages') || {});
  /* Compétences propres à certains robots (voir capacites.competences des profils). */
  JC.COMPETENCES = { teteAngle: 'tourner la tête d\'un angle précis', oeil: 'motifs et animations de l\'œil (visage)', queue: 'lumière de la queue', voix: 'mes enregistrements',
    lumiereArriere: 'lumière arrière', rouleVers: 'rouler vers une direction' };
  JC.ANIMATIONS = { toupie: 'la toupie', clignote: 'les lumières qui clignotent', fete: 'la fête', oui: 'oui de la tête', non: 'non de la tête' };
})(window.JC);
