/* Tuile graphique du design moderne : 7 jours, 4 semaines, 12 mois et pluriannuel, en kWh, € HT, € TTC,
   températures ou DJU. Alimentée par l'ajax du plugin conso.
   Si le graphique ne peut pas s'afficher, la tuile d'origine sans iframe prend le relais.
   Chargé une seule fois par consoWidget::toHtmlCmd() */
;(function() {
  if (window.consoGraphNatif) return
  var SERIES = [
    ['HP_data', 'HP_data_prix_ttc', '', 'HP bleu', 'rgb(0,98,170)'], ['HC_data', 'HC_data_prix_ttc', '', 'HC bleu', 'rgb(90,170,240)'],
    ['HP_data', 'HP_data_prix_ttc', '2', 'HP blanc', 'rgb(235,235,235)'], ['HC_data', 'HC_data_prix_ttc', '2', 'HC blanc', 'rgb(165,170,176)'],
    ['HP_data', 'HP_data_prix_ttc', '3', 'HP rouge', 'rgb(205,50,50)'], ['HC_data', 'HC_data_prix_ttc', '3', 'HC rouge', 'rgb(238,140,130)']
  ]
  // Séries affichées selon le tarif : en HP/HC et en Base, le plugin conso remplit les colonnes sans suffixe
  var TARIFS = {
    TEMPO: SERIES,
    HCHP: [['HP_data', 'HP_data_prix_ttc', '', 'HP', 'rgb(0,98,170)'], ['HC_data', 'HC_data_prix_ttc', '', 'HC', 'rgb(90,170,240)']],
    BASE: [['HP_data', 'HP_data_prix_ttc', '', 'Base', 'rgb(0,98,170)']]
  }
  var PERIODES = { jours: '{{7 jours}}', semaines: '{{4 semaines}}', mois: '{{12 mois}}', annees: '{{Pluriannuel}}' }
  // 'euro' désigne le TTC (nom conservé pour les choix déjà mémorisés)
  var VUES = { kwh: 'kWh', ht: '€ {{HT}}', euro: '€ {{TTC}}', temp: '°C', dju: 'DJU' }
  var JOURS = ['{{dim.}}', '{{lun.}}', '{{mar.}}', '{{mer.}}', '{{jeu.}}', '{{ven.}}', '{{sam.}}']
  // Les noms de SERIES servent aussi à la logique : ils sont traduits à l'affichage seulement
  var NOMS = { 'HP bleu': '{{HP bleu}}', 'HC bleu': '{{HC bleu}}', 'HP blanc': '{{HP blanc}}', 'HC blanc': '{{HC blanc}}', 'HP rouge': '{{HP rouge}}', 'HC rouge': '{{HC rouge}}', HP: '{{HP}}', HC: '{{HC}}', Base: '{{Base}}' }

  function creer(tag, classe, texte) {
    var e = document.createElement(tag)
    if (classe) e.className = classe
    if (texte !== undefined) e.textContent = texte
    return e
  }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
  function debut(periode) {
    var d = new Date()
    if (periode === 'annees') return '2000-01-01'
    if (periode === 'jours') d.setDate(d.getDate() - 6)
    else if (periode === 'semaines') d.setDate(d.getDate() - (d.getDay() + 6) % 7 - 21)
    else d = new Date(d.getFullYear(), d.getMonth() - 11, 1)
    return iso(d)
  }
  function etiquette(c, periode) {
    if (periode === 'jours') { var d = new Date(c + 'T12:00:00'); return JOURS[d.getDay()] + ' ' + d.getDate() }
    if (periode === 'semaines') return c.split(/<br\s*\/?>/).map(function(x) { return x.slice(0, 5) }).join(' – ')
    return String(c)
  }
  function nombre(n, dec) { return n.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) }
  // Même période un an plus tôt (364 jours pour rester calé sur le lundi des semaines)
  function anPasse(date, periode) {
    var d = new Date(date + 'T12:00:00')
    if (periode === 'semaines') d.setDate(d.getDate() - 364)
    else d.setFullYear(d.getFullYear() - 1)
    return iso(d)
  }
  function cumul(r, cles) {
    return r.categories.map(function(_, k) { return cles.reduce(function(a, c) { return a + (r[c] && Number(r[c][k]) || 0) }, 0) })
  }
  function kwhBleus(r) { return cumul(r, ['HP_data', 'HC_data']) }
  function kwhTous(r) { return cumul(r, SERIES.map(function(s) { return s[0] + s[2] })) }
  // tarif_type est celui de l'équipement interrogé : s'il est vide (tarif porté par l'équipement parent),
  // les colonnes remplies permettent de n'oublier aucun kWh
  function tarif(r) {
    var rempli = function(cles) { return cumul(r, cles).some(function(v) { return v > 0 }) }
    if (r.tarif_type === 'TEMPO' || rempli(['HP_data2', 'HC_data2', 'HP_data3', 'HC_data3'])) return 'TEMPO'
    return r.tarif_type === 'HCHP' || rempli(['HC_data']) ? 'HCHP' : 'BASE'
  }
  // En Tempo, le plugin (V3.47) ne calcule l'accise (total_inte) que sur les kWh bleus. Une fois corrigé,
  // elle portera sur tous les kWh : on détecte le cas pour que le coût reste juste avant comme après
  function acciseComplete(r) {
    var bleus = kwhBleus(r), tous = kwhTous(r), x = cumul(r, ['total_inte'])
    var sansBleu = tous.map(function(t, k) { return k }).filter(function(k) { return bleus[k] < 0.01 && tous[k] > 1 })
    if (sansBleu.length) return sansBleu.some(function(k) { return x[k] > 0 })
    // Sinon, la bonne base est celle qui donne le taux par kWh le plus régulier
    var etendue = function(base) {
      var t = base.map(function(b, k) { return b > 15 && x[k] > 0 ? x[k] / b : null }).filter(Boolean)
      return t.length > 1 ? Math.max.apply(null, t) / Math.min.apply(null, t) : null
    }
    var eb = etendue(bleus), et = etendue(tous)
    return eb !== null && et !== null && et < eb * 0.99
  }
  // Taux d'accise TTC par kWh et par colonne. La valeur de secours ne sert qu'en Tempo, quand aucun kWh bleu ne permet
  // de le calculer ; ailleurs, une accise nulle veut dire qu'aucune taxe n'est configurée
  function tauxAccise(r, complete) {
    var base = complete ? kwhTous(r) : kwhBleus(r), x = cumul(r, ['total_inte']), sb = 0, st = 0
    var t = base.map(function(b, k) { sb += b; st += x[k]; return b > 15 && x[k] > 0 ? x[k] / b : null })
    var moyen = sb > 0 && st > 0 ? st / sb : tarif(r) === 'TEMPO' ? 0.0367 : 0
    return t.map(function(v) { return v === null ? moyen : v })
  }
  // Bornes de l'échelle de température : extrêmes des moyennes journalières sur l'année glissante,
  // arrondis à 5 °C et gardés en cache pour la journée
  function bornesTemp(id) {
    var cle = 'consoBornesTemp' + id, jour = iso(new Date())
    try { var m = JSON.parse(localStorage.getItem(cle)); if (m && m.jour === jour) return Promise.resolve(m) } catch (e) {}
    var d = new Date()
    d.setDate(d.getDate() - 364)
    return charger(id, 'jours', false, iso(d)).then(function(r) {
      var t = (r.TEMP_moy || []).filter(function(x) { return x !== null && x !== '' }).map(Number)
      if (t.length < 30) return null
      var b = { jour: jour, min: Math.floor(Math.min.apply(null, t) / 5) * 5, max: Math.ceil(Math.max.apply(null, t) / 5) * 5 }
      try { localStorage.setItem(cle, JSON.stringify(b)) } catch (e) {}
      return b
    }).catch(function() { return null })
  }
  // Coefficient de TVA, déduit des montants HT et TTC fournis par le plugin
  function coefTva(r) {
    var s = function(suffixe) { return SERIES.reduce(function(a, x) { return a + (r[x[0] + '_prix' + suffixe + x[2]] || []).reduce(function(b, v) { return b + (Number(v) || 0) }, 0) }, 0) }
    var ht = s(''), ttc = s('_ttc')
    return ht > 0 && ttc > 0 ? ttc / ht : null
  }
  function charger(id, periode, passe, depuis) {
    var d1 = depuis || debut(periode), d2 = iso(new Date())
    if (passe) { d1 = anPasse(d1, periode); d2 = anPasse(d2, periode) }
    return fetch('plugins/conso/core/ajax/graph.ajax.php', {
      method: 'POST', credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' },
      body: new URLSearchParams({ id_ecq: id, debut: d1, fin: d2, old: 'true', graph_mode: '0', graph_type: periode === 'annees' ? 'year' : periode,
        type_graphHP: 'column', type_graphHC: 'column', type_graphHP_OLD: 'spline', type_graphHC_OLD: 'spline' })
    }).then(function(r) { return r.json() }).then(function(d) {
      if (d.state !== 'ok' || !d.result || !Array.isArray(d.result.categories) || !d.result.categories.length) throw new Error('conso')
      if (d.result.type_ecq !== 'electricity') throw new Error('conso')
      return d.result
    })
  }
  function indicateur(icone, nom, valeur, aide, couleur) {
    var d = creer('div', 'info-mini'), i = creer('i', icone), t = creer('div')
    if (couleur) i.style.color = couleur
    if (aide) d.title = aide
    t.append(creer('div', 'info-nom', nom), creer('div', 'info-valeur', valeur))
    d.append(i, t)
    return d
  }
  function ajuster(tuile, cible) {
    var h = Math.max(180, tuile.clientHeight - (cible.getBoundingClientRect().top - tuile.getBoundingClientRect().top) - 6) + 'px'
    if (cible.style.height !== h) cible.style.height = h
  }
  function colonne(r, cle) { return r.categories.map(function(_, k) { var v = r[cle] ? r[cle][k] : null; return v === null || v === undefined || v === '' ? null : Number(v) }) }
  function arrondi(v) { return v === null ? null : Math.round(v * 100) / 100 }
  function total(t, fin) { return t.slice(0, fin === undefined ? t.length : fin).reduce(function(a, b) { return a + (b || 0) }, 0) }

  // Taxes variables par colonne. En Tempo, le plugin peut ne les avoir calculées que sur les kWh bleus : on les complète
  function taxesVariables(r) {
    var complete = acciseComplete(r), kwh = kwhTous(r), tx = tauxAccise(r, complete), partielle = tarif(r) === 'TEMPO' && !complete
    return r.categories.map(function(_, k) { return partielle ? kwh[k] * tx[k] : Number((r.total_inte || [])[k]) || 0 })
  }
  // Une ligne annuelle du plugin ne porte qu'un mois d'abonnement et de taxes : on additionne les mois de chaque année
  function cumulAnnuel(mois) {
    var taxes = taxesVariables(mois), fixe = cumul(mois, ['total_fixe']), ans = {}
    ;(mois.num_annee || []).forEach(function(a, k) {
      if (!a) return
      var x = ans[a] || (ans[a] = { taxes: 0, fixe: 0 })
      x.taxes += taxes[k]; x.fixe += fixe[k]
    })
    return ans
  }
  function tracer(tuile, r, series, o) {
    var texte = getComputedStyle(tuile).color, cible = tuile.querySelector('.conso-graphe')
    var style = { color: texte, fontSize: '11px', fontFamily: 'inherit' }
    var axe = { title: { text: null }, gridLineColor: 'rgba(128,128,128,.18)', labels: { format: '{value}' + o.suffixe, style: Object.assign({ opacity: .7 }, style) },
      stackLabels: { enabled: !!o.totaux, style: { color: texte, textOutline: 'none', fontSize: '12px', fontWeight: '600' }, formatter: function() { return nombre(this.total, o.dec) } } }
    ajuster(tuile, cible)
    if (tuile._conso) { try { tuile._conso.destroy() } catch (e) {} }
    tuile._conso = Highcharts.chart(cible, {
      chart: { alignTicks: false, backgroundColor: 'transparent', spacing: [8, 4, 0, 4], style: { fontFamily: 'inherit' }, animation: false },
      title: { text: null }, credits: { enabled: false }, exporting: { enabled: false }, accessibility: { enabled: false },
      xAxis: { categories: r.categories.map(function(c) { return etiquette(c, r.periode) }), labels: { rotation: 0, style: style }, lineColor: 'rgba(128,128,128,.4)', tickLength: 0 },
      yAxis: o.axeTemp ? [axe, o.axeTemp] : [axe],
      legend: { itemStyle: { color: texte, fontSize: '11px', fontWeight: '400' }, itemHoverStyle: { color: texte }, symbolRadius: 3, margin: 6, padding: 2 },
      tooltip: {
        shared: true, valueDecimals: o.dec, valueSuffix: o.suffixe, borderRadius: 8,
        // Ajoute le total de la barre sous les tranches, avant le Total N-1
        formatter: function(info) {
          const lignes = info.defaultFormatter.call(this, info)
          const barres = (this.points || []).filter(function(p) { return p.series.type === 'column' })
          if (!o.totaux || !Array.isArray(lignes) || !barres.length) return lignes
          const somme = barres.reduce(function(s, p) { return s + p.y }, 0)
          lignes.splice(1 + barres.length, 0, '<span style="font-weight:bold">{{Total}}: ' + Highcharts.numberFormat(somme, o.dec) + o.suffixe + '</span><br/>')
          return lignes
        }
      },
      plotOptions: {
        series: { animation: false },
        column: { stacking: o.empile ? 'normal' : undefined, borderRadius: 2, maxPointWidth: 58, pointPadding: .06, groupPadding: .08,
          dataLabels: { enabled: !!o.etiquettes, style: { textOutline: 'none', fontSize: '10px', fontWeight: '400' }, formatter: function() { return this.y > (o.seuil || 0) ? nombre(this.y, o.dec) : null } } }
      },
      series: series
    })
  }
  function courbe(nom, couleur, data, plus) {
    return Object.assign({ type: 'spline', name: nom, color: couleur, lineWidth: 2, marker: { radius: 3, symbol: 'circle' }, data: data }, plus || {})
  }
  function dessinerTemp(tuile, r) {
    var min = colonne(r, 'TEMP_min'), moy = colonne(r, 'TEMP_moy'), max = colonne(r, 'TEMP_max')
    var connus = function(t) { return t.filter(function(v) { return v !== null }) }
    var a = connus(min), b = connus(moy), c = connus(max), deg = function(v) { return nombre(v, 1) + ' °C' }
    tuile.querySelector('.conso-kpi').replaceChildren(
      indicateur('fas fa-temperature-low', '{{Minimum}}', a.length ? deg(Math.min.apply(null, a)) : '–'),
      indicateur('fas fa-thermometer-half', '{{Moyenne}}', b.length ? deg(total(b) / b.length) : '–', '', 'rgb(232,155,60)'),
      indicateur('fas fa-temperature-high', '{{Maximum}}', c.length ? deg(Math.max.apply(null, c)) : '–', '', 'rgb(220,80,70)'))
    tracer(tuile, r, [courbe('{{Minimum}}', 'rgb(74,144,217)', min), courbe('{{Moyenne}}', 'rgb(232,155,60)', moy), courbe('{{Maximum}}', 'rgb(220,80,70)', max)], { suffixe: ' °C', dec: 1 })
  }
  function dessinerDju(tuile, r) {
    var chaud = colonne(r, 'DJU'), froid = colonne(r, 'DJU_clim')
    tuile.querySelector('.conso-kpi').replaceChildren(
      indicateur('fas fa-fire', '{{DJU chauffage}}', nombre(total(chaud), 0), '', 'rgb(232,155,60)'),
      indicateur('fas fa-snowflake', '{{DJU climatisation}}', nombre(total(froid), 0)))
    // Sans couleur imposée, Highcharts écrit en noir : on reprend la couleur de texte du thème
    var valeurs = { color: getComputedStyle(tuile).color }
    tracer(tuile, r, [{ type: 'column', name: '{{Chauffage}}', color: 'rgb(232,155,60)', data: chaud, dataLabels: valeurs },
      { type: 'column', name: '{{Climatisation}}', color: 'rgb(74,144,217)', data: froid, dataLabels: valeurs }],
      { suffixe: '', dec: 0, etiquettes: true })
  }
  function dessiner(tuile, r, etat) {
    if (etat.mode === 'temp') return dessinerTemp(tuile, r)
    if (etat.mode === 'dju') return dessinerDju(tuile, r)
    var n = r.categories.length, enc = n - 1, mode = etat.mode, argent = mode !== 'kwh', annees = r.periode === 'annees'
    // 12 mois et pluriannuel en TTC : même composition que la tuile « 12 mois TTC » d'origine (énergie TTC, taxes variables, abonnement et taxes fixes)
    var complet = mode === 'euro' && (r.periode === 'mois' || (annees && !!r.parAn))
    var somme = function(cles) { return cumul(r, cles) }
    var kwh = somme(SERIES.map(function(s) { return s[0] + s[2] }))
    var ht = somme(SERIES.map(function(s) { return s[0] + '_prix' + s[2] }))
    var old = somme(['HP_data_old', 'HC_data_old']), oldHT = somme(['HP_data_old_prix', 'HC_data_old_prix'])
    // TTC = énergie avec TVA + taxes variables, et sur 12 mois ou par année l'abonnement et les taxes fixes en plus
    var ttc = somme(SERIES.map(function(s) { return s[1] + s[2] }))
    var taxes = null, fixe = null, taxesOld = null
    var parAn = annees && r.parAn ? r.categories.map(function(c) { return r.parAn[c] || { taxes: 0, fixe: 0 } }) : null
    if (mode !== 'ht') {
      taxes = parAn ? parAn.map(function(x) { return x.taxes }) : taxesVariables(r)
      taxesOld = r.tauxOld
    }
    if (complet) fixe = parAn ? parAn.map(function(x) { return x.fixe }) : somme(['total_fixe'])
    if (taxes) ttc = ttc.map(function(v, k) { return v + taxes[k] + (fixe ? fixe[k] : 0) })
    // Coût N-1 TTC aux tarifs de l'époque : TVA et taxes variables de l'époque
    var oldTTC = r.tvaOld && taxesOld && oldHT.some(Boolean) ? oldHT.map(function(v, k) { return v * r.tvaOld + old[k] * taxesOld[k] }) : null
    var cout = mode === 'ht' ? ht : ttc, avantCout = mode === 'ht' ? (oldHT.some(Boolean) ? oldHT : null) : oldTTC
    var unite = { jours: '{{jour}}', semaines: '{{semaine}}', mois: '{{mois}}', annees: '{{année}}' }[r.periode]
    var libelle = mode === 'ht' ? '{{Coût HT hors abo.}}' : !r.avecAbo ? '{{Coût TTC}}' : complet ? '{{Coût TTC avec abo.}}' : '{{Coût TTC hors abo.}}'

    var indicateurs = [
      indicateur('fas fa-bolt', '{{Consommation}}', nombre(total(kwh), 0) + ' kWh', '{{Total de la période, en cours compris}} : ' + unite),
      indicateur('fas fa-euro-sign', libelle, nombre(total(cout), 2) + ' €', '{{Tarifs du plugin conso}}'),
      indicateur('fas fa-chart-bar', '{{Moyenne}} / ' + unite, enc > 0 ? nombre(total(kwh, enc) / enc, annees ? 0 : 1) + ' kWh' : '–', unite.charAt(0).toUpperCase() + unite.slice(1) + ' : {{en cours exclu}}')]
    if (!annees) {
      var enEuro = argent && !complet && !!avantCout
      var iciC = total(enEuro ? cout : kwh, enc), avantC = total(enEuro ? avantCout : old, enc), ecart = avantC > 0 ? Math.round((iciC - avantC) / avantC * 100) + 0 : null
      indicateurs.push(indicateur(ecart !== null && ecart > 0 ? 'fas fa-arrow-up' : 'fas fa-arrow-down', '{{Par rapport à N-1}}', ecart === null ? '–' : (ecart > 0 ? '+' : '') + nombre(ecart === 0 ? 0 : ecart, 0) + ' %',
        '{{Hors période en cours}} : ' + nombre(iciC, enEuro ? 2 : 0) + (enEuro ? ' € {{contre}} ' : ' kWh {{contre}} ') + nombre(avantC, enEuro ? 2 : 0) + (enEuro ? ' €' : ' kWh'), ecart === null ? '' : ecart > 0 ? 'rgb(220,80,70)' : 'rgb(76,175,110)'))
    }
    tuile.querySelector('.conso-kpi').replaceChildren.apply(tuile.querySelector('.conso-kpi'), indicateurs)

    var series = [], affichees = TARIFS[tarif(r)], sombre = function(nom) { return /blanc|HC/.test(nom) ? 'rgb(40,40,40)' : 'rgb(255,255,255)' }
    // La première série de la liste est en haut de la pile
    var gris = { color: 'rgb(255,255,255)' }
    if (fixe && total(fixe) > 0) series.push({ type: 'column', name: r.avecAbo ? '{{Abonnement et taxes fixes}}' : '{{Taxes fixes}}', color: 'rgb(127,127,127)', data: fixe.map(arrondi), dataLabels: gris, legendIndex: 9 })
    if (mode === 'euro' && taxes && total(taxes) > 0) series.push({ type: 'column', name: '{{Taxes variables}}', color: 'rgb(70,70,70)', data: taxes.map(arrondi), dataLabels: gris, legendIndex: 8 })
    affichees.slice().reverse().forEach(function(s) {
      var cle = mode === 'kwh' ? s[0] + s[2] : mode === 'ht' ? s[0] + '_prix' + s[2] : s[1] + s[2]
      var d = r[cle]
      if (!Array.isArray(d) || !d.some(function(v) { return v })) return
      series.push({ type: 'column', name: NOMS[s[3]] || s[3], color: s[4], borderWidth: s[3] === 'HP blanc' ? 1 : 0, borderColor: 'rgba(128,128,128,.6)',
        data: d.map(function(v, k) {
          if (v === null || v === '') return null
          var x = Number(v)
          return arrondi(x)
        }),
        dataLabels: { color: sombre(s[3]) }, legendIndex: affichees.indexOf(s) })
    })
    var ligne = annees || complet ? null : mode === 'kwh' ? old : avantCout
    if (ligne && total(ligne) > 0) series.push(courbe('{{Total N-1}}', 'rgb(232,155,60)', ligne.map(arrondi), { dashStyle: 'ShortDash', legendIndex: 10 }))
    var aTemp = Array.isArray(r.TEMP_moy) && r.TEMP_moy.some(function(t) { return t !== null && t !== '' })
    var courbeT = aTemp && etat.temperature === true, bornes = etat.bornes || {}, vert = 'rgb(76,175,110)'
    if (courbeT) series.push(courbe('{{Température moyenne}}', vert, colonne(r, 'TEMP_moy'), { yAxis: 1, tooltip: { valueSuffix: ' °C', valueDecimals: 1 }, legendIndex: 11 }))
    tracer(tuile, r, series, {
      suffixe: argent ? ' €' : ' kWh', dec: argent ? 2 : 1, empile: true, totaux: true, etiquettes: true,
      seuil: Math.max.apply(null, argent ? cout : kwh) * .1,
      axeTemp: courbeT ? { title: { text: null }, opposite: true, className: 'conso-axe-temp', gridLineWidth: 0, min: bornes.min, max: bornes.max, tickInterval: bornes.max === undefined ? undefined : 10,
        startOnTick: false, endOnTick: false, labels: { format: '{value} °C', style: { color: vert, fontSize: '11px' } } } : null
    })
  }
  // Secours : la tuile d'origine (tuiles.js) prend la place du graphique
  function retablir(natif) {
    natif.dataset.repli = '1'
    natif.querySelector('.code').style.removeProperty('display')
    if (window.consoTuiles) window.consoTuiles.monter()
  }
  function monter(natif) {
    var tuile = natif.closest('.eqLogic-widget'), code = natif.querySelector('.code'), id = natif.dataset.id
    if (!code || natif.dataset.monte) return
    natif.dataset.monte = '1'
    if (!tuile) { retablir(natif); return }
    // Empêche l'ancienne version de ce script (custom.js) de monter un second graphique
    tuile.dataset.conso = '1'
    if (typeof Highcharts === 'undefined') { retablir(natif); return }
    code.style.display = 'none'
    // Une mémoire par type de tuile : « 7 jours » et « 12 mois Euro » du même équipement restent indépendantes
    var cleEtat = 'consoTuile' + id + (natif.dataset.type && natif.dataset.type !== '7' ? '_' + natif.dataset.type + '_v2' : '')
    var etat = { periode: natif.dataset.periode || 'jours', mode: natif.dataset.mode || 'kwh', temperature: false }
    try { Object.assign(etat, JSON.parse(localStorage.getItem(cleEtat) || '{}')) } catch (e) {}
    if (!PERIODES[etat.periode]) etat.periode = 'jours'
    if (!VUES[etat.mode]) etat.mode = 'kwh'

    var c = creer('div', 'conso'), barre = creer('div', 'conso-barre'), g1 = creer('div', 'conso-choix'), g2 = creer('div', 'conso-choix'), g3 = creer('div', 'conso-choix conso-temp')
    var donnees = null, tour = 0, bt = creer('a', 'conso-bouton cursor')
    bt.append(creer('i', 'fas fa-thermometer-half'))
    bt.title = '{{Superposer la température moyenne}}'
    bt.setAttribute('aria-label', bt.title)
    g3.append(bt)
    var marquer = function() {
      c.querySelectorAll('[data-periode]').forEach(function(b) { b.classList.toggle('actif', b.dataset.periode === etat.periode) })
      c.querySelectorAll('[data-mode]').forEach(function(b) { b.classList.toggle('actif', b.dataset.mode === etat.mode) })
      bt.classList.toggle('actif', etat.temperature === true)
      g3.style.display = etat.mode === 'temp' || etat.mode === 'dju' ? 'none' : ''
      try { localStorage.setItem(cleEtat, JSON.stringify({ periode: etat.periode, mode: etat.mode, temperature: etat.temperature })) } catch (e) {}
    }
    var preparer = function() { return etat.temperature === true ? bornesTemp(id).then(function(b) { etat.bornes = b }) : Promise.resolve() }
    var actualiser = function() {
      var moi = ++tour, periode = etat.periode
      var passe = periode === 'annees' ? Promise.resolve(null) : charger(id, periode, true).catch(function() { return null })
      // Sans le détail mensuel, le pluriannuel reste affiché sans abonnement, et le libellé le dit
      var mensuel = periode === 'annees' ? charger(id, 'mois', false, '2000-01-01').catch(function() { return null }) : Promise.resolve(null)
      Promise.all([charger(id, periode), passe, preparer(), mensuel]).then(function(l) {
        var r = l[0]
        if (moi !== tour || !natif.isConnected) return
        r.tauxOld = l[1] ? tauxAccise(l[1], acciseComplete(r)) : null
        r.avecAbo = natif.dataset.abo !== '0'
        r.tvaOld = l[1] ? coefTva(l[1]) : null
        r.periode = periode
        r.parAn = l[3] ? cumulAnnuel(l[3]) : null
        dessiner(tuile, r, etat)
        donnees = r
      }).catch(function() {
        // Un graphique déjà affiché reste en place ; sinon, retour à l'affichage d'origine
        if (moi !== tour || !natif.isConnected) return
        if (donnees) { etat.periode = donnees.periode; marquer() } else { demonter(); retablir(natif) }
      })
    }
    Object.keys(PERIODES).forEach(function(p) {
      var b = creer('a', 'conso-bouton cursor', PERIODES[p])
      b.dataset.periode = p
      b.addEventListener('click', function() { etat.periode = p; marquer(); actualiser() })
      g1.append(b)
    })
    Object.keys(VUES).forEach(function(m) {
      var b = creer('a', 'conso-bouton cursor', VUES[m])
      b.dataset.mode = m
      b.addEventListener('click', function() { etat.mode = m; marquer(); if (donnees) dessiner(tuile, donnees, etat) })
      g2.append(b)
    })
    bt.addEventListener('click', function() { etat.temperature = etat.temperature !== true; marquer(); preparer().then(function() { if (donnees && natif.isConnected) dessiner(tuile, donnees, etat) }) })
    barre.append(g1, g3, g2)
    c.append(barre, creer('div', 'conso-kpi'), creer('div', 'conso-graphe'))
    tuile.append(c)
    tuile.classList.add('conso-ok')
    marquer()

    // Le bouton de rafraîchissement et l'option freq réinsèrent un cadre avec src dans .code : on actualise à la place.
    // Une tuile rechargée par Jeedom garde son élément mais change de contenu : on libère alors l'ancien graphique
    var veille = new MutationObserver(function() {
      if (!natif.isConnected) demonter()
      else if (!natif.dataset.repli) actualiser()
    })
    veille.observe(code, { childList: true })
    veille.observe(tuile, { childList: true })
    var taille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(function() {
      if (!natif.isConnected) { demonter(); return }
      if (!tuile._conso || !tuile.clientWidth) return
      ajuster(tuile, c.querySelector('.conso-graphe'))
      tuile._conso.reflow()
    })
    if (taille) taille.observe(tuile)
    var rappel = setInterval(function() {
      if (natif.isConnected) actualiser(); else demonter()
    }, 900000)
    var demonter = function() {
      clearInterval(rappel)
      veille.disconnect()
      if (taille) taille.disconnect()
      if (c.contains(tuile._conso && tuile._conso.renderTo)) { try { tuile._conso.destroy() } catch (e) {} tuile._conso = null }
      c.remove()
      var suivant = tuile.querySelector('.conso-natif')
      if (!suivant || suivant === natif) tuile.classList.remove('conso-ok')
      if (!suivant) delete tuile.dataset.conso
    }
    actualiser()
  }
  // Différé : quand Jeedom recharge une tuile, il exécute ses scripts avant de mettre le contenu à sa place définitive
  function monterTout() {
    setTimeout(function() {
      document.querySelectorAll('.conso-natif').forEach(function(natif) {
        try { monter(natif) } catch (e) { console.error(e); retablir(natif) }
      })
    }, 0)
  }
  window.consoGraphNatif = { monter: monterTout }
  monterTout()
})();
