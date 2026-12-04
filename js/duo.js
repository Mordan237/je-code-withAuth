/* Je Code — travail en groupes (2 à 4 élèves sur un même poste).

   Chacun tient un rôle à tour de rôle. La rotation décale tout le monde d'une
   place : sur un groupe de trois, chaque élève a été pilote une fois au bout de
   trois tours. C'est ce qui rend le travail équilibré, plutôt que de laisser le
   plus rapide tenir la souris toute la période.

   Un compteur garde le nombre de tours de chacun comme pilote : l'enseignant
   voit d'un coup d'œil si un élève a été oublié.

   Les prénoms ne quittent pas cet onglet (sessionStorage) : rien n'est envoyé
   au serveur, et ils disparaissent à la fermeture.

   Le nom de fichier reste duo.js pour ne pas casser les installations déjà
   en ligne. */
(function (JC) {
  'use strict';
  let etat = null, minuterie = null, dlg, pastille, taille = 2;

  /* Un rôle de plus par élève supplémentaire. Le premier de la liste tient
     la souris ; les autres ont une tâche précise, pour que personne ne regarde. */
  const ROLES = [
    { nom: 'Pilote', quoi: 'Tient la souris ou le clavier. Place les instructions.' },
    { nom: 'Navigateur', quoi: 'Lit la consigne, vérifie chaque instruction, propose des idées.' },
    { nom: 'Vérificateur', quoi: 'Suit le robot à l\'écran et dit ce qui ne correspond pas au défi.' },
    { nom: 'Gardien du temps', quoi: 'Surveille l\'horloge et rappelle quand on change de rôle.' }
  ];
  const roles = n => ROLES.slice(0, n);

  function construire() {
    dlg = document.createElement('dialog'); dlg.id = 'dlgDuo'; dlg.className = 'dlg';
    document.body.appendChild(dlg);
    dessinerDialogue();
    pastille = document.createElement('div'); pastille.className = 'duo-pastille'; pastille.hidden = true;
    pastille.setAttribute('role', 'status');
    document.body.appendChild(pastille);
    pastille.addEventListener('click', e => {
      const b = e.target.closest('[data-d]'); if (!b || !etat) return;
      if (b.dataset.d === 'pause') { if (etat.pause) { etat.fin += Date.now() - etat.pause; etat.pause = null; } else etat.pause = Date.now(); sauver(); maj(); }
      if (b.dataset.d === 'changer') changer();
      if (b.dataset.d === 'fin') arreter();
    });
  }

  function dessinerDialogue() {
    const n = taille;
    const champs = Array.from({ length: n }, (_, i) =>
      `<label class="champ">${roles(n)[i].nom} <input id="duoN${i}" maxlength="20" autocomplete="off" placeholder="Prénom"></label>`).join('');
    dlg.innerHTML = `<form method="dialog">
      <h2>Travail en groupes</h2>
      <fieldset class="duo-taille"><legend>On est combien ?</legend>
        ${[2, 3, 4].map(k => `<label class="coche"><input type="radio" name="duoN" value="${k}"${k === n ? ' checked' : ''}> ${k} élèves</label>`).join('')}
      </fieldset>
      <div class="duo-roles">${roles(n).map(r => `<div><b>${r.nom}</b><p class="petit">${r.quoi}</p></div>`).join('')}</div>
      ${champs}
      <fieldset class="duo-duree"><legend>On change de rôle toutes les…</legend>
        ${[2, 3, 5].map(m => `<label class="coche"><input type="radio" name="duoMin" value="${m}"${m === 3 ? ' checked' : ''}> ${m} minutes</label>`).join('')}
      </fieldset>
      <p class="petit">À chaque changement, tout le monde avance d'un rôle. Sur ${n} élèves, chacun aura été ${roles(n)[0].nom.toLowerCase()} au bout de ${n} tours.</p>
      <p class="petit">Les prénoms ne sont gardés que dans cette fenêtre, le temps de l'activité.</p>
      <div class="dlg-pied"><button value="annuler">Annuler</button>
        <button type="button" id="duoInviter">Inviter des camarades…</button>
        <button type="button" id="duoGo" class="go">Commencer</button></div>
    </form>`;
    dlg.querySelectorAll('[name=duoN]').forEach(r => r.onchange = () => {
      const noms = lireNoms();
      taille = +r.value; dessinerDialogue();
      noms.forEach((v, i) => { const c = dlg.querySelector('#duoN' + i); if (c) c.value = v; });
    });
    dlg.querySelector('#duoGo').onclick = () => {
      const noms = lireNoms().map((v, i) => v || 'Élève ' + 'ABCD'[i]);
      const min = +dlg.querySelector('[name=duoMin]:checked').value;
      demarrer({ noms, min, fin: Date.now() + min * 60000, pause: null, tours: 0, pilotages: noms.map(() => 0) });
      dlg.close();
    };
    /* Inviter se fait ICI : c'est l'endroit où le groupe se forme. */
    dlg.querySelector('#duoInviter').onclick = () => {
      dlg.close();
      if (JC.Espace && JC.Espace.inviter) JC.Espace.inviter();
      else JC.app.toast('Connecte-toi avec ton code de classe pour inviter des camarades.');
    };
  }
  const lireNoms = () => Array.from({ length: taille }, (_, i) => { const c = dlg.querySelector('#duoN' + i); return c ? c.value.trim() : ''; });

  const sauver = () => { try { sessionStorage.setItem('jecode.duo', JSON.stringify(etat)); } catch (_) { } };
  function demarrer(e) {
    etat = e; etat.pilotages = etat.pilotages || etat.noms.map(() => 0);
    etat.pilotages[0]++;
    sauver(); pastille.hidden = false;
    clearInterval(minuterie); minuterie = setInterval(maj, 500); dessinerPastille(); maj(); annoncer(false);
  }
  function arreter() { etat = null; clearInterval(minuterie); pastille.hidden = true; try { sessionStorage.removeItem('jecode.duo'); } catch (_) { } }

  function annoncer(change) {
    const t = (change ? 'On change de rôle ! ' : '') + etat.noms.map((p, i) => p + ', tu es ' + roles(etat.noms.length)[i].nom.toLowerCase() + '.').join(' ');
    JC.app.toast(t);
    const l = JC.reglages.get('lecture'); JC.reglages.set('lecture', true); JC.lire(t); JC.reglages.set('lecture', l);
  }
  function carillon() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
        const t = ctx.currentTime + i * .18; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.start(t); o.stop(t + .4); });
    } catch (_) { }
  }
  /* Tout le monde avance d'une place : le pilote passe en dernier rôle. */
  function changer() {
    etat.noms.push(etat.noms.shift());
    etat.pilotages.push(etat.pilotages.shift());
    etat.pilotages[0]++;
    etat.fin = Date.now() + etat.min * 60000; etat.pause = null; etat.tours++; sauver();
    pastille.classList.remove('flash'); void pastille.offsetWidth; pastille.classList.add('flash');
    carillon(); annoncer(true); dessinerPastille(); maj();
  }
  function dessinerPastille() {
    const R = roles(etat.noms.length);
    pastille.innerHTML = '<div class="duo-txt">' +
      etat.noms.map((p, i) => '<span class="duo-r"><small>' + R[i].nom + '</small> <b>' + JC.esc(p) + '</b></span>').join('') +
      '</div><span class="duo-temps" aria-label="Temps restant"></span>' +
      '<button type="button" data-d="pause" class="ico-p" aria-label="Pause">❚❚</button>' +
      '<button type="button" data-d="changer" class="ico-p" aria-label="Changer de rôle maintenant">⇄</button>' +
      '<button type="button" data-d="fin" class="ico-p" aria-label="Terminer l\'activité">✕</button>';
  }
  function maj() {
    if (!etat) return;
    const reste = Math.max(0, etat.fin - (etat.pause || Date.now()));
    if (!etat.pause && reste <= 0) return changer();
    const s = Math.ceil(reste / 1000);
    const t = pastille.querySelector('.duo-temps'); if (t) t.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const b = pastille.querySelector('[data-d=pause]');
    if (b) { b.textContent = etat.pause ? '▶' : '❚❚'; b.setAttribute('aria-label', etat.pause ? 'Reprendre' : 'Pause'); }
    pastille.classList.toggle('bientot', s <= 15 && !etat.pause);
  }
  JC.Duo = {
    ouvrir() {
      if (!dlg) construire();
      if (etat) { taille = etat.noms.length; dessinerDialogue(); etat.noms.forEach((p, i) => { const c = dlg.querySelector('#duoN' + i); if (c) c.value = p; }); }
      dlg.showModal();
    },
    /* Combien de fois chacun a tenu la souris : pour repérer un élève laissé de côté. */
    equilibre: () => etat ? etat.noms.map((p, i) => ({ prenom: p, pilotages: etat.pilotages[i] })) : [],
    init() {
      construire();
      try { const e = JSON.parse(sessionStorage.getItem('jecode.duo')); if (e && e.noms && e.noms.length) demarrer(e); } catch (_) { }
    }
  };
})(window.JC);
