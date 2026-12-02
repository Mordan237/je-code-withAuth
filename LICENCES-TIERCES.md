# Bibliothèques tierces incluses

| Bibliothèque | Dossier | Auteur | Licence |
|---|---|---|---|
| Blockly 11.2.2 | `vendor/blockly/` | Google LLC | Apache License 2.0 — https://github.com/google/blockly/blob/master/LICENSE |
| qrcode-generator 1.4.4 | `vendor/qrcode/` | Kazuhiko Arase | MIT — http://www.opensource.org/licenses/mit-license.php |
| supabase-js 2.119.2 | `vendor/supabase/` | Supabase | MIT — voir `vendor/supabase/LICENSE` |

Code adapté (non inclus tel quel) :
- `js/makecode.js` reprend le protocole du pilote *MakeCodeFrameDriver* du paquet **@microbit/makecode-embed** 0.7.6 — © 2024-2025 Micro:bit Educational Foundation and contributors, licence MIT (https://github.com/microbit-foundation/makecode-embed).

Service externe : l'éditeur **Microsoft MakeCode pour micro:bit** est chargé depuis https://makecode.microbit.org dans un cadre ; il n'est pas copié dans Je Code et reste soumis aux conditions d'utilisation de Microsoft.

Les protocoles des robots viennent de sources publiques :
- **Dash et Dot** : projets libres *morseapi* (Ilya Sukhanov) et *bleak-dash*.
- **Sphero** : API Sphero 1.x, publiée par Orbotix/Sphero avec la bibliothèque officielle *sphero.js*.
