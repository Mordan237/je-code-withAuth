/* Je Code — rétroaction des boutons et fermeture des fenêtres en cliquant à côté.
   1. Chaque bouton cliqué s'enfonce légèrement (CSS) et une onde part du point touché.
      L'onde est dessinée dans un calque posé par-dessus le bouton : la mise en page
      des boutons n'est jamais modifiée.
   2. Un clic sur le fond sombre, à côté d'une fenêtre (dialog), la ferme — comme Échap. */
(function () {
  'use strict';
  const reduit = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function onde(b, x, y) {
    const r = b.getBoundingClientRect(); if (!r.width || !r.height) return;
    const cs = getComputedStyle(b);
    const calque = document.createElement('span');
    calque.className = 'onde-calque';
    calque.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border-radius:${cs.borderRadius}`;
    const t = Math.max(r.width, r.height) * 2.2, rond = document.createElement('span');
    rond.className = 'onde';
    rond.style.cssText = `width:${t}px;height:${t}px;left:${x - r.left - t / 2}px;top:${y - r.top - t / 2}px`;
    /* Onde claire sur un bouton foncé, foncée sur un bouton clair. */
    const fond = cs.backgroundColor.match(/\d+(\.\d+)?/g) || [255, 255, 255];
    const lum = (+fond[0] * 299 + +fond[1] * 587 + +fond[2] * 114) / 1000;
    if (fond.length > 3 && +fond[3] === 0 ? true : lum > 150) rond.classList.add('sombre');
    calque.appendChild(rond);
    (b.closest('dialog[open]') || document.body).appendChild(calque);
    setTimeout(() => calque.remove(), 550);
  }
  document.addEventListener('pointerdown', e => {
    if (e.button > 0 || reduit()) return;
    const b = e.target.closest('button, .lien-bouton, [role=menuitem], summary');
    if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
    onde(b, e.clientX, e.clientY);
  }, true);
  /* Clavier (Entrée, Espace) : onde partant du centre. */
  document.addEventListener('keydown', e => {
    if ((e.key !== 'Enter' && e.key !== ' ') || reduit()) return;
    const b = document.activeElement; if (!b || b.tagName !== 'BUTTON' || b.disabled) return;
    const r = b.getBoundingClientRect(); onde(b, r.left + r.width / 2, r.top + r.height / 2);
  }, true);

  /* Fermer une fenêtre en cliquant à côté : le clic doit commencer ET finir hors de la fenêtre
     (sinon, sélectionner du texte en glissant fermerait la fenêtre par erreur). */
  let departDehors = false;
  const dehors = (d, e) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  document.addEventListener('pointerdown', e => { const d = e.target; departDehors = d instanceof HTMLDialogElement && d.open && dehors(d, e); }, true);
  document.addEventListener('click', e => {
    const d = e.target;
    if (!(d instanceof HTMLDialogElement) || !d.open || !departDehors || !dehors(d, e)) return;
    if (d.dataset.collant !== undefined) return;   /* fenêtre qui doit rester ouverte */
    departDehors = false;
    d.close('cote');
  });
})();
