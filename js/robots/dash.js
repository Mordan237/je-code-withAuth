/* Je Code — connecteur Dash (Wonder Workshop), Bluetooth Low Energy.

   IMPORTANT : Wonder Workshop ne publie pas de documentation officielle du
   protocole Bluetooth de Dash. Les codes ci-dessous viennent des bibliothèques
   libres qui l'ont documenté par rétro-ingénierie (morseapi d'Ilya Sukhanov,
   bleak-dash). La première version « Dash en français », qui utilise les mêmes
   codes, a fonctionné avec les robots de l'école. Les capteurs viennent de la
   même source et doivent encore être confirmés en classe. */
(function (JC) {
  'use strict';
  const SVC = 'af237777-879d-6186-1f49-deca0e85d9c1';
  const CMD = 'af230002-879d-6186-1f49-deca0e85d9c1';
  const S_DASH = 'af230006-879d-6186-1f49-deca0e85d9c1';
  const S_DOT = 'af230003-879d-6186-1f49-deca0e85d9c1';
  const hex = h => h.match(/../g).map(x => parseInt(x, 16));

  /* Sons internes de Dash (enregistrés en anglais dans le robot). */
  const SONS = {
    bonjour: '53595354444153485f48495f564f0b00c900', aurevoir: '53595354424f5f56375f564152490b000000',
    ohnon: '5359535456375f4f484e4f5f30390b000000', youpi: '53595354455843495445445f30310b000000',
    tada: '535953545441485f4441485f30310b000000', daccord: '53595354424f5f4f4b41595f30330b000000',
    hein: '53595354435552494f55535f30340b000000', chat: '5359535446585f4341545f3031000b000000',
    chien: '5359535446585f444f475f3032000b000000', lion: '5359535446585f4c494f4e5f30310b000000',
    elephant: '53595354454c455048414e545f300e460000', cheval: '53595354484f5253455748494e320b000000',
    chevre: '5359535446585f30335f474f41540b000000', dinosaure: '5359535444494e4f534155525f330b000000',
    sirene: '53595354545255434b484f524e000b000000', klaxon: '53595354454e47494e455f5245560b000000',
    train: '53595354545241494e5f574849530b000000', helicoptere: '5359535448454c49434f505445520b000000',
    bip: '53595354424f545f435554455f300b000000', laser: '535953544f545f435554455f30330b000000'
  };
  /* cou = lumière avant (sous la tête) ; tete = lumière du dessus de la tête (morseapi : neck_color, head_color). */
  const PARTIES = { cou: [0x03], oreilles: [0x0b, 0x0c], oreilleG: [0x0b], oreilleD: [0x0c], tete: [0x0d], tout: [0x03, 0x0b, 0x0c, 0x0d] };

  class Dash {
    constructor(prefixe) { this.prefixe = prefixe || 'Dash'; this.appareil = null; this.cmd = null; this.file = Promise.resolve(); this.prox = { g: 0, d: 0, a: 0 }; this.btn = [false, false, false, false]; }
    filtres() { return { filters: this.prefixe === 'Dash' ? [{ services: [SVC] }, { namePrefix: 'Dash' }] : [{ namePrefix: this.prefixe }], optionalServices: [SVC, 'battery_service'] }; }
    estConnecte() { return !!(this.cmd && this.appareil && this.appareil.gatt.connected); }
    async ouvrir(appareil) {
      this.appareil = appareil; this.eclatOeil = undefined;
      const srv = await appareil.gatt.connect();
      const svc = await srv.getPrimaryService(SVC);
      this.cmd = await svc.getCharacteristic(CMD);
      for (const [u, f] of [[S_DASH, v => { this.prox = { d: v.getUint8(6), g: v.getUint8(7), a: v.getUint8(8) }; }],
        [S_DOT, v => {
          const b = v.getUint8(8); this.btn = [!!(b & 16), !!(b & 32), !!(b & 64), !!(b & 128)];
          /* octet 11 : 0x01 heurté, 0x04 soulevé ; octet 7 : niveau du micro (bleak-dash) */
          const e = v.getUint8(11);
          if (e & 1) { if (performance.now() - (this.dernierChoc || 0) > 1500) JC.bus.emit('robot-choc'); this.dernierChoc = performance.now(); }
          this.estSouleve = !!(e & 4); this.micro = v.getUint8(7);
        }]]) {
        try {
          const c = await svc.getCharacteristic(u);
          c.addEventListener('characteristicvaluechanged', e => { try { f(e.target.value); } catch (_) { } });
          await c.startNotifications();
        } catch (_) { /* capteurs facultatifs */ }
      }
      /* Niveau de batterie : seulement si le robot offre le service Bluetooth standard (non documenté pour Dash). */
      this.niveauBatterie = null;
      try {
        const bs = await srv.getPrimaryService('battery_service'), bc = await bs.getCharacteristic('battery_level');
        this.niveauBatterie = (await bc.readValue()).getUint8(0);
        bc.addEventListener('characteristicvaluechanged', e => { this.niveauBatterie = e.target.value.getUint8(0); JC.bus.emit('batterie-change'); });
        try { await bc.startNotifications(); } catch (_) { }
      } catch (_) { /* service absent */ }
    }
    fermer() { try { this.appareil && this.appareil.gatt.connected && this.appareil.gatt.disconnect(); } catch (_) { } this.cmd = null; }

    /* Toutes les écritures passent par une file pour ne jamais se chevaucher. */
    envoyer(id, octets) {
      if (!this.estConnecte()) return Promise.resolve(false);
      const data = new Uint8Array([id, ...octets]), c = this.cmd;
      this.file = this.file.then(() => (c.properties.writeWithoutResponse && c.writeValueWithoutResponse ? c.writeValueWithoutResponse(data) : c.writeValue(data)))
        /* Petite pause entre deux écritures : le robot peut ignorer des commandes envoyées trop vite. */
        .then(() => new Promise(r => setTimeout(r, 25))).then(() => true).catch(e => { console.warn('Dash :', e); JC.bus.emit('robot-erreur', e); return false; });
      return this.file;
    }
    /* Déplacement mesuré : distance en mm, angle en degrés, durée en secondes. */
    mouvement(mm, deg, sec, recul) {
      mm = Math.round(JC.clamp(mm, -8000, 8000)); deg = JC.clamp(deg, -360, 360);
      if (JC.reglages.get('inverser')) deg = -deg;
      const cr = Math.trunc(deg * Math.PI / 180 * 100), t = Math.round(JC.clamp(sec, 0, 60) * 1000);
      return this.envoyer(0x23, [mm & 255, 0, cr & 255, (t >> 8) & 255, t & 255, ((mm & 0x3f00) >> 8) | ((cr & 0x0300) >> 2), cr < 0 ? 0xc0 : 0, recul ? 0x81 : 0x80]);
    }
    avancer(cm, sec, sens) { return this.mouvement(cm * 10 * sens, 0, sec, sens < 0); }
    tourner(deg, sec) { return this.mouvement(0, deg, sec, false); }
    rouler(v) { v = Math.round(JC.clamp(v, -2048, 2048)); if (v < 0) v = 0x800 + v; return this.envoyer(0x02, [v & 255, 0, (v & 0x0f00) >> 8]); }
    pivoter(w) { if (JC.reglages.get('inverser')) w = -w; w = Math.round(JC.clamp(w, -2048, 2048)); if (w < 0) w = 0x800 + w; return this.envoyer(0x02, [0, w & 255, (w & 0xff00) >> 5]); }
    arreter() { return this.envoyer(0x02, [0, 0, 0]); }
    lumiere(partie, rgb) { return Promise.all((PARTIES[partie] || PARTIES.tout).map(id => this.envoyer(id, rgb))); }
    son(cle) { if (!SONS[cle]) return false; this.envoyer(0x18, hex(SONS[cle])); return true; }
    tete(pos) {
      const lacet = { gauche: -45, droite: 45, centre: 0 }[pos], tangage = { haut: 10, bas: -5 }[pos];
      if (lacet !== undefined) { this.envoyer(0x06, [lacet < 0 ? 256 + lacet : lacet]); this.envoyer(0x07, [0]); }
      if (tangage !== undefined) this.envoyer(0x07, [tangage < 0 ? 256 + tangage : tangage]);
    }
    teteAngle(deg) { const l = Math.round(JC.clamp(deg, -53, 53)); this.envoyer(0x06, [l < 0 ? 256 + l : l]); }
    oeil(motif) { return this.oeilMasque(JC.YEUX[motif] ?? 8191); }
    /* Allume exactement les lumières de l'œil indiquées par le masque (12 bits). */
    oeilMasque(m) {
      m &= 8191; const p = this.envoyer(0x09, [(m >> 8) & 255, m & 255]);
      const eclat = m ? 255 : 0; if (eclat !== this.eclatOeil) { this.eclatOeil = eclat; this.envoyer(0x08, [eclat]); }
      return p;
    }
    queue(on) { this.envoyer(0x04, [on ? 255 : 0]); }
    voix(n) { const h = '53595354564f494345' + (0x30 + JC.clamp(n - 1, 0, 9)).toString(16) + '000000000b000000'; this.envoyer(0x18, hex(h)); }
    choc() { return performance.now() - (this.dernierChoc || -1e9) < 1000; }
    souleve() { return !!this.estSouleve; }
    bruit() { return (this.micro || 0) > 140; }
    volume() { return this.micro || 0; }
    proximite(cote) { return cote === 'arriere' ? this.prox.a : cote === 'droite' ? this.prox.d : this.prox.g; }
    async batterie() { return this.niveauBatterie == null ? { inconnu: true } : { pourcent: this.niveauBatterie, etat: this.niveauBatterie <= 10 ? 'critique' : this.niveauBatterie <= 20 ? 'faible' : 'bonne' }; }
    obstacle(ou) { const s = JC.reglages.get('seuil'); return ou === 'derriere' ? this.prox.a > s : Math.max(this.prox.g, this.prox.d) > s; }
    bouton(n) { return !!this.btn[n]; }
    capteurs() { return { gauche: this.prox.g, droite: this.prox.d, arriere: this.prox.a }; }
  }

  JC.Robots = JC.Robots || {};
  JC.Robots.dash = {
    id: 'dash', nom: 'Dash', fabricant: 'Wonder Workshop', statut: 'disponible', apparence: 'dash', bluetooth: true,
    description: 'Robot à roues avec tête mobile, lumières, sons et capteurs de proximité.',
    capacites: { deplacement: true, rotationLibre: true, lumieres: ['tout', 'cou', 'oreilles', 'tete'], sons: true, tete: true, parole: true, animation: true,
      capteurs: ['obstacle', 'bouton', 'choc', 'souleve', 'bruit', 'proximite', 'volume'], vitesseMax: 35,
      competences: ['teteAngle', 'oeil', 'queue', 'voix'], batterie: true },
    creer: () => new Dash('Dash')
  };
  /* Dot : même famille de protocole que Dash, sans roues. EXPÉRIMENTAL, non testé. */
  JC.Robots.dot = {
    id: 'dot', nom: 'Dot', fabricant: 'Wonder Workshop', statut: 'experimental', apparence: 'dot', bluetooth: true,
    description: 'Le petit frère de Dash, sans roues : lumières, sons et boutons. Connecteur préparé, à valider en classe.',
    capacites: { deplacement: false, rotationLibre: false, lumieres: ['tout'], sons: true, tete: false, parole: true, animation: true,
      capteurs: ['bouton', 'choc', 'souleve', 'bruit', 'volume'], competences: ['oeil', 'voix'], batterie: true },
    creer: () => new Dash('Dot')
  };
})(window.JC);
