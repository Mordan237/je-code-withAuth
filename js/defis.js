/* Je Code — défis guidés.
   Chaque défi : un parcours, une consigne lue à voix haute, des exigences
   (« utilise une boucle »…) et une étoile si le programme est court.
   La réussite est vérifiée automatiquement à la fin de l'exécution.
   Les défis de la classe (créés par l'enseignant) s'ajoutent à la liste. */
(function (JC) {
  'use strict';
  const D = JC.Defis = {};
  const EXIGENCES = {
    repeter: 'une boucle (RÉPÈTE)', condition: 'une condition (SI ou TANT QUE)', variable: 'une variable', appel: 'ton propre bloc',
    lumiere: 'les lumières', son: 'un son', couleur: 'le capteur de couleur', python: 'Python', evenement: 'un événement (QUAND)'
  };
  D.EXIGENCES = EXIGENCES;
  /* Programme-cadre de mathématiques de l'Ontario (2020), 5e année, domaine C (Algèbre), C3 Codage. */
  D.CURRICULUM = {
    titre: 'Mathématiques (2020), 5e année — C. Algèbre, C3. Codage',
    'C3.1': 'Résoudre des problèmes et créer des représentations de situations mathématiques de façons computationnelles en écrivant et en exécutant des codes, y compris des codes comprenant des instructions conditionnelles et d\'autres structures de contrôle.',
    'C3.2': 'Lire et modifier des codes donnés, y compris des codes comprenant des instructions conditionnelles et d\'autres structures de contrôle, et décrire l\'incidence de ces changements sur les résultats.'
  };
  /* Lire ou modifier un code donné → C3.2 ; écrire son propre code → C3.1. */
  D.attentes = d => d.attentes || (d.depart || d.predire ? ['C3.2'] : ['C3.1']);
  const carte = (lignes, but, extra) => Object.assign({ carte: lignes, but, nom: 'Défi', consigne: '' }, extra || {});

  D.LISTE = [
    /* ----- 4 à 7 ans ----- */
    { id: 'p1', niveau: 'debutant', notion: 'Séquence', titre: 'Premiers pas', mode: 'fleches', cible: 1,
      consigne: 'Fais avancer le robot jusqu\'au drapeau.', indice: 'Compte les cases entre le robot et le drapeau.',
      monde: carte(['......', '.A....', '......', '......', '.S....'], 'arrivee') },
    { id: 'p2', niveau: 'debutant', notion: 'Séquence', titre: 'Le virage', mode: 'fleches', cible: 3,
      consigne: 'Le drapeau est en haut, à droite. Avance, tourne, puis avance encore.', indice: 'Monte d\'abord, puis tourne vers la droite.',
      monde: carte(['......', '....A.', '......', '.S....'], 'arrivee') },
    { id: 'p3', niveau: 'debutant', notion: 'Séquence', titre: 'Ramasse l\'étoile', mode: 'fleches', cible: 5,
      consigne: 'Passe sur l\'étoile pour la ramasser, puis va au drapeau.', indice: 'Va d\'abord chercher l\'étoile.',
      monde: carte(['......', '.*..A.', '......', '.S....'], 'collecte') },
    { id: 'p4', niveau: 'debutant', notion: 'Séquence', titre: 'Le petit labyrinthe', mode: 'fleches', cible: 7,
      consigne: 'Trouve le chemin entre les murs jusqu\'au drapeau.', indice: 'Suis le chemin avec ton doigt sur l\'écran avant de programmer.',
      monde: carte(['A..#..', '##.#..', '...#..', '.###..', '......', 'S.....'], 'arrivee') },
    { id: 'p5', niveau: 'debutant', notion: 'Boucle', titre: 'L\'escalier', mode: 'fleches', cible: 5, exige: ['repeter'],
      consigne: 'Monte l\'escalier jusqu\'au drapeau. Essaie de répéter la séquence au lieu d\'ajouter beaucoup de flèches.', indice: 'Une marche : avancer, tourner à droite, avancer, tourner à gauche. Répète-la !',
      monde: carte(['......', '....A#', '....#.', '...#..', '..#...', 'S#....'], 'arrivee') },
    { id: 'p6', niveau: 'debutant', notion: 'Actions', titre: 'La fête des couleurs', mode: 'blocs', exige: ['lumiere', 'son'], compte: { lumiere: 3 },
      consigne: 'Allume le robot de 3 couleurs différentes et fais-lui faire un son.', indice: 'Les blocs jaunes changent la couleur. Les blocs roses font des sons.',
      monde: carte(['.....', '.....', '..S..', '.....'], 'libre') },

    /* ----- 8 à 12 ans ----- */
    { id: 'g1', niveau: 'avance', notion: 'Boucle', titre: 'Le carré', mode: 'blocs', cible: 3, exige: ['repeter'], retour: true, longueur: 11.5,
      consigne: 'Trace un carré de 3 cases de côté et reviens exactement au départ. Utilise une boucle.', indice: 'Un carré a 4 côtés égaux et 4 angles de 90°.',
      monde: carte(['........', '........', '........', '........', '...S....', '........'], 'libre') },
    { id: 'g2', niveau: 'avance', notion: 'Angles', titre: 'Le triangle', mode: 'texte', cible: 3, exige: ['repeter'], retour: true, longueur: 8.5, angle: 120,
      consigne: 'Trace un triangle équilatéral de 3 cases de côté et reviens au départ.', indice: 'Les angles intérieurs mesurent 60°, mais le robot doit tourner de 180° − 60°.',
      monde: carte(['........', '........', '........', '........', '...S....', '........', '........'], 'libre') },
    { id: 'g3', niveau: 'avance', notion: 'Débogage', titre: 'Le carré qui ne ferme pas', mode: 'texte', exige: ['repeter'], retour: true, longueur: 7.5,
      consigne: 'Ce programme devait tracer un carré de 2 cases, mais il contient 2 erreurs. Trouve-les et corrige-les.', indice: 'Compte les côtés tracés et vérifie la mesure de l\'angle.',
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Programme à déboguer\nRÉPÈTE 3 FOIS\n  AVANCE DE 2 CASES\n  TOURNE À DROITE DE 80 DEGRÉS\nFIN', py: '' } },
      monde: carte(['......', '......', '......', '..S...', '......'], 'libre') },
    { id: 'g4', niveau: 'avance', notion: 'Séquence', titre: 'Le grand labyrinthe', mode: 'texte', cible: 20,
      consigne: 'Sors du labyrinthe jusqu\'au drapeau. Étoile si tu utilises 20 instructions ou moins.', indice: 'Regroupe les cases : AVANCE DE 2 CASES compte pour une seule instruction.',
      monde: 'labyrinthe' },
    { id: 'g5', niveau: 'avance', notion: 'Condition', titre: 'Le robot prudent', mode: 'blocs', exige: ['condition'],
      consigne: 'Le mur est quelque part devant. Avance jusqu\'à la case juste avant le mur, sans le toucher, en utilisant le capteur d\'obstacle.', indice: 'Répète « avancer de 1 case » TANT QUE il n\'y a PAS d\'obstacle devant.',
      monde: carte(['......', '..#...', '..A...', '......', '......', '......', '..S...'], 'arrivee') },
    { id: 'g6', niveau: 'avance', notion: 'Planification', titre: 'La chasse aux étoiles', mode: 'texte', cible: 22,
      consigne: 'Ramasse les 5 étoiles, puis va au drapeau.', indice: 'Planifie ton trajet sur papier avant de programmer.', monde: 'collecte' },
    { id: 'g7', niveau: 'avance', notion: 'Planification', titre: 'La tournée', mode: 'blocs',
      consigne: 'Visite les destinations 1, 2 et 3 dans l\'ordre.', indice: 'Fais un morceau de programme pour chaque destination.', monde: 'destinations' },
    { id: 'g8', niveau: 'avance', notion: 'Capteur', titre: 'Suis le chemin bleu', mode: 'blocs', exige: ['couleur'], robot: 'virtuel',
      consigne: 'Suis le chemin bleu jusqu\'au drapeau en utilisant le capteur de couleur du sol (robot virtuel).', indice: 'Avance tant que le sol est bleu ; quand il ne l\'est plus, recule et essaie un autre côté.', monde: 'trajet' },
    { id: 'g9', niveau: 'avance', notion: 'Variable', titre: 'La spirale', mode: 'texte', exige: ['variable', 'repeter'], longueur: 9.5,
      consigne: 'Trace une spirale : 1 case, puis 2, puis 3, puis 4, en tournant à droite après chaque segment. Utilise une variable.', indice: 'MÉMORISE pas = 1, puis AJOUTE 1 À pas dans la boucle.',
      monde: carte(['..........', '..........', '..........', '..........', '....S.....', '..........', '..........', '..........'], 'libre') },
    { id: 'g10', niveau: 'avance', notion: 'Sous-programme', titre: 'Mon bloc à moi', mode: 'blocs', exige: ['appel'],
      consigne: 'Crée ton propre bloc « marche » (avancer, tourner, avancer, tourner) et utilise-le pour monter l\'escalier.', indice: 'Dans « Mes blocs », crée un bloc. Il apparaît ensuite dans la même catégorie.',
      monde: carte(['......A', '......#', '.....#.', '....#..', '...#...', '..#....', 'S#.....'], 'arrivee') },
    { id: 'g11', niveau: 'avance', notion: 'Python', titre: 'Mon premier programme Python', mode: 'texte', exige: ['python', 'repeter'],
      consigne: 'Écris un programme en Python qui amène le robot au drapeau. Utilise une boucle for.', indice: 'for _ in range(3):  puis, en dessous et décalé de 4 espaces : avancer(1)',
      depart: { mode: 'texte', etat: { langue: 'py', fr: '', py: '# Mon premier programme Python\n' } },
      monde: carte(['......', '..A...', '......', '......', '..S...'], 'arrivee') },

    /* ----- Lire, prédire, déboguer, modifier, économiser ----- */
    { id: 'p7', niveau: 'debutant', notion: 'Prédiction', titre: 'Où va le robot ?', mode: 'fleches',
      consigne: 'Lis les flèches sans les changer. Sur quelle case le robot va-t-il s\'arrêter : 1, 2 ou 3 ? Choisis, puis exécute pour vérifier.', indice: 'Suis les flèches avec ton doigt sur la grille, une à la fois.',
      predire: { question: 'Où le robot va-t-il s\'arrêter ?', choix: ['1', '2', '3'] },
      depart: { mode: 'fleches', etat: { fleches: [{ t: 'av', n: 2 }, { t: 'dr', n: 1 }, { t: 'av', n: 2 }], repetitions: 1 } },
      monde: carte(['.....', '.1...', '...2.', '.....', '.S.3.'], 'libre') },
    { id: 'p8', niveau: 'debutant', notion: 'Débogage', titre: 'La flèche coquine', mode: 'fleches',
      consigne: 'Ces flèches devaient amener le robot au drapeau, mais une flèche est fausse. Trouve-la et corrige-la.', indice: 'Exécute une première fois et regarde où le robot se trompe de chemin.',
      depart: { mode: 'fleches', etat: { fleches: [{ t: 'av', n: 2 }, { t: 'ga', n: 1 }, { t: 'av', n: 2 }], repetitions: 1 } },
      monde: carte(['.....', '...A.', '.....', '.S...'], 'arrivee') },
    { id: 'g12', niveau: 'avance', notion: 'Prédiction', titre: 'Prédis la boucle', mode: 'texte',
      consigne: 'Lis le programme sans le changer. Sur quelle case le robot va-t-il s\'arrêter : 1, 2 ou 3 ? Choisis, puis exécute pour vérifier.', indice: 'Fais un tour de boucle à la fois et note la position du robot après chaque tour.',
      predire: { question: 'Où le robot va-t-il s\'arrêter ?', choix: ['1', '2', '3'] },
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Lis ce programme sans le changer\nRÉPÈTE 3 FOIS\n  AVANCE DE 1 CASE\n  TOURNE À DROITE\n  AVANCE DE 1 CASE\n  TOURNE À GAUCHE\nFIN', py: '' } },
      monde: carte(['.......', '.......', '.1..3..', '.......', '.......', '.S..2..', '.......'], 'libre') },
    { id: 'g13', niveau: 'avance', notion: 'Prédiction', titre: 'Prédis la condition', mode: 'texte',
      consigne: 'Lis le programme sans le changer. Le robot avance tant qu\'il ne voit pas d\'obstacle. Sur quelle case va-t-il s\'arrêter : 1, 2 ou 3 ?', indice: 'Le capteur voit le mur quand il est juste devant le robot. Ensuite, le robot tourne et avance encore.',
      predire: { question: 'Où le robot va-t-il s\'arrêter ?', choix: ['1', '2', '3'] },
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Lis ce programme sans le changer\nTANT QUE PAS OBSTACLE DEVANT\n  AVANCE DE 1 CASE\nFIN\nTOURNE À DROITE\nAVANCE DE 2 CASES', py: '' } },
      monde: carte(['......', '.#....', '.1.2..', '......', '......', '......', '.S.3..'], 'libre') },
    { id: 'g14', niveau: 'avance', notion: 'Débogage', titre: 'L\'escalier qui se trompe', mode: 'texte',
      consigne: 'Ce programme devait monter l\'escalier jusqu\'au drapeau, mais il contient 2 erreurs. Trouve-les et corrige-les.', indice: 'Compte les marches de l\'escalier, puis vérifie dans quel sens le robot doit tourner en premier.',
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Programme à déboguer\nRÉPÈTE 3 FOIS\n  AVANCE DE 1 CASE\n  TOURNE À GAUCHE\n  AVANCE DE 1 CASE\n  TOURNE À DROITE\nFIN', py: '' } },
      monde: carte(['......', '....A#', '....#.', '...#..', '..#...', 'S#....'], 'arrivee') },
    { id: 'g15', niveau: 'avance', notion: 'Économie', titre: 'Le carré en 3 instructions', mode: 'texte', max: 3, retour: true, longueur: 11.5,
      consigne: 'Trace un carré de 3 cases de côté et reviens au départ, en utilisant 3 instructions au maximum.', indice: 'Une boucle compte pour une instruction, plus celles qu\'elle contient.',
      monde: carte(['........', '........', '........', '........', '...S....', '........'], 'libre') },
    { id: 'g16', niveau: 'avance', notion: 'Modification', titre: 'Du carré au rectangle', mode: 'texte', retour: true, dimensions: [3, 2],
      consigne: 'Ce programme trace un carré de 2 cases. Modifie-le pour qu\'il trace un rectangle de 3 cases sur 2 cases et revienne au départ.', indice: 'Un rectangle a deux longs côtés et deux petits côtés. La boucle peut faire une moitié du rectangle.',
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Modifie ce programme\nRÉPÈTE 4 FOIS\n  AVANCE DE 2 CASES\n  TOURNE À DROITE\nFIN', py: '' } },
      monde: carte(['........', '........', '........', '........', '...S....', '........', '........'], 'libre') },

    /* ===== Parcours progressif (inspiré de la progression des cours d'initiation au code : séquences,
       boucles, conditions, fonctions, variables, débogage). Défis originaux de Je Code. ===== */
    /* ----- 4 à 7 ans ----- */
    { id: 'd1', niveau: 'debutant', notion: 'Séquence', titre: 'Tout droit', mode: 'fleches', cible: 1,
      consigne: 'Le drapeau est droit devant. Amène le robot jusqu\'au drapeau.', indice: 'Compte les cases. Une seule flèche peut avancer de plusieurs cases : touche-la plusieurs fois.',
      monde: carte(['.A.', '...', '...', '...', '.S.'], 'arrivee') },
    { id: 'd2', niveau: 'debutant', notion: 'Séquence', titre: 'Le zigzag', mode: 'fleches', cible: 7,
      consigne: 'Contourne les murs en zigzag jusqu\'au drapeau.', indice: 'Monte, tourne à droite, avance, tourne à gauche… Suis le chemin avec ton doigt.',
      monde: carte(['....A', '...#.', '...#.', '.#...', 'S#...'], 'arrivee') },
    { id: 'd3', niveau: 'debutant', notion: 'Séquence', titre: 'Deux étoiles', mode: 'fleches', cible: 5,
      consigne: 'Ramasse les deux étoiles.', indice: 'Monte entre les deux étoiles, puis va à gauche et fais demi-tour.',
      monde: carte(['.....', '.*.*.', '.....', '..S..'], 'collecte') },
    { id: 'd4', niveau: 'debutant', notion: 'Boucle', titre: 'Le grand escalier', mode: 'fleches', cible: 5, exige: ['repeter'],
      consigne: 'Monte le grand escalier. Écris une seule marche, puis répète toute la séquence.', indice: 'Une marche : avancer, tourner à droite, avancer, tourner à gauche. Combien de marches ?',
      monde: carte(['......A', '......#', '.....#.', '....#..', '...#...', '..#....', 'S#.....'], 'arrivee') },
    { id: 'd5', niveau: 'debutant', notion: 'Boucle', titre: 'Le carré du jardin', mode: 'fleches', cible: 3, exige: ['repeter'], retour: true, longueur: 7.5,
      consigne: 'Fais le tour du jardin : un carré de 2 cases de côté, et reviens au départ.', indice: 'Un côté : avancer de 2 cases, tourner à droite. Un carré a 4 côtés.',
      monde: carte(['......', '......', '......', '......', '.S....', '......'], 'libre') },
    { id: 'd6', niveau: 'debutant', notion: 'Séquence', titre: 'Recule !', mode: 'fleches', cible: 1,
      consigne: 'Le drapeau est derrière le robot. Amène-le au drapeau sans le faire tourner.', indice: 'Il existe une flèche pour aller vers l\'arrière.',
      monde: carte(['.....', '..S..', '.....', '..A..'], 'arrivee') },
    { id: 'd7', niveau: 'debutant', notion: 'Actions', titre: 'La danse du robot', mode: 'blocs', exige: ['lumiere', 'son'], compte: { tourner: 2 },
      consigne: 'Invente une danse : le robot tourne au moins 2 fois, change de couleur et fait un son.', indice: 'Les blocs « tourner » sont dans Déplacements ; les couleurs et les sons dans Actions.',
      monde: carte(['.....', '.....', '..S..', '.....'], 'libre') },
    { id: 'd8', niveau: 'debutant', notion: 'Débogage', titre: 'Le zigzag cassé', mode: 'fleches',
      consigne: 'Ces flèches devaient faire le zigzag jusqu\'au drapeau, mais une flèche est fausse. Trouve-la et corrige-la.', indice: 'Exécute et regarde où le robot se cogne.',
      depart: { mode: 'fleches', etat: { fleches: [{ t: 'av', n: 2 }, { t: 'dr', n: 1 }, { t: 'av', n: 2 }, { t: 'dr', n: 1 }, { t: 'av', n: 2 }, { t: 'dr', n: 1 }, { t: 'av', n: 2 }], repetitions: 1 } },
      monde: carte(['....A', '...#.', '...#.', '.#...', 'S#...'], 'arrivee') },
    { id: 'd9', niveau: 'debutant', notion: 'Prédiction', titre: 'Où va le robot ? (2)', mode: 'fleches',
      consigne: 'Lis les flèches sans les changer. Sur quelle case le robot va-t-il s\'arrêter : 1, 2 ou 3 ? Choisis, puis exécute pour vérifier.', indice: 'Pose ton doigt sur le robot et suis chaque flèche.',
      predire: { question: 'Où le robot va-t-il s\'arrêter ?', choix: ['1', '2', '3'] },
      depart: { mode: 'fleches', etat: { fleches: [{ t: 'av', n: 1 }, { t: 'dr', n: 1 }, { t: 'av', n: 2 }, { t: 'ga', n: 1 }, { t: 'av', n: 1 }], repetitions: 1 } },
      monde: carte(['.....', '..3..', '..1.2', '.....', 'S....'], 'libre') },

    /* ----- 8 à 12 ans ----- */
    { id: 'a1', niveau: 'avance', notion: 'Angles', titre: 'Le pentagone', mode: 'texte', cible: 3, exige: ['repeter'], retour: true, longueur: 9.5, angle: 72,
      consigne: 'Trace un pentagone régulier (5 côtés égaux) de 2 cases de côté et reviens au départ.', indice: 'Le robot fait un tour complet (360°) en traçant la figure : 360 ÷ 5 = ?',
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') },
    { id: 'a2', niveau: 'avance', notion: 'Angles', titre: 'L\'hexagone', mode: 'texte', cible: 3, exige: ['repeter'], retour: true, longueur: 11.5, angle: 60,
      consigne: 'Trace un hexagone régulier (6 côtés égaux) de 2 cases de côté et reviens au départ.', indice: '360 ÷ 6 = ?',
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') },
    { id: 'a3', niveau: 'avance', notion: 'Angles', titre: 'L\'étoile', mode: 'texte', cible: 3, exige: ['repeter'], retour: true, longueur: 14.5, angle: 144,
      consigne: 'Trace une étoile à 5 branches avec des segments de 3 cases et reviens au départ.', indice: 'Pour une étoile, le robot fait 2 tours complets : 2 × 360 ÷ 5 = ?',
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') },
    { id: 'a4', niveau: 'avance', notion: 'Boucle', titre: 'Les créneaux', mode: 'texte', cible: 8, exige: ['repeter'],
      consigne: 'Passe par-dessus les 3 murs, comme les créneaux d\'un château, jusqu\'au drapeau. Utilise une boucle.', indice: 'Un créneau : monter de 1, avancer de 2, descendre de 1. Attention aux virages !',
      monde: carte(['........', '........', '........', '........', 'S#.#.#A.', '........'], 'arrivee', { dir: 90 }) },
    { id: 'a5', niveau: 'avance', notion: 'Boucle', titre: 'Le moulin', mode: 'texte', cible: 5, exige: ['repeter'], compte: { repeter: 2 }, retour: true, longueur: 31.5,
      consigne: 'Trace 4 carrés de 2 cases autour du point de départ, comme les ailes d\'un moulin. Utilise une boucle dans une boucle.', indice: 'Boucle intérieure : un carré. Boucle extérieure : 4 fois (un carré, puis un quart de tour).',
      monde: carte(['.........', '.........', '.........', '.........', '....S....', '.........', '.........', '.........', '.........'], 'libre') },
    { id: 'a6', niveau: 'avance', notion: 'Condition', titre: 'Le couloir en L', mode: 'texte', exige: ['condition'],
      consigne: 'Tu ne connais pas la longueur des couloirs. Utilise le capteur d\'obstacle pour aller au bout du couloir, tourner, puis aller au drapeau.', indice: 'TANT QUE PAS OBSTACLE DEVANT : avance d\'une case. Puis tourne, et recommence.',
      monde: carte(['#######', '#....A#', '#.#####', '#.#####', '#.#####', '#.#####', '#S#####', '#######'], 'arrivee') },
    { id: 'a7', niveau: 'avance', notion: 'Condition', titre: 'Le robot qui ne se cogne jamais', mode: 'texte', exige: ['condition', 'repeter'],
      consigne: 'Écris une boucle : à chaque tour, SI il y a un obstacle devant, le robot tourne à droite, SINON il avance d\'une case. Il doit atteindre le drapeau.', indice: 'RÉPÈTE 8 FOIS, puis SI … ALORS … SINON … FIN à l\'intérieur.',
      monde: carte(['######', '#...A#', '#....#', '#....#', '#S...#', '######'], 'arrivee') },
    { id: 'a8', niveau: 'avance', notion: 'Sous-programme', titre: 'Deux carrés avec un bloc', mode: 'texte', exige: ['appel'], compte: { appel: 2 }, longueur: 15.5,
      consigne: 'Crée ton propre bloc « carre » qui trace un carré de 2 cases. Utilise-le 2 fois pour tracer deux carrés séparés.', indice: 'BLOC carre … FIN, puis FAIS carre. Entre les deux, déplace le robot.',
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') },
    { id: 'a9', niveau: 'avance', notion: 'Variable', titre: 'Les carrés qui grandissent', mode: 'texte', exige: ['variable', 'repeter'], retour: true, longueur: 23.5,
      consigne: 'Trace 3 carrés qui partent du même coin : de 1 case, puis 2, puis 3. Utilise une variable pour la taille.', indice: 'MÉMORISE c = 1. Dans la grande boucle : un carré de c cases, puis AJOUTE 1 À c.',
      monde: carte(['.........', '.........', '.........', '.........', '....S....', '.........', '.........', '.........', '.........'], 'libre') },
    { id: 'a10', niveau: 'avance', notion: 'Débogage', titre: 'Le pentagone tordu', mode: 'texte', retour: true, longueur: 9.5, angle: 72,
      consigne: 'Ce programme devait tracer un pentagone de 2 cases de côté, mais il contient 2 erreurs. Trouve-les et corrige-les.', indice: 'Combien de côtés a un pentagone ? Et 360 ÷ 5 ?',
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Programme à déboguer\nRÉPÈTE 4 FOIS\n  AVANCE DE 2 CASES\n  TOURNE À DROITE DE 70 DEGRÉS\nFIN', py: '' } },
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') },
    { id: 'a11', niveau: 'avance', notion: 'Débogage', titre: 'La condition à l\'envers', mode: 'texte', exige: ['condition'],
      consigne: 'Ce robot devait éviter les murs pour aller au drapeau, mais il fait le contraire. Trouve l\'erreur et corrige-la.', indice: 'Que doit faire le robot quand il y a un obstacle devant ? Et quand il n\'y en a pas ?',
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Programme à déboguer\nRÉPÈTE 8 FOIS\n  SI OBSTACLE DEVANT ALORS\n    AVANCE DE 1 CASE\n  SINON\n    TOURNE À DROITE\n  FIN\nFIN', py: '' } },
      monde: carte(['######', '#...A#', '#....#', '#....#', '#S...#', '######'], 'arrivee') },
    { id: 'a12', niveau: 'avance', notion: 'Prédiction', titre: 'Prédis le robot prudent', mode: 'texte',
      consigne: 'Lis le programme sans le changer. Sur quelle case le robot va-t-il s\'arrêter : 1, 2 ou 3 ?', indice: 'Fais chaque tour de boucle un par un : obstacle devant ? Alors il tourne. Sinon, il avance.',
      predire: { question: 'Où le robot va-t-il s\'arrêter ?', choix: ['1', '2', '3'] },
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Lis ce programme sans le changer\nRÉPÈTE 5 FOIS\n  SI OBSTACLE DEVANT ALORS\n    TOURNE À DROITE\n  SINON\n    AVANCE DE 1 CASE\n  FIN\nFIN', py: '' } },
      monde: carte(['######', '#1.32#', '#....#', '#S...#', '######'], 'libre') },
    { id: 'a13', niveau: 'avance', notion: 'Économie', titre: 'L\'étoile en 3 instructions', mode: 'texte', max: 3, retour: true, longueur: 9.5, angle: 144,
      consigne: 'Trace une étoile à 5 branches (segments de 2 cases) et reviens au départ, avec 3 instructions au maximum.', indice: 'Une boucle et deux instructions dedans.',
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') },
    { id: 'a14', niveau: 'avance', notion: 'Modification', titre: 'Le triangle géant', mode: 'texte', retour: true, longueur: 8.5, angle: 120,
      consigne: 'Ce programme trace un triangle de 2 cases de côté. Modifie-le pour que les côtés mesurent 3 cases.', indice: 'Une seule valeur à changer !',
      depart: { mode: 'texte', etat: { langue: 'fr', fr: '# Modifie ce programme\nRÉPÈTE 3 FOIS\n  AVANCE DE 2 CASES\n  TOURNE À DROITE DE 120 DEGRÉS\nFIN', py: '' } },
      monde: carte(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....S.....', '...........', '...........', '...........'], 'libre') }
  ];

  /* ---------- Progrès et défis de la classe (dans ce navigateur) ---------- */
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { } };
  /* Mode élève connecté à une classe : la liste et les progrès viennent du serveur. */
  D.externe = null;   // { defis: [défi + .planif], progres: { id: { reussi, etoile } } }
  D.progres = () => { const p = lire('jecode.progresDefis', {}); if (D.externe) Object.entries(D.externe.progres).forEach(([k, v]) => { p[k] = Object.assign({}, p[k], { reussi: !!(v.reussi || (p[k] && p[k].reussi)), etoile: !!(v.etoile || (p[k] && p[k].etoile)) }); }); return p; };
  D.classe = () => lire('jecode.defisClasse', []);
  D.ajouterClasse = d => { const l = D.classe().filter(x => x.id !== d.id); l.push(d); ecrire('jecode.defisClasse', l); };
  D.retirerClasse = id => ecrire('jecode.defisClasse', D.classe().filter(x => x.id !== id));
  D.tous = () => D.LISTE.concat(D.classe());
  /* Défis que l'élève voit : la sélection de l'enseignant si elle existe,
     sinon seulement les défis du niveau choisi (4–7 ou 8–12 ans). */
  D.proposes = () => { const l = JC.reglages.get('defisProposes'); return Array.isArray(l) && l.length ? l : null; };
  D.visibles = () => { if (D.externe) return D.externe.defis; const p = D.proposes(), niv = JC.reglages.get('niveau'); return D.tous().filter(d => p ? p.includes(d.id) : d.niveau === niv); };
  D.trouver = id => (D.externe && D.externe.defis.find(d => d.id === id)) || D.tous().find(d => d.id === id) || null;
  D.monde = d => typeof d.monde === 'string' ? JC.mondeDepuisCarte(d.monde) : (d.monde.carte ? JC.mondeDepuisTexte(Object.assign({ nom: d.titre, consigne: d.consigne }, d.monde), 'defi-' + d.id) : JC.copie(d.monde));

  /* ---------- Badges (calculés à partir des progrès, dans ce navigateur) ---------- */
  const reussis = (p, f) => D.visibles().filter(f).filter(d => p[d.id] && p[d.id].reussi);
  const tousDe = f => { const l = D.visibles().filter(f); return l.length ? l : [{ id: '__aucun' }]; };
  D.BADGES = [
    { id: 'premier', nom: 'Premier défi', texte: 'Réussir un premier défi.', test: p => reussis(p, () => true).length >= 1 },
    { id: 'cinq', nom: 'En route !', texte: 'Réussir 5 défis.', test: p => reussis(p, () => true).length >= 5 },
    { id: 'dix', nom: 'Pro du code', texte: 'Réussir 10 défis.', test: p => reussis(p, () => true).length >= 10 },
    { id: 'boucles', nom: 'As des boucles', texte: 'Réussir tous les défis de boucle.', test: p => tousDe(d => d.notion === 'Boucle').every(d => p[d.id] && p[d.id].reussi) },
    { id: 'detective', nom: 'Détective du code', texte: 'Réussir tous les défis de débogage.', test: p => tousDe(d => d.notion === 'Débogage').every(d => p[d.id] && p[d.id].reussi) },
    { id: 'devin', nom: 'Devin du code', texte: 'Réussir tous les défis de prédiction.', test: p => tousDe(d => d.notion === 'Prédiction').every(d => p[d.id] && p[d.id].reussi) },
    { id: 'econome', nom: 'Code économe', texte: 'Gagner 5 étoiles.', test: p => Object.values(p).filter(x => x.etoile).length >= 5 },
    { id: 'capteurs', nom: 'Robot qui réfléchit', texte: 'Réussir un défi avec une condition.', test: p => reussis(p, d => (d.exige || []).includes('condition') || d.notion === 'Condition').length >= 1 }
  ];
  D.badges = () => { const p = D.progres(); return D.BADGES.map(b => Object.assign({ obtenu: !!b.test(p) }, b)); };

  /* ---------- Vérification ---------- */
  function analyse(prog) {
    const ops = {}; let couleur = false;
    const voirCond = c => { if (!c || typeof c !== 'object') return; if (c.capteur === 'couleur') couleur = true; [c.non].concat(c.et || [], Array.isArray(c.ou) ? c.ou : []).forEach(voirCond); };
    JC.IR.parcourir(prog, i => { ops[i.op] = (ops[i.op] || 0) + 1; voirCond(i.cond); });
    return { ops, couleur };
  }
  D.evaluer = function (defi, prog, contexte) {
    const S = JC.Sim, msgs = [], a = analyse(prog);
    let ok = true;
    const res = S.resultat();
    if (res) { if (!res.ok) { ok = false; msgs.push(res.msg); } }
    if (defi.retour) {
      const d = S.monde.depart, ici = Math.hypot(S.pose.x - (d.x + .5), S.pose.y - (d.y + .5));
      if (ici > .3) { ok = false; msgs.push('Le robot doit revenir exactement à son point de départ.'); }
    }
    if (defi.longueur) {
      let L = 0; for (let k = 1; k < S.trace.length; k++) L += Math.hypot(S.trace[k][0] - S.trace[k - 1][0], S.trace[k][1] - S.trace[k - 1][1]);
      if (L < defi.longueur) { ok = false; msgs.push('Le tracé est trop court : vérifie la longueur des côtés.'); }
    }
    if (defi.angle) {
      let trouve = false; JC.IR.parcourir(prog, i => { if (i.op === 'tourner' && Math.abs(i.deg) === defi.angle) trouve = true; });
      if (!trouve) { ok = false; msgs.push('Vérifie l\'angle de virage.'); }
    }
    if (defi.dimensions) {
      const xs = S.trace.map(t => t[0]), ys = S.trace.map(t => t[1]);
      const dims = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)].sort((a, b) => b - a), voulu = defi.dimensions.slice().sort((a, b) => b - a);
      if (!S.trace.length || dims.some((v, k) => Math.abs(v - voulu[k]) > .35)) { ok = false; msgs.push('Le tracé mesure ' + dims.map(v => JC.fmt(Math.round(v * 10) / 10)).join(' × ') + ' cases : il faut ' + voulu.join(' × ') + '.'); }
    }
    if (defi.predire) {
      const ici = S.caseIci(), k = S.monde.arrivees.indexOf(ici), reel = k >= 0 ? String(k + 1) : null;
      if (!contexte.prediction) { ok = false; msgs.push('Choisis d\'abord ta prédiction, puis exécute.'); }
      else if (contexte.modifie) { ok = false; msgs.push('Le programme a été changé : reviens au programme de départ (bouton « Recommencer le défi »).'); }
      else if (contexte.prediction !== reel) { ok = false; msgs.push('Tu avais prédit la case ' + contexte.prediction + ', mais le robot s\'est arrêté ' + (reel ? 'sur la case ' + reel : 'ailleurs') + '. Relis le code pas à pas et essaie une nouvelle prédiction.'); }
    }
    (defi.exige || []).forEach(e => {
      const fait = e === 'condition' ? (a.ops.si || a.ops.tantque || a.ops.attendreQue)
        : e === 'couleur' ? a.couleur : e === 'python' ? contexte.python : e === 'evenement' ? prog.evenements.length
          : a.ops[e];
      if (!fait) { ok = false; msgs.push('Il faut utiliser ' + EXIGENCES[e] + '.'); }
    });
    Object.entries(defi.compte || {}).forEach(([op, n]) => { if ((a.ops[op] || 0) < n) { ok = false; msgs.push('Il faut au moins ' + n + ' instructions « ' + ({ lumiere: 'lumière', repeter: 'RÉPÈTE', appel: 'FAIS (ton bloc)', tourner: 'tourner' }[op] || op) + ' ».'); } });
    const nb = JC.IR.compter(prog);
    if (defi.max && nb > defi.max) { ok = false; msgs.push('Tu as utilisé ' + nb + ' instructions : le maximum est ' + defi.max + '.'); }
    const etoile = ok && defi.cible ? nb <= defi.cible : ok && !defi.cible;
    let nouveaux = [];
    if (ok) {
      const avantBadges = D.badges().filter(b => b.obtenu).map(b => b.id);
      const p = D.progres(); const avant = p[defi.id] || {};
      p[defi.id] = { reussi: true, etoile: avant.etoile || etoile, date: new Date().toISOString() }; ecrire('jecode.progresDefis', p);
      nouveaux = D.badges().filter(b => b.obtenu && !avantBadges.includes(b.id));
    }
    return { ok, etoile, nb, msgs, nouveaux };
  };
})(window.JC);
