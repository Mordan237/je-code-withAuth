/* Je Code — langage texte simplifié en français.
   Exemple :
     RÉPÈTE 4 FOIS
       AVANCE DE 2 CASES
       TOURNE À DROITE
     FIN
     SI OBSTACLE DEVANT ALORS TOURNE À GAUCHE
   Les accents et les majuscules sont facultatifs. Un # commence un commentaire. */
(function (JC) {
  'use strict';
  const L = JC.Langage = {};

  const COUL = { rouge: 'rouge', orange: 'orange', jaune: 'jaune', vert: 'vert', verte: 'vert', bleu: 'bleu', bleue: 'bleu', violet: 'violet', violette: 'violet', rose: 'rose', blanc: 'blanc', blanche: 'blanc', eteint: 'eteint', noir: 'eteint' };
  const SONS = {}; Object.entries(JC.NOMS_SONS).forEach(([k, v]) => { SONS[JC.norm(v).replace(/[^a-z]/g, '')] = k; });
  const MOTS = ['ŒIL', 'QUEUE', 'MA', 'LUMIÈRE', 'ROULE', 'AVANCE', 'RECULE', 'TOURNE', 'DEMI-TOUR', 'ATTENDS', 'RÉPÈTE', 'SI', 'SINON', 'FIN', 'TANT', 'ALLUME', 'ÉTEINS', 'SON', 'DIS', 'TÊTE', 'ANIMATION', 'ARRÊTE', 'MÉMORISE', 'AJOUTE', 'ENLÈVE', 'FAIS', 'BLOC', 'QUAND', 'DÉPART'];

  function distance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function proche(mot) {
    const n = JC.norm(mot); let best = null, bd = 3;
    MOTS.forEach(m => { const d = distance(n, JC.norm(m)); if (d < bd) { bd = d; best = m; } });
    return best;
  }

  class ErreurTexte extends Error { constructor(msg) { super(msg); } }
  const err = m => { throw new ErreurTexte(m); };

  /* ----- Expressions ----- */
  function lexer(s) {
    const t = []; const re = /\s*(\d+(?:[.,]\d+)?|[a-z_][a-z0-9_]*|[-+*/()<>=])/gy; let m;
    re.lastIndex = 0;
    while (re.lastIndex < s.length) {
      const avant = re.lastIndex; m = re.exec(s);
      if (!m) { if (s.slice(avant).trim() === '') break; err('je ne comprends pas « ' + s.slice(avant).trim() + ' ».'); }
      t.push(m[1]);
    }
    return t;
  }
  function parseExpr(s) {
    const t = lexer(s); let p = 0;
    if (!t.length) err('il manque un nombre.');
    const voir = () => t[p], prendre = () => t[p++];
    function prim() {
      const x = prendre();
      if (x === undefined) err('il manque un nombre.');
      if (x === '(') { const e = somme(); if (prendre() !== ')') err('il manque une parenthèse fermante.'); return e; }
      if (x === '-') return { op: '-', a: 0, b: prim() };
      if (/^\d/.test(x)) return Number(x.replace(',', '.'));
      if (x === 'distance') return { capteur: 'distance' };
      if (x === 'volume') return { capteur: 'volume' };
      if (x === 'proximite') { const c = prendre(); if (!['gauche', 'droite', 'arriere'].includes(c)) err('écris PROXIMITÉ GAUCHE, DROITE ou ARRIÈRE.'); return { capteur: 'proximite', cote: c }; }
      if (x === 'hasard') { const a = somme(); if (prendre() !== 'a') err('écris HASARD 1 À 6.'); const b = somme(); return { hasard: [a, b] }; }
      if (/^[a-z_]/.test(x)) return { v: x };
      err('« ' + x + ' » n\'est pas un nombre.');
    }
    function produit() { let a = prim(); while (voir() === '*' || voir() === '/') { const op = prendre(); a = { op, a, b: prim() }; } return a; }
    function somme() { let a = produit(); while (voir() === '+' || voir() === '-') { const op = prendre(); a = { op, a, b: produit() }; } return a; }
    const e = somme();
    if (p < t.length) err('je ne comprends pas « ' + t.slice(p).join(' ') + ' ».');
    return e;
  }

  /* ----- Conditions ----- */
  function parseCond(s) {
    s = s.trim();
    if (!s) err('il manque une condition (par exemple OBSTACLE DEVANT).');
    let i = s.lastIndexOf(' ou ');
    if (i > 0) return { ou: [parseCond(s.slice(0, i)), parseCond(s.slice(i + 4))] };
    i = s.lastIndexOf(' et ');
    if (i > 0) return { et: [parseCond(s.slice(0, i)), parseCond(s.slice(i + 4))] };
    if (s.startsWith('pas ')) return { non: parseCond(s.slice(4)) };
    if (s.startsWith('non ')) return { non: parseCond(s.slice(4)) };
    let m;
    if ((m = s.match(/^(?:il y a un )?obstacle(?: (devant|derriere))?$/))) return { capteur: 'obstacle', ou: m[1] === 'derriere' ? 'derriere' : 'devant' };
    if (/^(?:un )?objet(?: ici| devant)?$/.test(s)) return { capteur: 'objet' };
    if (/^(?:un )?choc$/.test(s)) return { capteur: 'choc' };
    if (/^(?:le robot est )?souleve$/.test(s)) return { capteur: 'souleve' };
    if (/^(?:un )?bruit$/.test(s)) return { capteur: 'bruit' };
    if ((m = s.match(/^(?:sol |couleur |sol couleur |couleur du sol )(\w+)$/))) { if (!COUL[m[1]]) err('je ne connais pas la couleur « ' + m[1] + ' ».'); return { capteur: 'couleur', c: COUL[m[1]] }; }
    if ((m = s.match(/^bouton(?: (\d|principal))?(?: appuye)?$/))) return { capteur: 'bouton', n: !m[1] || m[1] === 'principal' ? 0 : +m[1] };
    if (s === 'vrai') return true; if (s === 'faux') return false;
    if ((m = s.match(/^(.+?)\s*(<|>|=)\s*(.+)$/))) return { cmp: m[2], a: parseExpr(m[1]), b: parseExpr(m[3]) };
    err('je ne connais pas la condition « ' + s.toUpperCase() + ' ». Essaie OBSTACLE DEVANT, OBJET, CHOC, COULEUR ROUGE ou BOUTON 1.');
  }

  /* ----- Une instruction simple (sans bloc) ----- */
  function parseSimple(n, brut, src) {
    let m;
    if ((m = n.match(/^(avance|recule)(?: (?:de )?(.+?))?(?: (lentement|rapidement))?$/))) {
      const sens = m[1] === 'recule' ? -1 : 1; let reste = (m[2] || '').trim(); let unite = 'case';
      const vit = m[3] === 'lentement' ? 'lente' : m[3] === 'rapidement' ? 'rapide' : undefined;
      let mm;
      if ((mm = reste.match(/^pendant (.+?) ?(?:secondes?|s)$/))) { unite = 's'; reste = mm[1]; }
      else reste = reste.replace(/ ?(?:cases?|carres?)$/, '');
      const o = { op: 'avancer', sens, unite, n: reste ? parseExpr(reste) : 1, src };
      if (vit) o.vitesse = vit; return o;
    }
    if (/^(?:fais (?:un )?)?demi[- ]?tour$/.test(n)) return { op: 'tourner', deg: 180, src };
    if ((m = n.match(/^tourne (?:a |vers la )?(droite|gauche)(?: (?:de )?(.+?) ?(?:degres?|°)?)?$/))) {
      const s = m[1] === 'gauche' ? -1 : 1;
      if (!m[2]) return { op: 'tourner', deg: 90 * s, src };
      const e = parseExpr(m[2]);
      return { op: 'tourner', deg: typeof e === 'number' ? e * s : (s < 0 ? { op: '*', a: e, b: -1 } : e), src };
    }
    if ((m = n.match(/^attends? jusqu ?'?a (.+)$/))) return { op: 'attendreQue', cond: parseCond(m[1]), src };
    if ((m = n.match(/^attends?(?: (.+?))?(?: ?(?:secondes?|s))?$/))) return { op: 'attendre', s: m[1] ? parseExpr(m[1]) : 1, src };
    if ((m = n.match(/^allume(?: (tout|toutes les lumieres|les lumieres|le cou|les oreilles|la tete))? en (\w+)$/))) {
      if (!COUL[m[2]]) err('je ne connais pas la couleur « ' + m[2] + ' ».');
      return { op: 'lumiere', partie: partie(m[1]), couleur: COUL[m[2]], src };
    }
    if ((m = n.match(/^eteins?(?: (tout|toutes les lumieres|les lumieres|le cou|les oreilles|la tete))?$/))) return { op: 'lumiere', partie: partie(m[1]), couleur: 'eteint', src };
    if ((m = n.match(/^(?:joue (?:le )?)?son (.+)$/))) {
      const k = SONS[m[1].replace(/[^a-z]/g, '')]; if (!k) err('je ne connais pas le son « ' + m[1] + ' ». Sons : ' + Object.values(JC.NOMS_SONS).join(', ') + '.');
      return { op: 'son', cle: k, src };
    }
    if ((m = brut.match(/^\s*dis\s+(.+)$/i))) {
      let t = m[1].trim(); const q = t.match(/^["«“](.*)["»”]$/);
      return { op: 'dire', texte: q ? q[1].trim() : t, src };
    }
    if ((m = n.match(/^(?:tourne la )?tete (?:a |au |en |vers le |vers la )?(gauche|droite|centre|haut|bas)$/))) return { op: 'tete', pos: m[1], src };
    if ((m = n.match(/^(?:tourne la )?tete a (.+?) ?(?:degres?|°)$/))) return { op: 'teteAngle', deg: parseExpr(m[1]), src };
    if ((m = n.match(/^oeil (tout|tout allume|sourire|alterne|un sur deux|haut|croix|point|petit point|eteint)$/))) return { op: 'oeil', motif: { 'tout allume': 'tout', 'un sur deux': 'alterne', 'petit point': 'point' }[m[1]] || m[1], src };
    if ((m = n.match(/^visage (.+)$/))) {
      const x = m[1].trim(), v = JC.visages(), k = Object.keys(v).find(c => JC.norm(c) === x.replace(/ /g, '_') || JC.norm(v[c].nom) === x);
      if (k) return { op: 'visage', nom: k, src };
      if (/^[a-z0-9_]+$/.test(x)) return { op: 'visage', nom: x, src };
      err('je ne connais pas le visage « ' + x + ' ». Visages : ' + Object.keys(v).join(', ') + '.');
    }
    if ((m = n.match(/^queue (allumee|eteinte)$/))) return { op: 'queue', on: m[1] === 'allumee', src };
    if ((m = n.match(/^(?:ma voix|mon enregistrement) (\d+)$/))) { const k = +m[1]; if (k < 1 || k > 10) err('les enregistrements vont de 1 à 10.'); return { op: 'voix', n: k, src }; }
    if ((m = n.match(/^lumiere arriere (.+?) ?%?$/))) return { op: 'lumiereArriere', v: parseExpr(m[1]), src };
    if ((m = n.match(/^roule vers (.+?) ?(?:degres?|°) pendant (.+?) ?(?:secondes?|s)(?: (lentement|rapidement))?$/))) {
      const o = { op: 'rouleVers', cap: parseExpr(m[1]), s: parseExpr(m[2]), src }; if (m[3]) o.vitesse = m[3] === 'lentement' ? 'lente' : 'rapide'; return o;
    }
    if ((m = n.match(/^animation (\w+)$/))) { if (!JC.ANIMATIONS[m[1]]) err('animations possibles : ' + Object.keys(JC.ANIMATIONS).join(', ').toUpperCase() + '.'); return { op: 'animation', nom: m[1], src }; }
    if (/^(?:arrete|arreter|stop)(?: les roues)?$/.test(n)) return { op: 'stop', src };
    if (/^fin du programme$/.test(n)) return { op: 'fin', src };
    if ((m = n.match(/^memorise ([a-z_][a-z0-9_]*) ?= ?(.+)$/))) return { op: 'variable', nom: m[1], val: parseExpr(m[2]), src };
    if ((m = n.match(/^ajoute (.+) a ([a-z_][a-z0-9_]*)$/))) return { op: 'changer', nom: m[2], de: parseExpr(m[1]), src };
    if ((m = n.match(/^enleve (.+) a ([a-z_][a-z0-9_]*)$/))) return { op: 'changer', nom: m[2], de: { op: '*', a: parseExpr(m[1]), b: -1 }, src };
    if ((m = n.match(/^fais ([a-z_][a-z0-9_]*)$/))) return { op: 'appel', nom: m[1], src };
    const premier = brut.trim().split(/\s+/)[0];
    const p = proche(premier);
    err('je ne connais pas l\'instruction « ' + premier.toUpperCase() + ' ».' + (p && JC.norm(p) !== JC.norm(premier) ? ' Voulais-tu dire « ' + p + ' » ?' : ''));
  }
  function partie(s) {
    if (!s || /tout|lumieres/.test(s)) return 'tout';
    if (s.includes('cou')) return 'cou'; if (s.includes('oreilles')) return 'oreilles'; return 'tete';
  }

  /* ----- Programme complet ----- */
  L.analyser = function (texte) {
    const prog = JC.IR.vide(); const erreurs = [];
    const pile = [{ type: 'racine', liste: prog.principal }];
    const lignes = String(texte || '').split('\n');
    lignes.forEach((brutLigne, idx) => {
      const no = idx + 1; const src = no;
      let brut = brutLigne.replace(/\s#.*$|^#.*$/, '');
      if (!/["«“]/.test(brut)) brut = brut.replace(/#.*$/, '');
      const n = JC.norm(brut).replace(/[’`]/g, "'").replace(/\s+/g, ' ').replace(/[:.;!]+$/, '').trim();
      if (!n || n === 'debut' || n === 'depart') return;
      const haut = pile[pile.length - 1];
      try {
        let m;
        if (n === 'fin') {
          if (pile.length === 1) err('ce FIN ne ferme aucun bloc.');
          pile.pop(); return;
        }
        if (n === 'sinon') {
          if (haut.type !== 'si' || haut.dansSinon) err('SINON doit être dans un bloc SI … ALORS.');
          haut.instr.sinon = []; haut.liste = haut.instr.sinon; haut.dansSinon = true; return;
        }
        if ((m = n.match(/^repete (?:toujours|indefiniment|a l'infini)$/))) { ouvrir({ op: 'repeter', n: null, corps: [], src }, 'corps', 'RÉPÈTE', no); return; }
        if ((m = n.match(/^repete (.+?) fois$/))) { ouvrir({ op: 'repeter', n: parseExpr(m[1]), corps: [], src }, 'corps', 'RÉPÈTE', no); return; }
        if ((m = n.match(/^tant que (.+)$/))) { ouvrir({ op: 'tantque', cond: parseCond(m[1]), corps: [], src }, 'corps', 'TANT QUE', no); return; }
        if ((m = n.match(/^si (.+?) alors(?: (.+))?$/))) {
          const cond = parseCond(m[1]);
          if (m[2]) {
            const brutReste = brut.replace(/^.*?\balors\b\s*/i, '');
            const [a, s] = m[2].split(/ sinon /);
            const brutA = brutReste.split(/\s+sinon\s+/i)[0], brutS = brutReste.split(/\s+sinon\s+/i)[1] || '';
            ajouter({ op: 'si', cond, alors: [parseSimple(a.trim(), brutA, src)], sinon: s ? [parseSimple(s.trim(), brutS, src)] : null, src });
            return;
          }
          const instr = { op: 'si', cond, alors: [], sinon: null, src }; ajouter(instr);
          pile.push({ type: 'si', instr, liste: instr.alors, ligne: no, mot: 'SI' }); return;
        }
        if ((m = n.match(/^bloc ([a-z_][a-z0-9_]*)$/))) {
          if (pile.length > 1) err('un BLOC se crée en dehors des autres blocs.');
          prog.procedures[m[1]] = []; pile.push({ type: 'bloc', liste: prog.procedures[m[1]], ligne: no, mot: 'BLOC' }); return;
        }
        if ((m = n.match(/^quand (?:le )?bouton(?: (\d|principal))?(?: est appuye)?$/))) {
          if (pile.length > 1) err('QUAND se place en dehors des autres blocs.');
          const e = { type: 'bouton', n: !m[1] || m[1] === 'principal' ? 0 : +m[1], corps: [] }; prog.evenements.push(e);
          pile.push({ type: 'quand', liste: e.corps, ligne: no, mot: 'QUAND' }); return;
        }
        if (/^quand (?:il y a un )?obstacle(?: devant)?$/.test(n)) {
          if (pile.length > 1) err('QUAND se place en dehors des autres blocs.');
          const e = { type: 'obstacle', corps: [] }; prog.evenements.push(e);
          pile.push({ type: 'quand', liste: e.corps, ligne: no, mot: 'QUAND' }); return;
        }
        ajouter(parseSimple(n, brut, src));
      } catch (e) {
        erreurs.push({ ligne: no, message: 'Ligne ' + no + ' : ' + (e instanceof ErreurTexte ? e.message : 'erreur inattendue.') });
        if (!(e instanceof ErreurTexte)) console.error(e);
      }
      function ajouter(i) { pile[pile.length - 1].liste.push(i); }
      function ouvrir(i, champ, mot, ligne) { ajouter(i); pile.push({ type: 'boucle', liste: i[champ], ligne, mot }); }
    });
    for (let k = pile.length - 1; k > 0; k--) erreurs.push({ ligne: pile[k].ligne, message: 'Ligne ' + pile[k].ligne + ' : il manque un FIN pour fermer le ' + pile[k].mot + '.' });
    return { prog, erreurs };
  };

  /* ----- Coloration syntaxique ----- */
  const RE_MOTS = /(?<![A-Za-zÀ-ÿŒœ])(ŒIL|OEIL|QUEUE|MA VOIX|LUMIÈRE ARRIÈRE|ROULE VERS|AVANCE|RECULE|TOURNE|DEMI-TOUR|DEMI TOUR|ATTENDS|ATTENDS JUSQU'À|JUSQU'À|RÉPÈTE|REPETE|FOIS|TOUJOURS|SI|ALORS|SINON|FIN|TANT QUE|ALLUME|ÉTEINS|ETEINS|SON|DIS|TÊTE|TETE|ANIMATION|ARRÊTE|ARRETE|MÉMORISE|MEMORISE|AJOUTE|ENLÈVE|FAIS|BLOC|QUAND|DU PROGRAMME|PENDANT)(?![A-Za-zÀ-ÿŒœ])/gi;
  const RE_CAPT = /(?<![A-Za-zÀ-ÿŒœ])(OBSTACLE|DEVANT|DERRIÈRE|DERRIERE|OBJET|CHOC|DISTANCE|SOULEVÉ|SOULEVE|BRUIT|PROXIMITÉ|PROXIMITE|VOLUME|COULEUR|BOUTON|PAS|ET|OU|VRAI|FAUX|HASARD)(?![A-Za-zÀ-ÿŒœ])/gi;
  L.colorer = function (texte, ligneErreur, ligneActive) {
    return String(texte).split('\n').map((l, i) => {
      let h; const c = l.indexOf('#');
      const code = c >= 0 ? l.slice(0, c) : l, com = c >= 0 ? l.slice(c) : '';
      h = JC.esc(code)
        .replace(/(&quot;.*?&quot;|«.*?»)/g, '\u0001s$1\u0002')
        .replace(RE_MOTS, '\u0001k$1\u0002').replace(RE_CAPT, '\u0001c$1\u0002')
        .replace(/\b(\d+(?:[.,]\d+)?)\b/g, '\u0001n$1\u0002');
      h = h.replace(/\u0001([kcns])/g, '<span class="tx-$1">').replace(/\u0002/g, '</span>');
      if (com) h += '<span class="tx-com">' + JC.esc(com) + '</span>';
      const cls = (i + 1 === ligneErreur ? ' tx-err' : '') + (i + 1 === ligneActive ? ' tx-act' : '');
      return '<span class="tx-l' + cls + '">' + (h || ' ') + '</span>';
    }).join('\n');
  };

  L.SUGGESTIONS = [
    ['AVANCE DE 1 CASE', 'AVANCE DE 1 CASE'], ['RECULE DE 1 CASE', 'RECULE DE 1 CASE'], ['TOURNE À DROITE', 'TOURNE À DROITE'],
    ['TOURNE À GAUCHE', 'TOURNE À GAUCHE'], ['DEMI-TOUR', 'DEMI-TOUR'], ['ATTENDS 1 SECONDE', 'ATTENDS 1 SECONDE'],
    ['RÉPÈTE … FOIS', 'RÉPÈTE 4 FOIS\n  \nFIN'], ['SI … ALORS', 'SI OBSTACLE DEVANT ALORS\n  \nFIN'],
    ['SI … SINON', 'SI OBSTACLE DEVANT ALORS\n  \nSINON\n  \nFIN'], ['TANT QUE', 'TANT QUE PAS OBSTACLE DEVANT\n  \nFIN'],
    ['RÉPÈTE TOUJOURS', 'RÉPÈTE TOUJOURS\n  \nFIN'], ['ALLUME … EN', 'ALLUME TOUT EN VERT'], ['SON', 'SON BONJOUR'], ['DIS', 'DIS "Bonjour !"'],
    ['TÊTE', 'TÊTE À GAUCHE'], ['MÉMORISE', 'MÉMORISE pas = 1'], ['AJOUTE', 'AJOUTE 1 À pas'], ['BLOC', 'BLOC carre\n  \nFIN'], ['FAIS', 'FAIS carre'],
    ['QUAND BOUTON', 'QUAND BOUTON 1\n  \nFIN'], ['ARRÊTE', 'ARRÊTE']
  ];
})(window.JC);
