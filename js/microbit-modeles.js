/* Je Code — applications modèles pour la micro:bit (code MakeCode, langage « Static TypeScript »).
   Chaque modèle s'ouvre en blocs : MakeCode convertit le code en blocs à l'ouverture.
   Pour en ajouter un : { id, titre, icone, resume, composants: [...], v2?: true, code }.
   Pas d'accents dans le texte affiché sur les lumières : la micro:bit ne les dessine pas. */
(function (JC) {
  'use strict';
  JC.MODELES_MICROBIT = [
    { id: 'compteur', titre: 'Compteur', icone: '🔢', resume: 'A ajoute 1, B remet à zéro. Pour compter des tours, des sauts, des points.', composants: ['Boutons', 'Lumières'],
      code: `let compte = 0
basic.showNumber(compte)
input.onButtonPressed(Button.A, function () {
    compte += 1
    basic.showNumber(compte)
})
input.onButtonPressed(Button.B, function () {
    compte = 0
    basic.showNumber(compte)
})
` },
    { id: 'de', titre: 'Dé électronique', icone: '🎲', resume: 'Secoue la carte : elle montre un nombre au hasard de 1 à 6.', composants: ['Accéléromètre', 'Lumières'],
      code: `input.onGesture(Gesture.Shake, function () {
    basic.showNumber(randint(1, 6))
})
` },
    { id: 'thermometre', titre: 'Thermomètre', icone: '🌡️', resume: 'Appuie sur A pour lire la température en degrés Celsius.', composants: ['Température', 'Boutons'],
      code: `input.onButtonPressed(Button.A, function () {
    basic.showNumber(input.temperature())
    basic.showString("C")
})
` },
    { id: 'alarme', titre: 'Alarme de mouvement', icone: '🚨', resume: 'A arme l\'alarme, B la désarme. Si on bouge la carte armée, elle sonne.', composants: ['Accéléromètre', 'Son', 'Boutons'],
      code: `let armee = false
input.onButtonPressed(Button.A, function () {
    armee = true
    basic.showIcon(IconNames.Yes)
})
input.onButtonPressed(Button.B, function () {
    armee = false
    basic.clearScreen()
})
input.onGesture(Gesture.Shake, function () {
    if (armee) {
        basic.showIcon(IconNames.No)
        music.playTone(988, music.beat(BeatFraction.Whole))
    }
})
` },
    { id: 'chrono', titre: 'Chronomètre', icone: '⏱️', resume: 'A démarre, B arrête et affiche les secondes écoulées.', composants: ['Boutons', 'Lumières'],
      code: `let depart = 0
let enMarche = false
input.onButtonPressed(Button.A, function () {
    depart = input.runningTime()
    enMarche = true
    basic.showIcon(IconNames.Happy)
})
input.onButtonPressed(Button.B, function () {
    if (enMarche) {
        enMarche = false
        basic.showNumber(Math.round((input.runningTime() - depart) / 1000))
    }
})
` },
    { id: 'mouvements', titre: 'Reconnaître les mouvements', icone: '🔄', resume: 'Penche la carte : une flèche montre de quel côté. Écran vers le bas : tout s\'éteint.', composants: ['Accéléromètre', 'Lumières'],
      code: `input.onGesture(Gesture.TiltLeft, function () {
    basic.showArrow(ArrowNames.West)
})
input.onGesture(Gesture.TiltRight, function () {
    basic.showArrow(ArrowNames.East)
})
input.onGesture(Gesture.LogoUp, function () {
    basic.showArrow(ArrowNames.North)
})
input.onGesture(Gesture.LogoDown, function () {
    basic.showArrow(ArrowNames.South)
})
input.onGesture(Gesture.ScreenDown, function () {
    basic.clearScreen()
})
` },
    { id: 'roche', titre: 'Roche, papier, ciseaux', icone: '✂️', resume: 'Un petit jeu : secoue la carte pour tirer roche, papier ou ciseaux.', composants: ['Accéléromètre', 'Lumières'],
      code: `let main = 0
input.onGesture(Gesture.Shake, function () {
    main = randint(1, 3)
    if (main == 1) {
        basic.showIcon(IconNames.SmallSquare)
    } else if (main == 2) {
        basic.showIcon(IconNames.Square)
    } else {
        basic.showIcon(IconNames.Scissors)
    }
})
` },
    { id: 'radio', titre: 'Messages entre deux cartes', icone: '📡', resume: 'Deux micro:bit dans le même groupe radio : A envoie « salut », B envoie un nombre.', composants: ['Radio', 'Boutons', 'Lumières'],
      code: `radio.setGroup(1)
input.onButtonPressed(Button.A, function () {
    radio.sendString("salut")
    basic.showIcon(IconNames.Yes)
})
input.onButtonPressed(Button.B, function () {
    radio.sendNumber(randint(1, 9))
})
radio.onReceivedString(function (receivedString) {
    basic.showString(receivedString)
})
radio.onReceivedNumber(function (receivedNumber) {
    basic.showNumber(receivedNumber)
})
` },
    { id: 'boussole', titre: 'Boussole', icone: '🧭', resume: 'Appuie sur A pour lire la direction en degrés (0 = nord). La carte demande d\'abord un calibrage.', composants: ['Boussole', 'Boutons'],
      code: `input.onButtonPressed(Button.A, function () {
    basic.showNumber(input.compassHeading())
})
` },
    { id: 'veilleuse', titre: 'Veilleuse', icone: '🌙', resume: 'Quand il fait sombre, un cœur s\'allume. La carte mesure la lumière avec ses DEL.', composants: ['Lumière ambiante', 'Lumières'],
      code: `basic.forever(function () {
    if (input.lightLevel() < 40) {
        basic.showIcon(IconNames.Heart)
    } else {
        basic.clearScreen()
    }
})
` },
    { id: 'son', titre: 'Mesure du bruit', icone: '🎤', resume: 'Les lumières montent avec le bruit de la classe. Micro de la micro:bit V2.', composants: ['Microphone', 'Lumières'], v2: true,
      code: `basic.forever(function () {
    led.plotBarGraph(input.soundLevel(), 255)
})
` },
    { id: 'melodie', titre: 'Petite mélodie', icone: '🎵', resume: 'Appuie sur A pour jouer une gamme. Haut-parleur de la V2, ou écouteurs sur la broche P0.', composants: ['Son', 'Boutons'],
      code: `input.onButtonPressed(Button.A, function () {
    music.playMelody("C D E F G A B C5 ", 120)
})
` },
    { id: 'led', titre: 'DEL externe (P0)', icone: '💡', resume: 'Fait clignoter une DEL branchée sur la broche P0 (avec une résistance) et GND.', composants: ['Broche P0', 'Composant externe'],
      code: `basic.forever(function () {
    pins.digitalWritePin(DigitalPin.P0, 1)
    basic.pause(500)
    pins.digitalWritePin(DigitalPin.P0, 0)
    basic.pause(500)
})
` }
  ];
})(window.JC);
