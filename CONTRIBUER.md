# Contribuer à Je Code

Je Code est pensé pour être partagé entre écoles francophones. Voici comment aider.

## Avant de publier le projet
1. **Choisir une licence** pour le code de Je Code, puis l'ajouter dans un fichier `LICENSE`. La licence MIT est simple et permissive : c'est la plus courante pour ce genre d'outil.
2. Créer un dépôt GitHub, y déposer le dossier, puis activer GitHub Pages (*Settings → Pages*). L'application sera alors installable et partageable par lien.

## Tester un robot et signaler un résultat
Pour chaque robot (Dash, Dot, SPRK+, SPRK), indique :
- le modèle de Chromebook ou d'ordinateur, et la version de Chrome ;
- ce qui fonctionne : connexion, avancer, tourner, lumières, sons, capteurs, reconnexion ;
- les valeurs de calibration trouvées (*Réglages → Calibrer le robot*).

## Ajouter un robot
Voir la section « Ajouter un robot » du README. Règle importante : **ne jamais inventer un protocole**. Chaque connecteur doit citer sa source (documentation du fabricant ou projet libre) en tête de fichier, et rester marqué « expérimental » tant qu'il n'a pas été testé avec le vrai robot.

## Ajouter un défi
Le plus simple est d'utiliser *Défis → Créer un défi avec ce parcours* et de partager le fichier exporté. Pour l'intégrer à la liste officielle, ajoute-le dans `js/defis.js` avec une solution vérifiée.

## Vérifier avant de proposer un changement
- Ouvrir `index.html` et `je-code.html` dans Chrome : aucune erreur dans la console.
- Exécuter un programme dans chaque mode et une conversion de chaque sorte.
- Reconstruire la version en un fichier : `python3 outils/construire.py`.
- Si tu ajoutes un fichier, ajoute-le aussi dans `sw.js` (liste FICHIERS) et change `VERSION`.
