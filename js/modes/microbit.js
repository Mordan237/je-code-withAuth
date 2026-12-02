/* Je Code — environnement micro:bit : l'éditeur Microsoft MakeCode intégré dans Je Code.

   Ce n'est pas une « méthode » qui pilote un robot : le programme est écrit et simulé dans
   MakeCode (blocs, JavaScript ou Python), puis transféré sur la carte, qui l'exécute seule.
   Le projet MakeCode ({ header, text }) est gardé dans le programme Je Code (modes.microbit),
   donc enregistré, synchronisé avec la classe et partagé comme les autres projets.

   État enregistré :
     { header, text }        projet MakeCode
     { modele: 'de' }        projet à créer à partir d'une application modèle (à la première ouverture)
     null                    rien encore : un projet vide est créé à l'ouverture */
(function (JC) {
  'use strict';
  const $ = JC.$;
  let zone = null, cadre = null, visible = false, aAppliquer = true;
  let projet = null, attente = null, langages = null, etatCadre = 'ferme';
  let courantId = null, nomAttendu = null, enAttente = false, minuterie = null;
  const anciens = new Set();

  const NOMS_L = { blocs: 'Blocs', javascript: 'JavaScript', python: 'Python' };
  const nomProgramme = () => { const c = JC.app.courant && JC.app.courant(); return (c && c.nom) || 'Mon projet micro:bit'; };
  const modele = id => (JC.MODELES_MICROBIT || []).find(m => m.id === id);
  const restriction = () => JC.MakeCode.restriction(langages);

  function monter(z) {
    zone = z;
    zone.innerHTML = `<div class="mb">
      <div class="mb-barre" role="toolbar" aria-label="micro:bit">
        <span class="mb-marque" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
        <b class="mb-titre">micro:bit</b>
        <span class="mb-puce" id="mbLangages" title="Langages permis"></span>
        <span class="mb-puce sim" title="Le simulateur est à gauche dans l'éditeur. Ce n'est pas la carte réelle.">Simulateur : dans l'éditeur</span>
        <span class="mb-espace"></span>
        <button type="button" id="mbModeles" class="go">Applications modèles…</button>
        <button type="button" id="mbTransfert">Transférer sur la carte…</button>
      </div>
      <div class="mb-scene" id="mbScene"><div class="mb-etat" id="mbEtat" role="status" aria-live="polite"></div></div>
    </div>`;
    $('#mbModeles').onclick = galerie;
    $('#mbTransfert').onclick = aideTransfert;
    majLangages();
  }

  /* ---------- Cadre MakeCode ---------- */
  function montrerEtat(html, boutons) {
    const e = $('#mbEtat'); if (!e) return;
    e.hidden = !html; e.innerHTML = html ? '<div class="mb-etat-carte">' + html + (boutons ? '<div class="dlg-barre">' + boutons + '</div>' : '') + '</div>' : '';
    const r = e.querySelector('[data-mb=reessayer]'); if (r) r.onclick = () => { fermerCadre(); demarrerCadre(); };
  }
  function demarrerCadre() {
    if (!navigator.onLine) {
      etatCadre = 'erreur';
      return montrerEtat('<b>Pas de connexion Internet</b><p>L\'éditeur MakeCode est chargé depuis makecode.microbit.org. Reconnecte l\'appareil à Internet, puis réessaie.</p>', '<button type="button" data-mb="reessayer" class="go">Réessayer</button>');
    }
    etatCadre = 'ouverture'; aAppliquer = true;
    montrerEtat('<span class="mb-roue" aria-hidden="true"></span><b>Ouverture de MakeCode…</b><p class="petit">La première fois, cela peut prendre une minute.</p>');
    cadre = new JC.MakeCode({
      langue: 'fr',
      projets: async () => [],
      surPret: () => { clearTimeout(minuterie); etatCadre = 'pret'; montrerEtat(''); if (visible) appliquer(); },
      surSauvegarde: recu,
      surTelechargement: telecharge
    });
    cadre.monter($('#mbScene'));
    clearTimeout(minuterie);
    minuterie = setTimeout(() => {
      if (etatCadre !== 'ouverture') return;
      etatCadre = 'erreur';
      montrerEtat('<b>MakeCode ne répond pas</b><p>Vérifie la connexion Internet. Si l\'école filtre les sites, makecode.microbit.org doit être permis.</p>', '<button type="button" data-mb="reessayer" class="go">Réessayer</button>');
    }, 45000);
  }
  function fermerCadre() { clearTimeout(minuterie); if (cadre) cadre.demonter(); cadre = null; etatCadre = 'ferme'; }

  /* Ouvre dans MakeCode le projet du programme Je Code courant. */
  function appliquer() {
    if (!cadre || etatCadre !== 'pret') return;
    aAppliquer = false; enAttente = true;
    const lr = restriction();
    if (projet && projet.header && projet.text) {
      courantId = projet.header.id || null; nomAttendu = projet.header.name || null;
      cadre.importer({ header: projet.header, text: projet.text }).catch(e => JC.app.toast('MakeCode : ' + (e.message || e)));
    } else {
      const m = attente && modele(attente.modele);
      courantId = null; nomAttendu = nomProgramme();
      const options = { name: nomAttendu, languageRestriction: lr, preferredEditor: 'blocksprj' };
      if (m) options.filesOverride = { 'main.ts': m.code, 'main.blocks': '' };
      cadre.nouveau(options).catch(e => JC.app.toast('MakeCode : ' + (e.message || e)));
    }
    cadre.restreindre(lr).catch(() => { });
  }

  /* MakeCode signale chaque modification : on la garde seulement si c'est bien le projet ouvert. */
  function recu(p) {
    const h = p && p.header; if (!h || !h.id || !p.text) return;
    if (h.id !== courantId) {
      if (!enAttente || anciens.has(h.id) || (nomAttendu && h.name !== nomAttendu)) return;
      courantId = h.id;
    }
    enAttente = false; attente = null;
    projet = { header: h, text: p.text };
    if (h.editor === 'pyprj' && langages && !langages.includes('python')) JC.app.toast('Python n\'est pas permis pour ta classe : reviens aux blocs ou à JavaScript.');
    JC.bus.emit('modifie', 'microbit');
  }

  /* Fichier .hex remis par MakeCode : on le télécharge et on explique la suite. */
  function telecharge({ nom, hex }) {
    if (!hex) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([hex], { type: 'application/octet-stream' }));
    a.download = (nom || 'microbit').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '.hex';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    JC.app.message('Fichier prêt pour la micro:bit', '<p>Le fichier <b>' + JC.esc(a.download) + '</b> est dans tes téléchargements.</p><p>Ouvre l\'application Fichiers, puis glisse-le sur le lecteur <b>MICROBIT</b>. La lumière jaune clignote pendant la copie, puis le programme démarre sur la carte.</p>');
  }

  /* ---------- Langages permis ---------- */
  function majLangages() {
    const z = $('#mbLangages'); if (!z) return;
    const l = langages || ['blocs', 'javascript', 'python'];
    z.textContent = l.map(x => NOMS_L[x]).join(' · ');
  }
  function restreindre(l) {
    langages = Array.isArray(l) && l.length ? l.slice() : null;
    majLangages();
    if (cadre && etatCadre === 'pret') cadre.restreindre(restriction()).catch(() => { });
  }

  /* ---------- Applications modèles ---------- */
  function galerie() {
    let d = $('#dlgMicrobit');
    if (!d) { d = document.createElement('dialog'); d.id = 'dlgMicrobit'; d.className = 'dlg large'; document.body.append(d); }
    d.innerHTML = `<form method="dialog"><h2>Applications micro:bit</h2>
      <p class="petit">Choisis une application : elle s'ouvre dans un <b>nouveau projet</b>, en blocs. Tu peux ensuite la tester dans le simulateur, la modifier, puis la transférer sur la carte.</p>
      <div class="mb-galerie">${JC.MODELES_MICROBIT.map(m => `<button type="button" class="mb-modele" data-modele="${m.id}">
        <span class="mb-ico" aria-hidden="true">${m.icone}</span><b>${JC.esc(m.titre)}</b><span class="desc">${JC.esc(m.resume)}</span>
        <span class="mb-comp">${m.composants.map(c => '<i>' + JC.esc(c) + '</i>').join('')}${m.v2 ? '<i class="v2">micro:bit V2</i>' : ''}</span></button>`).join('')}
        <button type="button" class="mb-modele vide" data-modele=""><span class="mb-ico" aria-hidden="true">➕</span><b>Projet vide</b><span class="desc">Commencer avec une carte vierge.</span></button></div>
      <div class="dlg-pied"><button value="fermer">Fermer</button></div></form>`;
    d.querySelector('.mb-galerie').onclick = e => {
      const b = e.target.closest('[data-modele]'); if (!b) return;
      const m = modele(b.dataset.modele);
      d.close(); JC.app.creerMicrobit(m ? m.titre : 'Mon projet micro:bit', m ? m.id : null);
    };
    d.showModal();
  }
  function aideTransfert() {
    JC.app.message('Transférer sur la micro:bit', `<ol class="mb-etapes">
      <li>Branche la micro:bit à l'ordinateur avec un câble USB <b>de données</b>.</li>
      <li>Dans l'éditeur, clique sur <b>Télécharger</b> (en bas à gauche).</li>
      <li>La première fois, Chrome demande d'associer la carte : choisis <b>BBC micro:bit CMSIS-DAP</b>, puis <b>Connexion</b>. Les fois suivantes, le transfert est direct.</li>
      <li>Si un fichier <b>.hex</b> est téléchargé à la place, glisse-le sur le lecteur <b>MICROBIT</b> dans l'application Fichiers.</li>
    </ol>
    <p class="petit">Le simulateur de l'éditeur est une imitation à l'écran. Seul le transfert met le programme sur la vraie carte, qui l'exécute ensuite toute seule, même débranchée (avec des piles).</p>`);
  }

  JC.ModeMicrobit = {
    monter,
    afficher() {
      visible = true;
      if (!cadre && etatCadre !== 'erreur') demarrerCadre();
      else if (aAppliquer) appliquer();
    },
    quitter() { visible = false; },
    etat() { return projet ? { header: projet.header, text: projet.text } : attente ? Object.assign({}, attente) : null; },
    charger(e) {
      if (courantId) anciens.add(courantId);
      courantId = null; enAttente = false; nomAttendu = null;
      projet = e && e.header && e.text ? { header: e.header, text: e.text } : null;
      attente = !projet && e && e.modele ? { modele: e.modele } : null;
      aAppliquer = true;
      if (visible && cadre && etatCadre === 'pret') appliquer();
    },
    versIR() { return { prog: null, erreur: 'Un programme micro:bit se teste dans le simulateur de l\'éditeur, puis se transfère sur la carte.' }; },
    depuisIR() { return ['La conversion vers la micro:bit n\'existe pas : les robots et la carte n\'ont pas les mêmes blocs.']; },
    surligner() { }, clavier() { return false; },
    restreindre, galerie, aideTransfert,
    /* Pour les tests et l'enseignant : texte principal du projet (main.ts ou main.py). */
    texte(e) { e = e || projet; if (!e || !e.text) return ''; return (e.header && e.header.editor === 'pyprj' && e.text['main.py']) || e.text['main.ts'] || ''; }
  };
})(window.JC);
