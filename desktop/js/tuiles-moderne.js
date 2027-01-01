/* Tuiles au design moderne, dans l'esprit de graphNatif.js (7 jours, 4 semaines, 12 mois) */
;(function () {
  'use strict'
  var T = window.consoTuiles, C = T.classique, M = T.moderne, el = T.el, nombre = T.nombre
  var BLEU = 'rgb(74,144,217)', VERT = 'rgb(76,175,110)', ORANGE = 'rgb(232,155,60)', ROUGE = 'rgb(220,80,70)'

  // Boutons en pilule. Le choix est mémorisé par tuile
  function choix(i, nom, options, defaut, apres) {
    var g = el('div', 'cm-choix'), valeur = i.lire(nom, defaut)
    if (!options.some(function (o) { return o[0] === valeur })) valeur = defaut
    var marquer = function () { g.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === valeur) }) }
    options.forEach(function (o) {
      var b = el('button', '', o[1])
      b.type = 'button'; b.dataset.v = o[0]
      b.addEventListener('click', function () { valeur = o[0]; i.ecrire(nom, valeur); marquer(); apres(valeur) })
      g.append(b)
    })
    marquer()
    g.valeur = function () { return valeur }
    return g
  }
  function indicateur(icone, nom, valeur, couleur) {
    var d = el('div', 'cm-kpi'), ic = el('i', 'fas ' + icone), t = el('div')
    if (couleur) ic.style.color = couleur
    t.append(el('div', 'cm-nom', nom), el('div', 'cm-valeur', valeur))
    d.append(ic, t)
    return d
  }
  // En-tête (commandes), indicateurs, corps
  function structure(i) {
    var barre = el('div', 'cm-barre'), kpi = el('div', 'cm-kpis'), corps = el('div', 'cm-corps')
    i.racine.classList.add('cm')
    i.racine.replaceChildren(barre, kpi, corps)
    return { barre: barre, kpi: kpi, corps: corps }
  }
  function base(i, extra) {
    var texte = getComputedStyle(i.racine).color
    var o = {
      chart: { backgroundColor: 'transparent', spacing: [8, 4, 4, 4], style: { fontFamily: 'inherit' }, animation: false },
      title: { text: null }, credits: { enabled: false }, exporting: { enabled: false },
      legend: { itemStyle: { color: texte, fontSize: '11px', fontWeight: '400' }, itemHoverStyle: { color: texte } },
      tooltip: { shared: true, borderRadius: 8 }, plotOptions: { series: { animation: false } }
    }
    Object.keys(extra).forEach(function (k) { o[k] = Object.assign({}, o[k], extra[k]); if (Array.isArray(extra[k])) o[k] = extra[k] })
    return o
  }
  function axe(i, suffixe, plus) {
    var texte = getComputedStyle(i.racine).color
    return Object.assign({ title: { text: null }, gridLineColor: 'rgba(128,128,128,.18)', labels: { format: '{value}' + suffixe, style: { color: texte, fontSize: '11px' } } }, plus || {})
  }
  function axeX(i, categories) {
    return { categories: categories, lineColor: 'rgba(128,128,128,.4)', tickLength: 0, labels: { style: { color: getComputedStyle(i.racine).color, fontSize: '11px' } } }
  }
  var PERIODES = [['day', '{{Aujourd’hui}}'], ['yesterday', '{{Hier}}'], ['week', '{{Semaine}}'], ['month', '{{Mois}}'], ['year', '{{Année}}']]

  /* ---------- Prix / consommation : une barre HP/HC par période ---------- */
  function lignes(v, tab, conf, mode) {
    var liste = el('div', 'cm-liste')
    PERIODES.forEach(function (p) {
      var c = tab[p[0] + '_conso'], l = el('div', 'cm-ligne'), barre = el('div', 'cm-jauge'), detail = '{{Indisponible}}', total = '–'
      if (c) {
        var hp = mode === 'euro' ? Number(c.total_hp_ttc) : c.hp, hc = mode === 'euro' ? Number(c.total_hc_ttc) : c.hc
        var u = mode === 'euro' ? ' ' + conf.devise : ' kWh', dec = mode === 'euro' ? 2 : 1
        total = mode === 'euro' ? nombre(c.total_ttc, 2) + u : nombre(hp + hc, 1) + u
        detail = tab.display ? tab.titletype + ' ' + nombre(hp, dec) + u + '   HC ' + nombre(hc, dec) + u : ''
        var a = el('span', 'cm-hp'), b = el('span', 'cm-hc'), s = hp + hc
        a.style.width = (s ? hp / s * 100 : 0) + '%'; b.style.width = (s && tab.display ? hc / s * 100 : 0) + '%'
        barre.append(a, b)
      }
      l.append(el('span', 'cm-periode', p[1]), barre, el('strong', '', total), el('small', '', detail))
      liste.append(l)
    })
    v.corps.replaceChildren(liste)
  }
  M.tableau = function (i) {
    return T.conso('TabConso', { id_ecq: i.id }).then(function (tab) {
      var v = structure(i), mode = choix(i, 'mode', [['euro', '€'], ['kwh', 'kWh']], 'euro', function (m) { lignes(v, tab, i.conf, m) })
      v.barre.append(el('span', 'cm-titre', '{{Coût et consommation}}'), mode)
      lignes(v, tab, i.conf, mode.valeur())
    })
  }

  /* ---------- Prévisions : avancement par rapport à la même période N-1 ---------- */
  M.previsions = function (i) {
    return C.calculPrevisions(i).then(function (p) {
      var v = structure(i), e = ' ' + i.conf.devise
      if (!p.mois) {
        v.barre.append(el('span', 'cm-titre', '{{Consommation}}'))
        v.kpi.append(el('div', 'cm-note', '{{Les prévisions s’afficheront quand l’année précédente contiendra des données.}}'))
        lignes(v, p.tab, i.conf, 'kwh')
        return
      }
      var carte = function (titre, d) {
        var c = el('section', 'cm-budget'), jauge = el('div', 'cm-jauge cm-grande'), a = el('span')
        var pct = Math.round(d.pctConso)
        a.style.width = Math.min(100, Math.max(0, pct)) + '%'
        a.style.background = pct > 100 ? ROUGE : pct > 85 ? ORANGE : VERT
        jauge.setAttribute('role', 'img'); jauge.setAttribute('aria-label', pct + ' % {{du budget consommé}}')
        jauge.append(a)
        var tete = el('div', 'cm-budget-tete'); tete.append(el('span', '', titre), el('strong', '', pct + ' %'))
        var chiffres = el('div', 'cm-kpis')
        chiffres.append(indicateur('fa-bolt', '{{Consommé}}', d.consomme), indicateur('fa-flag', '{{Budget N-1}}', d.budget), indicateur('fa-battery-half', '{{Reste}}', d.reste))
        var argent = el('div', 'cm-kpis')
        argent.append(indicateur('fa-euro-sign', '{{Coût HT}}', nombre(d.cout, 2) + e), indicateur('fa-chart-line', '{{Prévision HT}}', nombre(d.prevu, 2) + e),
          indicateur('fa-piggy-bank', d.economie >= 0 ? '{{Économie}}' : '{{Dépassement}}', nombre(Math.abs(d.economie), 2) + e, d.economie >= 0 ? VERT : ROUGE))
        c.append(tete, jauge, chiffres, argent)
        return c
      }
      var voir = function (quoi) {
        if (quoi === 'budget') { v.corps.replaceChildren(carte('{{Mois en cours}}', p.mois), carte('{{Sur un an}}', p.an)); return }
        var max = Math.max.apply(null, p.lignes.map(function (l) { return l.total })) || 1, liste = el('div', 'cm-liste')
        p.lignes.forEach(function (l) {
          var ligne = el('div', 'cm-ligne cm-simple'), jauge = el('div', 'cm-jauge'), a = el('span', 'cm-hp'), b = el('span', 'cm-hc')
          a.style.width = (p.tab.display ? l.hp : l.total) / max * 100 + '%'; b.style.width = (p.tab.display ? l.hc : 0) / max * 100 + '%'
          jauge.append(a, b)
          ligne.append(el('span', 'cm-periode', String(l.mois).replace(/<[^>]*>/g, ' ')), jauge, el('strong', '', nombre(l.total, 0) + ' ' + p.unite))
          liste.append(ligne)
        })
        v.corps.replaceChildren(liste)
      }
      var c = choix(i, 'vue', [['budget', '{{Budget}}'], ['releves', '{{Année N-1}}']], 'budget', voir)
      v.barre.append(el('span', 'cm-titre', '{{Prévisions}}'), c)
      voir(c.valeur())
    })
  }

  /* ---------- Puissance instantanée : arc dessiné en SVG ---------- */
  M.gauge = function (i) {
    return Promise.all([C.jourDonnees(i)]).then(function (l) {
      var d = l[0], v = structure(i)
      v.barre.append(el('span', 'cm-titre', '{{Puissance instantanée}}'))
      if (!(d.nb_trame > 0)) { v.corps.append(el('div', 'ct-message', '{{Aucune valeur du jour trouvée.}}')); return }
      var max = C.puissanceMax(d)
      T.html(v.corps, '<svg class="cm-arc" viewBox="0 0 200 165" role="img"><path class="cm-piste" d="M 36 146 A 82 82 0 1 1 164 146" pathLength="100"/><path class="cm-niveau" d="M 36 146 A 82 82 0 1 1 164 146" pathLength="100"/>' +
        '<text class="cm-watts" x="100" y="100"></text><text class="cm-u" x="100" y="120">{{watts}}</text><text class="cm-u cm-gauche" x="36" y="163">0</text><text class="cm-u cm-droite" x="164" y="163">' + nombre(max, 0) + '</text></svg>')
      var peindre = function (t) {
        var w = parseInt(t.papp, 10) || 0, part = Math.min(1, Math.max(0, w / max)), seuil = (max - 2000) / max
        var niveau = v.corps.querySelector('.cm-niveau')
        niveau.style.strokeDasharray = part * 100 + ' 100'
        niveau.style.stroke = part >= seuil ? ROUGE : part >= seuil * 2 / 3 ? ORANGE : part >= seuil / 3 ? 'rgb(214,190,40)' : VERT
        v.corps.querySelector('.cm-watts').textContent = nombre(w, 0)
        v.corps.querySelector('svg').setAttribute('aria-label', w + ' {{watts sur}} ' + max)
        v.kpi.replaceChildren(
          indicateur('fa-clock', '{{Tarif en cours}}', t.ptec || '–'),
          indicateur('fa-bolt', '{{Intensité}}', t.inst1 > 0 ? t.inst1 + ' A' : '–'),
          indicateur('fa-arrow-down', '{{Min du jour}}', ((d.min_current_trame || {}).papp || '–') + ' W', VERT),
          indicateur('fa-arrow-up', '{{Max du jour}}', ((d.max_current_trame || {}).papp || '–') + ' W', ORANGE))
      }
      peindre(d.current_trame[0])
      C.enDirect(i, peindre)
    })
  }

  /* ---------- Variations ---------- */
  M.variation = function (i) {
    return C.jourDonnees(i).then(function (d) {
      var v = structure(i)
      v.barre.append(el('span', 'cm-titre', '{{Dernières variations}}'))
      if (!(d.nb_trame > 0)) { v.corps.append(el('div', 'ct-message', '{{Aucune valeur du jour trouvée.}}')); return }
      var trames = d.current_trame.slice(0, 60)
      var peindre = function () {
        var liste = el('div', 'cm-liste')
        C.variations(trames, i.conf.kind).forEach(function (l) {
          var x = el('div', 'cm-ligne cm-variation'), ic = el('i', 'fas ' + (l.hausse ? 'fa-arrow-up' : 'fa-arrow-down'))
          ic.style.color = l.hausse ? ROUGE : VERT
          x.append(ic, el('span', '', l.heure), el('strong', '', l.diff), el('span', '', l.valeur), el('small', C.classePtec(l.ptec, i.conf.kind), l.ptec))
          liste.append(x)
        })
        v.corps.replaceChildren(liste)
      }
      peindre()
      C.enDirect(i, function (t) {
        if (t.timestamp === trames[0].timestamp) return
        trames.unshift(t); trames.length = Math.min(trames.length, 60); peindre()
      })
    })
  }

  /* ---------- Consommation du jour ---------- */
  // Mêmes bleus que les histogrammes modernes ; les couleurs Tempo restent celles de la tuile d'origine
  var TARIFS_JOUR = Object.assign({}, C.COULEURS, { HP: 'rgb(0,98,170)', HC: 'rgb(90,170,240)' })
  M.jour = function (i) {
    return C.jourDonnees(i).then(function (d) {
      var v = structure(i), g = null, historique = false
      var legende = el('div', 'cm-tarifs')
      v.barre.after(legende)
      var legendeTarifs = function (trames) {
        var vus = trames.map(function (t) { return String(t.ptec || '').replace(/[^A-Z]/g, '') }).filter(function (p, k, l) { return C.NOMS[p] && l.indexOf(p) === k })
        legende.replaceChildren.apply(legende, vus.sort().reverse().map(function (p) {
          var e = el('span'), pastille = el('i')
          pastille.style.background = TARIFS_JOUR[p]
          e.append(pastille, C.NOMS[p])
          return e
        }))
      }
      var dessiner = function (x) {
        if (!(x.nb_trame > 0)) { v.kpi.replaceChildren(); legende.replaceChildren(); v.corps.replaceChildren(el('div', 'ct-message', '{{Aucune valeur sur cette période.}}')); g = null; return }
        var cible = v.corps.querySelector('.ct-graphe') || el('div', 'ct-graphe')
        if (!cible.isConnected) v.corps.replaceChildren(cible)
        var o = C.optionsJour(x, i.conf, TARIFS_JOUR)
        o.navigator = { enabled: false }; o.scrollbar = { enabled: false }
        o.series[0].fillOpacity = .55 // la couleur de chaque zone indique le tarif
        o.series[0].color = TARIFS_JOUR.HP
        o.series[1].color = ORANGE; o.series[2].color = VERT
        o.series = o.series.slice(0, 3)
        o.yAxis = [axe(i, ' °C', { opposite: true, visible: i.conf.dispTemp == 1, gridLineWidth: 0 }), axe(i, ' W', { opposite: false })]
        o.tooltip = { shared: true, split: false, borderRadius: 8 }
        g = i.graphique(cible, o, true)
        legendeTarifs(x.current_trame)
        var valeurs = x.current_trame.map(function (t) { return Number(t.papp) || 0 })
        v.kpi.replaceChildren(
          indicateur('fa-arrow-down', '{{Minimum}}', ((x.min_current_trame || {}).papp || '–') + ' W', VERT),
          indicateur('fa-wave-square', '{{Moyenne}}', nombre(valeurs.reduce(function (a, b) { return a + b }, 0) / (valeurs.length || 1), 0) + ' W'),
          indicateur('fa-arrow-up', '{{Maximum}}', ((x.max_current_trame || {}).papp || '–') + ' W', ORANGE))
      }
      v.barre.append(el('span', 'cm-titre', '{{Consommation du jour}}'), C.formulaireDates(function (a, b) {
        historique = true
        C.jourDonnees(i, a, b).then(dessiner).catch(function (e) { T.erreur(i.racine, e) })
      }))
      dessiner(d)
      if (g) C.suivreJour(i, function () { return historique || !g ? { get: function () { return { xData: [Infinity] } } } : g })
    })
  }

  /* ---------- Répartition par équipement ---------- */
  M.stats = function (i) {
    return C.statsDonnees(i).then(function (vues) {
      var v = structure(i)
      if (!vues.length) { v.corps.append(el('div', 'ct-message', '{{Pas assez de données.}}')); return }
      var cible = el('div', 'ct-graphe')
      v.corps.append(cible)
      var voir = function (cle) {
        var x = vues.filter(function (a) { return a.cle === cle })[0] || vues[0]
        var o = C.optionsCamembert(x.r, i.conf), texte = getComputedStyle(i.racine).color
        o.plotOptions.pie.borderWidth = 0
        o.plotOptions.pie.dataLabels = { enabled: true, format: '{point.name} {point.percentage:.0f} %', color: texte, style: { textOutline: 'none', fontWeight: '400' } }
        o.series = [{ name: '{{Consommation}}', data: o.series[0].data, size: '82%', innerSize: '62%' }]
        o.plotOptions.series = { animation: false }
        i.graphique(cible, o)
      }
      var c = choix(i, 'vue', vues.map(function (a) { return [a.cle, a.cle === 'anneeold' ? 'N-1' : a.cle === 'jour' ? '{{Jour}}' : a.nom] }), vues[0].cle, voir)
      v.barre.append(c)
      voir(c.valeur())
    })
  }

  /* ---------- Degrés jour unifiés par an ---------- */
  M.dju = function (i) {
    return T.conso('GetDJU', { id_ecq: i.id }).then(function (d) {
      var v = structure(i), cible = el('div', 'ct-graphe')
      v.barre.append(el('span', 'cm-titre', '{{Degrés jour unifiés par an}}'))
      v.corps.append(cible)
      i.graphique(cible, base(i, {
        chart: { type: 'column' }, xAxis: axeX(i, d.categories), yAxis: axe(i, ''),
        plotOptions: { column: { borderRadius: 3, borderWidth: 0, dataLabels: { enabled: true, color: getComputedStyle(i.racine).color, style: { textOutline: 'none', fontWeight: '400' } } } },
        series: [{ name: '{{Chauffage}}', data: d.DJU, color: ORANGE }, { name: '{{Climatisation}}', data: d.DJU_clim, color: BLEU }]
      }))
    })
  }
})();
