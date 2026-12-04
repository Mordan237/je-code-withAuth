/* Je Code — icônes au trait (un seul jeu : 18 px, trait 1,75, couleur du texte).
   Les emoji restent là où ils appartiennent à l'élève : son emoji, ses images de mot de passe. */
(function (JC) {
  'use strict';
  const T = {
    dossier: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/>',
    etoile: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
    medaille: '<path d="M8 3h3l1.5 5M16 3h-3l-1.5 5"/><circle cx="12" cy="15" r="5.5"/><path d="M12 12.5v5"/>',
    reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    sortie: '<path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
    sac: '<path d="M9.5 5.5V5a2.5 2.5 0 0 1 5 0v.5"/><path d="M6 10a4.5 4.5 0 0 1 4.5-4.5h3A4.5 4.5 0 0 1 18 10v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19z"/><path d="M8.5 14.5h7v6h-7zM8.5 17h7M4 13v5M20 13v5"/>',
    tableau: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8M7 9h6M7 12h4"/>',
    chat: '<path d="M20 12.5a7.5 7.5 0 0 1-7.5 7.5H8l-4 3v-4.3A7.5 7.5 0 0 1 12.5 5 7.5 7.5 0 0 1 20 12.5z"/><path d="M9 11.5h7M9 14.5h4"/>'
  };
  JC.icone = (nom, classe) => '<svg class="ico-l' + (classe ? ' ' + classe : '') + '" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (T[nom] || (console.warn('icône inconnue : ' + nom), '')) + '</svg>';
  /* Icône d'une méthode de programmation : la même que son onglet. */
  JC.iconeMode = mode => { const s = document.querySelector('.onglets [data-mode="' + mode + '"] svg'); return s ? s.outerHTML : ''; };
})(window.JC);
