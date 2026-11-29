/* Je Code — couche serveur : comptes enseignants, classes, élèves, planification, résultats.
   Deux moteurs avec la même interface :
   - Supabase (si js/config.js est rempli) : données partagées entre appareils ;
   - Démo : tout reste dans ce navigateur, pour essayer sans serveur.
   Toutes les fonctions renvoient des promesses et lèvent une Error en français. */
(function (JC) {
  'use strict';
  const CFG = window.JC_CONFIG || {};
  const CLE_JETON = 'jecode.jetonEleve', CLE_CODE = 'jecode.codeClasse', CLE_FILE = 'jecode.fileResultats';
  const lire = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } };
  const ecrire = (k, v) => { try { if (v === null || v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) { } };

  const ERREURS = {
    MAUVAIS_CODE: 'Ce ne sont pas les bonnes images. Essaie encore.',
    BLOQUE: 'Trop d\'essais. Attends 5 minutes ou demande à ton enseignant.',
    INTROUVABLE: 'Élève introuvable dans cette classe.',
    SESSION_EXPIREE: 'Ta session est terminée. Reconnecte-toi.',
    DEFI_NON_PLANIFIE: 'Ce défi n\'est pas planifié pour ta classe.'
  };
  const erreur = e => {
    const m = String((e && (e.message || e.error_description || e.msg)) || e || '');
    const k = Object.keys(ERREURS).find(c => m.includes(c));
    if (k) { const x = new Error(ERREURS[k]); x.code = k; return x; }
    if (/Invalid login credentials/i.test(m)) return new Error('Courriel ou mot de passe incorrect.');
    if (/Email not confirmed/i.test(m)) return new Error('Confirmez d\'abord votre courriel (lien reçu par courriel).');
    if (/User already registered/i.test(m)) return new Error('Un compte existe déjà avec ce courriel : connectez-vous.');
    if (/Password should be/i.test(m)) return new Error('Le mot de passe doit contenir au moins 8 caractères.');
    if (/Failed to fetch|NetworkError|network/i.test(m)) { const x = new Error('Pas de connexion au serveur. Vérifiez Internet.'); x.code = 'RESEAU'; return x; }
    return new Error(m || 'Erreur du serveur.');
  };

  /* ===================== Moteur Supabase ===================== */
  function moteurSupabase() {
    const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseCle, { auth: { persistSession: true, storageKey: 'jecode.auth' } });
    const ok = r => { if (r.error) throw erreur(r.error); return r.data; };
    const rpc = async (f, a) => ok(await sb.rpc(f, a));
    return {
      nom: 'supabase',
      /* Enseignant */
      async session() { const { data } = await sb.auth.getSession(); return data.session ? { courriel: data.session.user.email, id: data.session.user.id } : null; },
      async creerCompte(courriel, mdp) { const d = ok(await sb.auth.signUp({ email: courriel, password: mdp, options: { emailRedirectTo: location.href.split('#')[0] } })); return { confirmer: !d.session }; },
      async connexion(courriel, mdp) { ok(await sb.auth.signInWithPassword({ email: courriel, password: mdp })); },
      async oubli(courriel) { ok(await sb.auth.resetPasswordForEmail(courriel, { redirectTo: location.href.split('#')[0] })); },
      async changerMotDePasse(mdp) { ok(await sb.auth.updateUser({ password: mdp })); },
      async deconnexion() { await sb.auth.signOut(); },
      surRecuperation(fn) { sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') fn(); }); },
      inscrire: nom => rpc('inscrire_enseignant', { p_nom: nom }),
      async classes() { return ok(await sb.from('classes').select('*').order('cree')); },
      creerClasse: (nom, niveau) => rpc('creer_classe', { p_nom: nom, p_niveau: niveau }),
      async majClasse(id, champs) { return ok(await sb.from('classes').update(champs).eq('id', id).select().single()); },
      async supprimerClasse(id) { ok(await sb.from('classes').delete().eq('id', id)); },
      async eleves(classe) { return ok(await sb.from('eleves').select('*').eq('classe_id', classe).order('prenom')); },
      ajouterEleves: (classe, prenoms) => rpc('ajouter_eleves', { p_classe: classe, p_prenoms: prenoms }),
      async majEleve(id, champs) { return ok(await sb.from('eleves').update(champs).eq('id', id).select().single()); },
      async supprimerEleve(id) { ok(await sb.from('eleves').delete().eq('id', id)); },
      nouveauCodeImages: id => rpc('nouveau_code_images', { p_eleve: id }),
      async planification(classe) { return ok(await sb.from('planification').select('*').eq('classe_id', classe).order('ordre').order('debut', { nullsFirst: true })); },
      async planifier(lignes) { return ok(await sb.from('planification').upsert(lignes, { onConflict: 'classe_id,defi_id' }).select()); },
      async retirerPlanif(id) { ok(await sb.from('planification').delete().eq('id', id)); },
      async resultats(classe) { return ok(await sb.from('resultats').select('*').eq('classe_id', classe)); },
      /* Élève */
      classeParCode: code => rpc('classe_par_code', { p_code: code }),
      async connexionEleve(code, eleve, images) { const r = await rpc('connexion_eleve', { p_code: code, p_eleve: eleve, p_images: images }); if (r && r.erreur) throw erreur(r.erreur); return r.jeton; },
      sessionEleve: j => rpc('session_eleve', { p_jeton: j }),
      defisEleve: j => rpc('defis_eleve', { p_jeton: j }),
      envoyerResultat: (j, r) => rpc('envoyer_resultat', { p_jeton: j, p_defi: r.defi, p_reussi: r.reussi, p_etoile: r.etoile, p_nb: r.nb, p_programme: r.programme }),
      deconnexionEleve: j => rpc('deconnexion_eleve', { p_jeton: j })
    };
  }

  /* ===================== Moteur démo (ce navigateur seulement) ===================== */
  function moteurDemo() {
    const CLE = 'jecode.demoServeur';
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2));
    const alea = () => [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 9)).join('-');
    const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    const aujourdhui = () => new Date().toISOString().slice(0, 10);
    function base() {
      let b = lire(CLE, null);
      if (!b) {
        const cl = { id: uid(), enseignant_id: 'demo', nom: 'Classe démo', code: 'DEMO42', niveau: 'avance', parametres: {}, archivee: false, cree: new Date().toISOString() };
        b = { session: null, enseignants: { demo: { id: 'demo', nom: 'Enseignant démo', courriel: 'demo@jecode.local', mdp: 'demo1234' } }, classes: [cl], eleves: [], planification: [], resultats: [], jetons: {} };
        [['Léa', '1-2-3'], ['Omar', '4-5-6'], ['Zoé', '7-8-9'], ['Félix', '2-4-6']].forEach(([p, c], i) => b.eleves.push({ id: uid(), classe_id: cl.id, prenom: p, avatar: i, code_images: c, actif: true, echecs: 0, cree: new Date().toISOString() }));
        ['g1', 'a1', 'g12'].forEach((d, i) => b.planification.push({ id: uid(), classe_id: cl.id, defi_id: d, defi: null, debut: aujourdhui(), fin: null, ordre: i, consigne: null }));
        ecrire(CLE, b);
      }
      return b;
    }
    const sauver = b => ecrire(CLE, b);
    const attendre = v => new Promise(r => setTimeout(() => r(JC.copie(v)), 60));
    const moi = b => { if (!b.session) throw new Error('Connexion requise.'); return b.session; };
    const mienne = (b, classe) => { const c = b.classes.find(x => x.id === classe && x.enseignant_id === moi(b)); if (!c) throw new Error('Classe introuvable.'); return c; };
    const eleveJeton = (b, j) => { const id = b.jetons[j]; const e = id && b.eleves.find(x => x.id === id && x.actif); if (!e) throw erreur('SESSION_EXPIREE'); return e; };
    return {
      nom: 'demo',
      async session() { const b = base(); return b.session ? { courriel: b.enseignants[b.session].courriel, id: b.session } : null; },
      async creerCompte(courriel, mdp) { const b = base(); if (Object.values(b.enseignants).some(e => e.courriel === courriel)) throw erreur('User already registered'); if (mdp.length < 8) throw erreur('Password should be'); const id = uid(); b.enseignants[id] = { id, nom: '', courriel, mdp }; b.session = id; sauver(b); return { confirmer: false }; },
      async connexion(courriel, mdp) { const b = base(); const e = Object.values(b.enseignants).find(x => x.courriel === courriel.trim().toLowerCase() && x.mdp === mdp); if (!e) throw erreur('Invalid login credentials'); b.session = e.id; sauver(b); },
      async oubli() { throw new Error('En mode démo, le compte de démonstration est demo@jecode.local / demo1234.'); },
      async changerMotDePasse() { },
      async deconnexion() { const b = base(); b.session = null; sauver(b); },
      surRecuperation() { },
      async inscrire(nom) { const b = base(); const e = b.enseignants[moi(b)]; if (nom) e.nom = nom; sauver(b); return attendre(e); },
      async classes() { const b = base(); return attendre(b.classes.filter(c => c.enseignant_id === moi(b))); },
      async creerClasse(nom, niveau) { const b = base(); const c = { id: uid(), enseignant_id: moi(b), nom, code: code(), niveau, parametres: {}, archivee: false, cree: new Date().toISOString() }; b.classes.push(c); sauver(b); return attendre(c); },
      async majClasse(id, champs) { const b = base(); const c = mienne(b, id); Object.assign(c, champs); sauver(b); return attendre(c); },
      async supprimerClasse(id) { const b = base(); mienne(b, id); b.classes = b.classes.filter(c => c.id !== id); b.eleves = b.eleves.filter(e => e.classe_id !== id); b.planification = b.planification.filter(p => p.classe_id !== id); b.resultats = b.resultats.filter(r => r.classe_id !== id); sauver(b); },
      async eleves(classe) { const b = base(); mienne(b, classe); return attendre(b.eleves.filter(e => e.classe_id === classe).sort((a, c) => a.prenom.localeCompare(c.prenom, 'fr'))); },
      async ajouterEleves(classe, prenoms) { const b = base(); mienne(b, classe); const n = prenoms.map(p => p.trim()).filter(Boolean).map(p => ({ id: uid(), classe_id: classe, prenom: p.slice(0, 40), avatar: Math.floor(Math.random() * 12), code_images: alea(), actif: true, echecs: 0, cree: new Date().toISOString() })); b.eleves.push(...n); sauver(b); return attendre(n); },
      async majEleve(id, champs) { const b = base(); const e = b.eleves.find(x => x.id === id); mienne(b, e && e.classe_id); Object.assign(e, champs); sauver(b); return attendre(e); },
      async supprimerEleve(id) { const b = base(); const e = b.eleves.find(x => x.id === id); mienne(b, e && e.classe_id); b.eleves = b.eleves.filter(x => x.id !== id); b.resultats = b.resultats.filter(r => r.eleve_id !== id); sauver(b); },
      async nouveauCodeImages(id) { const b = base(); const e = b.eleves.find(x => x.id === id); mienne(b, e && e.classe_id); e.code_images = alea(); Object.keys(b.jetons).forEach(j => { if (b.jetons[j] === id) delete b.jetons[j]; }); sauver(b); return attendre(e); },
      async planification(classe) { const b = base(); mienne(b, classe); return attendre(b.planification.filter(p => p.classe_id === classe).sort((a, c) => a.ordre - c.ordre)); },
      async planifier(lignes) { const b = base(); lignes.forEach(l => { mienne(b, l.classe_id); const x = b.planification.find(p => p.classe_id === l.classe_id && p.defi_id === l.defi_id); if (x) Object.assign(x, l); else b.planification.push(Object.assign({ id: uid(), defi: null, debut: null, fin: null, ordre: 0, consigne: null }, l)); }); sauver(b); return attendre(lignes); },
      async retirerPlanif(id) { const b = base(); const p = b.planification.find(x => x.id === id); mienne(b, p && p.classe_id); b.planification = b.planification.filter(x => x.id !== id); sauver(b); },
      async resultats(classe) { const b = base(); mienne(b, classe); return attendre(b.resultats.filter(r => r.classe_id === classe)); },
      async classeParCode(c) { const b = base(); const cl = b.classes.find(x => x.code === String(c).trim().toUpperCase() && !x.archivee); if (!cl) return null; return attendre({ nom: cl.nom, niveau: cl.niveau, eleves: b.eleves.filter(e => e.classe_id === cl.id && e.actif).map(e => ({ id: e.id, prenom: e.prenom, avatar: e.avatar })).sort((a, c2) => a.prenom.localeCompare(c2.prenom, 'fr')) }); },
      async connexionEleve(c, id, images) {
        const b = base(); const cl = b.classes.find(x => x.code === String(c).trim().toUpperCase()); const e = cl && b.eleves.find(x => x.id === id && x.classe_id === cl.id);
        if (!e) throw erreur('INTROUVABLE'); if (e.bloque && e.bloque > Date.now()) throw erreur('BLOQUE');
        if (e.code_images !== images) { e.echecs = (e.echecs || 0) + 1; if (e.echecs >= 5) e.bloque = Date.now() + 300000; sauver(b); throw erreur('MAUVAIS_CODE'); }
        e.echecs = 0; e.bloque = 0; const j = uid(); b.jetons[j] = e.id; sauver(b); return j;
      },
      async sessionEleve(j) { const b = base(); const e = eleveJeton(b, j); const c = b.classes.find(x => x.id === e.classe_id); return attendre({ eleve: { id: e.id, prenom: e.prenom, avatar: e.avatar }, classe: { nom: c.nom, niveau: c.niveau, parametres: c.parametres } }); },
      async defisEleve(j) {
        const b = base(); const e = eleveJeton(b, j); const auj = aujourdhui();
        return attendre(b.planification.filter(p => p.classe_id === e.classe_id && (!p.debut || p.debut <= auj)).sort((a, c) => a.ordre - c.ordre).map(p => {
          const r = b.resultats.find(x => x.eleve_id === e.id && x.defi_id === p.defi_id) || {};
          return { defi_id: p.defi_id, defi: p.defi, debut: p.debut, fin: p.fin, consigne: p.consigne, reussi: !!r.reussi, etoile: !!r.etoile, essais: r.essais || 0 };
        }));
      },
      async envoyerResultat(j, r) {
        const b = base(); const e = eleveJeton(b, j);
        if (!b.planification.some(p => p.classe_id === e.classe_id && p.defi_id === r.defi)) throw erreur('DEFI_NON_PLANIFIE');
        let x = b.resultats.find(y => y.eleve_id === e.id && y.defi_id === r.defi);
        if (!x) { x = { id: uid(), eleve_id: e.id, classe_id: e.classe_id, defi_id: r.defi, reussi: false, etoile: false, essais: 0, programme: null }; b.resultats.push(x); }
        x.essais++; if (r.reussi || !x.reussi) x.programme = r.programme; if (r.reussi) x.nb_instructions = r.nb;
        x.reussi = x.reussi || !!r.reussi; x.etoile = x.etoile || !!r.etoile; x.mis_a_jour = new Date().toISOString(); sauver(b);
        return attendre({ reussi: x.reussi, etoile: x.etoile, essais: x.essais });
      },
      async deconnexionEleve(j) { const b = base(); delete b.jetons[j]; sauver(b); },
      reinitialiser() { ecrire(CLE, null); }
    };
  }

  const configure = !!(CFG.supabaseUrl && CFG.supabaseCle && window.supabase);
  let moteur = null;
  try { moteur = configure ? moteurSupabase() : moteurDemo(); } catch (e) { console.error('Serveur :', e); moteur = moteurDemo(); }

  /* ----- Session élève et file d'envoi hors ligne ----- */
  const S = JC.Serveur = Object.assign({}, moteur, {
    configure, demo: moteur.nom === 'demo',
    jeton: () => lire(CLE_JETON, null),
    codeClasse: () => lire(CLE_CODE, ''),
    async ouvrirSessionEleve(code, eleve, images) { const j = await moteur.connexionEleve(code, eleve, images); ecrire(CLE_JETON, j); ecrire(CLE_CODE, String(code).trim().toUpperCase()); return j; },
    async fermerSessionEleve() { const j = S.jeton(); ecrire(CLE_JETON, null); if (j) try { await moteur.deconnexionEleve(j); } catch (_) { } },
    async monProfil() { const j = S.jeton(); if (!j) return null; try { return await moteur.sessionEleve(j); } catch (e) { const x = erreur(e); if (x.code === 'SESSION_EXPIREE') ecrire(CLE_JETON, null); throw x; } },
    async mesDefis() { return moteur.defisEleve(S.jeton()); },
    async envoyer(r) {
      const file = lire(CLE_FILE, []); file.push(Object.assign({ jeton: S.jeton() }, r)); ecrire(CLE_FILE, file.slice(-200));
      return S.vider();
    },
    async vider() {
      let file = lire(CLE_FILE, []), dernier = null;
      while (file.length) {
        const r = file[0];
        try { dernier = await moteur.envoyerResultat(r.jeton, r); }
        catch (e) { const x = erreur(e); if (x.code === 'RESEAU') { JC.bus.emit('serveur-hors-ligne', file.length); return null; } console.warn('Résultat non envoyé :', x.message); }
        file = file.slice(1); ecrire(CLE_FILE, file);
      }
      return dernier;
    },
    enAttente: () => lire(CLE_FILE, []).length,
    erreur
  });
  addEventListener('online', () => S.vider());
})(window.JC);
