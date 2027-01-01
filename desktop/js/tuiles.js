/* Socle des tuiles sans iframe : chargement des rendus, requêtes partagées, cycle de vie.
   Chargé une seule fois par page, quel que soit le nombre de tuiles. */
;(function () {
  'use strict'
  if (window.consoTuiles) return
  var T = window.consoTuiles = { classique: {}, moderne: {} }
  var cache = {}, instances = [], pret = false, chargement = false, graphes = null
  var DUREE_CACHE = 30000

  T.el = function (tag, classe, texte) {
    var e = document.createElement(tag)
    if (classe) e.className = classe
    if (texte !== undefined && texte !== null) e.textContent = texte
    return e
  }
  T.html = function (parent, html) { parent.innerHTML = html; return parent }
  T.echappe = function (s) { var d = document.createElement('div'); d.textContent = s === null || s === undefined ? '' : s; return d.innerHTML }
  T.nombre = function (n, dec) { return (Number(n) || 0).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) }
  T.vider = function () { cache = {} }

  // Une même requête demandée par plusieurs tuiles n'est envoyée qu'une fois
  T.post = function (url, data) {
    var corps = new URLSearchParams(data).toString(), cle = url + '|' + corps, c = cache[cle]
    if (c && Date.now() - c.t < DUREE_CACHE) return c.p
    var p = fetch(url, {
      method: 'POST', credentials: 'same-origin', body: corps,
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }
    }).then(function (r) { return r.json() }).then(function (d) {
      if (d.state !== 'ok') throw new Error(typeof d.result === 'string' ? d.result : '{{Erreur du plugin conso}}')
      return d.result
    })
    cache[cle] = { t: Date.now(), p: p }
    p.catch(function () { delete cache[cle] })
    return p
  }
  var CONSO = 'plugins/conso/core/ajax/conso.ajax.php', GRAPHE = 'plugins/conso/core/ajax/graph.ajax.php'
  T.conso = function (action, data) { return T.post(CONSO, Object.assign({ action: action }, data || {})) }
  T.dates = function () { return T.conso('GetDateCurrent') }
  T.graphe = function (id, type, debut, fin, extra) {
    return T.post(GRAPHE, Object.assign({
      id_ecq: id, debut: debut, fin: fin, old: true, libelle: '', graph_mode: 0, graph_type: type,
      type_graphHP: 'column', type_graphHC: 'column', type_graphHP_OLD: 'spline', type_graphHC_OLD: 'spline'
    }, extra || {}))
  }
  // periode : jours, semaines, mois ou annees (mêmes bornes que le dashboard conso)
  T.periode = function (id, periode) {
    return T.dates().then(function (d) {
      if (periode === 'jours') return T.graphe(id, 'jours', d.day.debut, d.day.fin)
      if (periode === 'semaines') return T.graphe(id, 'semaines', d.week.debut, d.week.fin)
      if (periode === 'mois') return T.graphe(id, 'mois', d.year.debut_graph, d.month.fin)
      return T.graphe(id, 'year', '2000-01-01', d.month.fin)
    })
  }

  // bib_graph.js du plugin conso, évalué dans sa propre portée : aucune variable globale ajoutée au dashboard
  T.bibGraph = function (conf) {
    if (!graphes) graphes = fetch(conf.bib, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('{{bib_graph.js introuvable}}')
      return r.text()
    }).then(function (src) {
      var fabrique = new Function('Devise', 'txtcolor', 'important', 'timezonebis', 'changeColorTheme',
        src + '\nreturn { conso: show_graph, temp: show_graph_temp, dju: show_graph_dju };')
      return fabrique(conf.devise, conf.txtcolor, conf.important, conf.timezone, function () {})
    })
    graphes.catch(function () { graphes = null })
    return graphes
  }

  /* Instance : tout ce qu'une tuile crée (graphiques, minuteries) est libéré quand Jeedom la retire */
  function creerInstance(racine) {
    var conf = JSON.parse(racine.dataset.conf)
    var i = {
      racine: racine, conf: conf, id: racine.dataset.id, type: Number(racine.dataset.type),
      graphiques: [], minuteries: [],
      vivant: function () { return racine.isConnected },
      // Crée un graphique dans un élément (et non un id), pour que plusieurs tuiles cohabitent
      graphique: function (cible, options, stock) {
        if (!racine.isConnected) return null
        if (cible._graphe) { try { cible._graphe.destroy() } catch (e) {} this.graphiques.splice(this.graphiques.indexOf(cible._graphe), 1) }
        options.chart = Object.assign({}, options.chart, { renderTo: cible })
        cible._graphe = stock ? new Highcharts.StockChart(options) : new Highcharts.Chart(options)
        this.graphiques.push(cible._graphe)
        return cible._graphe
      },
      ajuster: function () {
        this.graphiques.forEach(function (g) { if (g.renderTo && g.renderTo.offsetWidth) g.reflow() })
      },
      toutesLes: function (ms, f) {
        this.minuteries.push(setInterval(function () { if (racine.isConnected) f(); else detruire(i) }, ms))
      },
      cle: function (nom) { return 'consoTuile' + this.id + '_' + this.type + '_' + nom },
      lire: function (nom, defaut) { try { var v = localStorage.getItem(this.cle(nom)); return v === null ? defaut : v } catch (e) { return defaut } },
      ecrire: function (nom, v) { try { localStorage.setItem(this.cle(nom), v) } catch (e) {} }
    }
    if (typeof ResizeObserver !== 'undefined') {
      i.taille = new ResizeObserver(function () { if (racine.isConnected) i.ajuster(); else detruire(i) })
      i.taille.observe(racine)
    }
    instances.push(i)
    return i
  }
  function detruire(i) {
    var k = instances.indexOf(i)
    if (k < 0) return
    instances.splice(k, 1)
    i.minuteries.forEach(clearInterval)
    if (i.taille) i.taille.disconnect()
    i.graphiques.forEach(function (g) { try { g.destroy() } catch (e) {} })
  }
  T.erreur = function (racine, e) {
    console.error('Suivi Conso Widget :', e)
    racine.replaceChildren(T.el('div', 'ct-message', '{{Impossible d’afficher la tuile}} : ' + (e && e.message || e) + '. {{Cliquez sur rafraîchir pour réessayer.}}'))
  }

  function monterUne(racine) {
    var natif = racine.closest('.conso-natif')
    // Tuile cachée derrière le graphique natif : elle ne sert qu'en secours
    if (natif && !natif.dataset.repli) return
    if (racine.dataset.monte) return
    racine.dataset.monte = '1'
    instances.slice().forEach(function (i) { if (!i.vivant()) detruire(i) })
    var i = creerInstance(racine)
    // Le design moderne est réservé au dashboard : sur mobile, la commande Rafraichir ne doit pas l'y faire apparaître
    var style = racine.dataset.style, nom = racine.dataset.rendu
    if (style === 'moderne' && racine.closest('[data-version^="mobile"], [data-version="mview"]')) {
      style = 'classique'
    }
    var rendu = T[style][nom]
    try {
      if (typeof Highcharts === 'undefined') throw new Error('{{Highcharts n’est pas chargé}}')
      var p = rendu(i)
      if (p && p.catch) p.catch(function (e) { if (i.vivant()) T.erreur(racine, e) })
    } catch (e) { T.erreur(racine, e) }
  }
  function ajouterScript(src) {
    return new Promise(function (ok, ko) {
      var s = document.createElement('script')
      s.src = src; s.async = false; s.onload = ok
      s.onerror = function () { s.remove(); ko(new Error('{{script introuvable}}')) }
      document.head.append(s)
    })
  }
  // Différé : quand Jeedom recharge une tuile, il exécute ses scripts avant de placer le contenu
  T.monter = function () {
    setTimeout(function () {
      var racines = document.querySelectorAll('.conso-tuile:not([data-monte])')
      if (!racines.length) return
      if (pret) { racines.forEach(monterUne); return }
      if (chargement) return
      chargement = true
      var conf = JSON.parse(racines[0].dataset.conf)
      var css = document.createElement('link')
      css.rel = 'stylesheet'; css.href = conf.css
      document.head.append(css)
      Promise.all([ajouterScript(conf.classique), ajouterScript(conf.moderne)]).then(function () {
        pret = true
        T.monter()
      }).catch(function (e) {
        chargement = false
        racines.forEach(function (r) { T.erreur(r, e) })
      })
    }, 0)
  }
  // Le bouton rafraîchir doit obtenir des données neuves
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.eqLogic-widget .refresh')) T.vider()
  }, true)
  T.monter()
})();
