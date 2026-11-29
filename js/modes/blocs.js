/* Je Code — mode 1 : programmation par blocs (Blockly).
   Deux éditeurs : « Petits explorateurs » (4 à 7 ans, menus sans clavier)
   et « Grands codeurs » (8 à 12 ans, tout le langage).
   Les blocs ne génèrent pas de code : ils sont traduits dans le format commun. */
(function (JC) {
  'use strict';
  /* Couleurs assez foncées pour un texte blanc lisible (contraste ≥ 4,5:1). */
  const C = { ev: '#b45309', dep: '#2563eb', ctl: '#c2410c', cap: '#0f766e', act: '#7e22ce', lum: '#a16207', son: '#be185d' };
  const dd = (name, opts) => ({ type: 'field_dropdown', name, options: opts });
  const iv = (name, check = 'Number') => ({ type: 'input_value', name, check });
  const st = (o, col) => Object.assign({ previousStatement: null, nextStatement: null, colour: col, inputsInline: true }, o);
  const nums = (a, b, suff = '') => { const o = []; for (let k = a; k <= b; k++) o.push([k + suff, String(k)]); return o; };
  const COUL_OPTS = Object.keys(JC.COULEURS).map(k => [JC.NOMS_COULEURS[k], k]);
  const SON_OPTS = Object.keys(JC.SONS).map(k => [JC.NOMS_SONS[k], k]);
  const PARTIES = { tout: 'toutes les lumières', oreilles: 'les oreilles', cou: 'l\'avant (cou)', tete: 'le dessus de la tête' };
  /* Pictogrammes des blocs des 4 à 7 ans (blancs, intégrés : fonctionnent hors ligne). */
  const PICTOS = {
    av: '<path d="M24 6 L40 24 H30 V42 H18 V24 H8 Z"/>', re: '<path d="M24 42 L40 24 H30 V6 H18 V24 H8 Z"/>',
    ga: '<path d="M30 42 V24 a8 8 0 0 0 -8 -8 H18 V7 L3 20 L18 33 V24 h4 V42 Z"/>', dr: '<path d="M18 42 V24 a8 8 0 0 1 8 -8 H30 V7 L45 20 L30 33 V24 h-4 V42 Z"/>',
    dt: '<path d="M14 42 V20 a10 10 0 0 1 20 0 V26 H41 L30 39 L19 26 H26 V20 a2 2 0 0 0 -4 0 V42 Z"/>',
    rep: '<path d="M8 22 a14 14 0 0 1 26 -7 l4 -4 v13 h-13 l5 -5 a9 9 0 0 0 -16 3 Z M40 26 a14 14 0 0 1 -26 7 l-4 4 v-13 h13 l-5 5 a9 9 0 0 0 16 -3 Z"/>',
    att: '<circle cx="24" cy="26" r="15" fill="none" stroke="#fff" stroke-width="5"/><path d="M24 17 V27 L31 31" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    lum: '<path d="M24 4 a13 13 0 0 1 8 23 v6 h-16 v-6 a13 13 0 0 1 8 -23 Z M17 37 h14 v4 h-14 Z"/>',
    son: '<path d="M6 18 h9 l12 -10 v32 l-12 -10 h-9 Z M32 16 a10 10 0 0 1 0 16 M36 10 a16 16 0 0 1 0 28" stroke="#fff" stroke-width="3" fill="#fff"/>',
    dep: '<path d="M12 6 L40 24 L12 42 Z"/>', fin: '<rect x="9" y="9" width="30" height="30" rx="5"/>'
  };
  const picto = k => ({ type: 'field_image', src: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="#fff">' + PICTOS[k] + '</svg>'), width: 30, height: 30, alt: '' });

  function definirBlocs() {
    Blockly.common.defineBlocksWithJsonArray([
      /* Début et fin */
      { type: 'jc_depart', message0: '%1 Départ', args0: [picto('dep')], nextStatement: null, colour: C.ev, tooltip: 'Le programme commence ici.' },
      { type: 'jc_fin', message0: '%1 Fin', args0: [picto('fin')], previousStatement: null, colour: C.ev, tooltip: 'Le programme s\'arrête ici.' },
      { type: 'jc_quand_bouton', message0: 'quand le bouton %1 est appuyé', args0: [dd('B', [['principal', '0'], ['1', '1'], ['2', '2'], ['3', '3']])], nextStatement: null, colour: C.ev },
      { type: 'jc_quand_obstacle', message0: 'quand il y a un obstacle devant', nextStatement: null, colour: C.ev },
      /* Petits explorateurs */
      st({ type: 'jc_av_s', message0: '%2 avancer %1', args0: [dd('N', nums(1, 9, ' case').map(([t, v]) => [v === '1' ? t : t + 's', v])), picto('av')], tooltip: 'Avance d\'une ou plusieurs cases.' }, C.dep),
      st({ type: 'jc_re_s', message0: '%2 reculer %1', args0: [dd('N', nums(1, 9, ' case').map(([t, v]) => [v === '1' ? t : t + 's', v])), picto('re')] }, C.dep),
      st({ type: 'jc_ga_s', message0: '%1 tourner à gauche', args0: [picto('ga')], tooltip: 'Un quart de tour vers la gauche.' }, C.dep),
      st({ type: 'jc_dr_s', message0: '%1 tourner à droite', args0: [picto('dr')], tooltip: 'Un quart de tour vers la droite.' }, C.dep),
      st({ type: 'jc_dt_s', message0: '%1 demi-tour', args0: [picto('dt')] }, C.dep),
      st({ type: 'jc_rep_s', message0: '%4 répéter %1 %2 %3', args0: [dd('N', nums(2, 10, ' fois')), { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }, picto('rep')], inputsInline: false }, C.ctl),
      st({ type: 'jc_att_s', message0: '%2 attendre %1', args0: [dd('S', nums(1, 5, ' s')), picto('att')] }, C.ctl),
      st({ type: 'jc_lum_s', message0: '%2 lumière %1', args0: [dd('C', COUL_OPTS), picto('lum')] }, C.lum),
      st({ type: 'jc_son_s', message0: '%2 son %1', args0: [dd('S', SON_OPTS), picto('son')] }, C.son),
      /* Grands codeurs : déplacements */
      st({ type: 'jc_avancer', message0: 'avancer de %1 cases %2', args0: [iv('N'), dd('V', [['vitesse moyenne', 'moyenne'], ['lentement', 'lente'], ['rapidement', 'rapide']])] }, C.dep),
      st({ type: 'jc_reculer', message0: 'reculer de %1 cases', args0: [iv('N')] }, C.dep),
      st({ type: 'jc_avancer_duree', message0: 'avancer pendant %1 secondes', args0: [iv('N')] }, C.dep),
      st({ type: 'jc_tourner', message0: 'tourner à %1 de %2 degrés', args0: [dd('D', [['droite', '1'], ['gauche', '-1']]), iv('N')] }, C.dep),
      st({ type: 'jc_demitour', message0: 'faire demi-tour' }, C.dep),
      st({ type: 'jc_arreter', message0: 'arrêter les roues' }, C.dep),
      /* Contrôle */
      st({ type: 'jc_attendre', message0: 'attendre %1 secondes', args0: [iv('N')] }, C.ctl),
      st({ type: 'jc_toujours', message0: 'répéter indéfiniment %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], inputsInline: false, nextStatement: undefined }, C.ctl),
      st({ type: 'jc_attendre_que', message0: 'attendre jusqu\'à ce que %1', args0: [iv('B', 'Boolean')] }, C.ctl),
      /* Capteurs */
      { type: 'jc_obstacle', message0: 'obstacle %1 ?', args0: [dd('O', [['devant', 'devant'], ['derrière', 'derriere']])], output: 'Boolean', colour: C.cap },
      { type: 'jc_objet', message0: 'objet détecté ?', output: 'Boolean', colour: C.cap, tooltip: 'Vrai s\'il y a une étoile sous le robot ou juste devant.' },
      { type: 'jc_couleur_sol', message0: 'le sol est %1 ?', args0: [dd('C', COUL_OPTS.filter(o => o[1] !== 'eteint' && o[1] !== 'blanc'))], output: 'Boolean', colour: C.cap },
      { type: 'jc_choc', message0: 'choc détecté ?', output: 'Boolean', colour: C.cap, tooltip: 'Vrai pendant une seconde après que le robot a heurté quelque chose.' },
      { type: 'jc_distance', message0: 'distance devant (cases)', output: 'Number', colour: C.cap, tooltip: 'Nombre de cases libres devant le robot.' },
      { type: 'jc_souleve', message0: 'robot soulevé ?', output: 'Boolean', colour: C.cap, tooltip: 'Vrai si quelqu\'un soulève le robot.' },
      { type: 'jc_bruit', message0: 'bruit entendu ?', output: 'Boolean', colour: C.cap, tooltip: 'Vrai si le micro entend un bruit fort (par exemple un claquement de mains).' },
      { type: 'jc_proximite', message0: 'capteur de proximité %1', args0: [dd('C', [['gauche', 'gauche'], ['droite', 'droite'], ['arrière', 'arriere']])], output: 'Number', colour: C.cap, tooltip: 'De 0 (rien) à 255 (objet tout près).' },
      { type: 'jc_volume', message0: 'volume du micro', output: 'Number', colour: C.cap, tooltip: 'De 0 (silence) à 255 (très fort).' },
      st({ type: 'jc_tete_angle', message0: 'tourner la tête à %1 degrés', args0: [iv('N')], tooltip: 'De −53 (gauche) à 53 (droite).' }, C.act),
      st({ type: 'jc_oeil_m', message0: 'œil : %1', args0: [dd('M', Object.entries(JC.MOTIFS_OEIL).map(([k, v]) => [v, k]))] }, C.act),
      st({ type: 'jc_queue', message0: 'lumière de la queue %1', args0: [dd('Q', [['allumée', '1'], ['éteinte', '0']])] }, C.act),
      st({ type: 'jc_voix', message0: 'jouer mon enregistrement %1', args0: [dd('N', nums(1, 10).map(([t, v]) => ['n° ' + t, v]))], tooltip: 'Une phrase enregistrée dans l\'appli Wonder (Ma voix).' }, C.act),
      st({ type: 'jc_lum_arriere', message0: 'lumière arrière à %1 %', args0: [iv('N')] }, C.act),
      st({ type: 'jc_roule_vers', message0: 'rouler vers %1 degrés pendant %2 secondes %3', args0: [iv('CAP'), iv('S'), dd('V', [['vitesse moyenne', 'moyenne'], ['lentement', 'lente'], ['rapidement', 'rapide']])], tooltip: '0 = tout droit depuis le départ, 90 = à droite, 180 = en arrière.' }, C.act),
      { type: 'jc_bouton', message0: 'bouton %1 appuyé ?', args0: [dd('B', [['principal', '0'], ['1', '1'], ['2', '2'], ['3', '3']])], output: 'Boolean', colour: C.cap },
      /* Actions */
      st({ type: 'jc_lumiere', message0: 'allumer %1 en %2', args0: [dd('P', Object.entries(PARTIES).map(([k, v]) => [v, k])), dd('C', COUL_OPTS)] }, C.lum),
      st({ type: 'jc_son', message0: 'jouer le son %1', args0: [dd('S', SON_OPTS)] }, C.son),
      st({ type: 'jc_dire', message0: 'dire %1', args0: [iv('T', null)], tooltip: 'Le robot dit la phrase en français (voix de l\'ordinateur).' }, C.son),
      st({ type: 'jc_tete', message0: 'tourner la tête %1', args0: [dd('P', [['à gauche', 'gauche'], ['à droite', 'droite'], ['au centre', 'centre'], ['vers le haut', 'haut'], ['vers le bas', 'bas']])] }, C.act),
      st({ type: 'jc_animation', message0: 'animation : %1', args0: [dd('A', Object.entries(JC.ANIMATIONS).map(([k, v]) => [v, k]))] }, C.act)
    ]);
    /* Visage : la liste suit les animations créées dans l'atelier du visage. */
    Blockly.Blocks.jc_visage = {
      init() {
        const champ = new Blockly.FieldDropdown(function () {
          const o = Object.entries(JC.visages()).map(([k, v]) => [v.nom, k]), cur = this && this.getValue && this.getValue();
          if (cur && !o.some(x => x[1] === cur)) o.push([cur + ' (absent)', cur]);
          return o;
        });
        this.appendDummyInput().appendField('visage :').appendField(champ, 'V');
        this.setPreviousStatement(true); this.setNextStatement(true); this.setColour(C.act);
        this.setTooltip('Joue une animation sur l\'œil du robot (atelier du visage dans la télécommande).');
      }
    };
    /* « répéter indéfiniment » ne peut pas avoir de suite. */
    Blockly.Blocks.jc_toujours.init = (function (init) { return function () { init.call(this); this.setNextStatement(false); }; })(Blockly.Blocks.jc_toujours.init);
  }

  const sh = n => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
  function boiteOutils(niveau, profil) {
    const cap = profil.capacites, capteurs = cap.capteurs || [];
    if (niveau === 'debutant') {
      return { kind: 'categoryToolbox', contents: [
        { kind: 'category', name: 'Départ', colour: C.ev, contents: [{ kind: 'block', type: 'jc_depart' }, { kind: 'block', type: 'jc_fin' }] },
        { kind: 'category', name: 'Bouger', colour: C.dep, contents: ['jc_av_s', 'jc_re_s', 'jc_ga_s', 'jc_dr_s', 'jc_dt_s'].map(type => ({ kind: 'block', type })) },
        { kind: 'category', name: 'Répéter', colour: C.ctl, contents: [{ kind: 'block', type: 'jc_rep_s' }, { kind: 'block', type: 'jc_att_s' }] },
        ...(cap.lumieres.length ? [{ kind: 'category', name: 'Lumières', colour: C.lum, contents: [{ kind: 'block', type: 'jc_lum_s' }] }] : []),
        ...(cap.sons ? [{ kind: 'category', name: 'Sons', colour: C.son, contents: [{ kind: 'block', type: 'jc_son_s' }] }] : [])
      ] };
    }
    const capt = [];
    if (capteurs.includes('obstacle')) capt.push({ kind: 'block', type: 'jc_obstacle' });
    if (capteurs.includes('objet')) capt.push({ kind: 'block', type: 'jc_objet' });
    if (capteurs.includes('couleur')) capt.push({ kind: 'block', type: 'jc_couleur_sol' });
    if (capteurs.includes('bouton')) capt.push({ kind: 'block', type: 'jc_bouton' });
    if (capteurs.includes('choc')) capt.push({ kind: 'block', type: 'jc_choc' });
    if (capteurs.includes('distance')) capt.push({ kind: 'block', type: 'jc_distance' });
    if (capteurs.includes('souleve')) capt.push({ kind: 'block', type: 'jc_souleve' });
    if (capteurs.includes('bruit')) capt.push({ kind: 'block', type: 'jc_bruit' });
    if (capteurs.includes('proximite')) capt.push({ kind: 'block', type: 'jc_proximite' });
    if (capteurs.includes('volume')) capt.push({ kind: 'block', type: 'jc_volume' });
    const comp = cap.competences || [], special = [];
    if (comp.includes('teteAngle')) special.push({ kind: 'block', type: 'jc_tete_angle', inputs: { N: sh(30) } });
    if (comp.includes('oeil')) special.push({ kind: 'block', type: 'jc_oeil_m' }, { kind: 'block', type: 'jc_visage' });
    if (comp.includes('queue')) special.push({ kind: 'block', type: 'jc_queue' });
    if (comp.includes('voix')) special.push({ kind: 'block', type: 'jc_voix' });
    if (comp.includes('lumiereArriere')) special.push({ kind: 'block', type: 'jc_lum_arriere', inputs: { N: sh(100) } });
    if (comp.includes('rouleVers')) special.push({ kind: 'block', type: 'jc_roule_vers', inputs: { CAP: sh(90), S: sh(2) } });
    const actions = [];
    if (cap.lumieres.length) actions.push({ kind: 'block', type: 'jc_lumiere' });
    if (cap.sons) actions.push({ kind: 'block', type: 'jc_son' });
    if (cap.parole) actions.push({ kind: 'block', type: 'jc_dire', inputs: { T: { shadow: { type: 'text', fields: { TEXT: 'Bonjour !' } } } } });
    if (cap.tete) actions.push({ kind: 'block', type: 'jc_tete' });
    if (cap.animation) actions.push({ kind: 'block', type: 'jc_animation' });
    const ev = [{ kind: 'block', type: 'jc_depart' }, { kind: 'block', type: 'jc_fin' }];
    if (capteurs.includes('bouton')) ev.push({ kind: 'block', type: 'jc_quand_bouton' });
    if (capteurs.includes('obstacle')) ev.push({ kind: 'block', type: 'jc_quand_obstacle' });
    return { kind: 'categoryToolbox', contents: [
      { kind: 'category', name: 'Événements', colour: C.ev, contents: ev },
      { kind: 'category', name: 'Déplacements', colour: C.dep, contents: [
        { kind: 'block', type: 'jc_avancer', inputs: { N: sh(1) } }, { kind: 'block', type: 'jc_reculer', inputs: { N: sh(1) } },
        { kind: 'block', type: 'jc_avancer_duree', inputs: { N: sh(2) } }, { kind: 'block', type: 'jc_tourner', inputs: { N: sh(90) } },
        { kind: 'block', type: 'jc_demitour' }, { kind: 'block', type: 'jc_arreter' }] },
      { kind: 'category', name: 'Contrôle', colour: C.ctl, contents: [
        { kind: 'block', type: 'jc_attendre', inputs: { N: sh(1) } }, { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: sh(4) } },
        { kind: 'block', type: 'jc_toujours' }, { kind: 'block', type: 'controls_if' }, { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
        { kind: 'block', type: 'controls_whileUntil' }, { kind: 'block', type: 'jc_attendre_que' }] },
      ...(capt.length ? [{ kind: 'category', name: 'Capteurs', colour: C.cap, contents: capt }] : []),
      ...(actions.length ? [{ kind: 'category', name: 'Actions', colour: C.act, contents: actions }] : []),
      ...(special.length ? [{ kind: 'category', name: 'Spécial ' + profil.nom, colour: '#0f766e', contents: special }] : []),
      { kind: 'category', name: 'Logique', categorystyle: 'logic_category', contents: [
        { kind: 'block', type: 'logic_negate' }, { kind: 'block', type: 'logic_operation' }, { kind: 'block', type: 'logic_compare' }, { kind: 'block', type: 'logic_boolean' }] },
      { kind: 'category', name: 'Nombres', categorystyle: 'math_category', contents: [
        { kind: 'block', type: 'math_number' }, { kind: 'block', type: 'math_arithmetic', inputs: { A: sh(360), B: sh(4) } },
        { kind: 'block', type: 'math_random_int', inputs: { FROM: sh(1), TO: sh(6) } }] },
      { kind: 'category', name: 'Variables', categorystyle: 'variable_category', custom: 'VARIABLE' },
      { kind: 'category', name: 'Mes blocs', categorystyle: 'procedure_category', custom: 'PROCEDURE' }
    ] };
  }

  /* ---------- Blocs -> format commun ---------- */
  const nomPropre = s => { let n = JC.norm(s).replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, ''); if (!n || /^\d/.test(n)) n = 'v_' + n; return n; };
  function expr(b, def = 0) {
    if (!b) return def;
    switch (b.type) {
      case 'math_number': return JC.nb(b.getFieldValue('NUM'));
      case 'text': return String(b.getFieldValue('TEXT'));
      case 'variables_get': return { v: nomPropre(b.getField('VAR').getText()) };
      case 'math_arithmetic': {
        const op = { ADD: '+', MINUS: '-', MULTIPLY: '*', DIVIDE: '/' }[b.getFieldValue('OP')] || '*';
        return { op, a: expr(b.getInputTargetBlock('A')), b: expr(b.getInputTargetBlock('B')) };
      }
      case 'jc_distance': return { capteur: 'distance' };
      case 'jc_volume': return { capteur: 'volume' };
      case 'jc_proximite': return { capteur: 'proximite', cote: b.getFieldValue('C') };
      case 'math_random_int': return { hasard: [expr(b.getInputTargetBlock('FROM'), 1), expr(b.getInputTargetBlock('TO'), 6)] };
    }
    return def;
  }
  function cond(b) {
    if (!b) return false;
    switch (b.type) {
      case 'jc_obstacle': return { capteur: 'obstacle', ou: b.getFieldValue('O') };
      case 'jc_objet': return { capteur: 'objet' };
      case 'jc_choc': return { capteur: 'choc' };
      case 'jc_souleve': return { capteur: 'souleve' };
      case 'jc_bruit': return { capteur: 'bruit' };
      case 'jc_couleur_sol': return { capteur: 'couleur', c: b.getFieldValue('C') };
      case 'jc_bouton': return { capteur: 'bouton', n: +b.getFieldValue('B') };
      case 'logic_boolean': return b.getFieldValue('BOOL') === 'TRUE';
      case 'logic_negate': return { non: cond(b.getInputTargetBlock('BOOL')) };
      case 'logic_operation': { const a = cond(b.getInputTargetBlock('A')), c = cond(b.getInputTargetBlock('B')); return b.getFieldValue('OP') === 'AND' ? { et: [a, c] } : { ou: [a, c] }; }
      case 'logic_compare': {
        const a = expr(b.getInputTargetBlock('A')), c = expr(b.getInputTargetBlock('B'));
        switch (b.getFieldValue('OP')) {
          case 'EQ': return { cmp: '=', a, b: c }; case 'NEQ': return { non: { cmp: '=', a, b: c } };
          case 'LT': return { cmp: '<', a, b: c }; case 'GT': return { cmp: '>', a, b: c };
          case 'LTE': return { non: { cmp: '>', a, b: c } }; case 'GTE': return { non: { cmp: '<', a, b: c } };
        }
      }
    }
    return false;
  }
  function chaine(b) { const out = []; while (b) { if (b.isEnabled()) { const i = instr(b); if (i) out.push(i); } b = b.getNextBlock(); } return out; }
  function instr(b) {
    const src = b.id, f = n => b.getFieldValue(n), e = (n, d) => expr(b.getInputTargetBlock(n), d), corps = n => chaine(b.getInputTargetBlock(n));
    switch (b.type) {
      case 'jc_av_s': return { op: 'avancer', n: +f('N'), sens: 1, unite: 'case', src };
      case 'jc_re_s': return { op: 'avancer', n: +f('N'), sens: -1, unite: 'case', src };
      case 'jc_ga_s': return { op: 'tourner', deg: -90, src };
      case 'jc_dr_s': return { op: 'tourner', deg: 90, src };
      case 'jc_dt_s': case 'jc_demitour': return { op: 'tourner', deg: 180, src };
      case 'jc_rep_s': return { op: 'repeter', n: +f('N'), corps: corps('DO'), src };
      case 'jc_att_s': return { op: 'attendre', s: +f('S'), src };
      case 'jc_lum_s': return { op: 'lumiere', partie: 'tout', couleur: f('C'), src };
      case 'jc_son_s': case 'jc_son': return { op: 'son', cle: f('S'), src };
      case 'jc_fin': return { op: 'fin', src };
      case 'jc_avancer': { const o = { op: 'avancer', n: e('N', 1), sens: 1, unite: 'case', src }; if (f('V') !== 'moyenne') o.vitesse = f('V'); return o; }
      case 'jc_reculer': return { op: 'avancer', n: e('N', 1), sens: -1, unite: 'case', src };
      case 'jc_avancer_duree': return { op: 'avancer', n: e('N', 1), sens: 1, unite: 's', src };
      case 'jc_tourner': { const d = e('N', 90), s = +f('D'); return { op: 'tourner', deg: typeof d === 'number' ? d * s : (s < 0 ? { op: '*', a: d, b: -1 } : d), src }; }
      case 'jc_arreter': return { op: 'stop', src };
      case 'jc_attendre': return { op: 'attendre', s: e('N', 1), src };
      case 'controls_repeat_ext': return { op: 'repeter', n: e('TIMES', 0), corps: corps('DO'), src };
      case 'jc_toujours': return { op: 'repeter', n: null, corps: corps('DO'), src };
      case 'controls_whileUntil': { const c = cond(b.getInputTargetBlock('BOOL')); return { op: 'tantque', cond: f('MODE') === 'UNTIL' ? { non: c } : c, corps: corps('DO'), src }; }
      case 'jc_attendre_que': return { op: 'attendreQue', cond: cond(b.getInputTargetBlock('B')), src };
      case 'controls_if': {
        let k = 0; const branches = [];
        while (b.getInput('IF' + k)) { branches.push([cond(b.getInputTargetBlock('IF' + k)), corps('DO' + k)]); k++; }
        let sinon = b.getInput('ELSE') ? corps('ELSE') : null;
        for (let j = branches.length - 1; j > 0; j--) sinon = [{ op: 'si', cond: branches[j][0], alors: branches[j][1], sinon, src }];
        return { op: 'si', cond: branches[0][0], alors: branches[0][1], sinon, src };
      }
      case 'jc_lumiere': return { op: 'lumiere', partie: f('P'), couleur: f('C'), src };
      case 'jc_dire': return { op: 'dire', texte: e('T', ''), src };
      case 'jc_tete': return { op: 'tete', pos: f('P'), src };
      case 'jc_animation': return { op: 'animation', nom: f('A'), src };
      case 'variables_set': return { op: 'variable', nom: nomPropre(b.getField('VAR').getText()), val: e('VALUE', 0), src };
      case 'math_change': return { op: 'changer', nom: nomPropre(b.getField('VAR').getText()), de: e('DELTA', 1), src };
      case 'procedures_callnoreturn': return { op: 'appel', nom: nomPropre(f('NAME')), src };
      case 'jc_tete_angle': return { op: 'teteAngle', deg: e('N', 0), src };
      case 'jc_oeil_m': return { op: 'oeil', motif: f('M'), src };
      case 'jc_visage': return { op: 'visage', nom: f('V'), src };
      case 'jc_queue': return { op: 'queue', on: f('Q') === '1', src };
      case 'jc_voix': return { op: 'voix', n: +f('N'), src };
      case 'jc_lum_arriere': return { op: 'lumiereArriere', v: e('N', 100), src };
      case 'jc_roule_vers': { const o = { op: 'rouleVers', cap: e('CAP', 0), s: e('S', 1), src }; if (f('V') !== 'moyenne') o.vitesse = f('V'); return o; }
    }
    return null;
  }
  function versIR(ws) {
    const prog = JC.IR.vide(); const tops = ws.getTopBlocks(true);
    let depart = false; const libres = [];
    tops.forEach(t => {
      if (!t.isEnabled()) return;
      if (t.type === 'jc_depart') { depart = true; prog.principal.push(...chaine(t.getNextBlock())); }
      else if (t.type === 'jc_quand_bouton') prog.evenements.push({ type: 'bouton', n: +t.getFieldValue('B'), corps: chaine(t.getNextBlock()) });
      else if (t.type === 'jc_quand_obstacle') prog.evenements.push({ type: 'obstacle', corps: chaine(t.getNextBlock()) });
      else if (t.type === 'procedures_defnoreturn') prog.procedures[nomPropre(t.getFieldValue('NAME'))] = chaine(t.getInputTargetBlock('STACK'));
      else if (t.previousConnection) libres.push(t);
    });
    if (!depart && !prog.evenements.length) libres.forEach(t => prog.principal.push(...chaine(t)));
    return { prog, ignores: depart ? libres.length : 0 };
  }

  /* ---------- Format commun -> blocs ---------- */
  function versBlocs(prog, niveau) {
    const vars = new Map(); const varId = n => { if (!vars.has(n)) vars.set(n, 'var_' + n); return vars.get(n); };
    const deb = niveau === 'debutant';
    const ex = e => {
      if (typeof e === 'number') return { shadow: { type: 'math_number', fields: { NUM: e } } };
      if (typeof e === 'string') return { shadow: { type: 'text', fields: { TEXT: e } } };
      return { block: exB(e), shadow: { type: 'math_number', fields: { NUM: 0 } } };
    };
    const exB = e => {
      if (typeof e === 'number') return { type: 'math_number', fields: { NUM: e } };
      if (typeof e === 'string') return { type: 'text', fields: { TEXT: e } };
      if (e && e.v !== undefined) return { type: 'variables_get', fields: { VAR: { id: varId(e.v) } } };
      if (e && e.capteur === 'distance') return { type: 'jc_distance' };
      if (e && e.capteur === 'volume') return { type: 'jc_volume' };
      if (e && e.capteur === 'proximite') return { type: 'jc_proximite', fields: { C: e.cote } };
      if (e && e.hasard) return { type: 'math_random_int', inputs: { FROM: ex(e.hasard[0]), TO: ex(e.hasard[1]) } };
      if (e && e.op) return { type: 'math_arithmetic', fields: { OP: { '+': 'ADD', '-': 'MINUS', '*': 'MULTIPLY', '/': 'DIVIDE' }[e.op] }, inputs: { A: ex(e.a), B: ex(e.b) } };
      return { type: 'math_number', fields: { NUM: 0 } };
    };
    const co = c => {
      if (c === true || c === false) return { type: 'logic_boolean', fields: { BOOL: c ? 'TRUE' : 'FALSE' } };
      if (!c) return null;
      if (c.non) return { type: 'logic_negate', inputs: { BOOL: { block: co(c.non) } } };
      if (c.et || Array.isArray(c.ou)) { const [a, b] = c.et || c.ou; return { type: 'logic_operation', fields: { OP: c.et ? 'AND' : 'OR' }, inputs: { A: { block: co(a) }, B: { block: co(b) } } }; }
      if (c.cmp) return { type: 'logic_compare', fields: { OP: { '=': 'EQ', '<': 'LT', '>': 'GT' }[c.cmp] }, inputs: { A: { block: exB(c.a) }, B: { block: exB(c.b) } } };
      switch (c.capteur) {
        case 'obstacle': return { type: 'jc_obstacle', fields: { O: c.ou || 'devant' } };
        case 'objet': return { type: 'jc_objet' };
        case 'choc': return { type: 'jc_choc' };
        case 'souleve': return { type: 'jc_souleve' };
        case 'bruit': return { type: 'jc_bruit' };
        case 'couleur': return { type: 'jc_couleur_sol', fields: { C: c.c } };
        case 'bouton': return { type: 'jc_bouton', fields: { B: String(c.n || 0) } };
      }
      return null;
    };
    const inp = b => b ? { block: b } : undefined;
    const ch = liste => { let first = null, prev = null; (liste || []).forEach(i => { const b = bl(i); if (!b) return; if (prev) prev.next = { block: b }; else first = b; prev = b; }); return first; };
    const nEntier = (n, a, b) => typeof n === 'number' && Number.isInteger(n) && n >= a && n <= b;
    function bl(i) {
      switch (i.op) {
        case 'avancer':
          if (deb && i.unite !== 's' && nEntier(i.n, 1, 9) && !i.vitesse) return { type: i.sens < 0 ? 'jc_re_s' : 'jc_av_s', fields: { N: String(i.n) } };
          if (i.unite === 's') return { type: 'jc_avancer_duree', inputs: { N: ex(i.n) } };
          if (i.sens < 0) return { type: 'jc_reculer', inputs: { N: ex(i.n) } };
          return { type: 'jc_avancer', fields: { V: i.vitesse || 'moyenne' }, inputs: { N: ex(i.n) } };
        case 'tourner':
          if (i.deg === 180 || i.deg === -180) return { type: deb ? 'jc_dt_s' : 'jc_demitour' };
          if (deb && (i.deg === 90 || i.deg === -90)) return { type: i.deg > 0 ? 'jc_dr_s' : 'jc_ga_s' };
          if (typeof i.deg === 'number') return { type: 'jc_tourner', fields: { D: i.deg < 0 ? '-1' : '1' }, inputs: { N: ex(Math.abs(i.deg)) } };
          return { type: 'jc_tourner', fields: { D: '1' }, inputs: { N: ex(i.deg) } };
        case 'attendre': return deb && nEntier(i.s, 1, 5) ? { type: 'jc_att_s', fields: { S: String(i.s) } } : { type: 'jc_attendre', inputs: { N: ex(i.s) } };
        case 'repeter':
          if (i.n == null) return { type: 'jc_toujours', inputs: { DO: inp(ch(i.corps)) } };
          if (deb && nEntier(i.n, 2, 10)) return { type: 'jc_rep_s', fields: { N: String(i.n) }, inputs: { DO: inp(ch(i.corps)) } };
          return { type: 'controls_repeat_ext', inputs: { TIMES: ex(i.n), DO: inp(ch(i.corps)) } };
        case 'si': {
          const o = { type: 'controls_if', inputs: { IF0: inp(co(i.cond)), DO0: inp(ch(i.alors)) } };
          if (i.sinon && i.sinon.length) { o.extraState = { hasElse: true }; o.inputs.ELSE = inp(ch(i.sinon)); }
          return o;
        }
        case 'tantque': return { type: 'controls_whileUntil', fields: { MODE: 'WHILE' }, inputs: { BOOL: inp(co(i.cond)), DO: inp(ch(i.corps)) } };
        case 'attendreQue': return { type: 'jc_attendre_que', inputs: { B: inp(co(i.cond)) } };
        case 'lumiere': return deb && i.partie === 'tout' ? { type: 'jc_lum_s', fields: { C: i.couleur } } : { type: 'jc_lumiere', fields: { P: i.partie, C: i.couleur } };
        case 'son': return { type: deb ? 'jc_son_s' : 'jc_son', fields: { S: i.cle } };
        case 'dire': return { type: 'jc_dire', inputs: { T: typeof i.texte === 'string' ? { shadow: { type: 'text', fields: { TEXT: i.texte } } } : { block: exB(i.texte) } } };
        case 'tete': return { type: 'jc_tete', fields: { P: i.pos } };
        case 'animation': return { type: 'jc_animation', fields: { A: i.nom } };
        case 'stop': return { type: 'jc_arreter' };
        case 'fin': return { type: 'jc_fin' };
        case 'variable': return { type: 'variables_set', fields: { VAR: { id: varId(i.nom) } }, inputs: { VALUE: { block: exB(i.val) } } };
        case 'changer': return { type: 'math_change', fields: { VAR: { id: varId(i.nom) } }, inputs: { DELTA: ex(i.de) } };
        case 'appel': return { type: 'procedures_callnoreturn', extraState: { name: i.nom } };
        case 'teteAngle': return { type: 'jc_tete_angle', inputs: { N: ex(i.deg) } };
        case 'oeil': return { type: 'jc_oeil_m', fields: { M: i.motif } };
        case 'visage': return { type: 'jc_visage', fields: { V: i.nom } };
        case 'queue': return { type: 'jc_queue', fields: { Q: i.on ? '1' : '0' } };
        case 'voix': return { type: 'jc_voix', fields: { N: String(i.n) } };
        case 'lumiereArriere': return { type: 'jc_lum_arriere', inputs: { N: ex(i.v) } };
        case 'rouleVers': return { type: 'jc_roule_vers', fields: { V: i.vitesse || 'moyenne' }, inputs: { CAP: ex(i.cap), S: ex(i.s) } };
      }
      return null;
    }
    const blocks = [];
    Object.entries(prog.procedures).forEach(([nom, corps], k) => blocks.push({ type: 'procedures_defnoreturn', x: 560, y: 40 + k * 220, fields: { NAME: nom }, inputs: { STACK: inp(ch(corps)) } }));
    const d = { type: 'jc_depart', x: 40, y: 40 }; const p = ch(prog.principal); if (p) d.next = { block: p }; blocks.unshift(d);
    prog.evenements.forEach((e, k) => {
      const h = e.type === 'bouton' ? { type: 'jc_quand_bouton', fields: { B: String(e.n) } } : { type: 'jc_quand_obstacle' };
      h.x = 330; h.y = 40 + k * 200; const c = ch(e.corps); if (c) h.next = { block: c }; blocks.push(h);
    });
    const json = { blocks: { languageVersion: 0, blocks } };
    if (vars.size) json.variables = [...vars].map(([name, id]) => ({ name, id }));
    return json;
  }

  /* ---------- Mode ---------- */
  let ws = null, niveau = 'avance', profil = null, suspendu = false;
  const Mode = JC.ModeBlocs = {
    id: 'blocs', nom: 'Blocs',
    monter(conteneur) {
      definirBlocs();
      conteneur.innerHTML = '<div class="blocs-zone" id="blocsZone"></div>';
      niveau = JC.reglages.get('niveau'); profil = JC.app.profil();
      ws = Blockly.inject('blocsZone', {
        toolbox: boiteOutils(niveau, profil), renderer: 'zelos', media: JC.MEDIA_BLOCKLY, sounds: false,
        trashcan: JC.MEDIA_BLOCKLY !== null, zoom: { controls: JC.MEDIA_BLOCKLY !== null, wheel: true, startScale: niveau === 'debutant' ? 1.1 : .85, pinch: true },
        grid: { spacing: 24, length: 2, colour: '#dfe7e1', snap: true }, move: { scrollbars: true, drag: true, wheel: false },
        theme: Blockly.Theme.defineTheme('jecode', { base: Blockly.Themes.Classic, fontStyle: { family: 'Lexend, system-ui, sans-serif', weight: '600', size: 12 }, componentStyles: { workspaceBackgroundColour: 'transparent' } })
      });
      ws.addChangeListener(e => {
        if (!e.isUiEvent && !suspendu) JC.bus.emit('modifie', 'blocs');
        /* 4 à 7 ans : le bloc déposé est lu à voix haute */
        if (!suspendu && niveau === 'debutant' && e.type === Blockly.Events.BLOCK_CREATE) { const b = ws.getBlockById(e.blockId); if (b) JC.lire(b.toString().replace(/[?]/g, '')); }
      });
      this.charger(null);
    },
    redimensionner() { if (ws) Blockly.svgResize(ws); },
    ws: () => ws,
    etat() { return ws ? Blockly.serialization.workspaces.save(ws) : null; },
    charger(etat) {
      if (!ws) return; suspendu = true;
      try { ws.clear(); Blockly.serialization.workspaces.load(etat || { blocks: { languageVersion: 0, blocks: [{ type: 'jc_depart', x: 40, y: 40 }] } }, ws); }
      catch (e) { console.error(e); ws.clear(); Blockly.serialization.workspaces.load({ blocks: { languageVersion: 0, blocks: [{ type: 'jc_depart', x: 40, y: 40 }] } }, ws); }
      suspendu = false;
    },
    versIR() { const r = versIR(ws); return { prog: r.prog, avis: r.ignores ? [r.ignores + ' groupe(s) de blocs non attachés au Départ sont ignorés.'] : [] }; },
    depuisIR(prog) { this.charger(versBlocs(prog, niveau)); return []; },
    versBlocsJSON: versBlocs,
    surligner(src) { if (ws) ws.highlightBlock(src || null); },
    adapter(nouveauNiveau, nouveauProfil) {
      niveau = nouveauNiveau; profil = nouveauProfil;
      if (ws) { ws.updateToolbox(boiteOutils(niveau, profil)); ws.setScale(niveau === 'debutant' ? 1.1 : .85); }
    }
  };
})(window.JC);
