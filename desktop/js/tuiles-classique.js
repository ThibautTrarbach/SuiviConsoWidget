/* Tuiles d'origine (même aspect que le dashboard conso), affichées sans iframe.
   Chaque tuile ne demande que les données qu'elle affiche. */
;(function () {
  'use strict'
  var T = window.consoTuiles, C = T.classique
  var IMG = 'plugins/conso/desktop/css/theme/img/'
  var LIGNES = [['day', '{{Jour}}'], ['yesterday', '{{Hier}}'], ['week', '{{Semaine}}'], ['month', '{{Mois}}'], ['year', '{{Année}}']]

  function cadre(titre, info, contenu, classe) {
    return '<div class="ct-widget ' + (classe || '') + '"><div class="ct-entete"><i class="fas fa-chart-bar"></i><h3>' + titre +
      '</h3><span class="ct-info">' + T.echappe(info) + '</span></div><div class="ct-contenu">' + contenu + '</div></div>'
  }
  // Deux faces avec la pastille de bascule ; la face arrière n'est dessinée qu'à la première ouverture
  function faces(i, avant, arriere, iconeAvant, iconeArriere, ouvrirArriere) {
    T.html(i.racine, '<div class="ct-face">' + avant + '<img class="ct-bascule" src="' + IMG + iconeAvant + '" alt="{{Voir l’autre face}}"></div>' +
      '<div class="ct-face" hidden>' + arriere + '<img class="ct-bascule" src="' + IMG + iconeArriere + '" alt="{{Revenir}}"></div>')
    var f = i.racine.querySelectorAll('.ct-face'), dessinee = false
    i.racine.querySelectorAll('.ct-bascule').forEach(function (b) {
      b.addEventListener('click', function () {
        f[0].hidden = !f[0].hidden; f[1].hidden = !f[1].hidden
        if (!dessinee && !f[1].hidden && ouvrirArriere) { dessinee = true; ouvrirArriere(f[1]) }
        i.ajuster()
      })
    })
    return f
  }
  var graphe = '<div class="ct-graphe"></div>'

  /* ---------- Tableaux prix / consommation ---------- */
  function unites(type) { return type === 'water' || type === 'gaz' ? 'm3' : type === 'oil' ? 'L' : ' kWh' }
  function volumes(c, type, cle) {
    var u = unites(type), total = c.hp + c.hc, n = cle === 'month' || cle === 'year' ? 1 : 3
    if (type === 'water') return [c.hp.toFixed(3) + u + ' / ' + (c.hp * 1000).toFixed(0) + 'L', '', total.toFixed(n) + u + ' / ' + (total * 1000).toFixed(0) + 'L']
    if (type === 'oil') return [(c.hp * 1000).toFixed(0) + u, '', (total * 1000).toFixed(0) + u]
    if (type === 'gaz') {
      var t = cle === 'month' ? c.hp : total
      return [c.hp.toFixed(3) + u + ' / ' + Number(c.kwh).toFixed(2) + 'kWh', '', t.toFixed(n === 1 ? 1 : 2) + u + ' / ' + Number(c.kwh).toFixed(2) + 'kWh']
    }
    return [c.hp.toFixed(3) + u, c.hc.toFixed(3) + u, total.toFixed(3) + u]
  }
  C.volumes = volumes
  function tableau(d, conf, euros) {
    var hc = d.display ? '' : ' class="ct-masque"'
    var h = '<table class="table table-striped table-bordered ct-table"><thead><tr><th>{{Périodes}}</th><th>' + T.echappe(d.titletype) + (euros ? ' TTC' : '') +
      '</th><th' + hc + '>HC' + (euros ? ' TTC' : '') + '</th>' + (euros ? '<th>{{Total TTC}}</th>' : '<th' + hc + '>{{Total}}</th>') + '</tr></thead><tbody>'
    LIGNES.forEach(function (l) {
      var c = d[l[0] + '_conso'], v
      if (c === false || !c) v = ['{{Indispo.}}', '{{Indispo.}}', '{{Indispo.}}']
      else if (euros) v = [c.total_hp_ttc + conf.devise, c.total_hc_ttc + conf.devise, Number(c.total_ttc).toFixed(2) + conf.devise]
      else v = volumes(c, conf.kind, l[0])
      var aide = l[0] === 'year' && d.title ? ' <i class="fas fa-info-circle" title="' + T.echappe(String(d.title).replace(/<[^>]*>/g, ' ')) + '"></i>' : ''
      h += '<tr><td>' + l[1] + aide + '</td><td>' + T.echappe(v[0]) + '</td><td' + hc + '>' + T.echappe(v[1]) + '</td><td' + (euros ? '' : hc) + '>' + T.echappe(v[2]) + '</td></tr>'
    })
    return h + '</tbody></table>'
  }
  C.tableau = function (i) {
    return T.conso('TabConso', { id_ecq: i.id }).then(function (d) {
      faces(i, cadre('{{Prix}}', i.conf.synchro, tableau(d, i.conf, true)), cadre('{{Consommation}}', i.conf.synchro, tableau(d, i.conf, false)), 'elec.png', 'euro.png')
    })
  }

  /* ---------- Prévisions (tuile « Tableau consommation ») ---------- */
  function joursDuMois(mois, annee) { return new Date(annee, mois + 1, 0).getDate() }
  function pile(pct, type) {
    var d = IMG + 'charge/'
    if (unites(type) === 'm3') return d + (pct <= 10 ? 'energysgreen' : pct <= 25 ? 'energysblues' : pct <= 85 ? 'energysorange' : pct >= 100 ? 'energyswarning' : 'energysred') + '.png'
    return d + (pct <= 10 ? 'charge_100' : pct <= 25 ? 'charge_75' : pct <= 60 ? 'charge_50_green' : pct <= 85 ? 'charge_25' : pct < 95 ? 'charge_10' : pct > 100 ? 'charge_0_warning' : 'charge') + '.png'
  }
  // Calculs repris de getPrevision() du plugin conso. Retourne null sans données de l'année précédente
  C.calculPrevisions = function (i) {
    var now = new Date(), a = now.getFullYear(), m = now.getMonth()
    var fin = a + '-' + String(m + 1).padStart(2, '0') + '-' + joursDuMois(m, a)
    return Promise.all([T.periode(i.id, 'mois'), T.conso('TabConso', { id_ecq: i.id })]).then(function (l) {
      var data = l[0], tab = l[1]
      if (!data.HC_data_old || !data.HC_data_old.length) return { tab: tab }
      return T.graphe(i.id, 'mois', a + '-01-01', fin, { prevision: true }).then(function (p) {
        var type = data.type_ecq, gaz = type === 'gaz'
        var n = function (v) { return Number(v) || 0 }
        var somme = function (o, cles, k) { return cles.reduce(function (s, c) { return s + n(o[c] && o[c][k]) }, 0) }
        var SUF = ['', '2', '3']
        var cles = function (prefixe, fin) { return SUF.map(function (s) { return prefixe + fin + s }) }
        var HP = cles('HP_data', ''), HC = cles('HC_data', ''), prix = cles('HC_data', '_prix').concat(cles('HP_data', '_prix'))
        var dernier = (data.HP_data_prix || []).length - 1
        var prevu = gaz ? n(p.MonthOld.total_hp) : n(p.MonthOld.total_hc) + n(p.MonthOld.total_hp)
        var cout = gaz ? n(data.HP_data_prix[dernier]) : somme(data, prix, dernier)
        var previMois = n(p.MonthOld.total)
        var coutAn = 0, consoAn = 0, previAn = 0, previAnKwh = 0, prevuAn = 0, lignes = []
        ;(p.HP_data || []).forEach(function (v, k) {
          if (v !== null) lignes.push({
            mois: p.categories[k], total: gaz ? n(v) : somme(p, HC.concat(HP), k), hp: somme(p, HP, k), hc: somme(p, HC, k)
          })
          if (p.num_annee && p.num_annee[k] == a) {
            coutAn += gaz ? n(p.HP_data_prix[k]) : somme(p, prix, k)
            consoAn += gaz ? n(p.HP_data[k]) : somme(p, HC.concat(HP), k)
          }
        })
        ;(p.HP_data_old || []).forEach(function (v, k) {
          if (v === null) return
          previAn += n(p.HC_data_old[k]) + n(v)
          previAnKwh += n(p.HC_kwh_old && p.HC_kwh_old[k])
          prevuAn += n(p.HC_data_old_prix[k]) + n(p.HP_data_old_prix[k])
        })

        var u = unites(type) === 'm3' ? 'm3' : type === 'oil' ? 'L' : 'kWh'
        var mois = tab.month_conso ? volumes(tab.month_conso, type, 'month')[2] : '0'
        var annee = tab.year_conso ? volumes(tab.year_conso, type, 'year')[2] : '0'
        var apresBarre = function (s) { return parseInt(s.substr(s.indexOf('/') + 1), 10) || 0 }
        var conso = gaz || type === 'water' || type === 'oil' ? parseFloat(mois) || 0 : parseInt(mois, 10) || 0
        var budget, reste, budgetAn, resteAn
        if (gaz) {
          budget = previMois.toFixed(1) + u + ' / ' + n(p.MonthOld.kwh).toFixed(0) + 'kWh'
          reste = (previMois - conso).toFixed(1) + u + ' / ' + (parseInt(n(p.MonthOld.kwh), 10) - apresBarre(mois)) + 'kWh'
          budgetAn = previAn.toFixed(1) + u + ' / ' + previAnKwh.toFixed(0) + 'kWh'
          resteAn = (previAn - consoAn).toFixed(1) + u + ' / ' + (parseInt(previAnKwh.toFixed(0), 10) - apresBarre(annee)) + 'kWh'
        } else if (type === 'water') {
          budget = previMois.toFixed(1) + u + ' / ' + (previMois * 1000).toFixed(0) + 'L'
          reste = (previMois - conso).toFixed(1) + u + ' / ' + (previMois * 1000 - apresBarre(mois)).toFixed(0) + 'L'
          budgetAn = previAn.toFixed(1) + u + ' / ' + (previAn * 1000).toFixed(0) + 'L'
          resteAn = (previAn - consoAn).toFixed(1) + u + ' / ' + (previAn * 1000 - apresBarre(annee)).toFixed(0) + 'L'
        } else if (type === 'oil') {
          budget = (previMois * 1000).toFixed(0) + 'L'; reste = ((previMois - conso) * 1000).toFixed(0) + 'L'
          budgetAn = (previAn * 1000).toFixed(0) + 'L'; resteAn = ((previAn - consoAn) * 1000).toFixed(0) + 'L'
        } else {
          budget = parseInt(previMois, 10) + u; reste = parseInt(parseInt(previMois, 10) - conso, 10) + u
          budgetAn = parseInt(previAn, 10) + u; resteAn = (parseInt(previAn, 10) - parseInt(consoAn, 10)) + u
        }
        var texte = gaz || type === 'water' || type === 'oil'
        var pct = function (x, y) { return y ? 100 * x / y : 0 }
        return {
          tab: tab, unite: u, lignes: lignes,
          mois: { consomme: texte ? mois : conso + u, budget: budget, reste: reste, prevu: prevu, cout: cout, economie: prevu - cout, pctConso: pct(conso, parseInt(previMois, 10)), pctCout: pct(cout, prevu) },
          an: { consomme: texte ? annee : parseInt(consoAn, 10) + u, budget: budgetAn, reste: resteAn, prevu: prevuAn, cout: coutAn, economie: prevuAn - coutAn, pctConso: pct(consoAn, parseInt(previAn, 10)), pctCout: pct(coutAn, prevuAn) }
        }
      })
    })
  }
  C.previsions = function (i) {
    return C.calculPrevisions(i).then(function (p) {
      if (!p.mois) { T.html(i.racine, cadre('{{Consommation}}', i.conf.synchro, tableau(p.tab, i.conf, false))); return }
      var e = i.conf.devise
      var bloc = function (v, titres, ht) {
        return '<div class="ct-prevision"><img class="ct-pile" src="' + pile(parseInt(v.pctConso, 10), i.conf.kind) + '" title="' + v.pctConso.toFixed(2) + '%" alt="">' +
          '<div>{{Consommé}} : ' + T.echappe(v.consomme) + '<br>{{Budget}} : ' + T.echappe(v.budget) + '<br>{{Reste}} : ' + T.echappe(v.reste) + '</div>' +
          '<div>' + titres[0] + ' : ' + v.prevu.toFixed(2) + e + ht + '<br>' + titres[1] + ' : ' + v.cout.toFixed(2) + e + ' HT (' + parseInt(v.pctCout, 10) + '%)<br>' +
          titres[2] + ' : ' + v.economie.toFixed(2) + e + '</div></div>'
      }
      var releve = function (lignes) {
        return '<table class="table table-striped table-bordered ct-releve"><thead><tr><th>{{Mois}}</th><th>{{Relevé}}' + (p.tab.display ? ' (HP/HC)' : '') + '</th></tr></thead><tbody>' +
          lignes.map(function (l) {
            return '<tr><th>' + T.echappe(l.mois) + '</th><td>' + parseInt(l.total, 10) + (p.tab.display ? ' ( ' + parseInt(l.hp, 10) + ' / ' + parseInt(l.hc, 10) + ' )' : '') + '</td></tr>'
          }).join('') + '</tbody></table>'
      }
      T.html(i.racine,
        '<div class="ct-face">' + cadre('{{Prévisions}}', '', bloc(p.mois, ['{{Prévision du mois en cours}}', '{{Coût du mois en cours}}', '{{Économies réalisées}}'], '') +
          bloc(p.an, ['{{Prévision sur 1 an}}', '{{Coût sur 1 an}}', '{{Économies réalisées sur 1 an}}'], ' HT')) + '</div>' +
        '<div class="ct-face" hidden>' + cadre('{{Année-1}} (' + p.unite + ')', '', '<div class="ct-colonnes">' + releve(p.lignes.slice(0, 6)) + releve(p.lignes.slice(6, 12)) + '</div>') + '</div>')
      var f = i.racine.querySelectorAll('.ct-face')
      var lien = function (face, texte) {
        var a = T.el('a', 'ct-retour cursor', texte)
        a.addEventListener('click', function () { f[0].hidden = !f[0].hidden; f[1].hidden = !f[1].hidden })
        face.querySelector('.ct-entete').append(a)
      }
      lien(f[0], '{{Voir les relevés}}'); lien(f[1], '{{Retour}}')
    })
  }

  /* ---------- Données du jour ---------- */
  C.jourDonnees = function (i, debut, fin) {
    var data = { id_ecq: i.id }
    if (debut) { data.date_debut = debut; data.date_fin = fin }
    return T.conso('loadingDash', data)
  }
  C.derniere = function (i) { return T.conso('CurrentTrame', { id_ecq: i.id, yesterday: false, limit: 1 }) }
  // Rafraîchissement au rythme du démon conso, comme sur le dashboard
  C.enDirect = function (i, f) {
    i.toutesLes(Math.max(5, Number(i.conf.rafraichir) || 60) * 1000, function () {
      if (document.hidden) return
      T.vider()
      C.derniere(i).then(function (d) { if (i.vivant() && d) f(d) }).catch(function (e) { console.warn(e) })
    })
  }
  C.puissanceMax = function (d) {
    var perso = d.abo_power_perso_status != 0
    var max = Math.ceil(((d.max_current_trame || {}).papp || 0) / 1000) || 1
    return ((parseInt(!perso ? d.abo_power : d.abo_power_perso === '' ? max : d.abo_power_perso, 10) || 6) + 2) * 1000
  }
  function vide(i, titre) { T.html(i.racine, cadre(titre, '', '<p class="ct-message">{{Aucune valeur du jour trouvée. Vérifiez la configuration de l’équipement.}}</p>')) }

  /* ---------- Jauge ---------- */
  C.gauge = function (i) {
    return C.jourDonnees(i).then(function (d) {
      if (!(d.nb_trame > 0)) return vide(i, '{{Puissance}}')
      T.html(i.racine, cadre('{{Puissance}}', d.current_trame[0].rec_time || '', graphe))
      var max = C.puissanceMax(d), seuil = max - 2000
      var fond = function (a, b, r) { return { backgroundColor: { linearGradient: { x1: 0, y1: 0, x2: 0, y2: 1 }, stops: [[0, a], [1, b]] }, borderWidth: 0, outerRadius: r } }
      var g = i.graphique(i.racine.querySelector('.ct-graphe'), {
        chart: { type: 'gauge', backgroundColor: 'transparent', plotBorderWidth: 0, plotShadow: false },
        title: { text: '' }, credits: { enabled: false }, exporting: { enabled: false },
        pane: { startAngle: -150, endAngle: 150, background: [fond('#FFF', '#333', '109%'), fond('#333', '#FFF', '107%'), {}, { backgroundColor: '#DDD', borderWidth: 0, outerRadius: '105%', innerRadius: '103%' }] },
        yAxis: {
          min: 0, max: max, minorTickInterval: 'auto', minorTickWidth: 1, minorTickLength: 10, minorTickPosition: 'inside', minorTickColor: '#000',
          tickPixelInterval: 50, tickWidth: 2, tickPosition: 'inside', tickLength: 15, tickColor: '#000',
          labels: { step: max === 20000 ? 2 : 1, rotation: 'auto', style: { color: '#484343', fontWeight: 'bold' } },
          title: { text: 'Watt', y: 90 },
          plotBands: [{ from: 0, to: seuil / 3, color: '#55BF3B' }, { from: seuil / 3, to: seuil * 2 / 3, color: '#DDDF0D' }, { from: seuil * 2 / 3, to: seuil, color: '#FF7F00' }, { from: seuil, to: max, color: '#FF0000' }]
        },
        series: [{ name: '{{Consommation}}', data: [parseInt(d.current_trame[0].papp, 10)], tooltip: { valueSuffix: ' Watt' }, dataLabels: { style: { textOutline: 'none' } } }]
      })
      C.enDirect(i, function (t) {
        g.series[0].points[0].update(parseInt(t.papp, 10))
        i.racine.querySelector('.ct-info').textContent = t.date || t.rec_time || ''
      })
    })
  }

  /* ---------- Variations ---------- */
  C.variations = function (trames, type) {
    var u = type === 'electricity' || type === 'electprod' ? ' W' : type === 'gaz' ? ' dm3' : ' L', lignes = []
    for (var k = 1; k < trames.length && lignes.length < 9; k++) {
      var neuf = trames[k - 1], diff = Math.round((Number(neuf.papp) - Number(trames[k].papp)) * 1000) / 1000
      if (diff) lignes.push({ heure: neuf.rec_time, valeur: neuf.papp + u, diff: (diff > 0 ? '+' : '') + diff + u, hausse: diff > 0, ptec: neuf.ptec })
    }
    return lignes
  }
  C.classePtec = function (ptec, type) {
    if (type === 'gaz') return 'gazcolor'
    if (type === 'oil') return 'oilcolor'
    if (type === 'water' || ptec === 'HC') return 'bluecolor'
    return /^H[PC]J[BWR]$/.test(ptec) ? ptec + 'color' : 'redcolor'
  }
  C.variation = function (i) {
    return C.jourDonnees(i).then(function (d) {
      if (!(d.nb_trame > 0)) return vide(i, '{{Variation}}')
      var trames = d.current_trame.slice(0, 60)
      T.html(i.racine, cadre('{{Variation}}', trames[0].rec_time || '', '<table class="table table-striped ct-variation"><tbody></tbody></table>'))
      var peindre = function () {
        T.html(i.racine.querySelector('tbody'), C.variations(trames, i.conf.kind).map(function (l) {
          return '<tr class="' + C.classePtec(l.ptec, i.conf.kind) + '"><td>' + T.echappe(l.heure) + '</td><td>' + T.echappe(l.valeur) + '</td><td><i class="fas fa-hand-point-' +
            (l.hausse ? 'up ct-hausse' : 'down ct-baisse') + '"></i> ' + T.echappe(l.diff) + '</td><td>' + T.echappe(l.ptec) + '</td></tr>'
        }).join(''))
      }
      peindre()
      C.enDirect(i, function (t) {
        if (t.timestamp === trames[0].timestamp) return
        trames.unshift(t); trames.length = Math.min(trames.length, 60)
        i.racine.querySelector('.ct-info').textContent = t.rec_time || ''
        peindre()
      })
    })
  }

  /* ---------- Consommation du jour (repris de showCurrentTrame) ---------- */
  var COULEURS = { HP: '#AA4643', HC: '#4572A7', HPJB: '#004eff', HPJW: '#dedede', HPJR: '#d60b0b', HCJB: '#4572A7', HCJW: '#c2c2c2', HCJR: '#AA4643' }
  C.COULEURS = COULEURS
  C.NOMS = { HP: '{{Heures pleines}}', HC: '{{Heures creuses}}', HPJB: '{{HP bleu}}', HCJB: '{{HC bleu}}', HPJW: '{{HP blanc}}', HCJW: '{{HC blanc}}', HPJR: '{{HP rouge}}', HCJR: '{{HC rouge}}' }
  function optionsJour(d, conf, palette) {
    palette = palette || COULEURS
    var elec = d.type === 'electricity' || d.type === 'electprod', u = elec ? ' W' : d.type === 'gaz' ? ' dm3' : ' L'
    var max = d.max_current_trame || {}, min = d.min_current_trame || {}
    var val = function (v) { return max.papp < 1 ? parseFloat(v) : parseInt(v, 10) }
    var courbe = [], temp = [], zones = [], hier = [], ancien = null, maxTemp = 0
    var couleur = function (p) { return d.type === 'gaz' ? '#ead61c' : d.type === 'oil' ? '#9d622b' : d.type === 'water' ? '#4572A7' : palette[String(p).replace(/[^A-Z]/g, '')] || palette.HP }
    var trames = d.current_trame.slice().reverse()
    trames.forEach(function (t) {
      courbe.push([t.timestamp * 1000, val(t.papp)])
      temp.push([t.timestamp * 1000, parseFloat(t.temp)])
      maxTemp = Math.max(maxTemp, parseFloat(t.temp) || 0)
      if (ancien !== null && ancien !== t.ptec) zones.push({ value: t.timestamp * 1000, color: couleur(ancien) })
      ancien = t.ptec
    })
    if (trames.length) zones.push({ value: trames[trames.length - 1].timestamp * 1000 + 1, color: couleur(ancien) })
    ;(d.yesterday_trame || []).slice().reverse().forEach(function (t) { hier.push([new Date(t.timestamp * 1000).setDate(new Date(t.timestamp * 1000).getDate() + 1), val(t.papp)]) })
    var infobulle = { valueSuffix: u, valueDecimals: max.papp < 1 ? 3 : 0 }
    var drapeau = function (nom, t, c) {
      return { type: 'flags', name: nom, yAxis: 1, onSeries: 'courbe', shape: 'squarepin', color: c, fillColor: c,
        data: t.timestamp ? [{ x: t.timestamp * 1000, title: nom + ' ' + t.papp + u + (elec ? ' / ' + t.inst1 + ' A' : '') }] : [] }
    }
    var axe = function (couleur) { return { color: couleur, fontSize: '13px' } }
    return {
      chart: { backgroundColor: 'transparent', ignoreHiddenSeries: true },
      time: { useUTC: false }, credits: { enabled: false }, exporting: { enabled: false }, title: { text: null },
      legend: { enabled: true, itemStyle: { color: conf.txtcolor } }, rangeSelector: { enabled: false }, navigator: { enabled: true }, scrollbar: { enabled: true },
      xAxis: { type: 'datetime' },
      yAxis: [
        { max: maxTemp || null, opposite: true, labels: { align: 'left', format: '{value} °C', style: axe('#006635') } },
        { title: { text: elec ? '{{Puissance (Watt)}}' : d.type === 'gaz' ? '{{Conso. (dm3)}}' : '{{Conso. (Litres)}}', style: axe('#808080') }, labels: { align: 'left', style: axe('#808080') } }
      ],
      series: [
        { id: 'courbe', type: elec ? 'areaspline' : 'column', name: elec ? '{{Puissance}}' : '{{Consommation}}', data: courbe, color: '#4572A7', zoneAxis: 'x', zones: zones, yAxis: 1, tooltip: infobulle },
        { id: 'hier', type: 'spline', name: '{{Hier}}', data: hier, color: '#f7a35c', visible: false, yAxis: 1, tooltip: infobulle },
        { id: 'temp', type: 'spline', name: '{{Température}}', data: temp, dashStyle: 'dash', color: '#04db28', yAxis: 0, visible: conf.dispTemp == 1, tooltip: { valueSuffix: ' °C', valueDecimals: 2 } },
        drapeau('Min', min, '#7CBA0B'), drapeau('Max', max, '#EEAD51')
      ]
    }
  }
  // Ajoute les nouvelles trames au graphique sans le reconstruire
  C.suivreJour = function (i, graphique) {
    C.enDirect(i, function (t) {
      var s = graphique().get('courbe'), tp = graphique().get('temp'), x = t.timestamp * 1000
      var dernier = s.xData[s.xData.length - 1]
      if (x > dernier) { s.addPoint([x, Number(t.papp)], false); tp.addPoint([x, parseFloat(t.temp)]) }
    })
  }
  C.formulaireDates = function (apres) {
    var aujourdhui = new Date().toLocaleDateString('sv-SE')
    var f = T.el('span', 'ct-dates'), d1 = T.el('input'), d2 = T.el('input'), ok = T.el('button', 'btn btn-default btn-xs', 'OK')
    d1.type = d2.type = 'date'; d1.value = d2.value = aujourdhui; ok.type = 'button'
    d1.setAttribute('aria-label', '{{Du}}'); d2.setAttribute('aria-label', '{{Au}}')
    ok.addEventListener('click', function () { if (d1.value && d2.value && d1.value <= d2.value) apres(d1.value, d2.value) })
    f.append('{{Du}} ', d1, ' {{au}} ', d2, ok)
    return f
  }
  C.optionsJour = optionsJour
  C.jour = function (i) {
    return C.jourDonnees(i).then(function (d) {
      T.html(i.racine, cadre('{{Consommation du jour}}', '', graphe))
      var cible = i.racine.querySelector('.ct-graphe'), g = null, historique = false
      var dessiner = function (x) {
        if (x.nb_trame > 0) g = i.graphique(cible, optionsJour(x, i.conf), true)
        else T.html(cible, '<p class="ct-message">{{Aucune valeur sur cette période.}}</p>')
      }
      i.racine.querySelector('.ct-entete').append(C.formulaireDates(function (a, b) {
        historique = true
        C.jourDonnees(i, a, b).then(dessiner).catch(function (e) { T.erreur(i.racine, e) })
      }))
      dessiner(d)
      if (g) C.suivreJour(i, function () { return historique ? { get: function () { return { xData: [Infinity] } } } : g })
    })
  }

  /* ---------- Statistiques (camemberts, repris de pie.js) ---------- */
  var VUES = [['jour', '{{Aujourd’hui}}'], ['hier', '{{Hier}}'], ['semaine', '{{Semaine}}'], ['mois', '{{Mois}}'], ['annee', '{{Année}}'], ['anneeold', '{{Année dernière}}']]
  C.VUES = VUES
  C.optionsCamembert = function (r, conf) {
    var cats = [], sous = []
    r.detail.forEach(function (v, k) {
      cats.push({ name: r.info.categories[k], y: v.percent })
      var lum = 0.2 - (k / v.drilldown.data.length) / 15
      v.drilldown.categories.forEach(function (nom, j) {
        sous.push({ name: nom, y: v.drilldown.data[j], color: Highcharts.Color(v.drilldown.color[j]).brighten(lum).get() })
      })
    })
    var hphc = r.abonnement === 'HCHP' || r.abonnement === 'TEMPO', u = r.unite, e = conf.devise
    return {
      chart: { type: 'pie', backgroundColor: 'transparent' }, title: { text: '' }, credits: { enabled: false }, exporting: { enabled: false },
      plotOptions: { pie: { allowPointSelect: true, cursor: 'pointer', dataLabels: { enabled: true, format: '<b>{point.name}</b>: {point.percentage:.1f} %', style: { textOutline: 'none', color: conf.txtcolor } } } },
      tooltip: {
        useHTML: true,
        formatter: function () {
          var h = '<b>' + T.echappe(this.key) + ' :</b> ' + this.y.toFixed(2) + '%', c = r.categorie[this.key]
          if (!c) return h
          if (hphc && u === 'kWh') return h + '<br><b>HP : </b>' + c.percent_hp.toFixed(2) + '% | ' + c.prix_hp.toFixed(2) + e + ' | ' + c.conso_hp.toFixed(2) + u +
            '<br><b>HC : </b>' + c.percent_hc.toFixed(2) + '% | ' + c.prix_hc.toFixed(2) + e + ' | ' + c.conso_hc.toFixed(2) + u
          return h + '<br><b>' + (u === 'L' ? 'Conso' : 'HB') + ' : </b>' + c.prix_hp.toFixed(2) + e + ' | ' + c.conso_hp.toFixed(u === 'L' ? 0 : 2) + u
        }
      },
      series: [{ name: '{{Consommation}}', data: cats, size: '80%' },
        { name: '{{Détail}}', data: sous, enableMouseTracking: false, visible: hphc, size: '80%', innerSize: '60%', dataLabels: { enabled: false } }]
    }
  }
  C.statsDonnees = function (i) {
    return T.conso('pi', { id_ecq: i.id }).then(function (d) {
      var m = d.mois || {}
      if (m.havetotal == 0 || m.retour === 'ko') throw new Error('{{il faut un équipement configuré comme Total (généralement la téléinformation)}}')
      if (m.havetotal > 1) throw new Error('{{plusieurs équipements sont configurés comme Total}}')
      return VUES.filter(function (v) { var r = d[v[0]]; return r && r.other !== 'no' && r.retour !== 'ko' && r.info && r.detail })
        .map(function (v) { return { cle: v[0], nom: v[1], r: d[v[0]] } })
    })
  }
  C.stats = function (i) {
    return C.statsDonnees(i).then(function (vues) {
      T.html(i.racine, cadre('{{Statistique}}', i.conf.synchro, '<div class="ct-carrousel"><button type="button" aria-label="{{Précédent}}">‹</button><div class="ct-graphe"></div><button type="button" aria-label="{{Suivant}}">›</button></div><div class="ct-legende"></div>'))
      if (!vues.length) { i.racine.querySelector('.ct-legende').textContent = '{{Pas assez de données.}}'; return }
      var n = 0, b = i.racine.querySelectorAll('.ct-carrousel button')
      var voir = function (pas) {
        n = (n + pas + vues.length) % vues.length
        i.graphique(i.racine.querySelector('.ct-graphe'), C.optionsCamembert(vues[n].r, i.conf))
        i.racine.querySelector('.ct-legende').textContent = vues[n].nom
      }
      b[0].addEventListener('click', function () { voir(-1) }); b[1].addEventListener('click', function () { voir(1) })
      voir(0)
    })
  }

  /* ---------- Histogrammes (types 7 à 16) : mêmes graphiques que le plugin conso ---------- */
  // Barres empilées : texte clair bordé de noir (règles .ct-empile de tuiles.css, qui couvrent aussi les séries
  // ajoutées après coup par bib_graph). Barres côte à côte : texte de la couleur de la barre, sans contour
  C.etiquettes = function (o) {
    var empile = function (serie) { var p = o.plotOptions || {}; return serie.stacking || (p.column || {}).stacking || (p.series || {}).stacking }
    var pile = (o.series || []).some(empile) || empile({})
    ;(o.series || []).forEach(function (serie) {
      var e = Object.assign({}, serie.dataLabels)
      e.style = Object.assign({}, e.style, { textOutline: 'none' })
      if (!empile(serie) && typeof serie.color === 'string') e.color = serie.color
      serie.dataLabels = e
    })
    return !!pile
  }
  // [période, titre avant, id avant, titre arrière, fabrique arrière, id arrière]
  function histo(i, periode, titre, idAvant, titreArriere, genre, idArriere) {
    var devant = idAvant.indexOf('Euro') >= 0
    return Promise.all([T.bibGraph(i.conf), T.periode(i.id, periode)]).then(function (l) {
      var bib = l[0], data = l[1]
      var options = function (fab, id) {
        var d = Object.assign({}, data)
        if (/Euro|YearTaxe/.test(id)) d.affichage = 1
        if (id === 'YearTaxe') d.enabled_old = false
        var o = bib[fab](d, id, 'none', 'cssdefault')
        o.chart.backgroundColor = 'transparent'
        o.exporting = { enabled: false }
        o.empile = C.etiquettes(o) || id === 'YearTaxe'
        return o
      }
      var dessiner = function (cible, o) {
        cible.classList.toggle('ct-empile', !!o.empile)
        delete o.empile
        i.graphique(cible, o)
      }
      var avant = cadre(titre, i.conf.synchro, graphe)
      var f
      if (titreArriere) {
        var temp = genre === 'temp'
        f = faces(i, avant, cadre(titreArriere, i.conf.synchro, graphe), temp ? 'temp.png' : 'dju.png', devant ? 'euro.png' : 'elec.png', function (face) {
          dessiner(face.querySelector('.ct-graphe'), options(genre, idArriere))
        })
      } else { T.html(i.racine, avant); f = [i.racine] }
      dessiner(f[0].querySelector('.ct-graphe'), options('conso', idAvant))
    })
  }
  C.histogramme = function (i) {
    var e = i.conf.devise + ' (HT)'
    switch (i.type) {
      case 7: return histo(i, 'jours', '{{7 derniers jours}}', 'Day', '{{Température 7 derniers jours}}', 'temp', 'TempDay')
      case 8: return histo(i, 'semaines', '{{4 dernières semaines}}', 'Month', '{{Température 4 dernières semaines}}', 'temp', 'TempMonth')
      case 9: return histo(i, 'mois', '{{12 derniers mois}}', 'Year', '{{Température 12 derniers mois}}', 'temp', 'TempYear')
      case 10: return histo(i, 'jours', '{{7 derniers jours en}} ' + e, 'DayEuro', '{{DJU des 7 derniers jours}}', 'dju', 'DayDJU')
      case 11: return histo(i, 'semaines', '{{4 dernières semaines en}} ' + e, 'MonthEuro', '{{DJU des 4 dernières semaines}}', 'dju', 'MonthDJU')
      case 12: return histo(i, 'mois', '{{12 derniers mois en}} ' + e, 'YearEuro', '{{DJU des 12 derniers mois}}', 'dju', 'YearDJU')
      case 13: return histo(i, 'mois', '{{12 derniers mois TTC}}', 'YearTaxe')
      case 15: return histo(i, 'annees', '{{Pluriannuel}}', 'pluri', '{{Température pluriannuelles}}', 'temp', 'pluriTemp')
      case 16: return histo(i, 'annees', '{{Pluriannuel en}} ' + e, 'pluriEuro', '{{DJU pluriannuels}}', 'dju', 'pluriDJU')
    }
  }
  C.dju = function (i) {
    return Promise.all([T.bibGraph(i.conf), T.conso('GetDJU', { id_ecq: i.id })]).then(function (l) {
      T.html(i.racine, cadre('{{Degré jour unifié par an}}', i.conf.synchro, graphe))
      var o = l[0].dju(l[1], 'DJUYear', 'none', 'cssdefault')
      o.chart.backgroundColor = 'transparent'
      C.etiquettes(o)
      i.graphique(i.racine.querySelector('.ct-graphe'), o)
    })
  }
})();
