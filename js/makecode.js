/* Je Code — pilote de l'éditeur Microsoft MakeCode pour micro:bit, intégré dans un cadre.

   MakeCode est chargé depuis https://makecode.microbit.org en « mode contrôleur » (?controller=1) :
   c'est Je Code qui garde les projets. Le dialogue se fait par messages (postMessage) :
   - MakeCode → Je Code (type « pxthost ») : workspacesync (demande les projets),
     workspacesave (projet modifié), workspaceloaded, editorcontentloaded ;
   - Je Code → MakeCode (type « pxteditor ») : newproject, importproject,
     setlanguagerestriction, saveproject, startsimulator…, avec une réponse par identifiant.

   Protocole repris du pilote MakeCodeFrameDriver de la Micro:bit Educational Foundation
   (paquet @microbit/makecode-embed, licence MIT) ; voir LICENCES-TIERCES.md.
   Aucun message n'est accepté s'il ne vient pas du cadre MakeCode et de son origine exacte. */
(function (JC) {
  'use strict';
  const URL_DEFAUT = 'https://makecode.microbit.org/';

  class CadreMakeCode {
    /* options : { url, langue, projets(): [] , surSauvegarde(projet), surPret(), surTelechargement({nom, hex}), surErreur(msg) } */
    constructor(options) {
      this.o = options || {};
      this.base = this.o.url || (window.JC_CONFIG && window.JC_CONFIG.makecodeUrl) || URL_DEFAUT;
      this.origine = new URL(this.base, location.href).origin;
      this.pret = false; this.file = []; this.attentes = new Map(); this.n = 1; this.cadre = null;
      this.ecoute = e => this.recevoir(e);
    }
    adresse() {
      const u = new URL(this.base, location.href);
      u.searchParams.set('controller', '1');
      u.searchParams.set('lang', this.o.langue || 'fr');
      u.hash = 'editor';
      return u.toString();
    }
    monter(conteneur) {
      this.demonter();
      const f = document.createElement('iframe');
      f.className = 'mc-cadre'; f.title = 'Éditeur MakeCode pour micro:bit';
      /* usb : transfert direct vers la carte (WebUSB) depuis l'éditeur ; micro et caméra : extensions MakeCode. */
      f.allow = 'usb; autoplay; camera; microphone';
      f.src = this.adresse();
      window.addEventListener('message', this.ecoute);
      conteneur.append(f); this.cadre = f;
      f.addEventListener('load', () => { try { f.contentWindow.postMessage({ type: 'iframeclientready' }, this.origine); } catch (_) { } });
      return f;
    }
    demonter() {
      window.removeEventListener('message', this.ecoute);
      this.attentes.forEach(a => { clearTimeout(a.minuterie); a.rejeter(new Error('Éditeur fermé')); });
      this.attentes.clear(); this.file = []; this.pret = false;
      if (this.cadre) { this.cadre.remove(); this.cadre = null; }
    }
    poster(m) { if (this.cadre && this.cadre.contentWindow) this.cadre.contentWindow.postMessage(m, this.origine); }

    /* ---------- Réception ---------- */
    recevoir(e) {
      if (!this.cadre || e.source !== this.cadre.contentWindow || e.origin !== this.origine) return;
      const d = e.data; if (!d || typeof d !== 'object') return;
      if (d.type === 'iframeclientready' || (d.type === 'pxthost' && d.action === 'editorcontentloaded')) this.devenirPret();
      if (d.type === 'pxteditor' && d.id !== undefined) {
        const a = this.attentes.get(String(d.id)); if (!a) return;
        this.attentes.delete(String(d.id)); clearTimeout(a.minuterie);
        return d.success ? a.resoudre(d) : a.rejeter(d.error || new Error('MakeCode a refusé la demande'));
      }
      if (d.type === 'pxthost') return this.hote(d);
      /* Certains modes de MakeCode remettent le fichier .hex à l'hôte au lieu de le télécharger. */
      if (d.download !== undefined && this.o.surTelechargement) this.o.surTelechargement({ nom: d.name, hex: d.download });
      else if (d.save !== undefined && this.o.surTelechargement) this.o.surTelechargement({ nom: d.name, hex: d.save });
    }
    async hote(d) {
      let erreur = null;
      try {
        if (d.action === 'workspacesync') {
          const projets = (this.o.projets && await this.o.projets()) || [];
          this.poster(Object.assign({}, d, { success: true, projects: projets, editor: {} }));
          return;
        }
        if (d.action === 'workspacesave' && d.project && this.o.surSauvegarde) this.o.surSauvegarde(d.project);
        if (d.action === 'workspaceloaded' && this.o.surCharge) this.o.surCharge();
      } catch (x) { erreur = String(x && x.message || x); }
      if (d.response) this.poster({ type: 'pxthost', id: d.id, success: !erreur, error: erreur || undefined });
    }
    devenirPret() {
      if (this.pret) return;
      this.pret = true;
      const f = this.file; this.file = []; f.forEach(m => this.poster(m));
      if (this.o.surPret) this.o.surPret();
    }

    /* ---------- Demandes ---------- */
    demander(action, champs, delai) {
      const id = 'jc' + (this.n++);
      const m = Object.assign({ type: 'pxteditor', action, id, response: true }, champs || {});
      return new Promise((resoudre, rejeter) => {
        const minuterie = setTimeout(() => { this.attentes.delete(id); rejeter(new Error('MakeCode ne répond pas')); }, delai || 30000);
        this.attentes.set(id, { resoudre, rejeter, minuterie });
        if (this.pret) this.poster(m); else this.file.push(m);
      });
    }
    nouveau(options) { return this.demander('newproject', { options }, 45000); }
    importer(projet) { return this.demander('importproject', { project: projet }, 45000); }
    restreindre(langage) { return this.demander('setlanguagerestriction', { restriction: langage || '' }); }
    enregistrer() { return this.demander('saveproject'); }
    lancerSimulateur() { return this.demander('startsimulator'); }
  }

  /* Langages Je Code → restriction MakeCode. */
  CadreMakeCode.restriction = langages => {
    const l = langages || ['blocs', 'javascript', 'python'];
    if (!l.includes('javascript') && !l.includes('python')) return 'blocks-only';
    if (!l.includes('python')) return 'no-python';
    if (!l.includes('javascript')) return 'no-javascript';
    return '';
  };
  JC.MakeCode = CadreMakeCode;
})(window.JC);
