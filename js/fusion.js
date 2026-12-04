/* Je Code — fusion à trois versions d'un programme d'équipe.

   Le problème : jusqu'ici, deux élèves qui enregistraient le même projet
   s'écrasaient l'un l'autre. On remplaçait le document entier, donc modifier
   la 3e flèche pendant qu'un camarade modifiait la 7e déclenchait un conflit
   et faisait perdre le travail de l'un des deux.

   La fusion compare TROIS versions :
     base  — ce que les deux avaient en commun la dernière fois
     mien  — ce que j'ai maintenant
     sien  — ce que le serveur a reçu de mon camarade

   Règle, appliquée case par case : si une seule personne a changé quelque
   chose, on prend son changement. Si les deux ont changé la MÊME chose de deux
   façons différentes, c'est un vrai conflit et on le signale — seulement
   celui-là, pas le programme entier.

   Ce qui est fusionné : les listes (flèches, traits du tracé), les champs
   simples et les textes. Les blocs Blockly ne sont pas fusionnés en
   profondeur : s'ils ont changé des deux côtés, c'est un conflit. Mais si un
   seul des deux y a touché, son travail passe — ce qui suffit déjà, car les
   élèves travaillent presque toujours dans un seul mode à la fois. */
(function (JC) {
  'use strict';
  const eq = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  const copie = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

  /* Fusion d'une liste par position. Les listes de Je Code sont des suites
     d'instructions : la position EST l'identité de l'instruction. */
  function fusionListe(base, mien, sien, chemin, conflits) {
    const b = base || [], m = mien || [], s = sien || [];
    const n = Math.max(m.length, s.length, b.length);
    const out = [];
    for (let i = 0; i < n; i++) {
      const vb = b[i], vm = m[i], vs = s[i];
      const jm = !eq(vb, vm), js = !eq(vb, vs);
      if (!jm && !js) { if (vm !== undefined) out.push(copie(vm)); continue; }
      if (jm && !js) { if (vm !== undefined) out.push(copie(vm)); continue; }
      if (!jm && js) { if (vs !== undefined) out.push(copie(vs)); continue; }
      if (eq(vm, vs)) { if (vm !== undefined) out.push(copie(vm)); continue; }  /* même changement des deux côtés */
      conflits.push({ ou: chemin + ' n° ' + (i + 1), mien: vm, sien: vs });
      out.push(copie(vm));   /* on garde la mienne en attendant le choix */
    }
    return out;
  }

  /* Fusion d'un texte ligne par ligne : même règle, la ligne tient lieu de case. */
  function fusionTexte(base, mien, sien, chemin, conflits) {
    if (eq(mien, sien)) return mien;
    const d = (x) => String(x == null ? '' : x).split('\n');
    const r = fusionListe(d(base), d(mien), d(sien), chemin + ', ligne', conflits);
    return r.join('\n');
  }

  function fusionObjet(base, mien, sien, chemin, conflits) {
    const b = base || {}, m = mien || {}, s = sien || {};
    const out = {};
    const cles = new Set([...Object.keys(b), ...Object.keys(m), ...Object.keys(s)]);
    for (const k of cles) {
      const ici = chemin ? chemin + ' › ' + k : k;
      const vb = b[k], vm = m[k], vs = s[k];
      const jm = !eq(vb, vm), js = !eq(vb, vs);
      if (!jm && !js) { if (vm !== undefined) out[k] = copie(vm); continue; }
      if (jm && !js) { if (vm !== undefined) out[k] = copie(vm); continue; }
      if (!jm && js) { if (vs !== undefined) out[k] = copie(vs); continue; }
      if (eq(vm, vs)) { if (vm !== undefined) out[k] = copie(vm); continue; }
      /* Les deux ont touché cette clé : on descend d'un niveau si c'est possible. */
      if (Array.isArray(vm) && Array.isArray(vs)) { out[k] = fusionListe(vb, vm, vs, ici, conflits); continue; }
      if (typeof vm === 'string' && typeof vs === 'string') { out[k] = fusionTexte(vb, vm, vs, ici, conflits); continue; }
      if (vm && vs && typeof vm === 'object' && typeof vs === 'object' && !Array.isArray(vm) && !Array.isArray(vs)) {
        out[k] = fusionObjet(vb, vm, vs, ici, conflits); continue;
      }
      conflits.push({ ou: ici, mien: vm, sien: vs });
      out[k] = copie(vm);
    }
    return out;
  }

  /* Rend { contenu, conflits }. conflits vide = fusion propre, rien à demander. */
  function fusionner(base, mien, sien) {
    const conflits = [];
    const contenu = fusionObjet(base, mien, sien, '', conflits);
    return { contenu, conflits };
  }

  /* Nom lisible d'un mode, pour dire à l'élève OÙ est le désaccord. */
  const NOMS = { fleches: 'Flèches', blocs: 'Blocs', trace: 'Tracé', texte: 'Texte', microbit: 'micro:bit' };
  function decrire(conflits) {
    const vus = [];
    for (const c of conflits) {
      const m = /modes › ([a-z]+)/.exec(c.ou);
      const nom = m ? (NOMS[m[1]] || m[1]) : c.ou.replace(/^modes › /, '');
      const reste = c.ou.split(' › ').slice(2).join(' › ');
      const t = nom + (reste ? ' (' + reste + ')' : '');
      if (!vus.includes(t)) vus.push(t);
    }
    return vus;
  }

  JC.Fusion = { fusionner, decrire, _liste: fusionListe, _texte: fusionTexte };
})(window.JC);
