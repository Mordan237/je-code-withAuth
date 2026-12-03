/* Je Code — registre des robots et gestionnaire Bluetooth.

   Chaque robot est décrit par un profil :
     { id, nom, fabricant, statut: 'disponible'|'simulation'|'avenir', apparence, bluetooth,
       capacites: { deplacement, rotationLibre, lumieres: [...], sons, tete, parole, animation, capteurs: [...] },
       creer(): connecteur }
   Un connecteur respecte l'interface commune :
     filtres(), ouvrir(appareil), fermer(), estConnecte(),
     avancer(cm, secondes, sens), tourner(deg, secondes), rouler(v), pivoter(w), arreter(),
     lumiere(partie, rgb), son(cle) -> true si le robot joue le son, tete(pos),
     obstacle(ou), bouton(n), capteurs()
   Ajouter un robot = ajouter un fichier dans js/robots/ ; les éditeurs n'ont pas à changer. */
(function (JC) {
  'use strict';
  JC.Robots = JC.Robots || {};

  JC.Robots.virtuel = {
    id: 'virtuel', nom: 'Robot virtuel', fabricant: 'Je Code', statut: 'simulation', apparence: 'virtuel', bluetooth: false,
    description: 'Robot d\'entraînement qui existe seulement dans le simulateur. Il a tous les capteurs, dont la couleur du sol et les objets.',
    capacites: { deplacement: true, rotationLibre: true, lumieres: ['tout'], sons: true, tete: false, parole: true, animation: true,
      capteurs: ['obstacle', 'objet', 'couleur', 'bouton', 'choc', 'distance', 'souleve', 'bruit', 'proximite', 'volume'],
      competences: ['teteAngle', 'oeil', 'queue', 'voix', 'lumiereArriere', 'rouleVers'] }
  };
  const avenir = (id, nom, fabricant, note) => ({ id, nom, fabricant, statut: 'avenir', apparence: 'virtuel', bluetooth: false, description: note,
    capacites: { deplacement: true, rotationLibre: false, lumieres: [], sons: false, tete: false, parole: false, animation: false, capteurs: [] } });
  JC.Robots.thymio = avenir('thymio', 'Thymio', 'Mobsya', 'À étudier : Thymio passe habituellement par le logiciel Thymio Suite. Un adaptateur local sera peut-être nécessaire.');
  JC.Robots.spike = avenir('spike', 'LEGO SPIKE Essential', 'LEGO Education', 'À étudier : compatibilité Bluetooth du concentrateur à vérifier avant de développer le connecteur.');
  JC.Robots.botley = avenir('botley', 'Botley', 'Learning Resources', 'À étudier : Botley se programme avec sa télécommande ; une connexion Bluetooth n\'est pas confirmée.');
  JC.Robots.cubetto = avenir('cubetto', 'Cubetto', 'Primo Toys', 'À étudier : Cubetto se programme avec sa planche de bois ; une connexion directe n\'est pas confirmée.');
  JC.ORDRE_ROBOTS = ['dash', 'virtuel', 'bluebot', 'sprkplus', 'sprk', 'dot', 'thymio', 'spike', 'botley', 'cubetto'];

  /* Calibration propre à chaque robot (assistant de calibration) :
     distance = multiplie les distances envoyées, rotation = multiplie les angles. */
  JC.calib = id => Object.assign({ distance: 1, rotation: 1 }, (JC.reglages.get('calib') || {})[id] || {});
  JC.enregistrerCalib = (id, valeurs) => { const c = Object.assign({}, JC.reglages.get('calib') || {}); c[id] = Object.assign(JC.calib(id), valeurs); JC.reglages.set('calib', c); };

  /* ---------- Gestionnaire Bluetooth ----------
     États : nonconnecte, recherche, detecte, connexion, connecte, deconnexion, erreur */
  const LIBELLES = {
    nonconnecte: 'Robot non connecté', recherche: 'Recherche de robots…', detecte: 'Robot détecté', connexion: 'Connexion en cours…',
    connecte: 'Robot connecté', deconnexion: 'Connexion perdue — nouvelle tentative…', erreur: 'Erreur de communication'
  };
  const BT = JC.Bluetooth = {
    etat: 'nonconnecte', profil: null, connecteur: null, appareil: null, message: '', manuel: false, essais: 0,
    libelle: e => LIBELLES[e || BT.etat],
    changer(etat, message) { this.etat = etat; this.message = message || ''; JC.bus.emit('bt', { etat, message: this.message }); },
    async disponible(profil) {
      if (window.self !== window.top) return { ok: false, raison: 'La page est ouverte à l\'intérieur d\'une autre page : le Bluetooth y est bloqué. Ouvre Je Code directement dans un onglet Chrome.' };
      if (profil && profil.transport === 'serie') {
        if (!navigator.serial) return { ok: false, raison: 'Ce navigateur ne permet pas le port série Bluetooth. Utilise Chrome 117 ou plus récent sur un ordinateur ou un Chromebook.' };
        return { ok: true, serie: true };
      }
      if (!navigator.bluetooth) return { ok: false, raison: 'Ce navigateur ne permet pas le Bluetooth. Utilise Google Chrome sur un Chromebook, sous Windows ou sur macOS.' };
      if (window.self !== window.top) return { ok: false, raison: 'La page est ouverte à l\'intérieur d\'une autre page : le Bluetooth y est bloqué. Ouvre Je Code directement dans un onglet Chrome.' };
      try { if (navigator.bluetooth.getAvailability && !(await navigator.bluetooth.getAvailability())) return { ok: false, raison: 'Le Bluetooth de l\'appareil semble désactivé.' }; } catch (_) { }
      return { ok: true };
    },
    connecte() { return this.etat === 'connecte' && this.connecteur && this.connecteur.estConnecte(); },
    /* Lancée par un clic : le navigateur affiche sa propre liste d'appareils. */
    /* SPRK (Bluetooth classique) : Chrome ne montre que les appareils DÉJÀ JUMELÉS dans le système.
       options.tousPorts : liste sans filtre (dépannage) ; options.choisir : ne pas réutiliser le port déjà autorisé. */
    async portSerie(options) {
      const SPP = 0x1101, spp = id => id === SPP || (typeof id === 'string' && /^0*1101-0000-1000-8000-00805f9b34fb$/i.test(id));
      if (!options.tousPorts && !options.choisir && navigator.serial.getPorts) {
        try {
          const deja = (await navigator.serial.getPorts()).filter(p => { try { return spp((p.getInfo() || {}).bluetoothServiceClassId); } catch (_) { return false; } });
          if (deja.length === 1) return { port: deja[0], reutilise: true };
        } catch (_) { }
      }
      if (options.tousPorts) return { port: await navigator.serial.requestPort() };
      try { return { port: await navigator.serial.requestPort(this.connecteur.filtresSerie()) }; }
      catch (e) { if (e.name === 'TypeError') return { port: await navigator.serial.requestPort() }; throw e; }
    },
    async rechercher(profil, options) {
      options = options || {};
      if (!profil || !profil.bluetooth) { this.changer('erreur', 'Ce robot ne se connecte pas encore par Bluetooth.'); return; }
      const dispo = await this.disponible(profil);
      if (!dispo.ok) { this.changer('erreur', dispo.raison); return; }
      this.deconnecter(true);
      this.profil = profil; this.connecteur = profil.creer(); this.manuel = false;
      this.changer('recherche');
      let appareil;
      try {
        if (profil.transport === 'serie') {
          const r = await this.portSerie(options);
          appareil = { name: profil.nom, port: r.port, serie: true, reutilise: !!r.reutilise };
          if (!this.ecouteSerie) { this.ecouteSerie = true; navigator.serial.addEventListener('disconnect', ev => { if (this.appareil && this.appareil.port === ev.target) this.perdu(); }); }
        } else appareil = await navigator.bluetooth.requestDevice(this.connecteur.filtres());
      }
      catch (e) {
        if (e.name === 'NotFoundError') {
          this.changer('nonconnecte', profil.transport === 'serie' ? 'Aucune SPRK choisie. Si la liste était vide, jumelle d\'abord la SPRK dans les réglages Bluetooth de l\'ordinateur (voir le guide ci-dessous).' : 'Recherche annulée.');
          return;
        }
        this.changer('erreur', e.name === 'SecurityError' ? 'Le Bluetooth est bloqué ici. Ouvre Je Code directement dans Chrome.' : 'Recherche impossible : ' + e.message); return;
      }
      this.appareil = appareil;
      this.changer('detecte', appareil.name || profil.nom);
      if (!appareil.serie) appareil.addEventListener('gattserverdisconnected', () => this.perdu());
      this.connecteur.surPerte = () => this.perdu();
      await this.ouvrir();
    },
    async ouvrir() {
      this.changer('connexion');
      try {
        await this.connecteur.ouvrir(this.appareil);
        this.essais = 0; this.changer('connecte');
      } catch (e) {
        if (this.appareil && this.appareil.serie) {
          /* Un port réutilisé peut correspondre à une autre SPRK, éteinte : on propose de choisir. */
          const deja = this.appareil.reutilise ? ' Si tu as plusieurs SPRK, utilise « Choisir une autre SPRK ».' : '';
          this.changer('erreur', (e.code === 'muette' ? 'La SPRK est jumelée mais ne répond pas.' : 'Impossible d\'ouvrir la liaison avec la SPRK (' + (e.message || e) + ').')
            + ' Secoue la SPRK pour la réveiller (elle clignote), ferme l\'appli Sphero sur les tablettes, puis réessaie.' + deja);
          return;
        }
        this.changer('erreur', 'Connexion impossible : ' + (e.message || e) + '. Vérifie que le robot est allumé et qu\'aucune tablette n\'y est connectée.');
      }
    },
    async perdu() {
      if (this.manuel || !this.appareil) { this.changer('nonconnecte'); return; }
      if (this.essais >= 3) { this.changer('erreur', 'Le robot ne répond plus. Rapproche-toi, vérifie la batterie, puis reconnecte-le.'); return; }
      this.essais++; this.changer('deconnexion', 'Tentative ' + this.essais + ' sur 3');
      JC.bus.emit('robot-perdu');
      await JC.attendre(1000 * this.essais);
      if (this.manuel) return;
      try { await this.connecteur.ouvrir(this.appareil); this.essais = 0; this.changer('connecte', 'Reconnecté'); }
      catch (_) { this.perdu(); }
    },
    deconnecter(silencieux) {
      this.manuel = true;
      if (this.connecteur) { try { this.connecteur.arreter(); } catch (_) { } this.connecteur.fermer(); }
      this.connecteur = null; this.appareil = null;
      if (!silencieux) this.changer('nonconnecte', 'Robot déconnecté.');
    },
    nomAppareil() { return (this.appareil && this.appareil.name) || (this.profil && this.profil.nom) || ''; }
  };
})(window.JC);
