/* Je Code — sauvegarde locale des programmes (IndexedDB, dans ce navigateur).

   Format d'un fichier .jecode (JSON) :
   { format: 'je-code', version: 1, id, nom, robot, niveau, modeActif,
     monde: {…parcours du simulateur…},
     modes: { blocs: <Blockly>, fleches: {fleches, repetitions}, trace: {type, traits}, texte: '…' },
     programme: <format commun, pour information>,
     meta: { cree, modifie, application: 'Je Code 1.0' } } */
(function (JC) {
  'use strict';
  const BASE = 'jecode', TABLE = 'programmes';
  let db = null, secours = null;

  function ouvrir() {
    if (db || secours) return Promise.resolve();
    return new Promise(res => {
      try {
        const r = indexedDB.open(BASE, 1);
        r.onupgradeneeded = () => { const s = r.result.createObjectStore(TABLE, { keyPath: 'id' }); s.createIndex('modifie', 'meta.modifie'); };
        r.onsuccess = () => { db = r.result; res(); };
        r.onerror = () => { secours = {}; res(); };
      } catch (_) { secours = {}; res(); }
    });
  }
  const tx = (mode, fn) => new Promise((res, rej) => { const t = db.transaction(TABLE, mode); const s = t.objectStore(TABLE); const r = fn(s); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); });

  JC.Stockage = {
    async lister() {
      await ouvrir();
      const tous = secours ? Object.values(secours) : await tx('readonly', s => s.getAll());
      return (tous || []).sort((a, b) => (b.meta.modifie || '').localeCompare(a.meta.modifie || ''));
    },
    async lire(id) { await ouvrir(); return secours ? secours[id] : tx('readonly', s => s.get(id)); },
    async ecrire(p) { await ouvrir(); p.meta = Object.assign({}, p.meta, { modifie: new Date().toISOString() }); if (secours) { secours[p.id] = JC.copie(p); return; } await tx('readwrite', s => s.put(JC.copie(p))); },
    async supprimer(id) { await ouvrir(); if (secours) { delete secours[id]; return; } await tx('readwrite', s => s.delete(id)); },
    nouveau(nom, robot, niveau, monde) {
      const t = new Date().toISOString();
      return { format: 'je-code', version: 1, id: JC.uid(), nom: nom || 'Mon programme', robot: robot || 'dash', niveau: niveau || 'avance', modeActif: niveau === 'debutant' ? 'fleches' : 'blocs',
        monde: monde || JC.mondeDepuisCarte('simple'), modes: {}, programme: null, meta: { cree: t, modifie: t, application: 'Je Code 1.0' } };
    },
    valider(o) {
      if (!o || o.format !== 'je-code' || !o.modes || !o.monde) throw new Error('Ce fichier n\'est pas un programme Je Code.');
      if (o.version > 1) throw new Error('Ce fichier vient d\'une version plus récente de Je Code.');
      return o;
    },
    exporter(p) {
      const blob = new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = (JC.norm(p.nom).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'programme') + '.jecode.json';
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    },
    async importer(fichier) {
      const o = this.valider(JSON.parse(await fichier.text()));
      o.id = JC.uid(); o.meta = Object.assign({}, o.meta, { importe: new Date().toISOString() });
      await this.ecrire(o); return o;
    }
  };
})(window.JC);
