# Audit de l'interface de Je Code — version 1.3

Audit fait avec les règles *Web Interface Guidelines* de Vercel Labs (licence MIT, instantané 434b7f9), adaptées au français.

## Corrigé dans la version 1.3

| Problème trouvé | Correction |
|---|---|
| Pas de titre principal (`h1`) ni de lien d'évitement | `h1` dans le logo et lien « Aller à la zone de programmation » au premier Tab |
| Éditeur texte : `outline: none` sans remplacement | anneau de focus sur le cadre de l'éditeur (`:focus-within`) |
| Contraste trop faible (texte blanc sur jaune, orange, sarcelle, vert) | couleurs foncées : tous les textes blancs atteignent au moins 4,5:1 (le bouton Exécuter passe de 3,3 à 5,0) |
| Tracé et modification du parcours possibles seulement au doigt ou à la souris | alternatives au clavier : flèches + Entrée (parcours), flèches + Retour arrière (tracé) |
| Pas de `touch-action: manipulation` ni de surlignage tactile choisi | ajoutés (plus de délai au double-toucher sur tablette et Chromebook tactile) |
| Dialogues, menus et journal sans `overscroll-behavior: contain` | ajouté |
| Chiffres sans `tabular-nums` (journal, batterie, compteurs) | ajouté : les chiffres ne « dansent » plus |
| Nombres formatés à la main | `Intl.NumberFormat('fr-CA')` |
| Code et nom « Je Code » traduits par le traducteur de Chrome | `translate="no"` sur le logo, l'éditeur et les suggestions |
| Champ du nom de programme sans `name` ni `autocomplete` | ajoutés (plus de suggestions du navigateur) |
| `theme-color` différent de la nouvelle barre blanche | `#ffffff` |
| Pas de `preconnect` vers fonts.gstatic.com | ajouté |

## Déjà conforme
Boutons d'icônes avec `aria-label`, `aria-live` sur le journal, les alertes et les messages, `:focus-visible`, transitions listées (jamais `transition: all`), `prefers-reduced-motion` respecté, confirmation avant toute suppression, zoom jamais bloqué, `color-scheme` et thème sombre.

## Non retenu, volontairement
- **Title Case** : c'est une règle anglaise. En français, seule la première lettre prend une majuscule.
- **État des onglets dans l'adresse** : l'adresse sert déjà au partage de programme, et l'état est sauvegardé automatiquement.

## À surveiller
- Les alertes en bas à gauche peuvent cacher un instant le bas de la zone de travail. Elles se ferment seules, sauf les alertes graves.
- Les couleurs des blocs ont été foncées pour la lisibilité. Vérifie avec les élèves qu'elles restent agréables.
