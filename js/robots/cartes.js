/* Je Code — cartes programmables (microcontrôleurs).

   Une carte n'est pas un robot : on ne la pilote pas pas à pas depuis Je Code.
   On écrit un programme dans l'environnement propre à la carte, on le teste dans
   le simulateur de cet environnement, puis on le TRANSFÈRE : la carte l'exécute seule.
   Le profil indique donc un « environnement » (mode de Je Code) au lieu d'un connecteur.

   Le matériel est rattaché au projet (champ robot du projet), comme pour les robots. */
(function (JC) {
  'use strict';
  JC.Robots = JC.Robots || {};
  const SANS = { deplacement: false, rotationLibre: false, lumieres: [], sons: false, tete: false, parole: false, animation: false, capteurs: [], competences: [] };

  JC.Robots.microbit = {
    id: 'microbit', nom: 'micro:bit', fabricant: 'Micro:bit Educational Foundation', famille: 'carte', environnement: 'microbit',
    statut: 'disponible', apparence: 'virtuel', bluetooth: false,
    description: 'Carte programmable : 25 lumières, boutons A et B, accéléromètre, boussole, température, lumière. Micro et haut-parleur sur la V2. Programmée avec Microsoft MakeCode, intégré dans Je Code.',
    capacites: SANS
  };
  JC.Robots.arduino = {
    id: 'arduino', nom: 'Arduino', fabricant: 'Arduino', famille: 'carte', statut: 'avenir', apparence: 'virtuel', bluetooth: false,
    description: 'À venir : un environnement Arduino demande un compilateur et un transfert par câble à valider avant d\'être proposé en classe.',
    capacites: SANS
  };
  JC.ORDRE_CARTES = ['microbit', 'arduino'];
  JC.estCarte = id => !!(JC.Robots[id] && JC.Robots[id].famille === 'carte');
})(window.JC);
