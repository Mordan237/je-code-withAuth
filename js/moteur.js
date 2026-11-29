/* Je Code — moteur d'exécution commun.
   Exécute le format commun (voir ir.js) dans le simulateur et, si un robot est
   connecté, sur le robot réel en même temps. Gère la pause, le pas à pas,
   l'arrêt, les événements, les variables et les blocs personnalisés. */
(function (JC) {
  'use strict';
  const ARRET = { arret: true }, FIN = { fin: true };
  const S = () => JC.Sim;

  const M = JC.Moteur = {
    etat: 'arret', pasAPas: false, attentePas: null, vars: {}, profil: null, enCours: null, avertis: new Set(),

    robot() { return JC.Bluetooth.connecte() ? JC.Bluetooth.connecteur : null; },
    peut(cap) { const c = (this.profil || JC.Robots.virtuel).capacites; return Array.isArray(c[cap]) ? c[cap].length > 0 : !!c[cap]; },
    /* Une compétence propre au robot : toujours montrée dans le simulateur ;
       envoyée au robot réel seulement s'il la possède. */
    competence(op) {
      const ok = ((this.profil || JC.Robots.virtuel).capacites.competences || []).includes(op);
      if (!ok) this.avertirUneFois('comp' + op, 'La compétence « ' + (JC.COMPETENCES[op] || op) + ' » n\'existe pas sur ' + (this.profil || {}).nom + ' : elle est seulement montrée dans le simulateur.');
      return ok;
    },
    capteurDispo(nom) { return ((this.profil || JC.Robots.virtuel).capacites.capteurs || []).includes(nom); },
    journal(t, type) { JC.bus.emit('journal', { t, type }); },
    avertirUneFois(cle, t) { if (!this.avertis.has(cle)) { this.avertis.add(cle); this.journal(t, 'info'); } },
    changer(e) { this.etat = e; JC.bus.emit('moteur', e); },

    /* ----- Contrôle ----- */
    async porte() {
      if (this.etat === 'arret') throw ARRET;
      if (this.etat === 'pause' || this.pasAPas) {
        await new Promise(r => { this.attentePas = r; });
        this.attentePas = null;
        if (this.etat === 'arret') throw ARRET;
      }
    },
    pause() { if (this.etat === 'execution') this.changer('pause'); },
    reprendre() { this.pasAPas = false; if (this.etat === 'pause') this.changer('execution'); this.attentePas && this.attentePas(); },
    pasSuivant() {
      if (this.etat === 'arret') return false;
      this.pasAPas = true; if (this.etat === 'pause') this.changer('execution');
      this.attentePas && this.attentePas(); return true;
    },
    arreter() {
      const avant = this.etat; this.changer('arret'); this.pasAPas = false;
      this.attentePas && this.attentePas();
      S().annulerTache(); S().conduite = { v: 0, w: 0 }; JC.taireVoix();
      const r = this.robot(); if (r) r.arreter();
      return avant !== 'arret';
    },
    async dormir(sec) {
      const fin = performance.now() + sec * 1000 / (this.robot() ? 1 : JC.reglages.get('vitesseSim'));
      while (performance.now() < fin) { if (this.etat === 'arret') throw ARRET; await JC.attendre(Math.min(40, fin - performance.now())); }
      if (this.etat === 'arret') throw ARRET;
    },

    /* ----- Lancement ----- */
    async executer(prog, options = {}) {
      if (this.etat !== 'arret') return;
      this.profil = options.profil || JC.Robots.virtuel;
      this.surNoeud = options.surNoeud || (() => { });
      this.vars = {}; this.avertis = new Set(); this.pasAPas = !!options.pasAPas; this.prog = prog;
      S().facteur = this.robot() ? 1 : JC.reglages.get('vitesseSim');
      this.changer('execution');
      this.journal(this.robot() ? '▶ Exécution sur le robot réel « ' + JC.Bluetooth.nomAppareil() + ' » et dans le simulateur' : '▶ Exécution dans le simulateur seulement', 'debut');
      let ok = true;
      const veilleurs = prog.evenements.map(e => this.veiller(e));
      try {
        await this.bloc(prog.principal);
        if (prog.evenements.length && this.etat !== 'arret') {
          this.journal('En attente d\'un événement… Clique sur Arrêter pour terminer.', 'info');
          while (this.etat !== 'arret') await JC.attendre(60);
        }
      } catch (e) {
        if (e === FIN) this.journal('Fin du programme', 'info');
        else if (e !== ARRET) { ok = false; this.journal('Oups : ' + (e.message || e), 'erreur'); console.error(e); }
      }
      const arreteParEleve = this.etat === 'arret';
      this.changer('arret'); this.surNoeud(null);
      await Promise.allSettled(veilleurs);
      const r = this.robot(); if (r) r.arreter();
      this.journal(arreteParEleve ? '■ Programme arrêté' : '✓ Programme terminé', 'fin');
      if (ok && !arreteParEleve) { const res = S().resultat(); if (res) JC.bus.emit('resultat', res); }
      JC.bus.emit('execution-terminee', { prog, termine: ok && !arreteParEleve });
    },

    async veiller(ev) {
      let avant = false;
      while (this.etat !== 'arret') {
        let maintenant = false;
        try { maintenant = ev.type === 'bouton' ? this.cond({ capteur: 'bouton', n: ev.n }) : this.cond({ capteur: 'obstacle', ou: 'devant' }); } catch (_) { }
        if (maintenant && !avant) {
          this.journal(ev.type === 'bouton' ? 'Événement : bouton ' + (ev.n || 'principal') + ' appuyé' : 'Événement : obstacle détecté', 'info');
          try { await this.bloc(ev.corps); } catch (e) { if (e !== ARRET && e !== FIN) this.journal('Oups : ' + (e.message || e), 'erreur'); if (e === FIN) { this.changer('arret'); } }
        }
        avant = maintenant; await JC.attendre(60);
      }
    },

    /* ----- Évaluation ----- */
    val(e) {
      if (e == null) return 0;
      if (typeof e === 'number' || typeof e === 'string' || typeof e === 'boolean') return e;
      if (e.v !== undefined) { if (!(e.v in this.vars)) { this.avertirUneFois('var' + e.v, 'La variable « ' + e.v + ' » n\'a pas de valeur : elle vaut 0.'); return 0; } return this.vars[e.v]; }
      if (e.capteur === 'proximite' || e.capteur === 'volume') {
        const r = this.robot();
        if (r && this.capteurDispo(e.capteur) && r[e.capteur]) return r[e.capteur](e.cote);
        if (r) this.avertirUneFois(e.capteur, 'Ce robot n\'a pas ce capteur : la valeur vient du simulateur.');
        return e.capteur === 'volume' ? S().volume() : S().proximite(e.cote);
      }
      if (e.capteur === 'distance') {
        const r = this.robot();
        if (r && this.capteurDispo('distance') && r.distance) return r.distance();
        if (r) this.avertirUneFois('dist', 'Ce robot n\'a pas de mesure de distance : la valeur vient du simulateur.');
        return S().distance();
      }
      if (e.hasard) { const a = Math.ceil(JC.nb(this.val(e.hasard[0]))), b = Math.floor(JC.nb(this.val(e.hasard[1]))); return a + Math.floor(Math.random() * (Math.max(a, b) - a + 1)); }
      if (e.op) {
        const a = JC.nb(this.val(e.a)), b = JC.nb(this.val(e.b));
        if (e.op === '/' && b === 0) { this.avertirUneFois('div0', 'Division par zéro : le résultat vaut 0.'); return 0; }
        return { '+': a + b, '-': a - b, '*': a * b, '/': a / b }[e.op];
      }
      return 0;
    },
    cond(c) {
      if (c === true || c === false) return c; if (!c) return false;
      if (c.non) return !this.cond(c.non);
      if (c.et) return this.cond(c.et[0]) && this.cond(c.et[1]);
      if (Array.isArray(c.ou)) return this.cond(c.ou[0]) || this.cond(c.ou[1]);
      if (c.cmp) { const a = JC.nb(this.val(c.a)), b = JC.nb(this.val(c.b)); return c.cmp === '<' ? a < b : c.cmp === '>' ? a > b : a === b; }
      const r = this.robot();
      switch (c.capteur) {
        case 'obstacle': return r && this.capteurDispo('obstacle') ? r.obstacle(c.ou) : S().obstacle(c.ou);
        case 'bouton': return r && this.capteurDispo('bouton') ? r.bouton(c.n) || S().boutons[c.n] : S().boutons[c.n];
        case 'souleve': return (r && this.capteurDispo('souleve') && r.souleve ? r.souleve() : false) || S().souleve;
        case 'bruit': return (r && this.capteurDispo('bruit') && r.bruit ? r.bruit() : false) || S().bruit;
        case 'choc': return (r && this.capteurDispo('choc') && r.choc ? r.choc() : false) || S().choc();
        case 'objet': if (r) this.avertirUneFois('objet', 'Le robot réel n\'a pas de détecteur d\'objets : la valeur vient du simulateur.'); return S().objet();
        case 'couleur': if (r) this.avertirUneFois('couleur', 'Le robot réel n\'a pas de capteur de couleur : la valeur vient du simulateur.'); return S().couleurSol() === c.c;
      }
      return false;
    },

    /* ----- Instructions ----- */
    async bloc(liste, profondeur = 0) {
      if (profondeur > 60) throw new Error('trop de blocs appelés les uns dans les autres.');
      for (const i of liste || []) await this.instr(i, profondeur);
    },
    async instr(i, prof) {
      await this.porte();
      this.surNoeud(i.src, i);
      const r = this.robot(), sim = S();
      switch (i.op) {
        case 'avancer': {
          if (!this.peut('deplacement')) { this.avertirUneFois('dep', 'Ce robot ne peut pas se déplacer : instruction ignorée.'); return; }
          const v = JC.VITESSES[i.vitesse || 'moyenne'], caseCm = JC.reglages.get('caseCm');
          let n = JC.nb(this.val(i.n));
          let sec, cases;
          if (i.unite === 's') { sec = JC.clamp(Math.abs(n), 0, 60); cases = sec * v / caseCm; }
          else { if (Math.abs(n) > 50) { this.avertirUneFois('loin', 'Distance limitée à 50 cases.'); n = Math.sign(n) * 50; } cases = Math.abs(n); sec = cases * caseCm / v; }
          const sens = (i.sens < 0 ? -1 : 1) * (n < 0 ? -1 : 1);
          this.journal(JC.IR.decrire(i, { n: Math.abs(n) }));
          if (!cases) return;
          let resteCm = cases * caseCm; const morceaux = [];
          while (resteCm > 0) { const m = Math.min(resteCm, 400); morceaux.push(m); resteCm -= m; }
          const cal = JC.calib(this.profil.id);
          for (const cm of morceaux) {
            /* un robot qui roule « à la vitesse » (Sphero) donne sa propre durée */
            const s = r && r.duree ? r.duree(cm * cal.distance, i.vitesse || 'moyenne') : cm / v;
            if (r) r.avancer(cm * cal.distance, s, sens, i.vitesse || 'moyenne');
            const [res] = await Promise.all([sim.avancer(cm / caseCm * sens, s), this.dormir(s + (r ? .15 : 0))]);
            if (res && res.choc) this.journal('Bong ! Le robot virtuel a touché un obstacle.', 'alerte');
          }
          return;
        }
        case 'tourner': {
          if (!this.peut('deplacement')) return;
          let deg = JC.nb(this.val(i.deg));
          if (Math.abs(deg) > 3600) deg = Math.sign(deg) * 3600;
          if (!this.peut('rotationLibre') && deg % 90) { this.avertirUneFois('rot', 'Ce robot ne tourne que par quarts de tour : angle arrondi.'); deg = Math.round(deg / 90) * 90; }
          this.journal(JC.IR.decrire(i, { deg }));
          let reste = deg;
          while (Math.abs(reste) > 0) {
            const p = Math.sign(reste) * Math.min(Math.abs(reste), 360), s = Math.max(.35, Math.abs(p) / 120);
            if (r) r.tourner(p * JC.calib(this.profil.id).rotation, s);
            await Promise.all([sim.tourner(p, s), this.dormir(s + (r ? .15 : 0))]);
            reste -= p;
          }
          return;
        }
        case 'attendre': { const s = JC.clamp(JC.nb(this.val(i.s)), 0, 600); this.journal(JC.IR.decrire(i, { s })); await this.dormir(s); return; }
        case 'repeter': {
          if (i.n == null) { for (; ;) { await this.bloc(i.corps, prof); await this.tick(i.corps); } }
          const n = Math.max(0, Math.floor(JC.nb(this.val(i.n))));
          if (n > 10000) throw new Error('répéter plus de 10 000 fois, c\'est trop !');
          for (let k = 0; k < n; k++) { await this.bloc(i.corps, prof); await this.tick(i.corps); }
          return;
        }
        case 'si': { if (this.cond(i.cond)) await this.bloc(i.alors, prof); else if (i.sinon) await this.bloc(i.sinon, prof); return; }
        case 'tantque': { let n = 0; while (this.cond(i.cond)) { await this.bloc(i.corps, prof); await this.tick(i.corps); if (++n > 100000) throw new Error('la boucle TANT QUE ne s\'arrête jamais.'); } return; }
        case 'attendreQue': { while (!this.cond(i.cond)) { if (this.etat === 'arret') throw ARRET; await JC.attendre(40); } return; }
        case 'lumiere': {
          const rgb = JC.COULEURS[i.couleur] || JC.COULEURS.blanc, eteint = i.couleur === 'eteint';
          const parts = i.partie === 'tout' ? ['cou', 'oreilles', 'tete'] : [i.partie];
          parts.forEach(p => { sim.lumieres[p] = eteint ? null : rgb; });
          if (r && this.peut('lumieres')) r.lumiere(i.partie, rgb);
          this.journal(JC.IR.decrire(i)); await this.dormir(.05); return;
        }
        case 'son': {
          const texte = JC.SONS[i.cle] || i.cle; sim.dire(texte); this.journal(JC.IR.decrire(i));
          const enFrancais = JC.reglages.get('voix') && JC.PAROLES.has(i.cle);
          if (enFrancais || !r || !this.peut('sons') || !r.son(i.cle)) { await this.parole(texte, r); return; }
          await this.dormir(1.2); return;
        }
        case 'dire': { const t = String(this.val(i.texte) ?? ''); sim.dire(t); this.journal(JC.IR.decrire(i, { texte: t })); await this.parole(t, r); return; }
        case 'tete': {
          if (!this.peut('tete')) { this.avertirUneFois('tete', 'Ce robot n\'a pas de tête mobile : instruction ignorée.'); return; }
          sim.tete = { gauche: -40, droite: 40 }[i.pos] || 0; if (r) r.tete(i.pos); await this.dormir(.4); return;
        }
        case 'animation': await this.animation(i.nom, r); return;
        case 'teteAngle': { const d = JC.clamp(JC.nb(this.val(i.deg)), -53, 53); this.journal(JC.IR.decrire(i, { deg: d })); sim.tete = d; if (this.competence('teteAngle') && r && r.teteAngle) r.teteAngle(d); await this.dormir(.4); return; }
        case 'oeil': { this.journal(JC.IR.decrire(i)); sim.oeil = JC.YEUX[i.motif] ?? 8191; if (this.competence('oeil') && r && r.oeil) r.oeil(i.motif); await this.dormir(.05); return; }
        case 'visage': {
          this.journal(JC.IR.decrire(i)); const v = JC.visages()[i.nom];
          if (!v) { this.avertirUneFois('visage-' + i.nom, 'Le visage « ' + i.nom + ' » n\'existe pas sur cet ordinateur : instruction ignorée.'); return; }
          const reel = this.competence('oeil') && r && r.oeilMasque;
          for (const m of v.images) { sim.oeil = m; if (reel) r.oeilMasque(m); await this.dormir((v.ms || 200) / 1000); }
          return;
        }
        case 'queue': { this.journal(JC.IR.decrire(i)); sim.queue = !!i.on; this.competence('queue') && r && r.queue && r.queue(i.on); await this.dormir(.05); return; }
        case 'voix': {
          this.journal(JC.IR.decrire(i)); sim.dire('Mon enregistrement ' + i.n);
          if (this.competence('voix') && r && r.voix) { r.voix(i.n); await this.dormir(1.5); } else await this.dormir(.8);
          return;
        }
        case 'lumiereArriere': { const v = JC.clamp(JC.nb(this.val(i.v)), 0, 100); this.journal(JC.IR.decrire(i, { v })); sim.lumArriere = v; this.competence('lumiereArriere') && r && r.lumiereArriere && r.lumiereArriere(v); await this.dormir(.05); return; }
        case 'rouleVers': {
          if (!this.peut('deplacement')) return;
          const cap = JC.nb(this.val(i.cap)), s = JC.clamp(JC.nb(this.val(i.s)), 0, 60), v = JC.VITESSES[i.vitesse || 'moyenne'];
          this.journal(JC.IR.decrire(i, { cap, s }));
          const cible = (sim.monde.depart.dir || 0) + cap, delta = ((cible - sim.pose.h) % 360 + 540) % 360 - 180;
          const aRobot = this.competence('rouleVers') && r && r.rouleVers;
          if (aRobot) r.rouleVers(cap, s, i.vitesse || 'moyenne');
          else if (r) { r.tourner(delta * JC.calib(this.profil.id).rotation, .5); }
          await Promise.all([sim.tourner(delta, .35), this.dormir(.35)]);
          const cases = s * v / JC.reglages.get('caseCm');
          if (r && !aRobot) r.avancer(cases * JC.reglages.get('caseCm') * JC.calib(this.profil.id).distance, s, 1, i.vitesse || 'moyenne');
          const [res] = await Promise.all([sim.avancer(cases, s), this.dormir(s + (r ? .15 : 0))]);
          if (res && res.choc) this.journal('Bong ! Le robot virtuel a touché un obstacle.', 'alerte');
          return;
        }
        case 'stop': sim.conduite = { v: 0, w: 0 }; if (r) r.arreter(); this.journal(JC.IR.decrire(i)); return;
        case 'fin': throw FIN;
        case 'variable': { const v = this.val(i.val); this.vars[i.nom] = v; this.journal(JC.IR.decrire(i, { val: v }), 'var'); JC.bus.emit('variables', this.vars); return; }
        case 'changer': { const d = JC.nb(this.val(i.de)); this.vars[i.nom] = JC.nb(this.vars[i.nom]) + d; this.journal(i.nom + ' vaut maintenant ' + JC.fmt(this.vars[i.nom]), 'var'); JC.bus.emit('variables', this.vars); return; }
        case 'appel': {
          const corps = this.prog.procedures[i.nom];
          if (!corps) throw new Error('le bloc « ' + i.nom + ' » n\'existe pas.');
          await this.bloc(corps, prof + 1); return;
        }
      }
    },
    /* Laisse respirer le navigateur dans les boucles sans déplacement. */
    async tick(corps) {
      const anime = (corps || []).some(x => ['avancer', 'tourner', 'attendre', 'son', 'dire', 'animation', 'attendreQue', 'tete'].includes(x.op));
      await JC.attendre(anime ? 0 : 15);
    },
    async parole(texte, r) {
      if (!JC.reglages.get('voix')) { await this.dormir(1); return; }
      let fini = false; const debut = performance.now();
      if (r && this.peut('lumieres')) r.lumiere('oreilles', JC.COULEURS.blanc);
      JC.parler(texte, () => { fini = true; });
      const max = Math.max(1.5, String(texte).length * .12) * 1000;
      try { while (!fini && performance.now() - debut < max) { if (this.etat === 'arret') throw ARRET; await JC.attendre(40); } }
      finally { if (r && this.peut('lumieres')) r.lumiere('oreilles', JC.Sim.lumieres.oreilles || [0, 80, 255]); }
    },
    async animation(nom, r) {
      const sim = S(); this.journal('Animation : ' + (JC.ANIMATIONS[nom] || nom));
      const lum = async (c) => { const rgb = JC.COULEURS[c]; ['cou', 'oreilles', 'tete'].forEach(p => sim.lumieres[p] = rgb); if (r && this.peut('lumieres')) r.lumiere('tout', rgb); };
      if (nom === 'toupie') { if (r && this.peut('deplacement')) r.tourner(360, 1.6); await Promise.all([sim.tourner(360, 1.6), this.dormir(1.75)]); }
      else if (nom === 'clignote') { for (const c of ['rouge', 'vert', 'bleu', 'jaune', 'violet', 'blanc']) { await lum(c); await this.dormir(.3); } }
      else if (nom === 'fete') { await lum('violet'); if (r && this.peut('deplacement')) r.tourner(360, 1.6); sim.dire('Youpi !'); JC.parler('Youpi !'); await Promise.all([sim.tourner(360, 1.6), this.dormir(1.75)]); await lum('jaune'); }
      else if (nom === 'oui' || nom === 'non') {
        const pos = nom === 'oui' ? ['haut', 'bas', 'haut', 'bas', 'centre'] : ['gauche', 'droite', 'gauche', 'droite', 'centre'];
        for (const p of pos) { sim.tete = { gauche: -40, droite: 40 }[p] || 0; if (r && this.peut('tete')) r.tete(p); await this.dormir(.3); }
      }
    }
  };
})(window.JC);
