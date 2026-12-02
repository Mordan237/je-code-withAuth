# Je Code — architecture du matériel (version 2.4)

## 1. Principe : un seul environnement, du matériel rattaché au projet

Je Code reste une seule application. Chaque programme ou projet porte son matériel dans le champ
`robot` (nom gardé pour la compatibilité des anciens projets) :

```
Projet Je Code
├── robot        'dash' | 'sprkplus' | 'sprk' | 'dot' | 'virtuel' | 'microbit' | …
├── modeActif    'blocs' | 'fleches' | 'trace' | 'texte' | 'voix' | 'telecommande' | 'microbit'
├── modes        état de chaque environnement (blocs Blockly, flèches, …, projet MakeCode)
└── monde        terrain du simulateur Je Code (robots seulement)
```

Le registre `JC.Robots` décrit chaque matériel. Deux **familles** :

| Famille | Exemples | Programmation | Test | Exécution réelle |
|---|---|---|---|---|
| Robot (par défaut) | Dash, Dot, SPRK+, SPRK | Méthodes de Je Code (blocs, flèches, tracé, texte, voix, télécommande) | Simulateur Je Code | Pilotage en direct par Bluetooth |
| Carte (`famille: 'carte'`) | micro:bit ; Arduino à venir | Environnement de la carte (`environnement: 'microbit'`) | Simulateur de cet environnement | Transfert du programme ; la carte l'exécute seule |

Choisir le matériel choisit donc l'environnement : `choisirRobot()` bascule la classe `env-carte`,
qui masque les méthodes de robot et le simulateur Je Code, et affiche l'environnement de la carte.
Revenir à un robot rétablit tout. Les anciens projets (sans `microbit`) s'ouvrent comme avant.

## 2. micro:bit : MakeCode intégré

- `js/makecode.js` : pilote du cadre MakeCode (`https://makecode.microbit.org/?controller=1&lang=fr#editor`).
  Je Code est l'hôte : il fournit et garde les projets. Messages acceptés seulement du cadre et de son origine.
- `js/modes/microbit.js` : l'environnement (barre Je Code, cadre, applications modèles, aide au transfert).
  État enregistré : le projet MakeCode `{ header, text }` (fichiers `main.blocks`, `main.ts`, `main.py`, `pxt.json`).
  Une sauvegarde de MakeCode n'est gardée que si elle vient du projet ouvert (protection contre les sauvegardes en retard).
- `js/microbit-modeles.js` : applications modèles (code MakeCode converti en blocs à l'ouverture).
- Langages : `setlanguagerestriction` de MakeCode (`blocks-only`, `no-python`, …), calculés par le serveur
  (`langages_microbit`) selon le niveau de l'élève et les réglages de la classe. Le serveur refuse aussi
  un projet enregistré en Python quand Python n'est pas permis (`LANGAGE_NON_PERMIS`).
- Composants : tout ce que MakeCode offre (25 DEL, boutons A/B, accéléromètre, boussole, température,
  lumière, micro et haut-parleur V2, radio, broches et composants externes, extensions).
- Simulation : celle de MakeCode, clairement nommée « Simulateur : dans l'éditeur ». Seul le transfert
  met le programme sur la carte.
- Transfert : bouton *Télécharger* de MakeCode (WebUSB dans le cadre, `allow="usb"`), ou fichier `.hex`
  à glisser sur le lecteur MICROBIT. Si MakeCode remet le `.hex` à l'hôte, Je Code le télécharge et explique la suite.

Limite connue : MakeCode est un service en ligne. Sans Internet ou si le site est filtré, l'environnement
affiche un message clair ; le reste de Je Code fonctionne hors ligne comme avant.

## 3. Sphero SPRK (2014) et SPRK+ : pourquoi l'une était trouvée et pas l'autre

| | SPRK+ | SPRK (2014) |
|---|---|---|
| Radio | Bluetooth à basse énergie (BLE) | Bluetooth « classique » (BR/EDR), profil port série (SPP) |
| API du navigateur | Web Bluetooth : Chrome affiche les appareils **à proximité** | Web Serial : Chrome affiche seulement les appareils **déjà jumelés** dans le système (Chrome 117+, ordinateur et Chromebook) |
| Découverte | Nom « SK-… » ou service robot | Aucune découverte par Chrome : jumelage préalable obligatoire |
| Langage | API Sphero 1.x (mêmes paquets) | API Sphero 1.x (mêmes paquets) |

Cause probable du problème : la SPRK n'était pas jumelée dans les réglages Bluetooth de l'ordinateur,
donc la liste de Chrome restait vide. Corrections (v2.4) :
1. Guide de jumelage dans la fenêtre Bluetooth quand la SPRK est choisie (Chromebook, Windows, macOS).
2. Réutilisation du port déjà autorisé (`navigator.serial.getPorts()`), sans redemander.
3. Poignée de main : un « ping » Sphero (DID 00, CID 01) doit recevoir une réponse avant d'annoncer
   « connecté » ; sinon message clair (SPRK endormie ou prise par une tablette).
4. « Choisir une autre SPRK » et « Dépannage : afficher tous les ports ».

Le connecteur SPRK+ (BLE) n'a pas été modifié.

## 4. Ajouter du matériel plus tard

- **Un robot** : un fichier dans `js/robots/` avec un connecteur (interface commune), ajouté à `JC.ORDRE_ROBOTS`.
- **Une carte** : un profil `famille: 'carte'` dans `js/robots/cartes.js`, un environnement dans `js/modes/`
  (même interface que les autres : `monter`, `etat`, `charger`, `afficher`, `quitter`, `versIR`, `depuisIR`),
  son nom dans les listes de méthodes (client, démo et `modes_effectifs` du serveur).
- **Arduino** : à étudier avant de le proposer (compilation en ligne et transfert par câble à valider ;
  aucun protocole ne sera inventé).
