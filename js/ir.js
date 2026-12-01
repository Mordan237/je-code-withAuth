/* Je Code — format commun des programmes (« représentation intermédiaire »).

   Tous les modes (blocs, flèches, tracé, texte) produisent ce format, et le
   moteur n'exécute que lui. Un programme :
     { principal: [instr...], evenements: [{type:'bouton', n, corps}|{type:'obstacle', corps}],
       procedures: { nom: [instr...] } }

   Instructions (champ src facultatif = repère dans le mode d'origine, pour surligner) :
     avancer {n: Expr, sens: 1|-1, unite: 'case'|'s', vitesse?: 'lente'|'moyenne'|'rapide'}
     tourner {deg: Expr}             positif = vers la droite
     attendre {s: Expr}
     repeter {n: Expr|null, corps}   n null = indéfiniment
     si {cond, alors, sinon|null}
     tantque {cond, corps}
     attendreQue {cond}
     lumiere {partie, couleur}       couleur 'eteint' = éteindre
     son {cle}      dire {texte: Expr}      tete {pos}      animation {nom}
     stop                            arrête les roues
     fin                             termine le programme
     variable {nom, val: Expr}       changer {nom, de: Expr}       appel {nom}
   Compétences propres à certains robots :
     teteAngle {deg: Expr}           tête vers la droite (+) ou la gauche (−), en degrés (Dash)
     visage {nom}   animation de l'œil (JC.visages() : de base ou créée en classe)
     oeil {motif}   queue {on}   voix {n}  (mes enregistrements 1 à 10, Dash et Dot)
     lumiereArriere {v: Expr}        0 à 100 % (Sphero)
     rouleVers {cap: Expr, s: Expr, vitesse?}   cap absolu depuis le départ (Sphero)

   Expressions : nombre | texte | {v: nom} | {op: '+'|'-'|'*'|'/', a, b} | {hasard: [a, b]}
                 | {capteur: 'distance'}  (cases libres devant le robot)
                 | {capteur: 'proximite', cote: 'gauche'|'droite'|'arriere'} (0 à 255) | {capteur: 'volume'} (micro, 0 à 255)
   Conditions  : {capteur:'obstacle', ou:'devant'|'derriere'} | {capteur:'objet'} | {capteur:'choc'}
                 | {capteur:'souleve'} | {capteur:'bruit'}
                 | {capteur:'couleur', c} | {capteur:'bouton', n} | {non: C}
                 | {et: [A, B]} | {ou: [A, B]} | {cmp: '<'|'>'|'=', a, b} | true | false
   Attention : dans un capteur, « ou » est un texte (devant/derrière) ; un OU logique
   est toujours un tableau. Tester avec Array.isArray(c.ou). */
(function (JC) {
  'use strict';
  const IR = JC.IR = {};

  IR.vide = () => ({ principal: [], evenements: [], procedures: {} });
  IR.estVide = p => !p || (!p.principal.length && !p.evenements.length && !Object.keys(p.procedures).length);

  /* Parcourt toutes les instructions (pour compter, chercher, etc.). */
  IR.parcourir = function (prog, fn) {
    const visite = liste => (liste || []).forEach(i => {
      fn(i); visite(i.corps); visite(i.alors); visite(i.sinon);
    });
    visite(prog.principal); prog.evenements.forEach(e => visite(e.corps));
    Object.values(prog.procedures).forEach(visite);
  };
  IR.compter = prog => { let n = 0; IR.parcourir(prog, () => n++); return n; };
  IR.utiliseVariables = prog => { let oui = false; IR.parcourir(prog, i => { if (i.op === 'variable' || i.op === 'changer' || exprAVar(i.n) || exprAVar(i.deg) || exprAVar(i.s)) oui = true; }); return oui; };
  function exprAVar(e) { return e && typeof e === 'object' && (e.v !== undefined || exprAVar(e.a) || exprAVar(e.b) || (e.hasard && (exprAVar(e.hasard[0]) || exprAVar(e.hasard[1])))); }

  /* ---------- Vers le langage texte simplifié ---------- */
  const PARTIES_TXT = { tout: 'TOUT', cou: 'LE COU', oreilles: 'LES OREILLES', tete: 'LA TÊTE' };
  const POS_TETE = { gauche: 'À GAUCHE', droite: 'À DROITE', centre: 'AU CENTRE', haut: 'EN HAUT', bas: 'EN BAS' };
  IR.exprTexte = function exprTexte(e) {
    if (e == null) return '0';
    if (typeof e === 'number') return JC.fmt(e).replace(',', '.') === String(e) ? String(e) : String(e);
    if (typeof e === 'string') return '"' + e.replace(/"/g, "'") + '"';
    if (e.v !== undefined) return e.v;
    if (e.capteur === 'distance') return 'DISTANCE';
    if (e.capteur === 'volume') return 'VOLUME';
    if (e.capteur === 'proximite') return 'PROXIMITÉ ' + ({ gauche: 'GAUCHE', droite: 'DROITE', arriere: 'ARRIÈRE' }[e.cote] || 'GAUCHE');
    if (e.hasard) return 'HASARD ' + exprTexte(e.hasard[0]) + ' À ' + exprTexte(e.hasard[1]);
    if (e.op) return '(' + exprTexte(e.a) + ' ' + e.op + ' ' + exprTexte(e.b) + ')';
    return '0';
  };
  IR.condTexte = function condTexte(c) {
    if (c === true) return 'VRAI'; if (c === false || c == null) return 'FAUX';
    if (c.non) return 'PAS ' + condTexte(c.non);
    if (c.et) return condTexte(c.et[0]) + ' ET ' + condTexte(c.et[1]);
    if (Array.isArray(c.ou)) return condTexte(c.ou[0]) + ' OU ' + condTexte(c.ou[1]);
    if (c.cmp) return IR.exprTexte(c.a) + ' ' + c.cmp + ' ' + IR.exprTexte(c.b);
    switch (c.capteur) {
      case 'obstacle': return 'OBSTACLE ' + (c.ou === 'derriere' ? 'DERRIÈRE' : 'DEVANT');
      case 'objet': return 'OBJET';
      case 'choc': return 'CHOC';
      case 'souleve': return 'SOULEVÉ';
      case 'bruit': return 'BRUIT';
      case 'couleur': return 'COULEUR ' + (JC.NOMS_COULEURS[c.c] || c.c).toUpperCase();
      case 'bouton': return 'BOUTON ' + (c.n === 0 ? 'PRINCIPAL' : c.n);
    }
    return 'FAUX';
  };
  IR.versTexte = function (prog) {
    const L = [];
    const ligne = (ind, t) => L.push('  '.repeat(ind) + t);
    const bloc = (liste, ind) => (liste || []).forEach(i => instr(i, ind));
    function instr(i, ind) {
      const E = IR.exprTexte;
      switch (i.op) {
        case 'avancer': {
          const mot = i.sens < 0 ? 'RECULE' : 'AVANCE';
          if (i.unite === 's') ligne(ind, mot + ' PENDANT ' + E(i.n) + ' SECONDE' + (i.n === 1 ? '' : 'S'));
          else ligne(ind, mot + ' DE ' + E(i.n) + ' CASE' + (i.n === 1 ? '' : 'S'));
          if (i.vitesse && i.vitesse !== 'moyenne') L[L.length - 1] += ' ' + (i.vitesse === 'lente' ? 'LENTEMENT' : 'RAPIDEMENT');
          break;
        }
        case 'tourner': {
          const d = i.deg;
          if (d === 180 || d === -180) ligne(ind, 'DEMI-TOUR');
          else if (d === 90) ligne(ind, 'TOURNE À DROITE');
          else if (d === -90) ligne(ind, 'TOURNE À GAUCHE');
          else if (typeof d === 'number') ligne(ind, 'TOURNE À ' + (d < 0 ? 'GAUCHE' : 'DROITE') + ' DE ' + Math.abs(d) + ' DEGRÉS');
          else ligne(ind, 'TOURNE À DROITE DE ' + E(d) + ' DEGRÉS');
          break;
        }
        case 'attendre': ligne(ind, 'ATTENDS ' + E(i.s) + ' SECONDE' + (i.s === 1 ? '' : 'S')); break;
        case 'repeter': ligne(ind, i.n == null ? 'RÉPÈTE TOUJOURS' : 'RÉPÈTE ' + E(i.n) + ' FOIS'); bloc(i.corps, ind + 1); ligne(ind, 'FIN'); break;
        case 'si':
          ligne(ind, 'SI ' + IR.condTexte(i.cond) + ' ALORS'); bloc(i.alors, ind + 1);
          if (i.sinon && i.sinon.length) { ligne(ind, 'SINON'); bloc(i.sinon, ind + 1); }
          ligne(ind, 'FIN'); break;
        case 'tantque': ligne(ind, 'TANT QUE ' + IR.condTexte(i.cond)); bloc(i.corps, ind + 1); ligne(ind, 'FIN'); break;
        case 'attendreQue': ligne(ind, "ATTENDS JUSQU'À " + IR.condTexte(i.cond)); break;
        case 'lumiere':
          if (i.couleur === 'eteint') ligne(ind, 'ÉTEINS ' + (PARTIES_TXT[i.partie] || 'TOUT'));
          else ligne(ind, 'ALLUME ' + (PARTIES_TXT[i.partie] || 'TOUT') + ' EN ' + (JC.NOMS_COULEURS[i.couleur] || i.couleur).toUpperCase());
          break;
        case 'son': ligne(ind, 'SON ' + (JC.NOMS_SONS[i.cle] || i.cle).toUpperCase()); break;
        case 'dire': ligne(ind, 'DIS ' + E(i.texte)); break;
        case 'tete': ligne(ind, 'TÊTE ' + (POS_TETE[i.pos] || 'AU CENTRE')); break;
        case 'animation': ligne(ind, 'ANIMATION ' + i.nom.toUpperCase()); break;
        case 'stop': ligne(ind, 'ARRÊTE'); break;
        case 'fin': ligne(ind, 'FIN DU PROGRAMME'); break;
        case 'variable': ligne(ind, 'MÉMORISE ' + i.nom + ' = ' + E(i.val)); break;
        case 'changer': ligne(ind, 'AJOUTE ' + E(i.de) + ' À ' + i.nom); break;
        case 'appel': ligne(ind, 'FAIS ' + i.nom); break;
        case 'teteAngle': ligne(ind, 'TÊTE À ' + E(i.deg) + ' DEGRÉS'); break;
        case 'oeil': ligne(ind, 'ŒIL ' + ({ tout: 'TOUT', sourire: 'SOURIRE', alterne: 'ALTERNÉ', haut: 'HAUT', croix: 'CROIX', point: 'POINT', eteint: 'ÉTEINT' }[i.motif] || 'TOUT')); break;
        case 'visage': ligne(ind, 'VISAGE ' + String(i.nom).toUpperCase()); break;
        case 'queue': ligne(ind, i.on ? 'QUEUE ALLUMÉE' : 'QUEUE ÉTEINTE'); break;
        case 'voix': ligne(ind, 'MA VOIX ' + i.n); break;
        case 'lumiereArriere': ligne(ind, 'LUMIÈRE ARRIÈRE ' + E(i.v)); break;
        case 'rouleVers': ligne(ind, 'ROULE VERS ' + E(i.cap) + ' DEGRÉS PENDANT ' + E(i.s) + ' SECONDE' + (i.s === 1 ? '' : 'S') + (i.vitesse === 'lente' ? ' LENTEMENT' : i.vitesse === 'rapide' ? ' RAPIDEMENT' : '')); break;
      }
    }
    Object.entries(prog.procedures).forEach(([nom, corps]) => { ligne(0, 'BLOC ' + nom); bloc(corps, 1); ligne(0, 'FIN'); L.push(''); });
    bloc(prog.principal, 0);
    prog.evenements.forEach(e => {
      L.push('');
      ligne(0, e.type === 'bouton' ? 'QUAND BOUTON ' + (e.n === 0 ? 'PRINCIPAL' : e.n) : 'QUAND OBSTACLE');
      bloc(e.corps, 1); ligne(0, 'FIN');
    });
    return L.join('\n').replace(/^\n+/, '');
  };

  /* ---------- Aperçu Python (lecture seule) ---------- */
  IR.versPython = function (prog) {
    const L = ['from jecode import *', ''];
    const E = e => {
      if (e == null) return '0'; if (typeof e === 'number') return String(e); if (typeof e === 'string') return JSON.stringify(e);
      if (e.v !== undefined) return e.v; if (e.capteur === 'distance') return 'distance_devant()';
      if (e.capteur === 'volume') return 'volume_micro()'; if (e.capteur === 'proximite') return "proximite('" + e.cote + "')"; if (e.hasard) return 'hasard(' + E(e.hasard[0]) + ', ' + E(e.hasard[1]) + ')';
      if (e.op) return '(' + E(e.a) + ' ' + (e.op === '/' ? '/' : e.op) + ' ' + E(e.b) + ')'; return '0';
    };
    const C = c => {
      if (c === true) return 'True'; if (!c) return 'False';
      if (c.non) return 'not ' + C(c.non); if (c.et) return C(c.et[0]) + ' and ' + C(c.et[1]); if (Array.isArray(c.ou)) return C(c.ou[0]) + ' or ' + C(c.ou[1]);
      if (c.cmp) return E(c.a) + ' ' + (c.cmp === '=' ? '==' : c.cmp) + ' ' + E(c.b);
      return { obstacle: 'obstacle_' + (c.ou === 'derriere' ? 'derriere' : 'devant') + '()', objet: 'objet()', choc: 'choc()', souleve: 'souleve()', bruit: 'bruit()', couleur: "couleur_sol() == '" + c.c + "'", bouton: 'bouton(' + c.n + ')' }[c.capteur] || 'False';
    };
    const l = (ind, t) => L.push('    '.repeat(ind) + t);
    const bloc = (liste, ind) => { if (!liste || !liste.length) { l(ind, 'pass'); return; } liste.forEach(i => instr(i, ind)); };
    function instr(i, ind) {
      switch (i.op) {
        case 'avancer': l(ind, (i.sens < 0 ? 'reculer' : 'avancer') + (i.unite === 's' ? '_pendant' : '') + '(' + E(i.n) + (i.vitesse && i.vitesse !== 'moyenne' ? ", vitesse='" + i.vitesse + "'" : '') + ')'); break;
        case 'tourner': l(ind, typeof i.deg === 'number' && i.deg < 0 ? 'tourner_gauche(' + (-i.deg) + ')' : 'tourner_droite(' + E(i.deg) + ')'); break;
        case 'attendre': l(ind, 'attendre(' + E(i.s) + ')'); break;
        case 'repeter': l(ind, i.n == null ? 'while True:' : 'for _ in range(' + E(i.n) + '):'); bloc(i.corps, ind + 1); break;
        case 'si': l(ind, 'if ' + C(i.cond) + ':'); bloc(i.alors, ind + 1); if (i.sinon && i.sinon.length) { l(ind, 'else:'); bloc(i.sinon, ind + 1); } break;
        case 'tantque': l(ind, 'while ' + C(i.cond) + ':'); bloc(i.corps, ind + 1); break;
        case 'attendreQue': l(ind, 'while not (' + C(i.cond) + '):'); l(ind + 1, 'attendre(0.05)'); break;
        case 'lumiere': l(ind, "lumiere('" + i.partie + "', '" + i.couleur + "')"); break;
        case 'son': l(ind, "son('" + i.cle + "')"); break;
        case 'dire': l(ind, 'dire(' + E(i.texte) + ')'); break;
        case 'tete': l(ind, "tete('" + i.pos + "')"); break;
        case 'animation': l(ind, "animation('" + i.nom + "')"); break;
        case 'stop': l(ind, 'arreter()'); break;
        case 'fin': l(ind, 'fin()'); break;
        case 'variable': l(ind, i.nom + ' = ' + E(i.val)); break;
        case 'changer': l(ind, i.nom + ' += ' + E(i.de)); break;
        case 'appel': l(ind, i.nom + '()'); break;
        case 'teteAngle': l(ind, 'tete_angle(' + E(i.deg) + ')'); break;
        case 'oeil': l(ind, "oeil('" + i.motif + "')"); break;
        case 'visage': l(ind, "visage('" + i.nom + "')"); break;
        case 'queue': l(ind, 'queue(' + (i.on ? 'True' : 'False') + ')'); break;
        case 'voix': l(ind, 'ma_voix(' + i.n + ')'); break;
        case 'lumiereArriere': l(ind, 'lumiere_arriere(' + E(i.v) + ')'); break;
        case 'rouleVers': l(ind, 'rouler_vers(' + E(i.cap) + ', ' + E(i.s) + (i.vitesse && i.vitesse !== 'moyenne' ? ", vitesse='" + i.vitesse + "'" : '') + ')'); break;
      }
    }
    Object.entries(prog.procedures).forEach(([nom, corps]) => { l(0, 'def ' + nom + '():'); bloc(corps, 1); L.push(''); });
    prog.evenements.forEach(e => { l(0, e.type === 'bouton' ? '@quand_bouton(' + e.n + ')' : '@quand_obstacle'); l(0, 'def reaction_' + (e.type === 'bouton' ? 'bouton_' + e.n : 'obstacle') + '():'); bloc(e.corps, 1); L.push(''); });
    if (prog.principal.length) prog.principal.forEach(i => instr(i, 0)); else L.push('# (programme vide)');
    return L.join('\n');
  };

  /* ---------- Vers les flèches ----------
     Les flèches ne savent faire que des déplacements en cases entières,
     des quarts de tour, des demi-tours, des pauses et l'arrêt.
     Retourne {fleches, repetitions, limites: [messages]}. */
  IR.versFleches = function (prog) {
    const limites = new Set(); const out = [];
    const MAX = 80;
    let repetitions = 1, liste = prog.principal;
    if (liste.length === 1 && liste[0].op === 'repeter' && typeof liste[0].n === 'number' && liste[0].n > 1 && liste[0].n <= 20) {
      repetitions = liste[0].n; liste = liste[0].corps;
    }
    function ajoute(t, n) {
      const der = out[out.length - 1];
      if (der && der.t === t && (t === 'av' || t === 're' || t === 'att') && der.n + n <= 9) der.n += n; else out.push({ t, n });
    }
    function visite(l) {
      for (const i of l) {
        if (out.length > MAX) { limites.add('Le programme est trop long pour être affiché en flèches (plus de ' + MAX + ' flèches).'); return; }
        switch (i.op) {
          case 'avancer':
            if (i.unite === 's') { limites.add('« Avancer pendant … secondes » n\'existe pas en flèches : converti en cases (environ).'); }
            if (typeof i.n !== 'number') { limites.add('Les distances calculées avec des variables ne peuvent pas devenir des flèches.'); break; }
            {
              let n = i.unite === 's' ? Math.round(i.n * JC.VITESSES[i.vitesse || 'moyenne'] / JC.reglages.get('caseCm')) : i.n;
              if (n !== Math.round(n)) limites.add('Les distances non entières sont arrondies à la case la plus proche.');
              n = Math.round(n); if (n > 0) ajoute(i.sens < 0 ? 're' : 'av', n);
            }
            break;
          case 'tourner': {
            if (typeof i.deg !== 'number') { limites.add('Les angles calculés avec des variables ne peuvent pas devenir des flèches.'); break; }
            let d = ((Math.round(i.deg / 90) * 90) % 360 + 360) % 360;
            if (i.deg % 90 !== 0) limites.add('Les flèches ne tournent que par quarts de tour : les angles ont été arrondis à 90°.');
            if (d === 90) out.push({ t: 'dr', n: 1 }); else if (d === 270) out.push({ t: 'ga', n: 1 }); else if (d === 180) out.push({ t: i.deg < 0 ? 'dtg' : 'dt', n: 1 });
            break;
          }
          case 'attendre': if (typeof i.s === 'number') ajoute('att', Math.max(1, Math.round(i.s))); break;
          case 'stop': case 'fin': out.push({ t: 'stop', n: 1 }); break;
          case 'repeter':
            if (typeof i.n === 'number' && i.n > 0 && i.n <= 12) { for (let k = 0; k < i.n; k++) visite(i.corps); }
            else limites.add('Les répétitions infinies ou calculées ne peuvent pas devenir des flèches.');
            break;
          case 'appel': if (prog.procedures[i.nom]) visite(prog.procedures[i.nom]); break;
          case 'si': case 'tantque': case 'attendreQue': limites.add('Les conditions (SI, TANT QUE, capteurs) n\'existent pas en flèches : elles ont été retirées.'); break;
          case 'variable': case 'changer': limites.add('Les variables n\'existent pas en flèches : elles ont été retirées.'); break;
          default: limites.add('Les lumières, les sons et les autres actions n\'existent pas en flèches : ils ont été retirés.');
        }
      }
    }
    visite(liste);
    if (prog.evenements.length) limites.add('Les événements (QUAND …) ne peuvent pas devenir des flèches.');
    return { fleches: out.slice(0, MAX), repetitions, limites: [...limites] };
  };

  /* Description courte d'une instruction (journal d'exécution). */
  IR.decrire = function (i, val) {
    const v = val || {};
    switch (i.op) {
      case 'avancer': return (i.sens < 0 ? 'Recule ' : 'Avance ') + (i.unite === 's' ? 'pendant ' + JC.fmt(v.n) + ' s' : 'de ' + JC.fmt(v.n) + ' case' + (v.n > 1 ? 's' : ''));
      case 'tourner': return 'Tourne à ' + (v.deg < 0 ? 'gauche' : 'droite') + ' de ' + JC.fmt(Math.abs(v.deg)) + '°';
      case 'attendre': return 'Attend ' + JC.fmt(v.s) + ' s';
      case 'lumiere': return i.couleur === 'eteint' ? 'Éteint les lumières' : 'Allume ' + ({ tout: 'les lumières', cou: 'l\'avant (cou)', oreilles: 'les oreilles', oreilleG: 'l\'oreille gauche', oreilleD: 'l\'oreille droite', tete: 'le dessus de la tête' }[i.partie] || i.partie) + ' en ' + (JC.NOMS_COULEURS[i.couleur] || i.couleur);
      case 'son': return 'Son : ' + (JC.SONS[i.cle] || i.cle);
      case 'dire': return 'Dit : ' + v.texte;
      case 'tete': return 'Tourne la tête';
      case 'animation': return 'Animation : ' + (JC.ANIMATIONS[i.nom] || i.nom);
      case 'stop': return 'Arrête les roues';
      case 'fin': return 'Fin du programme';
      case 'variable': return i.nom + ' = ' + JC.fmt(v.val);
      case 'changer': return i.nom + ' change de ' + JC.fmt(v.de);
      case 'teteAngle': return 'Tourne la tête à ' + JC.fmt(v.deg) + '°';
      case 'oeil': return 'Œil : ' + (JC.MOTIFS_OEIL[i.motif] || i.motif);
      case 'visage': { const v = JC.visages()[i.nom]; return 'Visage : ' + (v ? v.nom : i.nom); }
      case 'queue': return i.on ? 'Allume la queue' : 'Éteint la queue';
      case 'voix': return 'Joue mon enregistrement ' + i.n;
      case 'lumiereArriere': return 'Lumière arrière à ' + JC.fmt(v.v) + ' %';
      case 'rouleVers': return 'Roule vers ' + JC.fmt(v.cap) + '° pendant ' + JC.fmt(v.s) + ' s';
    }
    return '';
  };
})(window.JC);
