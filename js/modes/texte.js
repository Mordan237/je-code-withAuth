/* Je Code — mode 4 : programmation textuelle.
   Deux langages : le français simplifié (tous les âges) et Python (8 à 12 ans).
   Les deux sont traduits dans le format commun et exécutés par le même moteur. */
(function (JC) {
  'use strict';
  const EX_FR = {
    carre: ['Un carré', '# Un carré de 2 cases de côté\nRÉPÈTE 4 FOIS\n  AVANCE DE 2 CASES\n  TOURNE À DROITE\nFIN\nSON TA-DA'],
    prudent: ['Le robot prudent', '# Avancer sans foncer dans le mur\nTANT QUE PAS OBSTACLE DEVANT\n  AVANCE DE 1 CASE\nFIN\nDIS "Oh ! Un obstacle."\nTOURNE À GAUCHE'],
    choix: ['SI … SINON', '# Choisir selon le capteur\nRÉPÈTE 6 FOIS\n  SI OBSTACLE DEVANT ALORS\n    TOURNE À DROITE\n  SINON\n    AVANCE DE 1 CASE\n  FIN\nFIN'],
    compteur: ['Une variable', '# Une spirale avec une variable\nMÉMORISE pas = 1\nRÉPÈTE 4 FOIS\n  AVANCE DE pas CASES\n  TOURNE À DROITE\n  AJOUTE 1 À pas\nFIN'],
    bloc: ['Mon propre bloc', '# Mon propre bloc\nBLOC zigzag\n  AVANCE DE 1 CASE\n  TOURNE À DROITE\n  AVANCE DE 1 CASE\n  TOURNE À GAUCHE\nFIN\n\nRÉPÈTE 3 FOIS\n  FAIS zigzag\nFIN'],
    fete: ['Une fête', '# Une petite fête\nALLUME TOUT EN VIOLET\nSON YOUPI\nANIMATION TOUPIE\nDIS "Je sais programmer !"']
  };
  const EX_PY = {
    carre: ['Un carré', JC.Python.EXEMPLES.carre], prudent: ['Le robot prudent', JC.Python.EXEMPLES.prudent],
    capteurs: ['if … else', JC.Python.EXEMPLES.capteurs], spirale: ['Un compteur (for i)', JC.Python.EXEMPLES.spirale], fonction: ['Ma fonction', JC.Python.EXEMPLES.fonction]
  };
  let el, ta, pre, num, err, sug, langue = 'fr', tampons = { fr: '', py: '' }, ligneErreur = 0, ligneActive = 0, minuterie = null, dernier = { prog: JC.IR.vide(), erreurs: [] };
  const L = () => langue === 'py' ? { analyser: JC.Python.analyser, colorer: JC.Python.colorer, sug: JC.Python.SUGGESTIONS, ex: EX_PY, tab: '    ' }
    : { analyser: JC.Langage.analyser, colorer: JC.Langage.colorer, sug: JC.Langage.SUGGESTIONS, ex: EX_FR, tab: '  ' };

  function analyser() {
    dernier = L().analyser(ta.value);
    ligneErreur = dernier.erreurs.length ? dernier.erreurs[0].ligne : 0;
    err.innerHTML = dernier.erreurs.length
      ? dernier.erreurs.slice(0, 4).map(e => '<li data-l="' + e.ligne + '">' + JC.esc(e.message) + '</li>').join('')
      : (ta.value.trim() ? '<li class="ok">Aucune erreur. Ton programme est prêt !</li>' : '<li class="info">' + (langue === 'py' ? 'Écris ton programme en Python, une instruction par ligne. Décale (4 espaces) ce qui est dans une boucle ou un if.' : 'Écris une instruction par ligne, ou touche une suggestion.') + '</li>');
    colorer();
  }
  function colorer() {
    pre.innerHTML = L().colorer(ta.value, ligneErreur, ligneActive) + '\n';
    const n = ta.value.split('\n').length;
    num.innerHTML = Array.from({ length: n }, (_, i) => '<span' + (i + 1 === ligneErreur ? ' class="e"' : '') + '>' + (i + 1) + '</span>').join('');
    sync();
  }
  function sync() { pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; num.scrollTop = ta.scrollTop; }
  function suggestions() {
    const avant = ta.value.slice(0, ta.selectionStart), debutLigne = avant.lastIndexOf('\n') + 1;
    const tape = JC.norm(avant.slice(debutLigne).trim());
    const toutes = L().sug;
    const liste = toutes.filter(([t]) => !tape || JC.norm(t).startsWith(tape) || JC.norm(t).includes(' ' + tape));
    sug.innerHTML = (liste.length ? liste : toutes).slice(0, 16).map(([t, v]) => '<button data-v="' + JC.esc(v) + '">' + JC.esc(t) + '</button>').join('');
  }
  function inserer(v) {
    const s = ta.selectionStart, debutLigne = ta.value.lastIndexOf('\n', s - 1) + 1;
    const ligne = ta.value.slice(debutLigne, s); const indent = (ligne.match(/^\s*/) || [''])[0];
    const remplacer = ligne.trim() ? s - ligne.trimStart().length : s;
    const bloc = v.split('\n').map((l, i) => i ? indent + l : l).join('\n');
    ta.setRangeText(bloc, remplacer, s, 'end');
    const t = L().tab, vide = ta.value.indexOf('\n' + indent + t + '\n', remplacer);
    if (vide >= 0 && vide < remplacer + bloc.length) { const p = vide + 1 + indent.length + t.length; ta.setSelectionRange(p, p); }
    else if (bloc.endsWith(t) && !bloc.endsWith('\n' + indent + t) === false) { /* curseur déjà en fin d'indentation */ }
    ta.focus(); maj();
  }
  function maj() { tampons[langue] = ta.value; clearTimeout(minuterie); minuterie = setTimeout(() => { analyser(); JC.bus.emit('modifie', 'texte'); }, 250); colorer(); suggestions(); }
  function remplirExemples() {
    el.querySelector('#txEx').innerHTML = '<option value="">Choisir…</option>' + Object.entries(L().ex).map(([k, [t]]) => '<option value="' + k + '">' + JC.esc(t) + '</option>').join('');
  }
  function changerLangue(l, traduire) {
    if (l === langue) return;
    const source = L().analyser(ta.value); const avant = langue;
    tampons[langue] = ta.value; langue = l;
    el.querySelectorAll('[data-langue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.langue === l));
    ta.setAttribute('aria-label', l === 'py' ? 'Programme en Python' : 'Programme en français');
    let texte = tampons[l];
    if ((traduire || !texte.trim()) && !source.erreurs.length && !JC.IR.estVide(source.prog)) {
      texte = l === 'py' ? JC.IR.versPython(source.prog) : JC.IR.versTexte(source.prog);
      JC.app.toast(l === 'py' ? 'Ton programme a été traduit en Python.' : 'Ton programme a été traduit en français.');
    } else if ((traduire || !texte.trim()) && source.erreurs.length && tampons[avant].trim()) {
      JC.app.toast('Corrige les erreurs pour pouvoir traduire le programme.');
    }
    ta.value = texte; tampons[l] = texte; remplirExemples(); analyser(); suggestions();
    el.querySelector('#txTraduire').textContent = l === 'py' ? 'Traduire en français' : 'Traduire en Python';
    JC.bus.emit('modifie', 'texte');
  }

  JC.ModeTexte = {
    id: 'texte', nom: 'Texte',
    monter(conteneur) {
      el = conteneur;
      conteneur.innerHTML = `
        <div class="tx">
          <div class="tx-barre">
            <div class="seg seg-clair avance-seul" role="radiogroup" aria-label="Langage">
              <button data-langue="fr" aria-pressed="true">Français</button><button data-langue="py" aria-pressed="false">Python</button></div>
            <label>Exemples <select id="txEx"></select></label>
            <button id="txTraduire" class="avance-seul">Traduire en Python</button>
            <button id="txAide">Liste des instructions</button>
          </div>
          <div class="tx-sug" aria-label="Suggestions" translate="no"></div>
          <div class="tx-corps">
            <div class="tx-editeur">
              <div class="tx-num" aria-hidden="true"></div>
              <div class="tx-zone"><pre class="tx-pre" aria-hidden="true" translate="no"></pre>
                <textarea class="tx-ta" spellcheck="false" autocapitalize="off" autocomplete="off" translate="no" name="programme-texte" aria-label="Programme en français"></textarea></div>
            </div>
          </div>
          <ul class="tx-err" aria-live="polite"></ul>
        </div>`;
      ta = conteneur.querySelector('.tx-ta'); pre = conteneur.querySelector('.tx-pre'); num = conteneur.querySelector('.tx-num');
      err = conteneur.querySelector('.tx-err'); sug = conteneur.querySelector('.tx-sug');
      ta.addEventListener('input', maj); ta.addEventListener('scroll', sync);
      ta.addEventListener('click', suggestions); ta.addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) suggestions(); });
      ta.addEventListener('keydown', e => {
        if (e.key === 'Tab') { e.preventDefault(); ta.setRangeText(L().tab, ta.selectionStart, ta.selectionEnd, 'end'); maj(); }
        if (e.key === 'Enter') {
          const s = ta.selectionStart, debut = ta.value.lastIndexOf('\n', s - 1) + 1, ligne = ta.value.slice(debut, s);
          let indent = (ligne.match(/^\s*/) || [''])[0];
          if (langue === 'py' ? /:\s*(#.*)?$/.test(ligne) : (/^\s*(r[ée]p[èe]te|si |sinon|tant que|bloc |quand )/i.test(ligne) && !/ alors .+/i.test(ligne))) indent += L().tab;
          e.preventDefault(); ta.setRangeText('\n' + indent, s, ta.selectionEnd, 'end'); maj();
        }
      });
      sug.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) inserer(b.dataset.v); });
      err.addEventListener('click', e => { const li = e.target.closest('[data-l]'); if (!li) return; const l = +li.dataset.l; const lignes = ta.value.split('\n'); let p = 0; for (let i = 0; i < l - 1; i++) p += lignes[i].length + 1; ta.focus(); ta.setSelectionRange(p, p + (lignes[l - 1] || '').length); });
      conteneur.querySelector('#txEx').addEventListener('change', e => {
        const v = L().ex[e.target.value]; e.target.value = ''; if (!v) return;
        const go = () => { ta.value = v[1]; maj(); };
        if (ta.value.trim()) JC.app.confirmer('Remplacer ton texte par l\'exemple ?', go); else go();
      });
      conteneur.querySelector('[role=radiogroup]').addEventListener('click', e => { const b = e.target.closest('[data-langue]'); if (b && !(b.dataset.langue === 'py' && document.body.classList.contains('sans-python'))) changerLangue(b.dataset.langue, false); });
      conteneur.querySelector('#txTraduire').addEventListener('click', () => {
        const cible = langue === 'py' ? 'fr' : 'py';
        const go = () => changerLangue(cible, true);
        if (tampons[cible].trim()) JC.app.confirmer('Le texte en ' + (cible === 'py' ? 'Python' : 'français') + ' sera remplacé par la traduction. Continuer ?', go); else go();
      });
      conteneur.querySelector('#txAide').addEventListener('click', () => JC.app.aideTexte(langue));
      remplirExemples(); analyser(); suggestions();
    },
    langue: () => langue,
    etat: () => { if (ta) tampons[langue] = ta.value; return { langue, fr: tampons.fr, py: tampons.py }; },
    charger(etat) {
      if (!ta) return;
      if (typeof etat === 'string' || !etat) etat = { langue: 'fr', fr: etat || '', py: '' };
      tampons = { fr: etat.fr || '', py: etat.py || '' };
      langue = etat.langue === 'py' && JC.reglages.get('niveau') !== 'debutant' ? 'py' : 'fr';
      el.querySelectorAll('[data-langue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.langue === langue));
      el.querySelector('#txTraduire').textContent = langue === 'py' ? 'Traduire en français' : 'Traduire en Python';
      ta.value = tampons[langue]; ligneActive = 0; remplirExemples(); analyser(); suggestions();
    },
    versIR() {
      analyser();
      if (dernier.erreurs.length) return { prog: null, erreur: 'Le texte contient ' + dernier.erreurs.length + ' erreur(s). ' + dernier.erreurs[0].message };
      return { prog: dernier.prog, avis: [] };
    },
    depuisIR(prog) {
      ta.value = langue === 'py' ? JC.IR.versPython(prog) : JC.IR.versTexte(prog);
      tampons[langue] = ta.value; analyser(); suggestions();
      return [];
    },
    forcerFrancais() { if (langue === 'py') changerLangue('fr', false); },
    surligner(src) { ligneActive = typeof src === 'number' ? src : 0; if (ta) colorer(); },
    exemples: Object.fromEntries(Object.entries(EX_FR).map(([k, v]) => [k, v[1]]))
  };
})(window.JC);
