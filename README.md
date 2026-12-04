# Je Code — École Sainte-Kateri

Je Code est une application en français pour apprendre à programmer et pour piloter des robots éducatifs. Elle s'adresse aux élèves de 4 à 12 ans.

Version 1.3 :
- cinq méthodes de programmation, dont le texte en français et en **Python** ;
- un simulateur et 17 **défis** guidés ;
- la connexion Bluetooth au robot **Dash** ;
- des connecteurs expérimentaux pour **Sphero SPRK+**, **Sphero SPRK** et **Dot** ;
- la calibration, le partage par lien ou code QR, un mode enseignant et un mode présentation ;
- des alertes, le niveau de batterie et les compétences propres à chaque robot ;
- un design épuré et moderne, audité pour l'accessibilité (nouveau en 1.3, voir `AUDIT-DESIGN.md`).

---

## 1. Ouvrir l'application

**Option A, la plus simple : un seul fichier**
Ouvre `je-code.html` dans **Google Chrome**, sur un Chromebook ou sous Windows ou macOS. Tout le code est intégré dans ce fichier : la programmation et la simulation fonctionnent sans Internet. Le Bluetooth fonctionne aussi quand le fichier est ouvert directement dans Chrome.

**Option B : version installable (PWA), recommandée pour l'école**
1. Mets le contenu du dossier (`index.html`, `css/`, `js/`, `vendor/`, `icons/`, `manifest.webmanifest`, `sw.js`) sur un site web en **https**. Par exemple :
   - GitHub Pages (gratuit) : crée un dépôt, dépose les fichiers, puis active *Settings → Pages*.
   - le site web de l'école.
2. Ouvre l'adresse dans Chrome. Le bouton **Installer** apparaît en haut de l'écran (ou utilise le menu de Chrome → *Installer Je Code*).
3. Une fois installée, l'application a son icône, s'ouvre en plein écran et fonctionne hors ligne. Les mises à jour se téléchargent quand Internet est disponible.

> Le Bluetooth ne fonctionne **pas** quand la page est intégrée dans une autre page, par exemple dans Google Sites. Il ne fonctionne pas non plus dans Safari ni sur iPad ou iPhone. Sur les Chromebooks gérés, le Bluetooth doit être permis par le service informatique.

## 2. Ce que l'application fait

| Fonction | Détails |
|---|---|
| **Choisir un robot** | Dash (Bluetooth) ou Robot virtuel (simulation seulement). Les autres robots sont affichés « À venir ». |
| **Deux niveaux** | 4–7 ans : blocs simples à menus, flèches, grands boutons. 8–12 ans : tout le langage (variables, conditions, événements, mes blocs, texte et aperçu Python). |
| **Mode Blocs** | Glisser-déposer (Blockly), catégories en couleurs, blocs adaptés aux capacités du robot choisi. |
| **Mode Flèches** | Avancer, reculer, gauche, droite, demi-tour, attendre, s'arrêter. Chaque flèche peut être répétée (×n) et toute la séquence aussi. Insertion au curseur, glisser-déposer, suppression. Le trajet prévu s'affiche dans le simulateur. |
| **Mode Tracé** | Dessin du chemin à la souris ou au doigt, sur la grille (conversion exacte) ou libre (conversion approchée). Annuler, rétablir et effacer. Les segments qui traversent un mur sont signalés. |
| **Mode Texte** | Langage simplifié en français (`AVANCE DE 2 CASES`, `RÉPÈTE 4 FOIS … FIN`, `SI OBSTACLE DEVANT ALORS …`), avec coloration, suggestions et erreurs expliquées (« Voulais-tu dire AVANCE ? »). Un aperçu Python est proposé aux 8–12 ans. |
| **Télécommande** | Garder un bouton appuyé pour rouler, trois vitesses, rotations mesurées, STOP. Commandes propres au robot (tête, lumières, sons). Protection contre les doubles appuis. |
| **Conversions** | Tracé → flèches, blocs ou texte · Flèches → blocs ou texte · Blocs → texte ou flèches · Texte → blocs ou flèches. Quand une conversion perd quelque chose (par exemple des conditions vers les flèches), l'application l'explique. |
| **Simulateur** | Parcours simple, labyrinthe, obstacles, collecte d'étoiles, plusieurs destinations, suivi de trajectoire, terrain libre et parcours personnalisé (éditeur). Exécution, pause, pas à pas, arrêt et réinitialisation. Bilan de réussite à la fin. |
| **Bluetooth** | Sept états affichés : non connecté, recherche, détecté, connexion en cours, connecté, connexion perdue (3 tentatives de reconnexion), erreur. Une fiche montre le nom, le modèle, l'état, la disponibilité et le statut Bluetooth. |
| **Sécurité** | Bouton STOP rouge toujours visible et touche **Échap** pour l'arrêt d'urgence. Les valeurs envoyées au robot sont limitées. Le programme s'arrête si la connexion est perdue. Le bandeau indique toujours *SIMULATION* ou *ROBOT RÉEL*. |
| **Sauvegarde** | Sauvegarde automatique dans le navigateur (IndexedDB). Nouveau, Ouvrir, Enregistrer, Enregistrer sous, Renommer, Dupliquer, Supprimer, Exporter et Importer (fichier `.jecode.json`). |

Une case du simulateur correspond à **20 cm** sur le plancher, une valeur modifiable dans les Réglages. Les vitesses de Dash sont de 10, 20 et 35 cm/s.

## 2 bis. Nouveautés de la version 1.1

| Fonction | Détails |
|---|---|
| **Défis** (bouton jaune) | 6 défis pour les 4–7 ans et 11 pour les 8–12 ans : séquences, boucles, angles, conditions, variables, sous-programmes, Python et deux défis de débogage. La réussite est vérifiée automatiquement, et une ★ récompense un programme court. Les progrès sont gardés dans le navigateur. |
| **Défis de la classe** | L'enseignant dessine un parcours (bouton « Modifier »), puis choisit *Défis → Créer un défi avec ce parcours*. Il écrit la consigne et choisit les exigences (boucle, condition…). Le défi peut être exporté en fichier et importé sur les autres Chromebooks. |
| **Python** | Dans le mode Texte : bouton *Français / Python* (8–12 ans). C'est un vrai sous-ensemble de Python, exécuté par le même moteur, donc aussi sur le robot réel. *Traduire* passe d'un langage à l'autre. Les conversions Python ↔ français ↔ blocs fonctionnent dans les deux sens. |
| **Nouveaux capteurs** | `CHOC` / `choc()` (le robot a heurté quelque chose) et `DISTANCE` / `distance_devant()` (cases libres devant). |
| **Calibration** | *Réglages → Calibrer le robot* : le robot avance de 50 cm, on mesure, puis l'application corrige les distances. Même chose pour un tour complet. Pour Dash, on règle aussi la sensibilité du capteur d'obstacle avec les valeurs en direct. Pour la Sphero, on règle l'orientation et on lit la batterie. |
| **Partage** | Le bouton *Partager* donne un lien et un code QR qui contiennent le programme lui-même (rien n'est envoyé sur Internet). Cela fonctionne quand Je Code est publié sur un site https. |
| **Mode enseignant** | Dans les Réglages : un NIP, les onglets permis, et le verrouillage de l'âge et du choix du robot. Il évite les changements par erreur, mais ce n'est pas une protection de sécurité. |
| **Présentation** | Le bouton *Présenter* passe en plein écran, avec un grand simulateur à côté du programme (tableau interactif). |
| **4–7 ans** | Les blocs ont des pictogrammes. Les consignes, les flèches et les blocs sont lus à voix haute. Une option *Grands boutons* est offerte pour les écrans tactiles. |

## 2 quaterdecies. Version 2.5 : passe de design et d'accessibilité

Aucune fonction retirée, aucun changement côté serveur : relancer `serveur/schema.sql` n'est pas nécessaire.

- **Barre du haut dégraissée** : Réglages, Aide, Installer et le niveau de la classe sont réunis sous un seul bouton « … ». La cloche n'apparaît que s'il y a une alerte à lire.
- **Panneau du simulateur** : deux blocs lisibles, les commandes puis la piste. Les capteurs simulés se replient (« Tester les capteurs »).
- **Mode 4–7 ans** : « Pas à pas » et « Modifier la piste » sont masqués, pour alléger l'écran des plus jeunes.
- **Défis** : « Ton prochain défi » marque le premier défi non réussi, et le résumé indique ce qu'il reste à faire (« 1 réussi sur 3 · encore 2 pour finir la liste »). Les badges passent sous les défis, repliés, avec leur compte.
- **Formulaires de connexion** : bouton désactivé pendant l'envoi, vérification à la sortie du champ (et non à chaque frappe), contour rouge et message relié au champ fautif.
- **Lisibilité** : 6 tailles de police au lieu de 10, 3 graisses au lieu de 5, rien sous 12,5 px, aucune cible interactive sous 40 px de haut, espacements sur une grille de 4 px.
- **Téléphone** : l'en-tête tient sur deux rangées au lieu de trois ; aucun débordement horizontal à 390 px.
- **Thème sombre** : la barre du navigateur suit enfin le thème au lieu de rester blanche.
- **Détails** : icônes au trait à la place des emoji décoratifs (les emoji des élèves restent : ce sont leurs mots de passe), couleurs d'action plus calmes, messages passagers qui se mettent en pause au survol, menus qui s'ouvrent depuis leur bouton, une seule courbe d'animation.
- Nouveau fichier : `js/icones.js`. Image d'aperçu pour les liens partagés : `icons/og.png`.

Gardé en réserve, à essayer avec des élèves avant de l'adopter : couleurs de tuiles adoucies, logo à plat, quadrillage de fond et animation de validation à la connexion.

## 2 quindecies. Version 2.6 — confirmation d'action

Un seul composant, `js/confirme.js`, pour toutes les opérations qui réussissent
ou échouent. Trois états : l'anneau d'attente dans le bouton, le cercle vert
avec le crochet qui se dessine, le cercle rouge avec la croix.

    JC.Confirme.autour(bouton, { pendant, reussi, echoue, zone }, tache)
    JC.Confirme.occupe(bouton, actif, libelle)
    JC.Confirme.reussite(cible, texte) / .echec(cible, texte)
    JC.Confirme.visible('#a', '#b')      → première cible réellement affichée

Deux garanties tenues par le code :

1. La réussite n'est jouée que si la tâche s'est terminée sans erreur. Jamais
   « Connecté » tant que le connecteur n'a pas changé d'état, jamais
   « Enregistré » tant que le serveur n'a pas répondu.
2. L'animation ne retarde rien. `autour` rend la main dès que la tâche est
   finie ; le cercle se dessine par-dessus pendant que l'application continue.
   À la connexion, le crochet couvre le chargement de l'espace : il n'ajoute
   aucune seconde d'attente aux 24 élèves de la classe.

Branché sur : connexion enseignant (« Connecté »), nouveau mot de passe,
connexion d'un robot réel (état `connecte` du connecteur, croix sur `erreur`),
réglages de la classe, fiche d'un élève, enregistrement demandé d'un programme.

Pas branché, volontairement : l'enregistrement automatique, qui revient toutes
les 1,2 s — un crochet à chaque fois serait du clignotement, pas une
confirmation. Le cercle est aussi omis quand la cible n'est pas affichée : une
confirmation que personne ne voit n'est qu'un minuteur.

Détails qui ont demandé une correction pendant la mise au point :
- le cercle est posé dans le PARENT du bouton, pas dans le bouton : l'opacité
  d'un bouton s'applique à ses enfants, un cercle à l'intérieur disparaîtrait
  avec le libellé ;
- le mot se place À CÔTÉ du cercle, dans la boîte du bouton ; sous le bouton il
  était coupé par le bord du dialogue ;
- quand le bouton est trop étroit (« Se connecter » fait 122 px), la
  confirmation se pose sur la rangée de boutons entière ;
- `zone` accepte une fonction, pour les écrans que l'enregistrement redessine
  (onglet Réglages) : la cible est cherchée après la tâche, pas avant.

## 2 sexdecies. Version 2.7 — Blue-Bot (TTS)

Quatrième robot réel de Je Code, après Dash, Dot et les Sphero. `js/robots/bluebot.js`.

**D'où vient le protocole.** TTS ne publie rien sur la liaison Bluetooth du
Blue-Bot. Tout ce que contient le connecteur est relevé dans le code de
l'émulateur en ligne officiel de Terrapin
(https://bluebot.terrapinlogo.com/, `dist/bluebot/bundle.min.js`), qui pilote un
vrai Blue-Bot par l'API Web Bluetooth. Relevé le 2 décembre 2026, revérifié
point par point le 3. Rien n'est deviné.

    service   0000fff0-0000-1000-8000-00805f9b34fb
    notifier  0000fff1-…   écrire  0000fff2-…
    trame     AA | longueur+2 | type | séquence | données | somme
              somme = 256 − (somme des octets à partir de l'indice 1) & 255
              séquence : nombre de morceaux dans le quartet haut, numéro dans le bas
              morceaux de 40 octets, 200 commandes au maximum
    types     0x80 état · 0x81 commande (1 = go, 2 = effacer) · 0x82 programme
    opcodes   3 pause · 4 avancer · 5 reculer · 6/7 ¼ tour G/D
              8/9 ⅛ tour G/D · 10/11 ⅜ tour G/D · 14 clignoter
    programme type 0x82 suivi d'un octet 1 final, qui le fait partir tout de suite
    pile      10 × quartet bas de l'octet 4 de la notification d'état

**Ce que le robot sait faire, et pas plus.** Le Blue-Bot avance par cases de
15 cm et tourne par huitièmes de tour : `pasCm: 15`, `pasAngle: 45`. Pas de
lumières, pas de sons pilotables, pas de capteurs. Un angle quelconque est
décomposé en ⅜, ¼ et ⅛ de tour — jamais arrondi en silence vers autre chose.

**Ce qui n'est pas vérifié.** Le connecteur n'a jamais tourné avec un vrai
Blue-Bot. Statut `experimental` tant que l'enseignant ne l'a pas essayé en
classe. Les durées de déplacement ne figurent pas dans le protocole : elles sont
lues sur l'état des moteurs quand le robot le signale, avec un repli par
minuterie, jamais présentées comme mesurées quand elles ne le sont pas.

Test : `o_t34.py` écrit dans un faux GATT et compare les octets produits au
protocole relevé.

## 2 septdecies. Version 2.8 — clavardage d'équipe

Les élèves d'un même projet collaboratif se parlent pendant qu'ils travaillent.
`js/chat.js`, `css/app.css` (v2.8), et la section « Version 3 » de
`serveur/schema.sql`.

**Toutes les règles sont au serveur.** L'interface ne fait que les refléter.
Un élève qui contournerait la page se heurte aux mêmes refus :

    NON_MEMBRE          pas dans l'équipe
    CHAT_FERME          fermé pour la classe, ou pour cette équipe
    MOT_BLOQUE          liste de base + mots propres à la classe
    TROP_VITE           un message par 1,5 s
    MESSAGE_VIDE / MESSAGE_TROP_LONG   300 caractères
    SIGNALEMENT_IMPOSSIBLE             pas son propre message

Le filtre compare par MOT ENTIER sur un texte normalisé (minuscules, sans
accents, sans ponctuation) : « IDIÔT » et « ta---gueule » sont refusés,
« je connais » passe, bien qu'il contienne « con ».

**Conservation : sept jours.** `chat_purge()` tourne au début de chaque lecture.
Une exception : un message signalé que l'enseignant n'a pas encore classé est
gardé au-delà, sinon il disparaîtrait avant qu'il l'ait vu. Dès qu'il le classe,
il repart à la purge suivante.

**Ce que l'enseignant contrôle.** Un réglage de classe (`parametres.chat`),
une fermeture par équipe (`projets.chat_ferme`), sa propre liste de mots
refusés, et la lecture de tout. Il écrit même dans un clavardage fermé : c'est
ainsi qu'il explique pourquoi il l'a fermé. Un autre enseignant reçoit
`ACCES_REFUSE` sur chacune des fonctions.

**Vérification.** Le schéma a été exécuté sur un vrai PostgreSQL 16 et 25 cas
ont été joués, y compris les contournements. Côté interface, `o_t35.py`
(parcours complet) et `o_t36.py` (panneau, pastille, refus affiché, vue
enseignante).

Trois défauts corrigés en cours de route, qui se reproduiraient ailleurs :
- `MOT_BLOQUE` contient `BLOQUE`, un code déjà pris : la traduction des erreurs
  prenait le premier code trouvé et annonçait « compte bloqué ». Elle cherche
  maintenant du plus long au plus court ;
- le message de refus était effacé par l'actualisation automatique trois
  secondes plus tard ; il reste affiché jusqu'à ce que l'élève retouche
  son texte ;
- deux lectures lancées en même temps repartaient du même point et ajoutaient
  deux fois les mêmes messages ; les lectures sont sérialisées.

**2.8.1** — le bouton du clavardage était invisible : `JC.icone('chat')` rend
toujours un `<svg>`, vide quand le nom est inconnu, donc le repli `|| '💬'` ne
se déclenchait jamais. Une icône « chat » a été ajoutée au jeu, et `JC.icone`
avertit maintenant dans la console quand on lui demande un nom qui n'existe pas.

**Ce qui n'est pas garanti.** Le filtre de mots arrête les insultes les plus
courantes, pas l'ingéniosité d'un enfant de dix ans. C'est un garde-fou qui
réduit le bruit ; la surveillance reste humaine. La conservation de sept jours
est à valider avec les règles du CECCE.

## 2 terdecies. Version 2.4 : micro:bit (MakeCode intégré) et Sphero SPRK

- **Choisir le matériel** : la fenêtre du robot devient « Choisir le matériel », avec deux familles : *Robots* (programmés dans Je Code) et *Cartes programmables* (micro:bit ; Arduino à venir). Le matériel est rattaché au projet.
- **micro:bit** : l'éditeur Microsoft MakeCode est intégré dans Je Code (cadre en « mode contrôleur », en français). Blocs pour les 4–7 ans ; blocs, JavaScript et Python pour les 8–12 ans (réglable par classe). Simulateur et transfert (USB ou fichier .hex) sont ceux de MakeCode. Le projet MakeCode est enregistré dans le programme ou le projet Je Code, synchronisé avec la classe, partageable et visible par l'enseignant (code du programme).
- **Applications modèles** : compteur, dé, thermomètre, alarme, chronomètre, mouvements, roche-papier-ciseaux, messages radio entre deux cartes, boussole, veilleuse, bruit (V2), mélodie, DEL externe sur P0 (`js/microbit-modeles.js`).
- **Sphero SPRK (2014)** : guide de jumelage dans la fenêtre Bluetooth, réutilisation de la SPRK déjà autorisée, poignée de main (« ping ») avant d'annoncer la connexion, choix d'une autre SPRK et liste de dépannage.
- Fichiers : `js/makecode.js`, `js/modes/microbit.js`, `js/microbit-modeles.js`, `js/robots/cartes.js`. Voir `ARCHITECTURE-MATERIEL.md`.
- Serveur : relancer `serveur/schema.sql` (ajoute « micro:bit » aux environnements et le contrôle des langages).

## 2 duodecies. Version 2.3

- Démarrage : l'écran de connexion est présent dès le chargement, sous l'animation ; l'interface n'apparaît qu'après le choix du rôle.
- Profil élève : la fenêtre Défis n'a plus de filtres (notion, défis de la classe) ; l'élève voit seulement ses défis planifiés.
- Rétroaction : chaque bouton s'enfonce légèrement et une onde part du point cliqué (`js/interactions.js`) ; désactivé si l'appareil demande moins d'animations.
- Fenêtres : un clic à côté (sur le fond sombre) ferme la fenêtre, comme la touche Échap.

## 2 undecies. Version 2.2

- **Flèches** : virages en fractions de tour — ¼ de tour à gauche / à droite (90°), ½ tour à gauche / à droite (180°).
- **Profil élève** : plus de bouton « Convertir vers… ». Le prénom ouvre un menu : Mes projets, Mes défis, Mes badges, **Mes paramètres** (icône, grands boutons, vitesse du simulateur, animation de démarrage, voix, lecture à voix haute, sons — rien sur la programmation), Se déconnecter.
- Changer d'icône est permis par défaut ; l'enseignant peut le retirer dans les réglages de la classe.

## 2 decies. Version 2.1 : profils élèves contrôlés par l'enseignant, projets, équipe

- **Profil élève épuré** : aucun bouton Réglages, aucun sélecteur d'âge ; les méthodes de programmation, le niveau et Python sont fixés par l'enseignant (classe ou élève par élève) et recalculés par le serveur (`modes_effectifs`). Le serveur refuse d'enregistrer un projet dans une méthode non permise.
- **Emoji** : choisi à la première connexion ; modifiable ensuite seulement si l'enseignant le permet (vérifié par le serveur).
- **Mes projets** (sous le prénom) : en cours, terminés, en équipe ; titre, dates, statut, icône de la méthode ; enregistrement automatique sur le serveur.
- **Travail en équipe** : le créateur invite des camarades de sa classe (si l'enseignant l'a permis) ; chacun garde son compte ; versions contrôlées (avertissement si un camarade a modifié entre-temps) ; vérification toutes les 15 s.
- **Enseignant** : fiche élève (prénom, niveau, méthodes, redemander l'emoji), réglages de classe (adaptation automatique au niveau, Python, emoji modifiable, équipe), onglet Projets.

## 2 nonies. Version 2.0 : accès élève et accès enseignant, par classe

- **Accueil** : « Je suis élève », « Je suis enseignant », ou « Essayer sans compte ».
- **Enseignant** (compte par courriel) : classes avec code de classe, élèves par prénom, cartes de connexion imprimables, planification des défis par dates, grille des résultats (★ / ✓ / essais, programme de l'élève), export tableur, réglages de la classe (niveau, méthodes permises), archivage.
- **Élève** (sans courriel) : code de classe → prénom → 3 images. Ne voit que les défis planifiés ; résultats envoyés automatiquement (file d'attente hors ligne).
- **Serveur** : Supabase, région Canada. Installation : `GUIDE-SERVEUR.md` ; schéma : `serveur/schema.sql` (sécurité par RLS, fonctions élève par jeton, blocage après 5 essais) ; maintien actif : `.github/workflows/garder-supabase-actif.yml`.
- Sans `js/config.js` rempli : **mode démo** (données sur l'ordinateur seulement).

## 2 octies. Version 1.9 : défis proposés par l'enseignant

- Par défaut, l'élève ne voit que les défis de son niveau (4–7 ou 8–12 ans). Verrouiller l'âge dans les réglages empêche de changer de niveau.
- Défis → « Outils de l'enseignant » → « Choisir les défis proposés » : l'enseignant coche les défis visibles (protégé par le NIP s'il est défini).
- « Lien pour les élèves » donne un lien et un code QR (`…#defis=a1,a2`) : à ouvrir une fois sur chaque appareil (depuis le site publié, pas le fichier local).

## 2 septies. Version 1.8 : parcours progressif de défis

23 nouveaux défis originaux (47 au total), sur la progression des cours d'initiation au code (séquences, boucles, boucles imbriquées, conditions SI/SINON et TANT QUE, blocs personnels, variables, débogage, prédiction, économie, modification), sans reprendre les niveaux ni les personnages d'autres plateformes. Filtre par notion dans la fenêtre Défis ; « Imprimer les fiches » imprime la liste affichée.

## 2 sexies. Nouveautés de la version 1.7

- **Défis et curriculum** : chaque défi indique l'attente de codage du programme-cadre de mathématiques de l'Ontario (2020, 5e année) : C3.1 (écrire son code) ou C3.2 (lire, prédire, déboguer, modifier un code donné). Texte complet dans la fenêtre Défis.
- **Nouveaux types de défis** : Prédiction (choisir la case d'arrivée avant d'exécuter), Débogage, Modification (du carré au rectangle), Économie (nombre maximal d'instructions). 24 défis au total.
- **Fiches imprimables** : bouton « Fiche » sur chaque défi, ou « Imprimer les fiches » pour toute la liste (carte, code donné, prédiction, lignes pour écrire, attente du curriculum).
- **Badges** : 8 badges calculés à partir des défis réussis (dans ce navigateur, sans compte).
- **Travail en duo** : menu Programme → Travail en duo. Rôles pilote/navigateur, minuterie, changement de rôle annoncé.
- **Mode Voix** : les phrases non comprises sont notées sur l'ordinateur ; l'enseignant les consulte dans Réglages → « Phrases non comprises ».
- **Design** : accent vert du logo, plancher quadrillé discret, trace dorée du chemin parcouru, célébration de réussite, visite guidée à la première ouverture (relançable depuis l'aide), en-tête réorganisé sur tablette et téléphone.

## 2 quinquies. Nouveautés des versions 1.4 et 1.5

- **Lumières de Dash** : la télécommande choisit la lumière (tout, oreilles, avant/cou, dessus de la tête), plus la queue. Bouton « Tester les lumières » dans la fenêtre Bluetooth.
- **Visage** : l'œil (12 lumières blanches en cercle) se dessine lumière par lumière ; 8 animations de base ; « Atelier du visage » pour créer des animations (gardées sur cet ordinateur). Instruction `VISAGE CLIGNE`, `visage('cligne')`, bloc « visage : ». Bouton « Tester l'œil » pour vérifier l'ordre des lumières.
- **Mode Voix** : l'élève dit sa séquence en français ; elle devient un programme Je Code (langage texte), que le robot « répète » avec la voix de l'ordinateur, puis exécute. Convertible en blocs, flèches ou texte.
  - Vie privée : par défaut, la reconnaissance se fait **sur l'appareil** (Web Speech API, `processLocally`). Si le français n'est pas installé, un bouton le télécharge une fois. Sans cela, rien n'est envoyé : l'élève écrit sa phrase.
  - La reconnaissance en ligne (service du navigateur, Google pour Chrome) n'est utilisée que si l'enseignant la permet dans les réglages. Vérifier la politique du conseil scolaire avant de l'activer.

## 2 quater. Design de la version 1.3

Principe : **une interface calme, un contenu coloré**.
- La barre du haut, les onglets et les panneaux sont blancs et gris clair, séparés par de fins filets.
- La couleur est réservée à ce que l'élève manipule (blocs, flèches, robot, simulateur) et aux états importants : Exécuter en vert, STOP en rouge, défis et étoiles en jaune.
- Un seul accent, le bleu Sainte-Kateri `#2747d6`.
- Une seule police, **Lexend**, conçue pour faciliter la lecture des jeunes lecteurs.
- L'élément signature est la station du robot.
- Le mode sombre suit le réglage de l'ordinateur.

## 2 bis bis. Nouveautés de la version 1.2

**Station du robot.** En haut à gauche, une seule pastille montre le robot choisi, l'état de la connexion et la batterie. Un clic l'ouvre : on y trouve la connexion, le changement de robot, la calibration et la lecture de la batterie. Le menu *Programme* regroupe Mes programmes, Enregistrer, Partager et Présenter.

**Alertes** (cloche en haut, cartes en bas à gauche) :

| Alerte | Quand |
|---|---|
| Robot connecté | à chaque connexion réussie |
| Connexion perdue | pendant les 3 tentatives de reconnexion |
| Problème de connexion | après un échec, avec le bouton *Réessayer* |
| Programme arrêté par sécurité | si la connexion se perd pendant un programme |
| Robot soulevé : programme arrêté | si on soulève Dash ou Dot pendant un programme (arrêt automatique) |
| Batterie faible ou presque vide | dès que le robot l'indique |
| Le robot a heurté quelque chose | choc détecté par Dash, Dot ou la Sphero |
| Le programme s'est arrêté | erreur dans un programme |
| Défi réussi | quand un défi est réussi |

Un petit son accompagne les alertes importantes. On peut l'enlever dans les Réglages.

**Batterie, selon le robot :**
- *Sphero SPRK+ et SPRK* : l'état (bonne, faible, critique, en charge) et la tension, grâce à la commande officielle de l'API Sphero. Le robot prévient aussi Je Code tout seul quand l'état change.
- *Dash et Dot* : le protocole connu ne donne pas la batterie. Je Code essaie quand même de la lire avec le service Bluetooth standard de batterie. Si le robot ne le propose pas, la station affiche « Non transmis ».

**Compétences propres à chaque robot.** Dans les blocs, elles apparaissent dans une catégorie *Spécial (nom du robot)*. Elles existent aussi en français et en Python :

| Robot | Compétences | Capteurs |
|---|---|---|
| Dash | tête à un angle précis (`TÊTE À 30 DEGRÉS`), motifs de l'œil (`ŒIL SOURIRE`), lumière de la queue, mes enregistrements (`MA VOIX 3`) | obstacle, proximité gauche/droite/arrière (0–255), boutons, choc, soulevé, bruit, volume du micro |
| Dot | motifs de l'œil, mes enregistrements | boutons, choc, soulevé, bruit, volume du micro |
| Sphero SPRK+ / SPRK | lumière arrière (`LUMIÈRE ARRIÈRE 80`), rouler vers une direction (`ROULE VERS 90 DEGRÉS PENDANT 2 SECONDES`) | choc |
| Robot virtuel | toutes les compétences, pour s'entraîner | tous les capteurs, et les boutons *Bruit* et *Soulever* sous le simulateur |

Si un programme utilise une compétence que le robot n'a pas, le simulateur la montre quand même et le journal l'explique. Rien n'est envoyé au robot pour cette instruction.

Équivalents Python : `tete_angle(30)`, `oeil('sourire')`, `queue(True)`, `ma_voix(3)`, `lumiere_arriere(80)`, `rouler_vers(90, 2)`, `souleve()`, `bruit()`, `proximite('gauche')`, `volume_micro()`.

## 2 ter. Sphero SPRK+ et SPRK (expérimental)

Le connecteur est **préparé mais pas encore testé** avec de vrais robots.

- **SPRK+** utilise le Bluetooth à basse énergie. Choisis *Sphero SPRK+*, puis *Rechercher et connecter*. Son nom commence par « SK- ».
- **SPRK (2014)** utilise le Bluetooth classique. Il faut d'abord **jumeler** la boule dans les réglages Bluetooth de l'ordinateur ou du Chromebook. Ensuite, dans Je Code, *Rechercher et connecter* ouvre la liste des ports série. Il faut Chrome 117 ou plus récent, sur ordinateur.
- Après la connexion, il faut **orienter** la Sphero : la petite lumière bleue indique l'arrière et doit pointer vers l'élève.
- Une Sphero roule à une vitesse donnée, pas « de N cm ». La distance dépend donc de la durée : **utilise l'assistant de calibration**.
- La Sphero n'a pas de haut-parleur. Les sons et les paroles sortent de l'ordinateur.
- Capteur disponible : le choc. Il n'y a pas de capteur d'obstacle.

## 3. Architecture

Les fichiers sont des scripts JavaScript classiques, sans outil de compilation. C'est ce qui permet d'ouvrir l'application directement depuis le disque.

```
index.html            interface (barre du haut, onglets, zone de travail, simulateur, boîtes de dialogue)
css/app.css           identité visuelle Je Code
js/outils.js          espace de noms JC, bus d'événements, réglages, voix française, couleurs, sons
js/ir.js              FORMAT COMMUN des programmes + conversions vers texte, Python et flèches
js/langage.js         analyseur du langage texte en français (texte -> format commun), coloration
js/python.js          analyseur Python (sous-ensemble) -> format commun, coloration
js/moteur.js          MOTEUR D'EXÉCUTION unique : pause, pas à pas, arrêt, événements, variables, blocs perso
js/monde.js           SIMULATEUR : environnements, déplacements, collisions, capteurs virtuels, dessin
js/robots/registre.js profils des robots + GESTIONNAIRE BLUETOOTH (états, reconnexion)
js/robots/dash.js     CONNECTEUR DASH (Bluetooth Low Energy) + Dot (expérimental)
js/robots/sphero.js   CONNECTEURS SPHERO SPRK+ (BLE) et SPRK (port série Bluetooth), expérimentaux
js/defis.js           les défis, leur vérification automatique et les défis de la classe
js/atelier.js         défis (interface), calibration, partage, mode enseignant, présentation
js/alertes.js         alertes (cartes, cloche, historique) et surveillance de la batterie
js/stockage.js        sauvegarde IndexedDB et format de fichier
js/modes/*.js         les cinq éditeurs : blocs, flèches, tracé, texte, télécommande
js/app.js             assemblage : modes, exécution, conversions, robots, parcours, programmes
sw.js                 fonctionnement hors ligne (PWA)
outils/construire.py  produit je-code.html (version en un seul fichier)
```

**Principe central :** chaque mode traduit son contenu dans le format commun (`ir.js`), et le moteur n'exécute que ce format. Les conversions passent toujours par lui : `mode A → format commun → mode B`.

### Ajouter un robot
1. Crée `js/robots/monrobot.js` avec un profil `JC.Robots.monrobot = { id, nom, fabricant, statut: 'disponible', bluetooth: true, capacites: {…}, creer() }`.
2. Le connecteur implémente l'interface commune décrite en tête de `registre.js` : `filtres, ouvrir, fermer, estConnecte, avancer, tourner, rouler, pivoter, arreter, lumiere, son, tete, obstacle, bouton`.
3. Ajoute le fichier dans `index.html` et dans `sw.js`, puis ajoute son identifiant dans `JC.ORDRE_ROBOTS`.

Les éditeurs n'ont pas à changer : les blocs, la télécommande et les capteurs s'adaptent aux `capacites` du profil.

## 4. Limites connues (à lire)

- **Protocole de Dash :** Wonder Workshop ne publie pas de documentation officielle du Bluetooth de Dash. Le connecteur utilise le protocole documenté par des projets libres (morseapi, bleak-dash). La première version, « Dash en français », a fonctionné avec les robots de l'école. Les **capteurs de proximité et les boutons** viennent de la même source et doivent être confirmés en classe. Une fenêtre des Réglages affiche leurs valeurs en direct.
- **Distances réelles :** un tapis ou un plancher glissant change les distances. C'est un bon défi de mesure avec une règle !
- **Sons de Dash :** les sons enregistrés dans le robot sont en anglais. Quand l'option « Voix française » est cochée, les paroles sont dites en français par l'ordinateur.
- **Capteurs simulés :** « couleur du sol » et « objet » existent seulement dans le simulateur (Dash n'a pas ces capteurs). L'application le signale.
- **Python :** c'est un sous-ensemble de Python. Les listes, les paramètres de fonctions, `return` et les classes ne sont pas encore permis.
- **Sphero et Dot :** les connecteurs sont expérimentaux et n'ont jamais été essayés avec de vrais robots. Il faut les tester en classe avant de les utiliser avec les élèves.
- **Batterie de Dash et Dot :** le protocole connu ne la donne pas. Je Code essaie le service Bluetooth standard ; sinon, la station affiche « Non transmis ».
- **Capteurs « soulevé », « choc » et « bruit » de Dash :** ils sont décodés d'après le projet libre bleak-dash. Le « bruit » est un seuil sur le volume du micro. Il faut les vérifier en classe.
- **Plusieurs robots dans un même parcours :** pas encore possible.
- **Google Drive :** il n'y a pas d'enregistrement direct, car il faudrait une configuration par le service informatique. Exporte le fichier `.jecode.json` dans Drive.
- **Tracé → programme :** un programme ne peut pas être transformé en dessin. Ce sens de conversion n'existe pas.

## 5. Prochaines étapes proposées

1. Tests en classe : Dash (capteurs, calibration), puis SPRK+, SPRK et Dot.
2. Une version anglaise pour les écoles d'immersion. Il faudra d'abord regrouper tous les textes de l'interface.
3. Étude de faisabilité Bluetooth pour Thymio, LEGO SPIKE Essential, Botley et Cubetto.
4. Plusieurs robots dans un même parcours, pour les défis d'équipe.

## 6. Licences

- Avant de publier Je Code pour la communauté, choisis une licence pour son code (par exemple MIT). Voir `CONTRIBUER.md`.
- Bibliothèques incluses : Blockly (Google, licence Apache 2.0) et qrcode-generator (Kazuhiko Arase, licence MIT). Voir `LICENCES-TIERCES.md`.

## 2 octodecies. Version 2.9 — travail en groupes et synchronisation plus vive

**« Travail en duo » devient « Travail en groupes »** (`js/duo.js` — le nom de
fichier est gardé pour ne pas casser les installations en ligne). De 2 à 4
élèves sur un même poste, un rôle chacun : Pilote, Navigateur, Vérificateur,
Gardien du temps. Au changement, tout le monde avance d'une place, donc sur un
groupe de quatre chacun a tenu la souris au bout de quatre tours. C'est ce qui
rend le partage équilibré plutôt que de le laisser au plus rapide.
`JC.Duo.equilibre()` rend le nombre de pilotages de chacun.

Le bouton « Inviter des camarades… » est désormais dans cette fenêtre : c'est
là que le groupe se forme. Il appelle `JC.Espace.inviter()`, qui invite sur le
projet ouvert ou, à défaut, ouvre « Mes projets » sur l'onglet En équipe.

**Latence entre deux postes : de 17,5 s à 4,2 s au pire.** Elle venait
entièrement de deux minuteries, pas du serveur (l'aller-retour mesuré est de
l'ordre de 120 ms) :

    envoi après la dernière frappe   2500 ms  →  1200 ms
    relecture de la version         15000 ms  →   3000 ms tant que ça travaille
                                                 15000 ms après 2 min de calme

S'y ajoute une vérification immédiate au retour sur l'onglet, qui est le moment
où l'écart se remarque le plus. La cadence rapide ne coûte presque rien :
`projet_version` ne renvoie qu'un numéro de version.

**2.9.1 — le clavardage ne fonctionnait pas du tout.** `js/chat.js` cherchait le
jeton de l'élève dans `JC.Espace.jeton()`, qui n'existe pas : il appartient au
module serveur (`JC.Serveur.jeton()`). La requête partait donc sans `p_jeton`,
et PostgREST répondait « Could not find the function
public.chat_envoyer(p_projet, p_texte) in the schema cache » — un paramètre
manquant change la signature cherchée, d'où un message qui parle de fonction
introuvable alors que la fonction existe.

Le test `o_t36.py` ne l'avait pas vu parce qu'il posait lui-même
`JC.Espace.jeton = () => j`, c'est-à-dire qu'il fournissait ce que
l'application n'avait pas. Il passe maintenant par `ouvrirSessionEleve`, comme
une vraie connexion par code de classe. Une garde a été ajoutée : sans jeton,
le panneau dit de se reconnecter au lieu de laisser remonter l'erreur du
serveur.

## 2 novodecies. Version 3.0 — présence et fusion par instruction

Deux élèves peuvent enfin travailler en même temps sans que l'un perde son
travail. C'était le vrai défaut du travail en équipe, et il ne tenait pas à la
vitesse : le document entier était remplacé, donc modifier la 3ᵉ flèche pendant
qu'un camarade modifiait la 7ᵉ provoquait un conflit.

**Fusion à trois versions** (`js/fusion.js`). On compare la base commune, ma
version et la sienne, case par case :

    changé par un seul        → son changement est pris
    changé pareil des deux    → pas un conflit
    changé différemment       → conflit signalé, sur CETTE case seulement

Les listes (flèches, traits du tracé) sont fusionnées par position, les textes
par ligne, les objets clé par clé. Les blocs Blockly ne sont pas fusionnés en
profondeur : si les deux y ont touché, c'est un conflit — mais si un seul y a
touché, son travail passe, ce qui couvre presque tous les cas, les élèves
travaillant dans un mode à la fois.

La fenêtre de conflit ne s'ouvre plus que pour ce qui se contredit vraiment, et
elle dit où : « Flèches (n° 2) ». Les deux boutons ne décident que de ces
endroits-là ; tout le reste est conservé dans les deux cas.

Vérifié par 20 cas en Node (`/tmp/t/fusion_test.js`) et par `o_t37.py` dans le
navigateur : deux élèves modifient la 2ᵉ et la 4ᵉ flèche depuis la même base,
le serveur détecte le conflit, la fusion rend `av, gauche, av, droite` — les
deux changements — et zéro conflit restant.

**Présence** (`presences`, fonctions `presence` et `presence_partir`). Un
battement toutes les 3 s dit qui est sur le projet et qui modifie, et rapporte
la version au passage : un seul aller-retour au lieu de deux. Le panneau
d'équipe affiche « Ben modifie le programme… ». Au-delà de 20 s sans
battement, la personne est retirée ; en quittant, elle se retire tout de suite.

C'est le volet le plus utile en classe : il ne supprime pas les conflits, il
les évite, parce que les élèves se coordonnent d'eux-mêmes.

## 2 vicies. Version 3.1 — étiquettes, historique, exécution partagée

**Les étiquettes du mode Tracé ne débordent plus.** La cause était une
collision de noms : les puces d'état du Tracé et les médailles de « Mes
badges » s'appelaient toutes `.badge`, et la règle des médailles
(`display:grid; grid-template-columns:44px 1fr`), plus bas dans le fichier,
l'emportait. Chaque étiquette tombait à 72 px de large sur quatre lignes.
Les puces du Tracé ont maintenant leur propre classe `.etiq`. Mesuré à 1280 et
1000 px : 139, 210 et 176 px de large, 24 px de haut, aucun débordement.

**Historique du clavardage, exportable.** Un bouton « Exporter la
conversation » dans le panneau enseignant écrit un fichier texte daté : classe,
projet, date d'export, puis chaque message avec son horodatage, son auteur et
la mention [SIGNALÉ] le cas échéant. Comme les messages s'effacent au bout de
sept jours, c'est le seul moyen d'en garder une trace.

**Exécution partagée.** Quand un élève lance le programme d'une équipe, ses
coéquipiers le lancent aussi. L'événement voyage dans le battement de présence
qui existait déjà : aucun aller-retour supplémentaire. Le pas à pas reste
personnel — il sert à comprendre, pas à montrer. Une demande de plus de 10 s
est ignorée (l'animation serait finie), et l'émetteur ne se rejoue pas
lui-même.

Décalage réel : jusqu'à 3 s, le temps d'un battement. Ce n'est pas une
simultanéité à l'image près ; pour cela il faudrait le transport temps réel.

**Un piège de schéma corrigé avant livraison.** Ajouter `p_execution` à
`presence()` crée une NOUVELLE fonction : `create or replace` ne remplace pas
une signature différente. Les deux coexistaient et PostgreSQL refusait de
choisir — « function public.presence(...) is not unique ». Le schéma retire
explicitement l'ancienne. Trouvé en exécutant le fichier sur un vrai
PostgreSQL ; il aurait cassé le serveur de classe.

## 2 unvicies. Version 3.2 — son d'arrivée d'un message

Deux notes qui montent (784 Hz puis 1175 Hz à 85 ms), attaque de 12 ms,
extinction en 160 ms. Environ 200 ms en tout. Synthétisé dans `js/chat.js` par
l'API Web Audio, comme les autres sons de l'application : aucun fichier à
charger. Le son est composé pour Je Code, il ne reprend pas celui d'une
application existante.

Trois garde-fous, qui comptent avec vingt-quatre élèves dans une pièce :
- il ne sonne que pour les messages des AUTRES, jamais pour les siens ;
- une sonnerie par seconde au maximum, pour qu'une rafale ne devienne pas une
  sirène ;
- rien au premier chargement : l'historique déjà écrit ne sonne pas.

Une cloche dans l'en-tête du panneau coupe et remet le son. Le choix est gardé
dans les réglages (`sonChat`), par élève et par poste. Le contexte audio est
réveillé s'il a été suspendu par un onglet laissé de côté.

Vérifié dans le navigateur (`o_t39.py`) en comptant les oscillateurs
réellement créés : 0 au chargement, 2 à l'arrivée d'un message d'un camarade
(les deux notes), 0 pour son propre message, 0 une fois la cloche coupée.
