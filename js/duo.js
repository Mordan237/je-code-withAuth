/* Je Code — travail en duo (programmation en binôme).
   Le pilote tient la souris ou le clavier ; le navigateur lit la consigne,
   vérifie et propose. Une minuterie fait alterner les rôles.
   Les prénoms restent dans cet onglet seulement (sessionStorage). */
(function (JC) {
  'use strict';
  const $ = JC.$;
  let etat = null, minuterie = null, dlg, pastille;

  function construire() {
    dlg = document.createElement('dialog'); dlg.id = 'dlgDuo'; dlg.className = 'dlg';
    dlg.innerHTML = `<form method="dialog">
      <h2>Travail en duo</h2>
      <div class="duo-roles">
        <div><b>Pilote</b><p class="petit">Tient la souris ou le clavier. Place les instructions.</p></div>
        <div><b>Navigateur</b><p class="petit">Lit la consigne, vérifie chaque instruction, propose des idées.</p></div>
      </div>
      <label class="champ">Premier pilote <input id="duoA" maxlength="20" autocomplete="off" placeholder="Élève A"></label>
      <label class="champ">Premier navigateur <input id="duoB" maxlength="20" autocomplete="off" placeholder="Élève B"></label>
      <fieldset class="duo-duree"><legend>On change de rôle toutes les…</legend>
        <label class="coche"><input type="radio" name="duoMin" value="2"> 2 minutes</label>
        <label class="coche"><input type="radio" name="duoMin" value="3" checked> 3 minutes</label>
        <label class="coche"><input type="radio" name="duoMin" value="5"> 5 minutes</label>
      </fieldset>
      <p class="petit">Les prénoms ne sont gardés que dans cette fenêtre, le temps de l'activité.</p>
      <div class="dlg-pied"><button value="annuler">Annuler</button><button type="button" id="duoGo" class="go">Commencer</button></div>
    </form>`;
    document.body.appendChild(dlg);
    dlg.querySelector('#duoGo').onclick = () => {
      const a = dlg.querySelector('#duoA').value.trim() || 'Élève A', b = dlg.querySelector('#duoB').value.trim() || 'Élève B';
      const min = +dlg.querySelector('[name=duoMin]:checked').value;
      demarrer({ pilote: a, navigateur: b, min, fin: Date.now() + min * 60000, pause: null, tours: 0 });
      dlg.close();
    };
    pastille = document.createElement('div'); pastille.className = 'duo-pastille'; pastille.hidden = true;
    pastille.setAttribute('role', 'status');
    pastille.innerHTML = '<div class="duo-txt"><span class="duo-p"></span><span class="duo-n"></span></div><span class="duo-temps" aria-label="Temps restant"></span>' +
      '<button type="button" data-d="pause" class="ico-p" aria-label="Pause">❚❚</button><button type="button" data-d="changer" class="ico-p" aria-label="Changer de rôle maintenant">⇄</button><button type="button" data-d="fin" class="ico-p" aria-label="Terminer le duo">✕</button>';
    document.body.appendChild(pastille);
    pastille.addEventListener('click', e => {
      const b = e.target.closest('[data-d]'); if (!b || !etat) return;
      if (b.dataset.d === 'pause') { if (etat.pause) { etat.fin += Date.now() - etat.pause; etat.pause = null; } else etat.pause = Date.now(); b.textContent = etat.pause ? '▶' : '❚❚'; b.setAttribute('aria-label', etat.pause ? 'Reprendre' : 'Pause'); sauver(); maj(); }
      if (b.dataset.d === 'changer') changer();
      if (b.dataset.d === 'fin') arreter();
    });
  }
  const sauver = () => { try { sessionStorage.setItem('jecode.duo', JSON.stringify(etat)); } catch (_) { } };
  function demarrer(e) { etat = e; sauver(); pastille.hidden = false; clearInterval(minuterie); minuterie = setInterval(maj, 500); maj(); annoncer(false); }
  function arreter() { etat = null; clearInterval(minuterie); pastille.hidden = true; try { sessionStorage.removeItem('jecode.duo'); } catch (_) { } }
  function annoncer(change) {
    const t = (change ? 'On change de rôle ! ' : '') + etat.pilote + ', tu es pilote. ' + etat.navigateur + ', tu es navigateur.';
    JC.app.toast(t);
    const l = JC.reglages.get('lecture'); JC.reglages.set('lecture', true); JC.lire(t); JC.reglages.set('lecture', l);
  }
  function carillon() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
        const t = ctx.currentTime + i * .18; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.start(t); o.stop(t + .4); });
    } catch (_) { }
  }
  function changer() {
    [etat.pilote, etat.navigateur] = [etat.navigateur, etat.pilote];
    etat.fin = Date.now() + etat.min * 60000; etat.pause = null; etat.tours++; sauver();
    const b = pastille.querySelector('[data-d=pause]'); b.textContent = '❚❚';
    pastille.classList.remove('flash'); void pastille.offsetWidth; pastille.classList.add('flash');
    carillon(); annoncer(true); maj();
  }
  function maj() {
    if (!etat) return;
    const reste = Math.max(0, etat.fin - (etat.pause || Date.now()));
    if (!etat.pause && reste <= 0) return changer();
    const s = Math.ceil(reste / 1000);
    pastille.querySelector('.duo-p').innerHTML = 'Pilote : <b>' + JC.esc(etat.pilote) + '</b>';
    pastille.querySelector('.duo-n').innerHTML = 'Navigateur : <b>' + JC.esc(etat.navigateur) + '</b>';
    pastille.querySelector('.duo-temps').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    pastille.classList.toggle('bientot', s <= 15 && !etat.pause);
  }
  JC.Duo = {
    ouvrir() { if (!dlg) construire(); if (etat) { dlg.querySelector('#duoA').value = etat.pilote; dlg.querySelector('#duoB').value = etat.navigateur; } dlg.showModal(); },
    init() {
      construire();
      try { const e = JSON.parse(sessionStorage.getItem('jecode.duo')); if (e && e.pilote) demarrer(e); } catch (_) { }
    }
  };
})(window.JC);
