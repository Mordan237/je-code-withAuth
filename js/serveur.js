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
    DEFI_NON_PLANIFIE: 'Ce défi n\'est pas planifié pour ta classe.',
    EMOJI_VERROUILLE: 'Ton enseignant n\'a pas permis de changer d\'emoji.',
    PROJET_INTROUVABLE: 'Ce projet n\'existe plus ou tu n\'en fais plus partie.',
    METHODE_NON_PERMISE: 'Cette façon de programmer n\'est pas permise par ton enseignant.',
    LANGAGE_NON_PERMIS: 'Ce langage (Python) n\'est pas permis par ton enseignant pour la micro:bit. Reviens aux blocs ou à JavaScript.',
    COLLABORATION_FERMEE: 'Ton enseignant n\'a pas ouvert le travail en équipe.',
    PAS_PROPRIETAIRE: 'Seul l\'élève qui a créé le projet peut inviter des camarades.',
    TROP_DE_PROJETS: 'Tu as trop de projets : supprime-en quelques-uns.',
    PROJET_TROP_GROS: 'Ce projet est trop gros pour être enregistré.',
    CHAT_FERME: 'Le clavardage est fermé pour le moment.',
    MOT_BLOQUE: 'Ce message contient un mot qui n\'est pas permis. Reformule-le gentiment.',
    TROP_VITE: 'Attends une seconde avant d\'envoyer le message suivant.',
    MESSAGE_VIDE: 'Écris quelque chose avant d\'envoyer.',
    MESSAGE_TROP_LONG: 'Ce message est trop long : 300 caractères au maximum.',
    NON_MEMBRE: 'Tu ne fais pas partie de cette équipe.',
    SIGNALEMENT_IMPOSSIBLE: 'Ce message ne peut pas être signalé.',
    MOT_TROP_COURT: 'Un mot refusé doit faire au moins deux lettres.'
  };
  const erreur = e => {
    const m = String((e && (e.message || e.error_description || e.msg)) || e || '');
    /* Du plus long au plus court : « MOT_BLOQUE » contient « BLOQUE », et le code
       le plus précis doit gagner. Sans ce tri, un mot refusé s'annonçait comme
       un compte bloqué. */
    const k = Object.keys(ERREURS).sort((a, b) => b.length - a.length).find(c => m.includes(c));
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
      deconnexionEleve: j => rpc('deconnexion_eleve', { p_jeton: j }),
      /* Version 2 : emoji et projets */
      choisirEmoji: (j, e) => rpc('choisir_emoji', { p_jeton: j, p_emoji: e }),
      camarades: j => rpc('camarades', { p_jeton: j }),
      mesProjets: j => rpc('mes_projets', { p_jeton: j }),
      projetOuvrir: (j, id) => rpc('projet_ouvrir', { p_jeton: j, p_projet: id }),
      projetVersion: (j, id) => rpc('projet_version', { p_jeton: j, p_projet: id }),
      projetCreer: (j, titre, contenu, apercu) => rpc('projet_creer', { p_jeton: j, p_titre: titre, p_contenu: contenu, p_apercu: apercu }),
      projetEnregistrer: (j, id, contenu, apercu, version, forcer) => rpc('projet_enregistrer', { p_jeton: j, p_projet: id, p_contenu: contenu, p_apercu: apercu, p_version: version, p_forcer: !!forcer }),
      projetModifier: (j, id, titre, statut) => rpc('projet_modifier', { p_jeton: j, p_projet: id, p_titre: titre || null, p_statut: statut || null }),
      projetInviter: (j, id, eleves) => rpc('projet_inviter', { p_jeton: j, p_projet: id, p_eleves: eleves }),
      projetQuitter: (j, id) => rpc('projet_quitter', { p_jeton: j, p_projet: id }),
      /* Clavardage d'équipe. Toutes les règles sont au serveur ; ces appels ne font que les porter. */
      presence: (j, id, modifie, execution) => rpc('presence', { p_jeton: j, p_projet: id, p_modifie: !!modifie, p_execution: execution || null }),
      presencePartir: (j, id) => rpc('presence_partir', { p_jeton: j, p_projet: id }),
      chatLire: (j, id, depuis) => rpc('chat_lire', { p_jeton: j, p_projet: id, p_depuis: depuis || 0 }),
      chatEnvoyer: (j, id, texte) => rpc('chat_envoyer', { p_jeton: j, p_projet: id, p_texte: texte }),
      chatSignaler: (j, msg) => rpc('chat_signaler', { p_jeton: j, p_message: msg }),
      chatEnsLire: (id, depuis) => rpc('chat_ens_lire', { p_projet: id, p_depuis: depuis || 0 }),
      chatEnsEnvoyer: (id, texte) => rpc('chat_ens_envoyer', { p_projet: id, p_texte: texte }),
      chatFermer: (id, ferme) => rpc('chat_fermer', { p_projet: id, p_ferme: !!ferme }),
      chatSignales: classe => rpc('chat_signales', { p_classe: classe }),
      chatTraiter: (msg, effacer) => rpc('chat_traiter', { p_message: msg, p_effacer: !!effacer }),
      motsClasse: classe => rpc('mots_classe', { p_classe: classe }),
      motsModifier: (classe, mot, ajouter) => rpc('mots_modifier', { p_classe: classe, p_mot: mot, p_ajouter: ajouter !== false }),
      async projetsClasse(classe) { return ok(await sb.from('projets').select('id,titre,statut,icone,apercu,version,cree,mis_a_jour,proprietaire,modifie_par,projet_membres(eleve_id)').eq('classe_id', classe).order('mis_a_jour', { ascending: false })).map(p => Object.assign(p, { membres: (p.projet_membres || []).map(m => m.eleve_id) })); },
      async supprimerProjet(id) { ok(await sb.from('projets').delete().eq('id', id)); }
    };
  }

  /* ===================== Moteur démo (ce navigateur seulement) ===================== */
  function moteurDemo() {
    const CLE = 'jecode.demoServeur';
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Math.random().toString(36).slice(2));
    const alea = () => [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 9)).join('-');
    const code = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
    const aujourdhui = () => new Date().toISOString().slice(0, 10);
    /* Même normalisation qu'au serveur : minuscules, sans accents, sans ponctuation. */
    const ACCENTS = { 'à':'a','á':'a','â':'a','ã':'a','ä':'a','å':'a','ç':'c','è':'e','é':'e','ê':'e','ë':'e','ì':'i','í':'i','î':'i','ï':'i','ñ':'n','ò':'o','ó':'o','ô':'o','õ':'o','ö':'o','ù':'u','ú':'u','û':'u','ü':'u','ý':'y','ÿ':'y','œ':'o','æ':'a' };
    const normaliser = t => String(t || '').toLowerCase().replace(/./g, c => ACCENTS[c] || c).replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
    const MOTS_BASE = ['idiot', 'idiote', 'imbecile', 'stupide', 'debile', 'nul', 'nulle', 'bete', 'laid', 'laide', 'moche',
      'gros', 'grosse', 'ferme ta gueule', 'ta gueule', 'merde', 'con', 'conne', 'salaud', 'salope', 'cretin',
      'tais toi', 'je te deteste', 'personne t aime'];
    function motRefuse(b, classe, texte) {
      const t = ' ' + normaliser(texte) + ' ';
      return MOTS_BASE.concat(((b.mots || {})[classe] || [])).find(m => t.includes(' ' + m + ' ')) || null;
    }
    function chatEtat(b, projetId) {
      const p = (b.projets || []).find(x => x.id === projetId) || {};
      const c = b.classes.find(x => x.id === p.classe_id) || {};
      const par = c.parametres || {};
      return { ouvert: !!par.collaboration && !!par.chat && !p.chat_ferme, classe_ouverte: !!par.chat, equipe_fermee: !!p.chat_ferme };
    }
    function ajouter(b, projetId, champs) {
      const p = (b.projets || []).find(x => x.id === projetId);
      b.messages = b.messages || [];
      b.seqMsg = (b.seqMsg || 0) + 1;
      b.messages.push(Object.assign({ id: b.seqMsg, projet_id: projetId, classe_id: p.classe_id, signale: false, traite: false, cree: new Date().toISOString() }, champs));
      sauver(b);
    }
    /* Sept jours, sauf un signalement que l'enseignant n'a pas encore traité. */
    function purge(b) {
      if (!b.messages || !b.messages.length) return;
      const limite = Date.now() - 7 * 24 * 3600 * 1000;
      const avant = b.messages.length;
      b.messages = b.messages.filter(m => new Date(m.cree).getTime() >= limite || (m.signale && !m.traite));
      if (b.messages.length !== avant) sauver(b);
    }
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
    const TOUS = ['blocs', 'fleches', 'trace', 'texte', 'voix', 'telecommande', 'microbit'], JEUNES = ['blocs', 'fleches', 'trace', 'voix', 'telecommande', 'microbit'];
    function langagesMicrobit(b, e) {
      const c = b.classes.find(x => x.id === e.classe_id), par = c.parametres || {}, r = par.microbitLangages || 'auto';
      if (r === 'blocs' || (r === 'auto' && (e.niveau || c.niveau) === 'debutant')) return ['blocs'];
      return par.python === false ? ['blocs', 'javascript'] : ['blocs', 'javascript', 'python'];
    }
    function modesEffectifs(b, e) {
      const c = b.classes.find(x => x.id === e.classe_id), par = c.parametres || {};
      if (Array.isArray(e.modes) && e.modes.length) return TOUS.filter(m => e.modes.includes(m));
      let base = Array.isArray(par.onglets) && par.onglets.length ? par.onglets : TOUS;
      if (par.niveauAuto && (e.niveau || c.niveau) === 'debutant') base = base.filter(m => JEUNES.includes(m));
      base = TOUS.filter(m => base.includes(m)); return base.length ? base : ['fleches'];
    }
    const membreDe = (b, e, id) => { const p = (b.projets || []).find(x => x.id === id); if (!p || !p.membres.includes(e.id)) throw erreur('PROJET_INTROUVABLE'); return p; };
    const verifier = (b, e, contenu) => {
      if (contenu && contenu.modeActif && !modesEffectifs(b, e).includes(contenu.modeActif)) throw erreur('METHODE_NON_PERMISE');
      const mb = contenu && contenu.modes && contenu.modes.microbit;
      if (mb && mb.header && mb.header.editor === 'pyprj' && !langagesMicrobit(b, e).includes('python')) throw erreur('LANGAGE_NON_PERMIS');
    };
    const prenomDe = (b, id) => (b.eleves.find(x => x.id === id) || {}).prenom || null;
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
      async supprimerEleve(id) { const b = base(); const e = b.eleves.find(x => x.id === id); mienne(b, e && e.classe_id); b.eleves = b.eleves.filter(x => x.id !== id); b.resultats = b.resultats.filter(r => r.eleve_id !== id); b.projets = (b.projets || []).filter(p => p.proprietaire !== id); (b.projets || []).forEach(p => { p.membres = p.membres.filter(m => m !== id); }); sauver(b); },
      async nouveauCodeImages(id) { const b = base(); const e = b.eleves.find(x => x.id === id); mienne(b, e && e.classe_id); e.code_images = alea(); Object.keys(b.jetons).forEach(j => { if (b.jetons[j] === id) delete b.jetons[j]; }); sauver(b); return attendre(e); },
      async planification(classe) { const b = base(); mienne(b, classe); return attendre(b.planification.filter(p => p.classe_id === classe).sort((a, c) => a.ordre - c.ordre)); },
      async planifier(lignes) { const b = base(); lignes.forEach(l => { mienne(b, l.classe_id); const x = b.planification.find(p => p.classe_id === l.classe_id && p.defi_id === l.defi_id); if (x) Object.assign(x, l); else b.planification.push(Object.assign({ id: uid(), defi: null, debut: null, fin: null, ordre: 0, consigne: null }, l)); }); sauver(b); return attendre(lignes); },
      async retirerPlanif(id) { const b = base(); const p = b.planification.find(x => x.id === id); mienne(b, p && p.classe_id); b.planification = b.planification.filter(x => x.id !== id); sauver(b); },
      async resultats(classe) { const b = base(); mienne(b, classe); return attendre(b.resultats.filter(r => r.classe_id === classe)); },
      async classeParCode(c) { const b = base(); const cl = b.classes.find(x => x.code === String(c).trim().toUpperCase() && !x.archivee); if (!cl) return null; return attendre({ nom: cl.nom, niveau: cl.niveau, eleves: b.eleves.filter(e => e.classe_id === cl.id && e.actif).map(e => ({ id: e.id, prenom: e.prenom, avatar: e.avatar, emoji: e.emoji || null })).sort((a, c2) => a.prenom.localeCompare(c2.prenom, 'fr')) }); },
      async connexionEleve(c, id, images) {
        const b = base(); const cl = b.classes.find(x => x.code === String(c).trim().toUpperCase()); const e = cl && b.eleves.find(x => x.id === id && x.classe_id === cl.id);
        if (!e) throw erreur('INTROUVABLE'); if (e.bloque && e.bloque > Date.now()) throw erreur('BLOQUE');
        if (e.code_images !== images) { e.echecs = (e.echecs || 0) + 1; if (e.echecs >= 5) e.bloque = Date.now() + 300000; sauver(b); throw erreur('MAUVAIS_CODE'); }
        e.echecs = 0; e.bloque = 0; const j = uid(); b.jetons[j] = e.id; sauver(b); return j;
      },
      async sessionEleve(j) { const b = base(); const e = eleveJeton(b, j); const c = b.classes.find(x => x.id === e.classe_id); return attendre({ eleve: { id: e.id, prenom: e.prenom, avatar: e.avatar, emoji: e.emoji || null, avatar_choisi: !!e.avatar_choisi, niveau: e.niveau || c.niveau, modes: modesEffectifs(b, e), microbit: langagesMicrobit(b, e) }, classe: { nom: c.nom, niveau: c.niveau, parametres: c.parametres } }); },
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
      async choisirEmoji(j, emo) { const b = base(); const e = eleveJeton(b, j); const c = b.classes.find(x => x.id === e.classe_id); if (e.avatar_choisi && (c.parametres || {}).emojiModifiable === false) throw erreur('EMOJI_VERROUILLE'); e.emoji = emo; e.avatar_choisi = true; sauver(b); return attendre({ emoji: emo }); },
      async camarades(j) { const b = base(); const e = eleveJeton(b, j); const c = b.classes.find(x => x.id === e.classe_id); if (!(c.parametres || {}).collaboration) return []; return attendre(b.eleves.filter(x => x.classe_id === e.classe_id && x.actif && x.id !== e.id).map(x => ({ id: x.id, prenom: x.prenom, emoji: x.emoji, avatar: x.avatar }))); },
      async mesProjets(j) { const b = base(); const e = eleveJeton(b, j); return attendre((b.projets || []).filter(p => p.membres.includes(e.id)).sort((a, c) => c.mis_a_jour.localeCompare(a.mis_a_jour)).map(p => ({ id: p.id, titre: p.titre, statut: p.statut, icone: p.icone, version: p.version, cree: p.cree, mis_a_jour: p.mis_a_jour, proprietaire: p.proprietaire === e.id, modifie_par: prenomDe(b, p.modifie_par), membres: p.membres.map(id => b.eleves.find(x => x.id === id)).filter(Boolean).map(x => ({ id: x.id, prenom: x.prenom, emoji: x.emoji, avatar: x.avatar })) }))); },
      async projetOuvrir(j, id) { const b = base(); const e = eleveJeton(b, j); const p = membreDe(b, e, id); return attendre({ id: p.id, titre: p.titre, statut: p.statut, contenu: p.contenu, version: p.version, equipe: (p.membres || []).length, modifie_par: prenomDe(b, p.modifie_par), mis_a_jour: p.mis_a_jour }); },
      async projetVersion(j, id) { const b = base(); const e = eleveJeton(b, j); const p = membreDe(b, e, id); return attendre({ version: p.version, modifie_par: prenomDe(b, p.modifie_par) }); },
      async projetCreer(j, titre, contenu, apercu) { const b = base(); const e = eleveJeton(b, j); verifier(b, e, contenu); b.projets = b.projets || []; const n = new Date().toISOString(); const p = { id: uid(), classe_id: e.classe_id, proprietaire: e.id, titre: (titre || 'Mon projet').slice(0, 80), statut: 'en_cours', contenu, apercu, icone: contenu && contenu.modeActif, version: 1, modifie_par: e.id, cree: n, mis_a_jour: n, membres: [e.id] }; b.projets.push(p); sauver(b); return attendre({ id: p.id, version: 1 }); },
      async projetEnregistrer(j, id, contenu, apercu, version, forcer) { const b = base(); const e = eleveJeton(b, j); const p = membreDe(b, e, id); verifier(b, e, contenu); if (p.version !== version && !forcer) return attendre({ conflit: true, version: p.version, modifie_par: prenomDe(b, p.modifie_par) }); Object.assign(p, { contenu, apercu, icone: contenu && contenu.modeActif, version: p.version + 1, modifie_par: e.id, mis_a_jour: new Date().toISOString() }); sauver(b); return attendre({ version: p.version }); },
      async projetModifier(j, id, titre, statut) { const b = base(); const e = eleveJeton(b, j); const p = membreDe(b, e, id); if (titre) p.titre = titre.slice(0, 80); if (statut === 'en_cours' || statut === 'termine') p.statut = statut; p.mis_a_jour = new Date().toISOString(); sauver(b); return { ok: true }; },
      async projetInviter(j, id, eleves) { const b = base(); const e = eleveJeton(b, j); const p = membreDe(b, e, id); const c = b.classes.find(x => x.id === e.classe_id); if (!(c.parametres || {}).collaboration) throw erreur('COLLABORATION_FERMEE'); if (p.proprietaire !== e.id) throw erreur('PAS_PROPRIETAIRE'); let n = 0; eleves.forEach(x => { const y = b.eleves.find(z => z.id === x && z.classe_id === e.classe_id && z.actif); if (y && !p.membres.includes(y.id)) { p.membres.push(y.id); n++; } }); sauver(b); return { ajoutes: n }; },
      async projetQuitter(j, id) { const b = base(); const e = eleveJeton(b, j); const p = membreDe(b, e, id); if (p.proprietaire === e.id) b.projets = b.projets.filter(x => x.id !== id); else p.membres = p.membres.filter(x => x !== e.id); sauver(b); return { ok: true }; },
      /* --- Clavardage : le moteur de démonstration applique EXACTEMENT les mêmes
         règles que le serveur, sinon essayer sans compte ne prouverait rien. --- */
      async presence(j, id, modifie, execution) {
        const b = base(); const e = eleveJeton(b, j); membreDe(b, e, id);
        b.presences = (b.presences || []).filter(x => Date.now() - x.vu < 20000);
        const moi = b.presences.find(x => x.projet === id && x.eleve === e.id);
        if (moi) { moi.modifie = !!modifie; moi.vu = Date.now(); if (execution) moi.execution = execution; }
        else b.presences.push({ projet: id, eleve: e.id, prenom: e.prenom, modifie: !!modifie, execution: execution || null, vu: Date.now() });
        sauver(b);
        const p = (b.projets || []).find(x => x.id === id) || {};
        const autres = b.presences.filter(x => x.projet === id && x.eleve !== e.id);
        const ex = autres.map(x => x.execution).filter(x => x && Date.now() - new Date(x.at).getTime() < 10000)
          .sort((a, c) => new Date(c.at) - new Date(a.at))[0] || null;
        return attendre({ version: p.version, modifie_par: prenomDe(b, p.modifie_par),
          autres: autres.map(x => ({ prenom: x.prenom, modifie: x.modifie })), execution: ex });
      },
      async presencePartir(j, id) {
        const b = base(); const e = eleveJeton(b, j);
        b.presences = (b.presences || []).filter(x => !(x.projet === id && x.eleve === e.id)); sauver(b);
        return { ok: true };
      },
      async chatLire(j, id, depuis) { const b = base(); const e = eleveJeton(b, j); membreDe(b, e, id); purge(b);
        return attendre({ etat: chatEtat(b, id), messages: (b.messages || []).filter(m => m.projet_id === id && m.id > (depuis || 0))
          .map(m => ({ id: m.id, prenom: m.prenom, texte: m.texte, moi: m.eleve_id === e.id, enseignant: !!m.enseignant, signale: m.signale, cree: m.cree })) }); },
      async chatEnvoyer(j, id, texte) { const b = base(); const e = eleveJeton(b, j); membreDe(b, e, id);
        if (!chatEtat(b, id).ouvert) throw erreur('CHAT_FERME');
        const t = String(texte || '').trim();
        if (!t) throw erreur('MESSAGE_VIDE');
        if (t.length > 300) throw erreur('MESSAGE_TROP_LONG');
        const d = (b.messages || []).filter(m => m.projet_id === id && m.eleve_id === e.id).pop();
        if (d && Date.now() - new Date(d.cree).getTime() < 1500) throw erreur('TROP_VITE');
        if (motRefuse(b, e.classe_id, t)) throw erreur('MOT_BLOQUE');
        ajouter(b, id, { eleve_id: e.id, prenom: e.prenom, texte: t }); return attendre({ ok: true }); },
      async chatSignaler(j, msg) { const b = base(); const e = eleveJeton(b, j);
        const m = (b.messages || []).find(x => x.id === msg);
        if (!m || m.eleve_id === e.id) throw erreur('SIGNALEMENT_IMPOSSIBLE');
        const p = (b.projets || []).find(x => x.id === m.projet_id);
        if (!p || !p.membres.includes(e.id)) throw erreur('SIGNALEMENT_IMPOSSIBLE');
        m.signale = true; m.signale_par = e.id; m.traite = false; sauver(b); return { ok: true }; },
      async chatEnsLire(id, depuis) { const b = base(); const p = (b.projets || []).find(x => x.id === id); mienne(b, p && p.classe_id); purge(b);
        return attendre({ etat: chatEtat(b, id), messages: (b.messages || []).filter(m => m.projet_id === id && m.id > (depuis || 0))
          .map(m => ({ id: m.id, prenom: m.prenom, texte: m.texte, enseignant: !!m.enseignant, signale: m.signale, traite: m.traite, cree: m.cree })) }); },
      async chatEnsEnvoyer(id, texte) { const b = base(); const p = (b.projets || []).find(x => x.id === id); mienne(b, p && p.classe_id);
        const t = String(texte || '').trim();
        if (!t) throw erreur('MESSAGE_VIDE');
        if (t.length > 300) throw erreur('MESSAGE_TROP_LONG');
        ajouter(b, id, { enseignant: true, prenom: 'Enseignant', texte: t }); return attendre({ ok: true }); },
      async chatFermer(id, ferme) { const b = base(); const p = (b.projets || []).find(x => x.id === id); mienne(b, p && p.classe_id);
        p.chat_ferme = !!ferme; sauver(b); return attendre(chatEtat(b, id)); },
      async chatSignales(classe) { const b = base(); mienne(b, classe);
        return attendre((b.messages || []).filter(m => m.classe_id === classe && m.signale && !m.traite).map(m => ({
          id: m.id, projet: m.projet_id, titre: ((b.projets || []).find(x => x.id === m.projet_id) || {}).titre,
          prenom: m.prenom, texte: m.texte, cree: m.cree, par: prenomDe(b, m.signale_par) }))); },
      async chatTraiter(msg, effacer) { const b = base(); const m = (b.messages || []).find(x => x.id === msg); mienne(b, m && m.classe_id);
        if (effacer) b.messages = b.messages.filter(x => x.id !== msg); else m.traite = true; sauver(b); return { ok: true }; },
      async motsClasse(classe) { const b = base(); mienne(b, classe); return attendre(((b.mots || {})[classe] || []).slice().sort()); },
      async motsModifier(classe, mot, ajouterMot) { const b = base(); mienne(b, classe);
        const m = normaliser(mot); if (m.length < 2) throw erreur('MOT_TROP_COURT');
        b.mots = b.mots || {}; const l = b.mots[classe] = b.mots[classe] || [];
        if (ajouterMot !== false) { if (!l.includes(m)) l.push(m); } else b.mots[classe] = l.filter(x => x !== m);
        sauver(b); return attendre((b.mots[classe] || []).slice().sort()); },
      async projetsClasse(classe) { const b = base(); mienne(b, classe); return attendre((b.projets || []).filter(p => p.classe_id === classe).sort((a, c) => c.mis_a_jour.localeCompare(a.mis_a_jour)).map(p => Object.assign({}, p, { contenu: undefined }))); },
      async supprimerProjet(id) { const b = base(); const p = (b.projets || []).find(x => x.id === id); mienne(b, p && p.classe_id); b.projets = b.projets.filter(x => x.id !== id); sauver(b); },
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
