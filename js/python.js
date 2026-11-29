/* Je Code — Python (sous-ensemble pour l'école).
   Le code Python est traduit dans le format commun puis exécuté par le même
   moteur que les autres modes : il pilote donc aussi le robot réel.

   Permis : variables (x = 3, x += 1), for _ in range(n), for i in range(a, b),
   while condition, while True, if / elif / else, def bloc() sans paramètres,
   @quand_bouton(n) et @quand_obstacle, print(...) (le robot le dit),
   les fonctions du robot (avancer, tourner_droite, lumiere, son, dire…),
   les capteurs (obstacle_devant(), objet(), choc(), couleur_sol() == 'bleu',
   bouton(1), distance_devant()), hasard(a, b) ou random.randint(a, b).
   Pas encore permis : listes, paramètres de fonctions, return, classes. */
(function (JC) {
  'use strict';
  const P = JC.Python = {};
  class ErrPy extends Error { }
  const err = m => { throw new ErrPy(m); };

  const FONCTIONS = ['avancer', 'reculer', 'avancer_pendant', 'reculer_pendant', 'tourner_droite', 'tourner_gauche', 'demi_tour', 'attendre',
    'lumiere', 'eteindre', 'son', 'dire', 'print', 'tete', 'animation', 'arreter', 'fin',
    'tete_angle', 'oeil', 'visage', 'queue', 'ma_voix', 'lumiere_arriere', 'rouler_vers'];
  const CAPTEURS = ['obstacle_devant', 'obstacle_derriere', 'objet', 'choc', 'souleve', 'bruit', 'bouton', 'couleur_sol', 'distance_devant', 'proximite', 'volume_micro', 'hasard'];
  const SONS = {}; Object.entries(JC.NOMS_SONS).forEach(([k, v]) => { SONS[k] = k; SONS[JC.norm(v).replace(/[^a-z]/g, '')] = k; });
  function distance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const proche = (n, liste) => { let m = null, bd = 3; liste.forEach(x => { const d = distance(n, x); if (d < bd) { bd = d; m = x; } }); return m; };

  /* ---------- Jetons ---------- */
  function jetons(s) {
    const t = []; const re = /\s*(?:(\d+(?:\.\d+)?)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|([A-Za-z_À-ÿ][\w.À-ÿ]*)|(\*\*|\/\/|==|!=|<=|>=|\+=|-=|[-+*/%<>=(),:@]))/y;
    let i = 0;
    while (i < s.length) {
      re.lastIndex = i; const m = re.exec(s);
      if (!m) { if (!s.slice(i).trim()) break; err('je ne comprends pas « ' + s.slice(i).trim() + ' ».'); }
      if (m[1] !== undefined) t.push({ k: 'num', v: Number(m[1]) });
      else if (m[2] !== undefined) t.push({ k: 'str', v: m[2].slice(1, -1).replace(/\\(.)/g, '$1') });
      else if (m[3] !== undefined) t.push({ k: 'nom', v: m[3] });
      else t.push({ k: 'op', v: m[4] });
      i = re.lastIndex;
    }
    return t;
  }

  /* ---------- Expressions (arbre) ---------- */
  function analyseur(t) {
    let p = 0;
    const voir = () => t[p], est = (k, v) => t[p] && t[p].k === k && (v === undefined || t[p].v === v);
    const prendre = () => t[p++];
    const attendu = (v, msg) => { if (!est('op', v)) err(msg || 'il manque « ' + v + ' ».'); p++; };
    function ou() { let a = et(); while (est('nom', 'or')) { p++; a = { t: 'or', a, b: et() }; } return a; }
    function et() { let a = non(); while (est('nom', 'and')) { p++; a = { t: 'and', a, b: non() }; } return a; }
    function non() { if (est('nom', 'not')) { p++; return { t: 'not', a: non() }; } return cmp(); }
    function cmp() { const a = somme(); if (t[p] && t[p].k === 'op' && ['==', '!=', '<', '>', '<=', '>='].includes(t[p].v)) { const op = prendre().v; return { t: 'cmp', op, a, b: somme() }; } return a; }
    function somme() { let a = produit(); while (est('op', '+') || est('op', '-')) { const op = prendre().v; a = { t: 'bin', op, a, b: produit() }; } return a; }
    function produit() { let a = unaire(); while (est('op', '*') || est('op', '/') || est('op', '//') || est('op', '%')) { const op = prendre().v; if (op === '%') err('l\'opérateur % n\'est pas encore permis.'); a = { t: 'bin', op: op === '//' ? '/' : op, a, b: unaire() }; } return a; }
    function unaire() { if (est('op', '-')) { p++; return { t: 'bin', op: '-', a: { t: 'num', v: 0 }, b: unaire() }; } if (est('op', '+')) { p++; return unaire(); } return prim(); }
    function prim() {
      const x = prendre(); if (!x) err('il manque une valeur.');
      if (x.k === 'num') return { t: 'num', v: x.v };
      if (x.k === 'str') return { t: 'str', v: x.v };
      if (x.k === 'op' && x.v === '(') { const e = ou(); attendu(')', 'il manque une parenthèse fermante « ) ».'); return e; }
      if (x.k === 'nom') {
        if (x.v === 'True' || x.v === 'False') return { t: 'bool', v: x.v === 'True' };
        if (est('op', '(')) {
          p++; const args = [], kw = {};
          while (!est('op', ')')) {
            if (!voir()) err('il manque une parenthèse fermante « ) ».');
            if (t[p].k === 'nom' && t[p + 1] && t[p + 1].k === 'op' && t[p + 1].v === '=') { const k = t[p].v; p += 2; kw[k] = ou(); }
            else args.push(ou());
            if (est('op', ',')) p++; else if (!est('op', ')')) err('il manque une virgule ou une parenthèse.');
          }
          p++; return { t: 'appel', f: x.v.replace(/^random\./, ''), args, kw };
        }
        return { t: 'nom', v: x.v };
      }
      err('« ' + x.v + ' » est inattendu ici.');
    }
    return { expr: () => ou(), fin: () => p >= t.length, reste: () => t.slice(p), p: () => p, aller: n => { p = n; } };
  }
  const exprDe = (src) => { const a = analyseur(jetons(src)); const e = a.expr(); if (!a.fin()) err('je ne comprends pas la fin de la ligne.'); return e; };

  /* ---------- Arbre -> format commun ---------- */
  const nomVar = n => { if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(n)) err('« ' + n + ' » n\'est pas un nom de variable valide (lettres sans accents, chiffres, _).'); return n.toLowerCase(); };
  function versExpr(a) {
    switch (a.t) {
      case 'num': return a.v; case 'str': return a.v;
      case 'bool': err('VRAI/FAUX ne peut pas servir de nombre ici.');
      case 'nom': return { v: nomVar(a.v) };
      case 'bin': return { op: a.op, a: versExpr(a.a), b: versExpr(a.b) };
      case 'appel':
        if (a.f === 'hasard' || a.f === 'randint') { if (a.args.length !== 2) err('écris hasard(1, 6).'); return { hasard: [versExpr(a.args[0]), versExpr(a.args[1])] }; }
        if (a.f === 'distance_devant') return { capteur: 'distance' };
        if (a.f === 'volume_micro') return { capteur: 'volume' };
        if (a.f === 'proximite') { const c = a.args[0] && a.args[0].t === 'str' ? JC.norm(a.args[0].v) : ''; if (!['gauche', 'droite', 'arriere'].includes(c)) err("écris proximite('gauche'), 'droite' ou 'arriere'."); return { capteur: 'proximite', cote: c }; }
        if (a.f === 'str' || a.f === 'int' || a.f === 'round') return versExpr(a.args[0]);
        err('« ' + a.f + '() » ne donne pas de valeur.');
    }
    err('cette expression n\'est pas une valeur.');
  }
  function versCond(a) {
    switch (a.t) {
      case 'bool': return a.v;
      case 'not': return { non: versCond(a.a) };
      case 'and': return { et: [versCond(a.a), versCond(a.b)] };
      case 'or': return { ou: [versCond(a.a), versCond(a.b)] };
      case 'cmp': {
        const sol = x => x.t === 'appel' && x.f === 'couleur_sol';
        if ((a.op === '==' || a.op === '!=') && (sol(a.a) || sol(a.b))) {
          const s = sol(a.a) ? a.b : a.a; if (s.t !== 'str') err('compare couleur_sol() avec un texte, par exemple couleur_sol() == \'bleu\'.');
          const c = JC.norm(s.v); if (!JC.COULEURS[c]) err('je ne connais pas la couleur « ' + s.v + ' ».');
          const r = { capteur: 'couleur', c }; return a.op === '==' ? r : { non: r };
        }
        const x = versExpr(a.a), y = versExpr(a.b);
        switch (a.op) { case '==': return { cmp: '=', a: x, b: y }; case '!=': return { non: { cmp: '=', a: x, b: y } }; case '<': return { cmp: '<', a: x, b: y }; case '>': return { cmp: '>', a: x, b: y }; case '<=': return { non: { cmp: '>', a: x, b: y } }; case '>=': return { non: { cmp: '<', a: x, b: y } }; }
      }
      // fallthrough impossible
      case 'appel':
        switch (a.f) {
          case 'obstacle_devant': return { capteur: 'obstacle', ou: 'devant' };
          case 'obstacle_derriere': return { capteur: 'obstacle', ou: 'derriere' };
          case 'objet': return { capteur: 'objet' };
          case 'choc': return { capteur: 'choc' };
          case 'souleve': return { capteur: 'souleve' };
          case 'bruit': return { capteur: 'bruit' };
          case 'bouton': { const n = a.args[0] ? a.args[0].v : 0; if (![0, 1, 2, 3].includes(n)) err('bouton(n) : n vaut 0 (principal), 1, 2 ou 3.'); return { capteur: 'bouton', n }; }
        }
        err('« ' + a.f + '() » n\'est pas une condition. Exemples : obstacle_devant(), objet(), bouton(1).');
      case 'nom': err('« ' + a.v + ' » seul n\'est pas une condition. Compare-le : ' + a.v + ' > 0.');
    }
    err('ce n\'est pas une condition.');
  }
  const txt = (a, quoi) => { if (!a || a.t !== 'str') err(quoi + ' s\'écrit entre guillemets, par exemple \'rouge\'.'); return JC.norm(a.v); };
  function appelInstr(a, src, procs) {
    const A = a.args, E = (i, d) => A[i] !== undefined ? versExpr(A[i]) : d;
    const vitesse = () => { if (!a.kw.vitesse) return undefined; const v = txt(a.kw.vitesse, 'La vitesse'); if (!['lente', 'moyenne', 'rapide'].includes(v)) err('vitesse = \'lente\', \'moyenne\' ou \'rapide\'.'); return v === 'moyenne' ? undefined : v; };
    const mv = (sens, unite) => { const o = { op: 'avancer', n: E(0, 1), sens, unite, src }; const v = vitesse(); if (v) o.vitesse = v; return o; };
    switch (a.f) {
      case 'avancer': return mv(1, 'case');
      case 'reculer': return mv(-1, 'case');
      case 'avancer_pendant': return mv(1, 's');
      case 'reculer_pendant': return mv(-1, 's');
      case 'tourner_droite': { const d = E(0, 90); return { op: 'tourner', deg: d, src }; }
      case 'tourner_gauche': { const d = E(0, 90); return { op: 'tourner', deg: typeof d === 'number' ? -d : { op: '*', a: d, b: -1 }, src }; }
      case 'demi_tour': return { op: 'tourner', deg: 180, src };
      case 'attendre': return { op: 'attendre', s: E(0, 1), src };
      case 'lumiere': {
        let partie = 'tout', c;
        if (A.length >= 2) { partie = txt(A[0], 'La partie'); c = txt(A[1], 'La couleur'); } else c = txt(A[0], 'La couleur');
        if (!['tout', 'cou', 'oreilles', 'tete'].includes(partie)) err('parties : \'tout\', \'cou\', \'oreilles\', \'tete\'.');
        if (!JC.COULEURS[c]) err('je ne connais pas la couleur « ' + c + ' ».');
        return { op: 'lumiere', partie, couleur: c, src };
      }
      case 'eteindre': return { op: 'lumiere', partie: A[0] ? txt(A[0], 'La partie') : 'tout', couleur: 'eteint', src };
      case 'son': { const k = SONS[txt(A[0], 'Le son').replace(/[^a-z]/g, '')]; if (!k) err('sons possibles : ' + Object.keys(JC.SONS).join(', ') + '.'); return { op: 'son', cle: k, src }; }
      case 'dire': case 'print': return { op: 'dire', texte: A[0] ? (A[0].t === 'str' ? A[0].v : versExpr(A[0])) : '', src };
      case 'tete': { const p = txt(A[0], 'La position'); if (!['gauche', 'droite', 'centre', 'haut', 'bas'].includes(p)) err('tete(\'gauche\'), \'droite\', \'centre\', \'haut\' ou \'bas\'.'); return { op: 'tete', pos: p, src }; }
      case 'animation': { const n = txt(A[0], 'L\'animation'); if (!JC.ANIMATIONS[n]) err('animations : ' + Object.keys(JC.ANIMATIONS).join(', ') + '.'); return { op: 'animation', nom: n, src }; }
      case 'arreter': return { op: 'stop', src };
      case 'tete_angle': return { op: 'teteAngle', deg: E(0, 0), src };
      case 'visage': { const v = txt(A[0], 'Le visage'); if (!/^[a-z0-9_]+$/.test(v)) err('visage(\'cligne\') : ' + Object.keys(JC.visages()).join(', ') + '.'); return { op: 'visage', nom: v, src }; }
      case 'oeil': { const m = txt(A[0], 'Le motif'); if (!JC.MOTIFS_OEIL[m]) err('motifs : ' + Object.keys(JC.MOTIFS_OEIL).join(', ') + '.'); return { op: 'oeil', motif: m, src }; }
      case 'queue': { const v = A[0]; if (!v || v.t !== 'bool') err('écris queue(True) ou queue(False).'); return { op: 'queue', on: v.v, src }; }
      case 'ma_voix': { const n = A[0] && A[0].t === 'num' ? A[0].v : 0; if (n < 1 || n > 10 || !Number.isInteger(n)) err('ma_voix(n) : n va de 1 à 10.'); return { op: 'voix', n, src }; }
      case 'lumiere_arriere': return { op: 'lumiereArriere', v: E(0, 100), src };
      case 'rouler_vers': { const o = { op: 'rouleVers', cap: E(0, 0), s: E(1, 1), src }; const v = vitesse(); if (v) o.vitesse = v; return o; }
      case 'fin': return { op: 'fin', src };
    }
    if (A.length) { const p = proche(a.f, FONCTIONS); err(p ? 'la fonction « ' + a.f + '() » n\'existe pas. Voulais-tu dire « ' + p + '() » ?' : 'les blocs personnels ne prennent pas encore de paramètres.'); }
    procs.appels.push({ nom: a.f, ligne: src });
    return { op: 'appel', nom: a.f.toLowerCase(), src };
  }

  /* ---------- Programme ---------- */
  P.analyser = function (texte) {
    const prog = JC.IR.vide(), erreurs = [];
    const lignes = [];
    String(texte || '').split('\n').forEach((brut, i) => {
      let s = '', q = null;
      for (const ch of brut) { if (q) { s += ch; if (ch === q) q = null; } else if (ch === '"' || ch === "'") { q = ch; s += ch; } else if (ch === '#') break; else s += ch; }
      s = s.replace(/\t/g, '    ').replace(/\s+$/, '');
      if (!s.trim()) return;
      lignes.push({ no: i + 1, ind: s.match(/^ */)[0].length, code: s.trim() });
    });
    const procs = { noms: new Set(), appels: [] };
    let i = 0;
    function bloc(ind) {
      const out = [];
      while (i < lignes.length && lignes[i].ind >= ind) {
        const L = lignes[i], idx = i;
        if (L.ind > ind) { erreurs.push({ ligne: L.no, message: 'Ligne ' + L.no + ' : indentation inattendue (trop d\'espaces au début).' }); i++; continue; }
        try { const r = instruction(L); if (r) out.push(...[].concat(r)); }
        catch (e) { if (!(e instanceof ErrPy)) { console.error(e); e = new ErrPy('erreur inattendue.'); } erreurs.push({ ligne: L.no, message: 'Ligne ' + L.no + ' : ' + e.message }); i = Math.max(i, idx + 1); sauterCorps(L.ind); }
      }
      return out;
    }
    function sauterCorps(ind) { while (i < lignes.length && lignes[i].ind > ind) i++; }
    function corps(L) {
      i++;
      if (i >= lignes.length || lignes[i].ind <= L.ind) err('il faut au moins une instruction décalée (indentée) sous cette ligne.');
      return bloc(lignes[i].ind);
    }
    const deuxPoints = c => { if (!c.endsWith(':')) err('il manque « : » à la fin de la ligne.'); return c.slice(0, -1).trim(); };
    function instruction(L) {
      const c = L.code, src = L.no; let m;
      if (/^(from|import)\b/.test(c)) { i++; return null; }
      if (c === 'pass') { i++; return null; }
      if (/^(while|if|elif|else|for|def)\b/.test(c) && !c.endsWith(':')) err('il manque « : » à la fin de la ligne.');
      if ((m = c.match(/^while\s+(.+):$/))) {
        const t = m[1].trim();
        if (t === 'True') return { op: 'repeter', n: null, corps: corps(L), src };
        const cond = versCond(exprDe(t)); const cps = corps(L);
        if (cond.non && cps.length === 1 && cps[0].op === 'attendre' && typeof cps[0].s === 'number' && cps[0].s <= .1) return { op: 'attendreQue', cond: cond.non, src };
        return { op: 'tantque', cond, corps: cps, src };
      }
      if ((m = c.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\s*\((.*)\)\s*:$/))) {
        const a = analyseur(jetons(m[2])); const args = [];
        while (!a.fin()) { args.push(a.expr()); const r = a.reste(); if (r.length && r[0].v === ',') a.aller(a.p() + 1); else if (r.length) err('range() : sépare les nombres par des virgules.'); }
        if (!args.length || args.length > 2) err('écris range(4) ou range(1, 5).');
        const debut = args.length === 2 ? versExpr(args[0]) : 0, finV = versExpr(args[args.length - 1]);
        const n = args.length === 2 ? (typeof debut === 'number' && typeof finV === 'number' ? Math.max(0, finV - debut) : { op: '-', a: finV, b: debut }) : finV;
        const cps = corps(L);
        if (m[1] === '_') return { op: 'repeter', n, corps: cps, src };
        const v = nomVar(m[1]);
        return [{ op: 'variable', nom: v, val: debut, src }, { op: 'repeter', n, corps: cps.concat([{ op: 'changer', nom: v, de: 1, src }]), src }];
      }
      if ((m = c.match(/^if\s+(.+):$/))) {
        const racine = { op: 'si', cond: versCond(exprDe(m[1])), alors: corps(L), sinon: null, src }; let der = racine;
        while (i < lignes.length && lignes[i].ind === L.ind && /^(elif|else)\b/.test(lignes[i].code)) {
          const K = lignes[i]; let mm;
          if ((mm = K.code.match(/^elif\s+(.+):$/))) { const n = { op: 'si', cond: versCond(exprDe(mm[1])), alors: corps(K), sinon: null, src: K.no }; der.sinon = [n]; der = n; }
          else if (/^else\s*:$/.test(K.code)) { der.sinon = corps(K); break; }
          else err('il manque « : » à la fin de la ligne.');
        }
        return racine;
      }
      if (/^(elif|else)\b/.test(c)) err('« ' + c.split(/[\s:]/)[0] + ' » doit suivre un bloc if.');
      if ((m = c.match(/^@(quand_bouton|quand_obstacle)\s*(?:\((\d*)\))?$/))) {
        if (L.ind) err('un décorateur se place au début de la ligne.');
        i++; const D = lignes[i];
        if (!D || !/^def\s+\w+\s*\(\s*\)\s*:$/.test(D.code)) err('le décorateur doit être suivi de « def nom(): ».');
        const ev = m[1] === 'quand_bouton' ? { type: 'bouton', n: m[2] ? +m[2] : 0, corps: [] } : { type: 'obstacle', corps: [] };
        ev.corps = corps(D); prog.evenements.push(ev); return null;
      }
      if ((m = c.match(/^def\s+([A-Za-z_]\w*)\s*\((.*)\)\s*:$/))) {
        if (L.ind) err('une fonction se définit au début de la ligne, sans décalage.');
        if (m[2].trim()) err('les fonctions avec paramètres ne sont pas encore permises.');
        const nom = m[1].toLowerCase(); if (FONCTIONS.includes(nom)) err('« ' + nom + ' » est déjà une fonction du robot.');
        procs.noms.add(nom); prog.procedures[nom] = corps(L); return null;
      }
      if (/^return\b/.test(c)) err('return n\'est pas encore permis.');
      if ((m = c.match(/^([A-Za-z_]\w*)\s*(\+=|-=|=)\s*(.+)$/)) && !/^[=]/.test(m[3])) {
        const v = nomVar(m[1]), e = versExpr(exprDe(m[3])); i++;
        if (m[2] === '=') return { op: 'variable', nom: v, val: e, src };
        return { op: 'changer', nom: v, de: m[2] === '+=' ? e : (typeof e === 'number' ? -e : { op: '*', a: e, b: -1 }), src };
      }
      const a = exprDe(c);
      if (a.t !== 'appel') err('cette ligne ne fait rien. Appelle une fonction, par exemple avancer(2).');
      if (!FONCTIONS.includes(a.f) && !CAPTEURS.includes(a.f) && !/^[a-z_]\w*$/i.test(a.f)) err('je ne connais pas « ' + a.f + ' ».');
      if (CAPTEURS.includes(a.f)) err(a.f + '() est un capteur : utilise-le dans un if ou un while.');
      i++;
      return appelInstr(a, src, procs);
    }
    while (i < lignes.length) {
      const L = lignes[i];
      if (L.ind > 0) { erreurs.push({ ligne: L.no, message: 'Ligne ' + L.no + ' : indentation inattendue (trop d\'espaces au début).' }); i++; continue; }
      prog.principal.push(...bloc(0));
    }
    procs.appels.forEach(({ nom, ligne }) => {
      if (!procs.noms.has(nom.toLowerCase())) {
        const p = proche(nom, FONCTIONS.concat([...procs.noms]));
        erreurs.push({ ligne, message: 'Ligne ' + ligne + ' : la fonction « ' + nom + '() » n\'existe pas.' + (p ? ' Voulais-tu dire « ' + p + '() » ?' : '') });
      }
    });
    erreurs.sort((a, b) => a.ligne - b.ligne);
    return { prog, erreurs };
  };

  /* ---------- Coloration ---------- */
  const MOTS = /\b(def|for|in|range|while|if|elif|else|and|or|not|True|False|pass|import|from|return)\b/g;
  const FCT = new RegExp('\\b(' + FONCTIONS.concat(CAPTEURS).join('|') + ')(?=\\s*\\()', 'g');
  P.colorer = function (texte, ligneErreur, ligneActive) {
    return String(texte).split('\n').map((l, i) => {
      let code = l, com = ''; let q = null;
      for (let k = 0; k < l.length; k++) { const ch = l[k]; if (q) { if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '#') { code = l.slice(0, k); com = l.slice(k); break; } }
      let h = JC.esc(code)
        .replace(/(&quot;.*?&quot;|&#39;.*?&#39;)/g, '\u0001s$1\u0002')
        .replace(MOTS, '\u0001k$1\u0002').replace(FCT, '\u0001c$1\u0002')
        .replace(/(@\w+)/g, '\u0001k$1\u0002').replace(/\b(\d+(?:\.\d+)?)\b/g, '\u0001n$1\u0002');
      h = h.replace(/\u0001([kcns])/g, '<span class="tx-$1">').replace(/\u0002/g, '</span>');
      if (com) h += '<span class="tx-com">' + JC.esc(com) + '</span>';
      const cls = (i + 1 === ligneErreur ? ' tx-err' : '') + (i + 1 === ligneActive ? ' tx-act' : '');
      return '<span class="tx-l' + cls + '">' + (h || ' ') + '</span>';
    }).join('\n');
  };
  P.SUGGESTIONS = [
    ['avancer(1)', 'avancer(1)'], ['reculer(1)', 'reculer(1)'], ['tourner_droite()', 'tourner_droite(90)'], ['tourner_gauche()', 'tourner_gauche(90)'],
    ['demi_tour()', 'demi_tour()'], ['attendre(1)', 'attendre(1)'], ['for … in range', 'for _ in range(4):\n    '], ['while', 'while not obstacle_devant():\n    '],
    ['if … else', 'if obstacle_devant():\n    \nelse:\n    '], ['x = 1', 'pas = 1'], ['x += 1', 'pas += 1'], ['lumiere()', "lumiere('tout', 'vert')"],
    ['son()', "son('bonjour')"], ['dire()', 'dire("Bonjour !")'], ['def bloc():', 'def carre():\n    '], ['@quand_bouton', '@quand_bouton(1)\ndef reaction():\n    ']
  ];
  P.EXEMPLES = {
    carre: '# Un carré de 2 cases de côté\nfor _ in range(4):\n    avancer(2)\n    tourner_droite(90)\nson(\'tada\')',
    prudent: '# Avancer sans foncer dans le mur\nwhile not obstacle_devant():\n    avancer(1)\ndire("Oh ! Un obstacle.")\ntourner_gauche(90)',
    spirale: '# Une spirale avec un compteur\nfor i in range(1, 5):\n    avancer(i)\n    tourner_droite(90)',
    capteurs: '# Choisir selon le capteur\nfor _ in range(6):\n    if obstacle_devant():\n        tourner_droite(90)\n    else:\n        avancer(1)',
    fonction: '# Ma propre fonction\ndef zigzag():\n    avancer(1)\n    tourner_droite(90)\n    avancer(1)\n    tourner_gauche(90)\n\nfor _ in range(3):\n    zigzag()'
  };
})(window.JC);
