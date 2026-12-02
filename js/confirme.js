/* Je Code — confirmation d'action, un seul composant pour toute l'application.

   Trois états, toujours dans cet ordre, jamais devinés :
     occupé   → l'anneau tourne dans le bouton, le bouton est désactivé
     réussite → le bouton s'efface, le cercle prend sa place, le crochet se DESSINE,
                puis le libellé (« Connecté », « Enregistré ») apparaît
     échec    → cercle rouge et croix, le bouton redevient actif pour réessayer

   Deux règles tenues par le code, pas par la bonne volonté de l'appelant :
   1. La réussite ne se joue que si la tâche s'est terminée sans erreur.
      Jamais « Connecté » tant que la connexion n'est pas établie.
   2. L'animation ne retarde rien : `autour` rend la main dès que la tâche
      est finie ; le cercle et le crochet se dessinent par-dessus le bouton
      pendant que l'application continue son travail.

   JC.Confirme.autour(bouton, { pendant, reussi, echoue }, tache) -> Promise
   JC.Confirme.reussite(cible, texte) / .echec(cible, texte) / .occupe(cible, actif, libelle)

   Si l'appareil demande moins d'animations, le crochet s'affiche d'un coup. */
(function (JC) {
  'use strict';
  const reduit = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Le bouton garde sa place : on dessine PAR-DESSUS lui, pas à côté.
     Le cercle est posé dans le PARENT, pas dans le bouton : l'opacité d'un
     bouton s'applique à tous ses enfants, un cercle à l'intérieur disparaîtrait
     en même temps que le libellé. Placé dans le parent, il suit quand même la
     mise en page — défilement, fermeture d'un dialogue — sans calcul répété. */
  function voile(cible, classe) {
    const v = document.createElement('span');
    v.className = 'jc-conf ' + classe;
    v.setAttribute('aria-hidden', 'true');
    const par = cible.parentElement;
    if (!par) { cible.append(v); return v; }
    if (getComputedStyle(par).position === 'static') { par.style.position = 'relative'; par.dataset.jcPos = '1'; }
    /* Les décalages se lisent APRÈS avoir positionné le parent : il devient
       l'élément de référence du bouton. */
    v.style.cssText = 'left:' + cible.offsetLeft + 'px;top:' + cible.offsetTop + 'px;width:' + cible.offsetWidth + 'px;height:' + cible.offsetHeight + 'px';
    par.append(v);
    return v;
  }
  function ranger(cible) {
    const par = cible && cible.parentElement;
    if (par && par.dataset.jcPos) { par.style.position = ''; delete par.dataset.jcPos; }
  }
  function annoncer(v, texte) {
    if (!texte) return;
    const p = document.createElement('span');
    p.className = 'sr'; p.setAttribute('role', 'status'); p.textContent = texte;
    v.append(p);
  }
  const SVG = (corps, taille) => '<svg viewBox="0 0 48 48" width="' + taille + '" height="' + taille + '" fill="none" aria-hidden="true">' + corps + '</svg>';

  function dessiner(cible, texte, type) {
    if (!cible || !cible.isConnected) return Promise.resolve();
    const r = cible.getBoundingClientRect();
    if (!r.width || !r.height) return Promise.resolve();
    /* Assez grand pour être lu, jamais plus large que la cible (une puce fait 16 px de haut). */
    const d = Math.max(22, Math.min(r.width, r.height, 56));
    const trait = type === 'ok'
      ? '<path class="jc-c-trait" d="M15 24.5 21.5 31 33.5 18.5" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
      : '<path class="jc-c-trait" d="M17 17 31 31 M31 17 17 31" stroke="#fff" stroke-width="4" stroke-linecap="round"/>';
    const v = voile(cible, type === 'ok' ? 'jc-conf-ok' : 'jc-conf-err');
    /* Le mot n'est dessiné que s'il tient à côté du cercle. Sur une petite puce,
       il reste annoncé aux lecteurs d'écran, sans être écrit par-dessus la barre. */
    const place = texte && r.width >= d + 110;
    v.innerHTML = SVG('<circle class="jc-c-rond" cx="24" cy="24" r="21" fill="currentColor"/>' + trait, d)
      + (place ? '<b class="jc-c-mot">' + JC.esc(texte) + '</b>' : '');
    annoncer(v, texte);
    cible.classList.add('jc-sort');
    const duree = reduit() ? 120 : (type === 'ok' ? 760 : 620);
    return new Promise(res => setTimeout(() => {
      v.remove(); cible.classList.remove('jc-sort'); ranger(cible);
      res();
    }, duree));
  }

  const C = {
    /* Bouton occupé : désactivé pendant l'envoi, pour qu'un double clic n'envoie pas deux fois. */
    occupe(cible, actif, libelle) {
      if (!cible) return;
      if (actif) {
        if (cible.dataset.libelle === undefined) cible.dataset.libelle = cible.textContent;
        cible.disabled = true; cible.setAttribute('aria-busy', 'true');
        cible.textContent = libelle || cible.dataset.libelle;
        const a = document.createElement('span');
        a.className = 'jc-conf-rond'; a.setAttribute('aria-hidden', 'true');
        cible.prepend(a);
      } else {
        cible.disabled = false; cible.removeAttribute('aria-busy');
        cible.querySelectorAll('.jc-conf-rond').forEach(x => x.remove());
        if (cible.dataset.libelle !== undefined) { cible.textContent = cible.dataset.libelle; delete cible.dataset.libelle; }
      }
    },
    /* Première cible réellement visible. La puce « Enregistré » disparaît sous
       1420 px : sur un portable de classe, la confirmation se pose sur le menu. */
    visible() {
      for (const s of arguments) {
        const e = typeof s === 'string' ? document.querySelector(s) : s;
        if (!e) continue;
        const r = e.getBoundingClientRect();
        if (r.width && r.height) return e;
      }
      return null;
    },
    reussite(cible, texte) { return dessiner(cible, texte, 'ok'); },
    echec(cible, texte) { return dessiner(cible, texte, 'err'); },

    /* Le chemin complet. `tache` est une fonction qui rend une promesse.
       `zone` : où dessiner le cercle, si le bouton est trop étroit pour le mot
       (la rangée de boutons, par exemple). Par défaut, le bouton lui-même.
       Une FONCTION si la tâche redessine la page : elle est appelée à la fin,
       pour viser le bouton qui existe à ce moment-là et non celui qui a disparu. */
    async autour(bouton, textes, tache) {
      const t = textes || {};
      const ou = () => (typeof t.zone === 'function' ? t.zone() : (t.zone || bouton));
      C.occupe(bouton, true, t.pendant);
      let r;
      try { r = await tache(); }
      catch (e) {
        C.occupe(bouton, false);
        /* Pas de croix si l'appelant affiche déjà un message d'erreur précis
           à côté du champ : deux signaux pour une même erreur, c'est du bruit. */
        if (t.echoue) C.echec(ou(), typeof t.echoue === 'string' ? t.echoue : null);
        throw e;
      }
      C.occupe(bouton, false);
      /* On ne l'attend pas : la suite de l'application démarre tout de suite. */
      if (t.reussi) C.reussite(ou(), t.reussi);
      return r;
    }
  };
  JC.Confirme = C;
})(window.JC);
