/* Je Code — connecteurs Sphero SPRK+ et SPRK (EXPÉRIMENTAL, préparé pour les essais en classe).

   Les deux robots parlent le même langage : l'API Sphero 1.x, qu'Orbotix (Sphero) a publiée
   avec sa bibliothèque officielle sphero.js. Ils diffèrent par le transport :
   - SPRK+ : Bluetooth à basse énergie (BLE) → Web Bluetooth.
     Service radio 22bb746f-2bb0-…, déverrouillage « antiDOS » (texte 011i3), puissance
     d'émission (7), réveil (1) ; commandes sur 22bb746f-2ba1-…, réponses sur 22bb746f-2ba6-….
   - SPRK (2014) : Bluetooth classique, profil port série (SPP) → Web Serial,
     possible dans Chrome 117+ sur ordinateur, après jumelage dans les réglages du système.

   Paquet de commande : FF FE|FF  DID CID SEQ DLEN  données…  CHK (complément de la somme).
   Une Sphero ne se déplace pas « de N cm » : elle roule à une vitesse et dans une direction.
   La distance est donc obtenue par la durée, d'où l'importance de la calibration. */
(function (JC) {
  'use strict';
  const U = s => '22bb746f-' + s + '-7554-2d6f-726568705327';
  const SVC_ROBOT = U('2ba0'), CMD = U('2ba1'), REP = U('2ba6');
  const SVC_RADIO = U('2bb0'), ANTIDOS = U('2bbd'), TXPOWER = U('2bb2'), REVEIL = U('2bbf');
  const SPP = '00001101-0000-1000-8000-00805f9b34fb';
  /* Vitesses Sphero (0 à 255) et vitesse réelle estimée en cm/s — à ajuster avec l'assistant de calibration. */
  const VIT = { lente: { u: 45, cms: 30 }, moyenne: { u: 75, cms: 50 }, rapide: { u: 120, cms: 90 } };

  class Sphero {
    constructor(transport) {
      this.transport = transport; this.ok = false; this.seq = 0; this.cap = 0; this.tampon = [];
      this.attentes = {}; this.minuterie = null; this.rotation = null; this.dernierChoc = 0; this.file = Promise.resolve();
    }
    filtres() { return { filters: [{ namePrefix: 'SK-' }, { services: [SVC_ROBOT] }], optionalServices: [SVC_ROBOT, SVC_RADIO] }; }
    filtresSerie() { return { filters: [{ bluetoothServiceClassId: SPP }], allowedBluetoothServiceClassIds: [SPP] }; }
    estConnecte() { return this.ok; }

    /* ---------- Ouverture ---------- */
    async ouvrir(appareil) {
      this.appareil = appareil;
      if (this.transport === 'ble') {
        const srv = await appareil.gatt.connect();
        const radio = await srv.getPrimaryService(SVC_RADIO);
        await (await radio.getCharacteristic(ANTIDOS)).writeValueWithResponse(new TextEncoder().encode('011i3'));
        await (await radio.getCharacteristic(TXPOWER)).writeValueWithResponse(new Uint8Array([7]));
        await (await radio.getCharacteristic(REVEIL)).writeValueWithResponse(new Uint8Array([1]));
        const robot = await srv.getPrimaryService(SVC_ROBOT);
        this.cmd = await robot.getCharacteristic(CMD);
        const rep = await robot.getCharacteristic(REP);
        rep.addEventListener('characteristicvaluechanged', e => this.recevoir(new Uint8Array(e.target.value.buffer)));
        await rep.startNotifications();
        this.ecrire = data => this.cmd.writeValueWithResponse ? this.cmd.writeValueWithResponse(data) : this.cmd.writeValue(data);
      } else {
        const port = appareil.port;
        if (!port.readable) await port.open({ baudRate: 115200 });
        this.ecrivain = port.writable.getWriter();
        this.ecrire = data => this.ecrivain.write(data);
        this.lire(port);
        /* Poignée de main : un « ping » (DID 00, CID 01) avec réponse. Sans réponse, on n'annonce pas
           une connexion : le port existe (jumelage) mais la SPRK dort ou est prise par un autre appareil. */
        this.ok = true;
        let rep = await this.envoyer(0x00, 0x01, [], true);
        if (!rep) rep = await this.envoyer(0x00, 0x01, [], true);
        if (!rep) { const e = new Error('aucune réponse au ping'); e.code = 'muette'; await this.fermer(); throw e; }
      }
      this.ok = true;
      /* réglages de départ : stabilisation, détection des chocs, couleur bleue, cap à zéro */
      await this.envoyer(0x02, 0x02, [1]);
      await this.envoyer(0x02, 0x12, [0x01, 0x40, 0x50, 0x40, 0x50, 0x32]);
      await this.envoyer(0x02, 0x20, [0, 80, 255, 0]);
      await this.envoyer(0x02, 0x21, [0]);
      await this.envoyer(0x00, 0x21, [1]); /* notifications d'alimentation */
      this.cap = 0;
    }
    async lire(port) {
      try {
        this.lecteur = port.readable.getReader();
        for (; ;) { const { value, done } = await this.lecteur.read(); if (done) break; if (value) this.recevoir(value); }
      } catch (_) { /* port fermé */ }
      finally { try { this.lecteur.releaseLock(); } catch (_) { } if (this.ok && this.surPerte) { this.ok = false; this.surPerte(); } }
    }
    async fermer() {
      this.ok = false; this.arreterMinuteries();
      try {
        if (this.transport === 'ble') { if (this.appareil && this.appareil.gatt.connected) this.appareil.gatt.disconnect(); }
        else { try { await this.lecteur.cancel(); } catch (_) { } try { this.ecrivain.releaseLock(); } catch (_) { } await this.appareil.port.close(); }
      } catch (_) { }
    }

    /* ---------- Paquets ---------- */
    paquet(did, cid, data, reponse) {
      this.seq = (this.seq + 1) & 0xff;
      const corps = [did, cid, this.seq, data.length + 1, ...data];
      const chk = (~corps.reduce((a, b) => a + b, 0)) & 0xff;
      return { seq: this.seq, octets: new Uint8Array([0xff, reponse ? 0xff : 0xfe, ...corps, chk]) };
    }
    envoyer(did, cid, data = [], reponse = false) {
      if (!this.ok) return Promise.resolve(null);
      const p = this.paquet(did, cid, data, reponse);
      const attente = reponse ? new Promise(res => { this.attentes[p.seq] = res; setTimeout(() => { if (this.attentes[p.seq]) { delete this.attentes[p.seq]; res(null); } }, 2500); }) : null;
      this.file = this.file.then(() => this.ecrire(p.octets)).catch(e => { console.warn('Sphero :', e); JC.bus.emit('robot-erreur', e); });
      return reponse ? attente : this.file;
    }
    recevoir(octets) {
      this.tampon.push(...octets);
      for (; ;) {
        const t = this.tampon; const d = t.indexOf(0xff);
        if (d < 0) { t.length = 0; return; } if (d > 0) t.splice(0, d);
        if (t.length < 5) return;
        if (t[1] === 0xff) {           /* réponse : FF FF MRSP SEQ DLEN données CHK */
          const n = 5 + t[4]; if (t.length < n) return;
          const p = t.splice(0, n), seq = p[3], data = p.slice(5, n - 1);
          if (this.attentes[seq]) { this.attentes[seq]({ code: p[2], data }); delete this.attentes[seq]; }
        } else if (t[1] === 0xfe) {    /* message spontané : FF FE ID DLEN(2) données CHK */
          const n = 5 + ((t[3] << 8) | t[4]); if (t.length < n) return;
          const p = t.splice(0, n);
          if (p[2] === 0x07) { this.dernierChoc = performance.now(); JC.bus.emit('robot-choc'); }
          if (p[2] === 0x01 && p.length > 5) { this.etatAlim = p[5]; JC.bus.emit('batterie-change'); }
        } else t.splice(0, 1);
      }
    }

    /* ---------- Interface commune Je Code ---------- */
    duree(cm, vitesse) { const v = VIT[vitesse] || VIT.moyenne; return Math.abs(cm) / v.cms; }
    rouleBrut(u, cap, etat) { return this.envoyer(0x02, 0x30, [JC.clamp(Math.round(u), 0, 255), (cap >> 8) & 0xff, cap & 0xff, etat ? 1 : 0]); }
    arreterMinuteries() { clearTimeout(this.minuterie); clearInterval(this.rotation); this.minuterie = null; this.rotation = null; }
    avancer(cm, sec, sens, vitesse) {
      this.arreterMinuteries();
      const v = VIT[vitesse] || VIT.moyenne, cap = sens < 0 ? (this.cap + 180) % 360 : this.cap;
      this.rouleBrut(v.u, cap, true);
      this.minuterie = setTimeout(() => this.rouleBrut(0, cap, false), Math.max(0, sec) * 1000);
    }
    tourner(deg) {
      this.arreterMinuteries();
      this.cap = ((Math.round(this.cap + deg) % 360) + 360) % 360;
      this.rouleBrut(0, this.cap, true);
      this.minuterie = setTimeout(() => this.rouleBrut(0, this.cap, false), 600);
    }
    rouler(v) { this.arreterMinuteries(); const u = Math.abs(v) / 350 * 140; this.rouleBrut(u, v < 0 ? (this.cap + 180) % 360 : this.cap, true); }
    pivoter(w) {
      this.arreterMinuteries(); const pas = w > 0 ? 12 : -12;
      this.rotation = setInterval(() => { this.cap = (this.cap + pas + 360) % 360; this.rouleBrut(0, this.cap, true); }, 130);
    }
    arreter() { this.arreterMinuteries(); return this.rouleBrut(0, this.cap, false); }
    lumiereArriere(v) { return this.envoyer(0x02, 0x21, [Math.round(JC.clamp(v, 0, 100) * 2.55)]); }
    rouleVers(cap, sec, vitesse) {
      this.arreterMinuteries();
      const v = VIT[vitesse] || VIT.moyenne; this.cap = ((Math.round(cap) % 360) + 360) % 360;
      this.rouleBrut(v.u, this.cap, true);
      this.minuterie = setTimeout(() => this.rouleBrut(0, this.cap, false), Math.max(0, sec) * 1000);
    }
    lumiere(partie, rgb) { return this.envoyer(0x02, 0x20, [rgb[0], rgb[1], rgb[2], 0]); }
    son() { return false; } /* pas de haut-parleur : la voix de l'ordinateur prend le relais */
    tete() { }
    obstacle() { return false; }
    bouton() { return false; }
    choc() { return performance.now() - this.dernierChoc < 1000; }
    capteurs() { return {}; }

    /* ---------- Orientation (« viser ») ----------
       La Sphero est une boule : il faut lui indiquer où est « devant ».
       La petite lumière arrière s'allume ; on tourne jusqu'à ce qu'elle pointe vers soi. */
    commencerOrientation() { this.envoyer(0x02, 0x21, [255]); this.envoyer(0x02, 0x20, [0, 0, 0, 0]); }
    orienter(deg) { this.cap = (this.cap + deg + 360) % 360; this.rouleBrut(0, this.cap, true); }
    async finirOrientation() { await this.rouleBrut(0, this.cap, false); await this.envoyer(0x02, 0x01, [0, 0]); this.cap = 0; this.envoyer(0x02, 0x21, [40]); this.envoyer(0x02, 0x20, [0, 80, 255, 0]); }

    /* ---------- Batterie ---------- */
    async batterie() {
      const r = await this.envoyer(0x00, 0x20, [], true);
      if (!r || r.code !== 0 || r.data.length < 4) return null;
      this.etatAlim = r.data[1];
      const etat = { 1: 'en charge', 2: 'bonne', 3: 'faible', 4: 'critique' }[r.data[1]] || 'inconnue';
      return { etat, volts: ((r.data[2] << 8) | r.data[3]) / 100 };
    }
  }
  JC.SpheroConnecteur = Sphero; /* exposé pour les tests */

  JC.Robots = JC.Robots || {};
  const capacites = { deplacement: true, rotationLibre: true, lumieres: ['tout'], sons: true, tete: false, parole: true, animation: true, capteurs: ['choc'], orientation: true, batterie: true,
    competences: ['lumiereArriere', 'rouleVers'] };
  JC.Robots.sprkplus = {
    id: 'sprkplus', nom: 'Sphero SPRK+', fabricant: 'Sphero', statut: 'experimental', apparence: 'sphero', bluetooth: true, transport: 'ble',
    description: 'Boule robot transparente, en Bluetooth à basse énergie (nom « SK-… »). Connecteur préparé, à valider en classe.',
    capacites, creer: () => new Sphero('ble')
  };
  JC.Robots.sprk = {
    id: 'sprk', nom: 'Sphero SPRK', fabricant: 'Sphero', statut: 'experimental', apparence: 'sphero', bluetooth: true, transport: 'serie',
    description: 'Première SPRK (2014), en Bluetooth classique. À jumeler d\'abord dans les réglages Bluetooth de l\'ordinateur. Chrome 117 ou plus récent.',
    capacites, creer: () => new Sphero('serie')
  };
})(window.JC);
