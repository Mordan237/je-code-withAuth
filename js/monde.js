/* Je Code — simulateur.
   Le monde est une grille de cases. Le robot virtuel se déplace de façon
   continue (on peut tourner de 45°), mais les murs, objets et destinations
   sont posés sur les cases. Une case réelle mesure JC.reglages caseCm (20 cm par défaut). */
(function (JC) {
  'use strict';

  /* ---------- Environnements fournis ----------
     . vide   # mur   S départ (vers le haut)   A arrivée   * objet à récupérer
     1 2 3 destinations dans l'ordre   r b v j sol rouge, bleu, vert, jaune */
  const CARTES = {
    simple: { nom: 'Parcours simple', but: 'arrivee', consigne: 'Amène le robot jusqu\'au drapeau.', carte: [
      '..........', '......A...', '..........', '..........', '..........', '..........', '.S........'] },
    labyrinthe: { nom: 'Labyrinthe', but: 'arrivee', consigne: 'Trouve le chemin du labyrinthe jusqu\'au drapeau.', carte: [
      '...#.....A', '.#.#.###..', '.#...#...#', '.####.#.#.', '......#.#.', '#.###.#...', 'S...#...#.'] },
    obstacles: { nom: 'Parcours avec obstacles', but: 'arrivee', consigne: 'Évite les obstacles et rejoins le drapeau.', carte: [
      '........A.', '..#....#..', '.....#....', '.#.......#', '....#..#..', '..#.......', 'S......#..'] },
    collecte: { nom: 'Collecte d\'objets', but: 'collecte', consigne: 'Ramasse toutes les étoiles, puis va au drapeau.', carte: [
      '*........*', '...#..#...', '....*.....', '.#......#.', '......*...', '..*..#....', 'S........A'] },
    destinations: { nom: 'Plusieurs destinations', but: 'ordre', consigne: 'Visite les destinations 1, 2 et 3 dans l\'ordre.', carte: [
      '1.......2.', '..........', '...#..#...', '..........', '....3.....', '..........', 'S.........'] },
    trajet: { nom: 'Suivi de trajectoire', but: 'trajet', consigne: 'Suis le chemin bleu jusqu\'au drapeau sans en sortir.', carte: [
      '......bbbA', '......b...', '..bbbbb...', '..b.......', '..b.......', 'bbb.......', 'S.........'] },
    libre: { nom: 'Terrain libre', but: 'libre', consigne: 'Terrain libre : invente ton propre parcours.', carte: [
      '............', '............', '............', '............', '............', '............', '............', '.....S......'] }
  };
  const SOLS = { r: 'rouge', b: 'bleu', v: 'vert', j: 'jaune' };

  JC.mondeDepuisCarte = id => JC.mondeDepuisTexte(CARTES[id] || CARTES.simple, CARTES[id] ? id : 'simple');
  /* Crée un monde à partir d'une carte en texte : { nom, but, consigne, carte: [lignes], dir } */
  JC.mondeDepuisTexte = function (c, id) {
    const m = { id: id || 'perso', nom: c.nom, but: c.but, consigne: c.consigne, l: c.carte[0].length, h: c.carte.length,
      depart: { x: 0, y: 0, dir: 0 }, murs: [], etoiles: [], arrivees: [], sol: {} };
    const num = [];
    c.carte.forEach((ligne, y) => [...ligne].forEach((ch, x) => {
      const k = x + ',' + y;
      if (ch === '#') m.murs.push(k);
      else if (ch === 'S') m.depart = { x, y, dir: c.dir || 0 };
      else if (ch === 'A') m.arrivees.push(k);
      else if (ch === '*') m.etoiles.push(k);
      else if (/[1-9]/.test(ch)) num.push([+ch, k]);
      else if (SOLS[ch]) m.sol[k] = SOLS[ch];
    }));
    num.sort((a, b) => a[0] - b[0]).forEach(([, k]) => m.arrivees.push(k));
    return m;
  };
  JC.ENVIRONNEMENTS = Object.keys(CARTES).map(id => ({ id, nom: CARTES[id].nom }));

  /* ---------- État du simulateur ---------- */
  const rad = d => d * Math.PI / 180;
  const Sim = JC.Sim = {
    monde: null, pose: { x: .5, y: .5, h: 0 }, trace: [], prises: new Set(), etape: 0, horsChemin: new Set(),
    lumieres: { cou: null, oreilles: null, tete: null }, tete: 0, bulle: '', bulleFin: 0, choc: 0,
    tache: null, conduite: { v: 0, w: 0 }, boutons: [false, false, false, false], facteur: 1, apparence: 'dash', fantome: null,

    charger(monde) { this.monde = JC.copie(monde); this.murs = new Set(this.monde.murs); this.reinit(); JC.bus.emit('monde', this.monde); },
    reinit() {
      const d = this.monde.depart;
      this.pose = { x: d.x + .5, y: d.y + .5, h: d.dir || 0 };
      this.trace = [[this.pose.x, this.pose.y]]; this.prises = new Set(); this.dernierChoc = null;
      this.oeil = 8191; this.queue = true; this.lumArriere = 0; this.souleve = false; this.bruit = false; this.etape = 0; this.horsChemin = new Set();
      this.lumieres = { cou: null, oreilles: null, tete: null }; this.tete = 0; this.bulle = ''; this.choc = 0;
      this.annulerTache(); this.conduite = { v: 0, w: 0 };
      JC.bus.emit('sim-etat');
    },
    bloque(cx, cy) {
      const m = this.monde; if (cx < 0 || cy < 0 || cx >= m.l || cy >= m.h) return true;
      return this.murs.has(Math.floor(cx) + ',' + Math.floor(cy));
    },
    avant(dist, sens = 1) { const h = rad(this.pose.h); return [this.pose.x + Math.sin(h) * dist * sens, this.pose.y - Math.cos(h) * dist * sens]; },
    caseIci() { return Math.floor(this.pose.x) + ',' + Math.floor(this.pose.y); },

    /* Déplace d'une petite distance (en cases). Retourne false en cas de choc. */
    pas(d) {
      const sens = d >= 0 ? 1 : -1, h = rad(this.pose.h);
      const nx = this.pose.x + Math.sin(h) * d, ny = this.pose.y - Math.cos(h) * d;
      const fx = nx + Math.sin(h) * .3 * sens, fy = ny - Math.cos(h) * .3 * sens;
      if (this.bloque(fx, fy)) { this.choc = performance.now() + 600; this.dernierChoc = performance.now(); return false; }
      this.pose.x = nx; this.pose.y = ny;
      const der = this.trace[this.trace.length - 1];
      if (Math.hypot(der[0] - nx, der[1] - ny) > .05) this.trace.push([nx, ny]);
      this.verifierCase();
      return true;
    },
    verifierCase() {
      const m = this.monde;
      m.etoiles.forEach(k => {
        if (this.prises.has(k)) return;
        const [x, y] = k.split(',').map(Number);
        if (Math.hypot(x + .5 - this.pose.x, y + .5 - this.pose.y) < .35) { this.prises.add(k); JC.bus.emit('sim-objet', k); }
      });
      if (m.but === 'ordre' && this.etape < m.arrivees.length) {
        const [x, y] = m.arrivees[this.etape].split(',').map(Number);
        if (Math.hypot(x + .5 - this.pose.x, y + .5 - this.pose.y) < .35) { this.etape++; JC.bus.emit('sim-etape', this.etape); }
      }
      if (m.but === 'trajet') {
        const k = this.caseIci(), d = m.depart;
        if (!m.sol[k] && k !== d.x + ',' + d.y && !m.arrivees.includes(k)) this.horsChemin.add(k);
      }
    },

    /* Tâches animées attendues par le moteur. */
    tacheAnimee(type, total, secondes) {
      return new Promise(res => {
        this.annulerTache();
        if (!total) { res({ ok: true }); return; }
        this.tache = { type, total, fait: 0, vitesse: total / Math.max(secondes, .05), fin: r => { this.tache = null; res(r); } };
      });
    },
    annulerTache() { if (this.tache) this.tache.fin({ ok: true, annule: true }); },
    avancer(cases, secondes) { return this.tacheAnimee('av', cases, secondes); },
    tourner(deg, secondes) { return this.tacheAnimee('tr', deg, secondes); },

    maj(dt) {
      const t = this.tache;
      if (t) {
        let d = t.vitesse * dt * this.facteur; const reste = t.total - t.fait;
        if (Math.abs(d) >= Math.abs(reste)) d = reste;
        if (t.type === 'av') { if (!this.pas(d)) { t.fin({ ok: false, choc: true }); return; } }
        else this.pose.h += d;
        t.fait += d;
        if (Math.abs(t.total - t.fait) < 1e-9) { if (t.type === 'tr') this.pose.h = Math.round(this.pose.h * 1000) / 1000; t.fin({ ok: true }); }
      }
      if (this.conduite.v && !this.pas(this.conduite.v * dt)) this.conduite.v = 0;
      if (this.conduite.w) this.pose.h += this.conduite.w * dt;
    },

    dire(texte) { this.bulle = String(texte); this.bulleFin = performance.now() + 2000; },

    /* Capteurs virtuels */
    obstacle(ou) { for (let d = .35; d <= .9; d += .1) { const [x, y] = this.avant(d, ou === 'derriere' ? -1 : 1); if (this.bloque(x, y)) return true; } return false; },
    objet() {
      const ici = this.caseIci(); const [ax, ay] = this.avant(.8);
      const devant = Math.floor(ax) + ',' + Math.floor(ay);
      return this.monde.etoiles.some(k => !this.prises.has(k) && (k === ici || k === devant));
    },
    couleurSol() { return this.monde.sol[this.caseIci()] || null; },
    /* Vrai pendant une seconde après un choc. */
    choc() { return performance.now() - (this.dernierChoc || -1e9) < 1000; },
    /* Proximité simulée (0 = rien, 255 = collé), comme les capteurs de Dash. */
    proximite(cote) { const sens = cote === 'arriere' ? -1 : 1; let k = 0; while (k < 3) { const [x, y] = this.avant(k * .5 + .55, sens); if (this.bloque(x, y)) break; k++; } return [230, 140, 60, 0][k]; },
    volume() { return this.bruit ? 200 : 10; },
    /* Nombre de cases libres devant le robot. */
    distance() { let k = 0; while (k < 30) { const [x, y] = this.avant(k + 1); if (this.bloque(x, y)) break; k++; } return k; },

    /* Bilan du parcours */
    resultat() {
      const m = this.monde, ici = this.caseIci(), surArrivee = m.arrivees.includes(ici);
      switch (m.but) {
        case 'arrivee': return surArrivee ? { ok: true, msg: 'Bravo ! Le robot est arrivé au drapeau.' } : { ok: false, msg: 'Le robot n\'est pas sur le drapeau. Essaie encore !' };
        case 'collecte': {
          const n = this.prises.size, t = m.etoiles.length;
          if (n < t) return { ok: false, msg: 'Étoiles ramassées : ' + n + ' sur ' + t + '. Il en reste !' };
          if (m.arrivees.length && !surArrivee) return { ok: false, msg: 'Toutes les étoiles sont ramassées ! Il reste à aller au drapeau.' };
          return { ok: true, msg: 'Bravo ! Toutes les étoiles sont ramassées.' };
        }
        case 'ordre': return this.etape >= m.arrivees.length ? { ok: true, msg: 'Bravo ! Toutes les destinations sont visitées dans l\'ordre.' } : { ok: false, msg: 'Destinations visitées : ' + this.etape + ' sur ' + m.arrivees.length + '.' };
        case 'trajet':
          if (!surArrivee) return { ok: false, msg: 'Le robot n\'est pas encore au bout du chemin.' };
          return this.horsChemin.size ? { ok: false, msg: 'Arrivé ! Mais le robot est sorti du chemin bleu sur ' + this.horsChemin.size + ' case(s).' } : { ok: true, msg: 'Bravo ! Le robot a suivi le chemin parfaitement.' };
      }
      return null;
    },

    /* Calcul instantané d'un trajet prévu (sans conditions), pour l'aperçu. */
    planifier(prog) {
      const p = { x: this.monde.depart.x + .5, y: this.monde.depart.y + .5, h: this.monde.depart.dir || 0 };
      const pts = [[p.x, p.y]]; let n = 0, bloqueA = null; const vars = {};
      const val = e => typeof e === 'number' ? e : (e && e.v !== undefined ? JC.nb(vars[e.v]) : e && e.op ? ({ '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => b ? a / b : 0 })[e.op](val(e.a), val(e.b)) : NaN);
      const visite = liste => {
        for (const i of liste || []) {
          if (n++ > 400 || bloqueA) return;
          if (i.op === 'avancer' && i.unite !== 's') {
            const d = val(i.n) * (i.sens < 0 ? -1 : 1); if (!Number.isFinite(d)) return;
            const pas = Math.ceil(Math.abs(d) * 10) || 1;
            for (let k = 0; k < pas; k++) {
              const h = rad(p.h), s = d / pas;
              const nx = p.x + Math.sin(h) * s, ny = p.y - Math.cos(h) * s, sg = s >= 0 ? 1 : -1;
              if (this.bloque(nx + Math.sin(h) * .3 * sg, ny - Math.cos(h) * .3 * sg)) { bloqueA = [p.x, p.y]; break; }
              p.x = nx; p.y = ny;
            }
            pts.push([p.x, p.y]);
          } else if (i.op === 'tourner') { const d = val(i.deg); if (Number.isFinite(d)) p.h += d; }
          else if (i.op === 'repeter' && i.n != null) { const r = Math.min(val(i.n), 30); for (let k = 0; k < r; k++) visite(i.corps); }
          else if (i.op === 'appel') visite(prog.procedures[i.nom]);
          else if (i.op === 'variable') vars[i.nom] = val(i.val);
          else if (i.op === 'changer') vars[i.nom] = JC.nb(vars[i.nom]) + val(i.de);
          else if (i.op === 'fin') { n = 1e9; return; }
        }
      };
      visite(prog.principal);
      return { pts, bloqueA, fin: { x: p.x, y: p.y, h: p.h } };
    }
  };

  /* ---------- Dessin ---------- */
  const vues = new Set();
  JC.Vue = class {
    constructor(canvas, options = {}) { this.cv = canvas; this.cx = canvas.getContext('2d'); this.o = options; this.surcouche = null; vues.add(this); }
    geom() {
      const m = Sim.monde, W = this.cv.clientWidth, H = this.cv.clientHeight, marge = 8;
      const c = Math.max(4, Math.min((W - marge * 2) / m.l, (H - marge * 2) / m.h));
      return { c, ox: (W - c * m.l) / 2, oy: (H - c * m.h) / 2, W, H };
    }
    versMonde(px, py) { const g = this.geom(); return [(px - g.ox) / g.c, (py - g.oy) / g.c]; }
    dessiner() {
      const cv = this.cv, cx = this.cx, W = cv.clientWidth, H = cv.clientHeight; if (!W || !H || !Sim.monde) return;
      const dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      const m = Sim.monde, g = this.geom(), c = g.c, X = x => g.ox + x * c, Y = y => g.oy + y * c;
      const th = document.documentElement.dataset.theme;
      const sombre = th === 'dark' || (!th && matchMedia('(prefers-color-scheme: dark)').matches);
      /* sol */
      cx.fillStyle = sombre ? '#16191f' : '#ffffff'; cx.fillRect(X(0), Y(0), m.l * c, m.h * c);
      Object.entries(m.sol).forEach(([k, coul]) => {
        const [x, y] = k.split(',').map(Number); const rgb = JC.COULEURS[coul] || [200, 200, 200];
        cx.fillStyle = 'rgba(' + rgb.join(',') + ',.30)'; cx.fillRect(X(x), Y(y), c, c);
      });
      cx.strokeStyle = sombre ? '#2a2f39' : '#e6e9ee'; cx.lineWidth = 1; cx.beginPath();
      for (let x = 0; x <= m.l; x++) { cx.moveTo(X(x) + .5, Y(0)); cx.lineTo(X(x) + .5, Y(m.h)); }
      for (let y = 0; y <= m.h; y++) { cx.moveTo(X(0), Y(y) + .5); cx.lineTo(X(m.l), Y(y) + .5); }
      cx.stroke();
      /* départ */
      const d = m.depart; cx.strokeStyle = '#17713f'; cx.lineWidth = 2; cx.setLineDash([4, 4]);
      cx.strokeRect(X(d.x) + 3, Y(d.y) + 3, c - 6, c - 6); cx.setLineDash([]);
      /* murs */
      m.murs.forEach(k => {
        const [x, y] = k.split(',').map(Number);
        cx.fillStyle = sombre ? '#475569' : '#334155'; cx.beginPath(); cx.roundRect(X(x) + 2, Y(y) + 2, c - 4, c - 4, Math.max(2, c * .12)); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.14)'; cx.beginPath(); cx.roundRect(X(x) + 2, Y(y) + 2, c - 4, c * .3, [Math.max(2, c * .12), Math.max(2, c * .12), 0, 0]); cx.fill();
      });
      /* arrivées */
      m.arrivees.forEach((k, i) => {
        const [x, y] = k.split(',').map(Number);
        if (m.but === 'ordre' || m.but === 'libre') {
          const fait = m.but === 'ordre' && i < Sim.etape;
          cx.fillStyle = fait ? '#16a34a' : m.but === 'libre' ? '#0f5a30' : '#c2410c'; cx.beginPath(); cx.arc(X(x + .5), Y(y + .5), c * .34, 0, 7); cx.fill();
          cx.fillStyle = '#fff'; cx.font = '700 ' + Math.round(c * .38) + 'px Lexend, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
          cx.fillText(fait ? '✓' : String(i + 1), X(x + .5), Y(y + .52));
        } else drapeau(cx, X(x), Y(y), c);
      });
      /* objets */
      m.etoiles.forEach(k => { if (!Sim.prises.has(k)) { const [x, y] = k.split(',').map(Number); etoile(cx, X(x + .5), Y(y + .5), c * .3); } });
      /* surcouche (tracé de l'élève, outils) */
      if (this.surcouche) this.surcouche(cx, X, Y, c);
      /* trajet prévu */
      if (this.o.fantome !== false && Sim.fantome && Sim.fantome.pts.length > 1) {
        cx.strokeStyle = 'rgba(23,113,63,.55)'; cx.lineWidth = Math.max(2, c * .07); cx.setLineDash([c * .18, c * .14]); cx.lineCap = 'round';
        cx.beginPath(); Sim.fantome.pts.forEach(([x, y], i) => i ? cx.lineTo(X(x), Y(y)) : cx.moveTo(X(x), Y(y))); cx.stroke(); cx.setLineDash([]);
        if (Sim.fantome.bloqueA) { const [x, y] = Sim.fantome.bloqueA; cx.strokeStyle = '#dc2626'; cx.lineWidth = 3; const r = c * .16;
          cx.beginPath(); cx.moveTo(X(x) - r, Y(y) - r); cx.lineTo(X(x) + r, Y(y) + r); cx.moveTo(X(x) + r, Y(y) - r); cx.lineTo(X(x) - r, Y(y) + r); cx.stroke(); }
      }
      /* trace réelle */
      if (Sim.trace.length > 1) {
        /* Trace du chemin parcouru : halo + ligne dorée (couleur de la lueur du logo), point de départ. */
        const chemin = () => { cx.beginPath(); Sim.trace.forEach(([x, y], i) => i ? cx.lineTo(X(x), Y(y)) : cx.moveTo(X(x), Y(y))); };
        cx.lineCap = cx.lineJoin = 'round';
        cx.strokeStyle = sombre ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.95)'; cx.lineWidth = Math.max(5, c * .16); chemin(); cx.stroke();
        cx.strokeStyle = '#d97706'; cx.lineWidth = Math.max(3, c * .09); chemin(); cx.stroke();
        const [x0, y0] = Sim.trace[0]; cx.fillStyle = '#d97706'; cx.beginPath(); cx.arc(X(x0), Y(y0), Math.max(3, c * .08), 0, 7); cx.fill();
      }
      robot(cx, X(Sim.pose.x), Y(Sim.pose.y), c, Sim);
      if (Sim.bulle && performance.now() < Sim.bulleFin) {
        cx.font = '600 15px Lexend, sans-serif'; const t = Sim.bulle.length > 42 ? Sim.bulle.slice(0, 40) + '…' : Sim.bulle;
        const w = cx.measureText(t).width + 20, bx = JC.clamp(X(Sim.pose.x) - w / 2, 4, W - w - 4), by = Math.max(4, Y(Sim.pose.y) - c * .55 - 34);
        cx.fillStyle = '#fff'; cx.strokeStyle = '#17713f'; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(bx, by, w, 30, 12); cx.fill(); cx.stroke();
        cx.fillStyle = '#0f1f3d'; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic'; cx.fillText(t, bx + 10, by + 20);
      }
    }
    detruire() { vues.delete(this); }
  };

  /* Œil de Dash et Dot : 12 lumières en cercle, allumées selon le motif. */
  function oeilDash(cx, x, y, motif) {
    const m = motif === undefined ? 8191 : motif;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; cx.fillStyle = (m >> i) & 1 ? '#f97316' : '#cbd5e1'; cx.beginPath(); cx.arc(x + Math.sin(a) * 1.9, y - Math.cos(a) * 1.9, .42, 0, 7); cx.fill(); }
  }
  function drapeau(cx, x, y, c) {
    cx.fillStyle = 'rgba(22,163,74,.16)'; cx.fillRect(x + 1, y + 1, c - 2, c - 2);
    cx.strokeStyle = '#334155'; cx.lineWidth = Math.max(2, c * .05); cx.beginPath(); cx.moveTo(x + c * .32, y + c * .85); cx.lineTo(x + c * .32, y + c * .15); cx.stroke();
    cx.fillStyle = '#16a34a'; cx.beginPath(); cx.moveTo(x + c * .34, y + c * .16); cx.lineTo(x + c * .8, y + c * .3); cx.lineTo(x + c * .34, y + c * .46); cx.fill();
  }
  function etoile(cx, x, y, r) {
    cx.fillStyle = '#facc15'; cx.strokeStyle = '#b45309'; cx.lineWidth = 1.5; cx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; cx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    cx.closePath(); cx.fill(); cx.stroke();
  }
  const rgb = (a, def) => a ? 'rgb(' + a.map(v => Math.max(v, 50)).join(',') + ')' : def;
  function robot(cx, x, y, c, S) {
    const s = c / 2.6;
    cx.save(); cx.translate(x, y); cx.rotate(rad(S.pose.h)); cx.scale(s / 10, s / 10);
    if (S.choc > performance.now()) { cx.fillStyle = 'rgba(220,38,38,.25)'; cx.beginPath(); cx.arc(0, 0, 16, 0, 7); cx.fill(); }
    cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(1, 2, 11, 11, 0, 0, 7); cx.fill();
    if (S.apparence === 'sphero') {
      const c = S.lumieres.cou || S.lumieres.tete || [0, 80, 255];
      const g = cx.createRadialGradient(-3, -4, 1, 0, 0, 10);
      g.addColorStop(0, '#ffffff'); g.addColorStop(.35, 'rgba(' + c.join(',') + ',.85)'); g.addColorStop(1, 'rgba(' + c.map(v => v * .55 | 0).join(',') + ',1)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, 9.5, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = .8; cx.beginPath(); cx.arc(0, 0, 9.5, 0, 7); cx.stroke();
      cx.fillStyle = 'rgba(56,189,248,' + (.25 + .75 * (S.lumArriere || 0) / 100) + ')'; cx.beginPath(); cx.arc(0, 7.4, 1.6 + (S.lumArriere || 0) / 60, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(15,31,61,.55)'; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(0, -3); cx.lineTo(0, -8); cx.stroke();
    } else if (S.apparence === 'dot') {
      cx.fillStyle = '#1d6fe0'; cx.beginPath(); cx.arc(0, 0, 8.5, 0, 7); cx.fill();
      cx.fillStyle = rgb(S.lumieres.oreilles, '#0b4fb3'); cx.beginPath(); cx.arc(-7.5, 0, 2, 0, 7); cx.arc(7.5, 0, 2, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(0, -2.5, 3.2, 0, 7); cx.fill();
      oeilDash(cx, 0, -2.5, S.oeil);
    } else if (S.apparence === 'bluebot') {
      /* Coque transparente, corps d'abeille, yeux bleus quand il est relié. */
      cx.fillStyle = '#1e293b'; cx.fillRect(-10, -3, 2.5, 8); cx.fillRect(7.5, -3, 2.5, 8);
      cx.fillStyle = 'rgba(214,232,247,.92)'; cx.beginPath(); cx.ellipse(0, 1, 8.4, 9.4, 0, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(37,71,214,.55)'; cx.lineWidth = .9; cx.stroke();
      cx.strokeStyle = 'rgba(30,41,59,.45)'; cx.lineWidth = 2.2;
      for (const y of [3, 6.4]) { cx.beginPath(); cx.moveTo(-7, y); cx.lineTo(7, y); cx.stroke(); }
      cx.fillStyle = '#2747d6'; cx.beginPath(); cx.arc(-3, -4.4, 2, 0, 7); cx.arc(3, -4.4, 2, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-3.6, -5, .8, 0, 7); cx.arc(2.4, -5, .8, 0, 7); cx.fill();
      cx.strokeStyle = '#1e293b'; cx.lineWidth = 1; cx.beginPath();
      cx.moveTo(-2.6, -8.6); cx.lineTo(-4.2, -12); cx.moveTo(2.6, -8.6); cx.lineTo(4.2, -12); cx.stroke();
      cx.fillStyle = '#1e293b'; cx.beginPath(); cx.arc(-4.2, -12, 1.1, 0, 7); cx.arc(4.2, -12, 1.1, 0, 7); cx.fill();
    } else if (S.apparence === 'virtuel') {
      cx.fillStyle = '#1e293b'; cx.fillRect(-11, -6, 3, 12); cx.fillRect(8, -6, 3, 12);
      cx.fillStyle = '#7c3aed'; cx.beginPath(); cx.roundRect(-9, -9, 18, 18, 5); cx.fill();
      cx.fillStyle = rgb(S.lumieres.tete || S.lumieres.cou, '#c4b5fd'); cx.beginPath(); cx.roundRect(-6, -7, 12, 6, 3); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-3, -4, 1.6, 0, 7); cx.arc(3, -4, 1.6, 0, 7); cx.fill();
      cx.fillStyle = '#facc15'; cx.beginPath(); cx.moveTo(0, -13); cx.lineTo(3, -9); cx.lineTo(-3, -9); cx.fill();
    } else {
      cx.fillStyle = '#1e293b'; cx.fillRect(-11, -4, 3, 9); cx.fillRect(8, -4, 3, 9);
      cx.fillStyle = '#1d6fe0'; cx.beginPath(); cx.arc(0, 1, 9, 0, 7); cx.fill();
      cx.rotate(rad(S.tete));
      cx.strokeStyle = rgb(S.lumieres.cou, '#0b4fb3'); cx.lineWidth = 1.8; cx.beginPath(); cx.arc(0, -2, 6.4, 0, 7); cx.stroke();
      cx.fillStyle = '#3b8cf2'; cx.beginPath(); cx.arc(0, -2, 5.6, 0, 7); cx.fill();
      cx.fillStyle = rgb(S.lumieres.oreilles, '#0b4fb3'); cx.beginPath(); cx.arc(-5.6, -2, 1.9, 0, 7); cx.arc(5.6, -2, 1.9, 0, 7); cx.fill();
      if (S.lumieres.tete) { cx.fillStyle = rgb(S.lumieres.tete); cx.globalAlpha = .4; cx.beginPath(); cx.arc(0, -2, 4.4, 0, 7); cx.fill(); cx.globalAlpha = 1; }
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(0, -5.2, 2.6, 0, 7); cx.fill();
      oeilDash(cx, 0, -5.2, S.oeil);
      cx.rotate(-rad(S.tete));
      if (S.queue) { cx.fillStyle = '#fef9c3'; cx.beginPath(); cx.arc(0, 9.6, 1.5, 0, 7); cx.fill(); }
    }
    cx.restore();
  }

  /* ---------- Boucle d'animation unique ---------- */
  let avant = performance.now();
  function boucle(t) {
    const dt = Math.min(.1, (t - avant) / 1000); avant = t;
    if (Sim.monde) { Sim.maj(dt); vues.forEach(v => { if (v.cv.offsetParent !== null) v.dessiner(); }); }
    requestAnimationFrame(boucle);
  }
  requestAnimationFrame(boucle);
})(window.JC);
