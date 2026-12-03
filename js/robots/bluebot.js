/* Je Code — connecteur Blue-Bot (TTS), Bluetooth Low Energy.

   SOURCE DU PROTOCOLE. TTS ne publie pas la documentation de la liaison
   Bluetooth du Blue-Bot. Les identifiants, le format des trames et les codes
   d'opération ci-dessous ont été relevés dans le code de l'émulateur en ligne
   officiel de Terrapin (https://bluebot.terrapinlogo.com/, fichier
   dist/bluebot/bundle.min.js, lu le 2 décembre 2026 et revérifié le 3), qui pilote un vrai
   Blue-Bot par l'API Web Bluetooth. Rien n'est deviné : tout ce qui suit est
   repris de ce code. Les durées de déplacement, elles, ne figurent nulle part
   dans le protocole ; elles sont mesurées par les notifications du robot, avec
   un repli par minuterie. Statut « expérimental » tant que l'enseignant ne l'a
   pas essayé avec le robot de l'école.

   PARTICULARITÉ. Le Blue-Bot n'est pas un robot « en direct » comme Dash : on
   lui téléverse un programme, puis on l'exécute. Je Code avance pas à pas, donc
   chaque pas est envoyé comme un programme d'une seule instruction suivi du
   marqueur d'exécution. */
(function (JC) {
  'use strict';
  const SVC = '0000fff0-0000-1000-8000-00805f9b34fb';
  const NOTIF = '0000fff1-0000-1000-8000-00805f9b34fb';
  const ECR = '0000fff2-0000-1000-8000-00805f9b34fb';

  /* Types de message (premier octet utile de la trame). */
  const T_PROG = 0x82, T_CMD = 0x81;
  /* Commandes de T_CMD. */
  const GO = 1, EFFACER = 2;
  /* Codes d'opération d'un programme. Le Blue-Bot ne connaît que ceux-ci. */
  const OP = { pause: 3, avancer: 4, reculer: 5, g90: 6, d90: 7, g45: 8, d45: 9, g135: 10, d135: 11, clignoter: 14 };
  /* Ajouté à la fin d'un programme pour qu'il parte tout de suite. */
  const MARQUE_GO = 1;

  /* Trame : AA | longueur+2 | type | séquence | données | somme de contrôle.
     La somme porte sur tous les octets sauf l'entête AA, et doit tomber à 0
     modulo 256 une fois la somme de contrôle ajoutée. Au-delà de 40 octets de
     données, le message est découpé ; le quartet haut de la séquence porte le
     nombre de morceaux, le quartet bas leur numéro, à partir de 1. */
  function trames(type, octets) {
    const sorties = [];
    let seq = (Math.ceil(octets.length / 40) << 4) + 1;
    for (let p = 0; p < octets.length; seq++) {
      const lot = octets.slice(p, p + 40); p += lot.length;
      const t = [0xAA, lot.length + 2, type, seq & 255, ...lot];
      let s = 0; for (let i = 1; i < t.length; i++) s += t[i];
      t.push((256 - (s & 255)) & 255);
      sorties.push(new Uint8Array(t));
    }
    return sorties;
  }

  /* Un angle quelconque devient des quarts, des huitièmes et des trois-huitièmes
     de tour, les seules rotations que le robot sait faire. */
  function rotations(deg) {
    let n = Math.round(deg / 45);
    const droite = n > 0; n = Math.min(16, Math.abs(n));
    const ops = [];
    while (n >= 3) { ops.push(droite ? OP.d135 : OP.g135); n -= 3; }
    if (n === 2) ops.push(droite ? OP.d90 : OP.g90);
    else if (n === 1) ops.push(droite ? OP.d45 : OP.g45);
    return ops;
  }

  class BlueBot {
    constructor() {
      this.appareil = null; this.ecr = null; this.file = Promise.resolve();
      this.moteurs = 0; this.pile = null; this.vuNotif = false;
    }
    filtres() { return { filters: [{ services: [SVC] }], optionalServices: [SVC, 'device_information'] }; }
    estConnecte() { return !!(this.ecr && this.appareil && this.appareil.gatt.connected); }

    async ouvrir(appareil) {
      this.appareil = appareil;
      const srv = await appareil.gatt.connect();
      const svc = await srv.getPrimaryService(SVC);
      this.ecr = await svc.getCharacteristic(ECR);
      try {
        const n = await svc.getCharacteristic(NOTIF);
        n.addEventListener('characteristicvaluechanged', e => this.lire(new Uint8Array(e.target.value.buffer)));
        await n.startNotifications();
      } catch (_) { /* sans notifications, on se rabat sur la minuterie */ }
    }
    fermer() { try { this.appareil && this.appareil.gatt.connected && this.appareil.gatt.disconnect(); } catch (_) { } this.ecr = null; }

    /* Notification d'état : AA | longueur | 0x80 | moteurs | pile | somme. */
    lire(v) {
      if (v[0] !== 0xAA) return;
      const n = v[1] + 3; if (n > v.length) return;
      let s = 0; for (let i = 1; i < n; i++) s += v[i];
      if (s & 255) return;                       /* somme de contrôle fausse : trame ignorée */
      if (v[2] !== 0x80) return;
      this.vuNotif = true;
      this.moteurs = v[3];
      const p = Math.min(100, 10 * (v[4] & 15));
      if (p !== this.pile) { this.pile = p; JC.bus.emit('batterie-change'); }
    }

    /* Envoie un programme d'un seul pas, puis attend que le robot ait fini.
       L'attente s'appuie sur l'état des moteurs quand le robot le signale, et
       sur `secondes` sinon — jamais sur une supposition présentée comme un fait. */
    envoyer(ops, secondes) {
      if (!this.estConnecte() || !ops.length) return Promise.resolve(false);
      /* La mémoire du robot tient 200 commandes : au-delà, l'émulateur de Terrapin
         refuse l'envoi. On s'arrête ici plutôt que de laisser le robot tronquer. */
      if (ops.length > 200) {
        JC.bus.emit('journal', { t: 'Ce pas demande ' + ops.length + ' commandes au Blue-Bot, qui n\'en garde que 200. Divise-le en plusieurs pas.', type: 'erreur' });
        return Promise.resolve(false);
      }
      const c = this.ecr;
      this.file = this.file.then(async () => {
        for (const t of trames(T_PROG, [...ops, MARQUE_GO])) await c.writeValue(t);
        await this.attendreFin(secondes);
        return true;
      }).catch(e => { console.warn('Blue-Bot :', e); JC.bus.emit('robot-erreur', e); return false; });
      return this.file;
    }

    async attendreFin(secondes) {
      const plancher = Math.max(0.4, secondes || 0), limite = plancher * 3 + 4;
      const t0 = performance.now(), dors = ms => new Promise(r => setTimeout(r, ms));
      if (!this.vuNotif) return dors(plancher * 1000);
      /* Laisser le robot démarrer, puis attendre l'arrêt des moteurs. */
      while (!this.moteurs && (performance.now() - t0) < 800) await dors(40);
      while (this.moteurs && (performance.now() - t0) < limite * 1000) await dors(40);
      const reste = plancher * 1000 - (performance.now() - t0);
      if (reste > 0) await dors(reste);
    }

    commande(n) {
      if (!this.estConnecte()) return Promise.resolve(false);
      const c = this.ecr;
      this.file = this.file.then(async () => { for (const t of trames(T_CMD, [n])) await c.writeValue(t); return true; })
        .catch(e => { console.warn('Blue-Bot :', e); return false; });
      return this.file;
    }

    /* Le Blue-Bot avance par cases de 15 cm : une distance plus fine n'existe pas. */
    avancer(cm, sec, sens) {
      const cases = Math.round(Math.abs(cm) / 15);
      if (!cases) return Promise.resolve(false);
      const op = (sens < 0) ? OP.reculer : OP.avancer;
      return this.envoyer(new Array(cases).fill(op), sec);
    }
    tourner(deg, sec) {
      if (JC.reglages.get('inverser')) deg = -deg;
      const ops = rotations(deg);
      return ops.length ? this.envoyer(ops, sec) : Promise.resolve(false);
    }
    arreter() { return this.commande(EFFACER); }
    async batterie() {
      return this.pile == null ? { inconnu: true }
        : { pourcent: this.pile, etat: this.pile <= 10 ? 'critique' : this.pile <= 20 ? 'faible' : 'bonne' };
    }
  }

  JC.Robots = JC.Robots || {};
  JC.Robots.bluebot = {
    id: 'bluebot', nom: 'Blue-Bot', fabricant: 'TTS', statut: 'experimental', apparence: 'bluebot', bluetooth: true,
    description: "Robot de plancher à coque transparente. Il avance par cases de 15 cm et tourne par huitièmes de tour. Connecteur préparé d'après l'émulateur de Terrapin, à valider en classe.",
    capacites: {
      deplacement: true, rotationLibre: false, pasCm: 15, pasAngle: 45,
      lumieres: [], sons: false, tete: false, parole: false, animation: false,
      capteurs: [], competences: [], batterie: true
    },
    creer: () => new BlueBot()
  };
})(window.JC);
