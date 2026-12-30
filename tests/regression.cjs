const fs = require('fs')
const assert = require('assert')

const els = {}
const ev = {}
const noop = () => {}
const location = { protocol: 'https:', pathname: 'test' }
const memory = {}
const localStorage = {
  getItem: k => memory[k] ?? null,
  setItem: (k, v) => { memory[k] = String(v) },
  removeItem: k => { delete memory[k] }
}
const scrollTo = noop
const window = { addEventListener: (k, fn) => { ev[k] = fn }, print: noop, scrollTo: noop, scrollY: 0 }
const makeEl = () => ({
  addEventListener: noop,
  setAttribute: noop,
  querySelector: () => null,
  querySelectorAll: () => [],
  style: {},
  dataset: {},
  value: '',
  checked: false,
  hidden: true,
  open: false,
  disabled: false,
  textContent: 'null',
  innerHTML: '',
  showModal() { this.open = true },
  close() { this.open = false }
})
const document = {
  activeElement: null,
  querySelectorAll: () => [],
  querySelector: noop,
  getElementById: id => (els[id] ??= makeEl()),
  addEventListener: (k, fn) => { ev[k] = fn }
}
const setInterval = noop
const navigator = {}
const alert = x => { throw Error(x) }
const confirm = () => { throw Error('Unexpected native confirm() dialog') }

const html = fs.readFileSync('index.html', 'utf8')
assert(html.includes('const hosted=false,'), 'server.mjs injection marker must exist')
assert.equal(html.split('<script>').length, 2, 'must keep exactly one plain <script> tag')
assert(html.includes('rel="manifest" href="manifest.webmanifest"'), 'PWA manifest link must exist')
for (const asset of ['manifest.webmanifest', 'sw.js', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
  assert(fs.existsSync(asset), 'PWA asset must exist: ' + asset)
}
const manifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'))
assert.equal(manifest.display, 'standalone')
assert(Array.isArray(manifest.icons) && manifest.icons.length >= 2)

eval(
  html.split('<script>')[1].split('</script>')[0] + `
;(async () => {
  // 1. Auto-save persists nights & notes across reload
  await boot()
  inc(0, 1)
  const nights = N
  assert.equal(saveState, 'saved')
  focusN = 1
  note('Visitar Senso-ji a primera hora')
  await boot()
  assert.equal(N, nights)
  assert.equal(s.stops[0].notes[0], 'Visitar Senso-ji a primera hora')

  // 2. Collapsible itinerary cards + current day auto-expand + directional arrows
  assert.equal(isStopExpanded(T[0], '2026-01-01'), false, 'non-today city starts collapsed')
  assert.equal(isStopExpanded(T[0], T[0].start), true, 'city matching today auto-expands')
  assert.equal(isStopToday(T[0], T[0].finish), false, 'non-last city checkout belongs to next city')
  assert.equal(isStopToday(T[1], T[1].start), true, 'next city matches check-in date')
  assert.equal(isStopToday(T.at(-1), T.at(-1).finish), true, 'last city stays active on checkout morning')
  const homeCollapsed = home()
  assert(homeCollapsed.includes('flowArrowNode'), 'itinerary must include directional flow arrows between cities')
  assert(!homeCollapsed.includes('stopDrawer'), 'collapsed cities hide details drawer')
  toggleStopExpand(T[0].x.token)
  assert.equal(isStopExpanded(T[0], '2026-01-01'), true, 'clicking city expands drawer')
  assert(home().includes('stopDrawer'), 'expanded city renders info drawer')
  toggleStopExpand(T[0].x.token)

  // 3. Hotel Booking card preserves BOTH saved hotel link AND general Booking search + Maps + Total/Per-Person only editor
  const b = T[0].booking
  const r = {
    name: 'Hotel prueba',
    place: 'Shinjuku, Tokyo',
    url: 'https://www.booking.com/hotel/jp/example.html?checkin=2027-05-11&checkout=2027-05-18&group_adults=6&no_rooms=3',
    amount: 900,
    currency: 'EUR',
    scope: 1,
    units: 1,
    mode: 0,
    time: '',
    until: '',
    number: '',
    back: '',
    note: '',
    paidBy: '',
    done: false,
    stamp: b.stamp
  }
  captureQuote(r, b, 'Manual')
  edit(() => { s.stops[0].booking = r; s.stops[0].stay = r.name; s.stops[0].url = r.url })
  await boot()
  const hotelCardHtml = bookingCard(T[0].booking)
  assert(hotelCardHtml.includes('Abrir hotel en Booking'))
  assert(hotelCardHtml.includes('Buscar en Booking'))
  assert(hotelCardHtml.includes('Ver hotel en Maps'))

  // Hotel editor: ONLY total and per-person price, NO scope selector, NO unitBox
  editor(T[0].booking.idx)
  const hotelModalHtml = $('modal').innerHTML
  assert(hotelModalHtml.includes('f_amount') && hotelModalHtml.includes('f_perPerson'), 'hotel editor must show total and per-person inputs')
  assert(!hotelModalHtml.includes('f_scope'), 'hotel editor must NOT show price-type scope dropdown')
  assert(!hotelModalHtml.includes('unitBox'), 'hotel editor must NOT show rooms unit multiplier')
  $('f_amount').value = '1200'
  syncHotelPrices('total')
  assert.equal(String($('f_perPerson').value), '200', 'total 1200 / 6 people = 200 per person')
  $('f_perPerson').value = '150'
  syncHotelPrices('pp')
  assert.equal(String($('f_amount').value), '900', 'per person 150 * 6 = 900 total')
  closeM()

  // 4. Smart link autocomplete: Google Maps sites, Booking hotels, Airbnb apartments
  const gmapsParsed = facts('https://www.google.com/maps/place/TeamLab+Planets+TOKYO+DMM,+Toyosu,+Koto+City,+Tokyo/@35.6491,139.7897,17z', '', '', 'place', 0)
  assert.equal(gmapsParsed.name, 'TeamLab Planets TOKYO DMM')
  assert(gmapsParsed.place.includes('Toyosu'), 'must extract neighborhood from Maps place path')
  assert.equal(gmapsParsed.city, 0, 'must detect Tokio from coordinates')
  assert.equal(gmapsParsed.cat, 8, 'must auto-detect Museo category for TeamLab')

  const bookingParsed = facts('https://www.booking.com/hotel/jp/apa-hotel-shinjuku-kabukicho-tower.es.html?checkin=2027-05-11', '', '', 'hotel', 0)
  assert.equal(bookingParsed.name, 'APA Hotel Shinjuku Kabukicho Tower')
  assert(bookingParsed.place.includes('Shinjuku'), 'must infer Shinjuku neighborhood from Booking URL slug')

  const airbnbParsed = facts('https://www.airbnb.es/rooms/12345678?location=Gion%2C+Kyoto&adults=6', '', 'Casa tradicional en Gion - Airbnb', 'hotel', 4)
  assert.equal(airbnbParsed.mode, 1, 'Airbnb must auto-select Apartamento mode')
  assert(airbnbParsed.name.includes('Casa tradicional'), 'must extract name from Airbnb share text')
  assert(airbnbParsed.place.includes('Gion'), 'must extract location from Airbnb query')

  // 5. Date warning + fixed quote + Booking checkout update
  const savedQuote = JSON.stringify(T[0].booking.r.quote)
  inc(0, 1)
  assert(T[0].booking.warn)
  assert.equal(T[0].price, 900)
  assert.equal(JSON.stringify(T[0].booking.r.quote), savedQuote)
  assert(bookingDates(T[0].booking).includes('checkout=' + T[0].finish))

  // 6. Planning Studio, Category-Divided Sitios (120+ sites), Multi-Stop Daily Routes, Arrows, Optimizer, 1-Click Swap, Bookings & Removals
  edit(() => {
    for (let i = 0; i < 120; i++) {
      trial.push({ id: 'bulk-' + i, time: Date.now() - i, author: 'Miguel', votes: i % 5 === 0 ? ['Miguel'] : [], msg: '', title: 'Sitio Tokio ' + i, url: '', address: i % 2 === 0 ? 'Shibuya' : 'Asakusa', city: 0, cat: i % 12 })
    }
    trial.unshift({ id: 'site-1', time: Date.now(), author: 'Miguel', votes: ['Miguel'], msg: '', title: 'Santuario Meiji', url: 'https://www.google.com/maps/place/Meiji+Jingu/@35.6763976,139.6993259,17z', address: 'Shibuya', city: 0, cat: 7 })
    trial.unshift({ id: 'site-2', time: Date.now(), author: 'Miguel', votes: [], msg: '', title: 'Senso-ji', url: 'https://www.google.com/maps/place/Senso-ji/@35.7147651,139.7966553,17z', address: 'Asakusa', city: 0, cat: 7 })
    trial.unshift({ id: 'site-3', time: Date.now(), author: 'Miguel', votes: [], msg: '', title: 'Shibuya Sky', url: 'https://www.google.com/maps/place/Shibuya+Sky/@35.6584,139.7022,17z', address: 'Shibuya', city: 0, cat: 10, needsBooking: true, bookingOpen: '2027-04-10', bookingDone: false })
  })
  assert.equal(extractCoords(trial[2].url), '35.6763976,139.6993259')
  siteQuery = 'Meiji'
  assert.equal(filteredSites().length, 1, 'live search must filter 120+ sites accurately')
  siteQuery = ''
  assert(discover().includes('catGroup'), 'global Sitios must be divided into categories')
  assert(renderPoolItems(T[0]).includes('poolCatGroup'), 'city Sitios must be divided into categories')
  poolQuery = 'Meiji'
  assert(renderPoolItems(T[0]).includes('Santuario Meiji'), 'planning sidebar search must find site')
  poolQuery = ''

  const zones = detectCityZones(0)
  assert(zones.length >= 2 && zones.some(([z]) => z === 'Shibuya') && zones.some(([z]) => z === 'Asakusa'), 'must detect top city zones automatically')

  // Add in deliberately zig-zag order from Shinjuku hotel: Senso-ji (east) -> Shibuya Sky (west) -> Tokyo Skytree (east)
  assignSiteToDay(0, 'site-2', 0) // Senso-ji (east)
  assignSiteToDay(0, 'site-3', 0) // Shibuya Sky (west, with needsBooking!)
  assignSiteToDay(0, 'site-1', 0) // Meiji Jingu (west)
  assert.equal(getDayCards(s.stops[0], 0).length, 3)

  // Verify reservation badge & counter
  assert(countPendingBookings() >= 1, 'Shibuya Sky must increment pending bookings counter')
  assert(renderDayColumn(T[0], 0).includes('Abre'), 'day card must show ticket booking opening date')
  assert(renderDayColumn(T[0], 0).includes('hopArrow'), 'planning stops must show illustrative downward arrows')

  // Verify route optimizer removes zig-zag starting from Shinjuku hotel:
  // Closest to Shinjuku (35.6938,139.7034) is Meiji (35.6764,139.6993) -> Shibuya Sky (35.6584,139.7022) -> Senso-ji (35.7148,139.7967)
  optimizeDayRoute(0, 0)
  const optTitles = getDayCards(s.stops[0], 0).map(c => c.title)
  assert.equal(optTitles[0], 'Santuario Meiji', 'optimizer must visit Meiji near Shinjuku before crossing to Asakusa')
  assert.equal(optTitles[2], 'Senso-ji', 'optimizer must place distant east Senso-ji last')
  back()
  assert.equal(getDayCards(s.stops[0], 0)[0].title, 'Senso-ji', 'undo must restore pre-optimization order')

  // Verify 1-click swap days (swaps cards, notes, and dayOpts)
  s.stops[0].notes[0] = 'Nota día 1'
  s.stops[0].notes[2] = 'Nota día 3'
  swapCityDays(0, 0, 2)
  assert.equal(getDayCards(s.stops[0], 0).length, 0)
  assert.equal(getDayCards(s.stops[0], 2).length, 3)
  assert.equal(s.stops[0].notes[2], 'Nota día 1')
  assert.equal(s.stops[0].notes[0], 'Nota día 3')
  back()
  assert.equal(getDayCards(s.stops[0], 0).length, 3, 'undo must revert swapped days')

  const cardId = getDayCards(s.stops[0], 0)[0].id
  const card2Id = getDayCards(s.stops[0], 0)[1].id

  // Multi-stop Google Maps daily routes: transit + walking waypoints + toHotel
  const transitRoute = dayRouteMapsUrl(T[0], 0)
  assert(transitRoute.includes('google.com/maps/dir/'))
  assert(transitRoute.includes('Hotel%20prueba'))
  assert(transitRoute.includes('35.6763976%2C139.6993259'))
  assert(transitRoute.includes('35.7147651%2C139.7966553'))

  setDayOpt(0, 0, { mode: 'walking', toHotel: true })
  const walkRoute = dayRouteMapsUrl(T[0], 0)
  assert(walkRoute.includes('travelmode=walking'), 'walking route must use official travelmode=walking')
  assert(walkRoute.includes('waypoints='), '3+ walking points must include waypoints')

  // Quick-add inside day + sort by time + toggle done + intra-day reorder
  $('dayQuick_0').value = 'Torre de Tokio'
  quickAddDayCard(0, 0)
  assert.equal(getDayCards(s.stops[0], 0).length, 4)

  edit(() => {
    s.stops[0].plan['0'][0].time = '15:00'
    s.stops[0].plan['0'][1].time = '09:00'
    s.stops[0].plan['0'][1].slot = 'morning'
    s.stops[0].plan['0'][1].dur = '2 h'
  })
  sortDayByTime(0, 0)
  assert.equal(getDayCards(s.stops[0], 0)[0].id, card2Id, 'sortDayByTime must put 09:00 before 15:00')
  toggleCardDone(0, 0, card2Id)
  assert.equal(getDayCards(s.stops[0], 0)[0].done, true)
  movePlanCard(0, 0, card2Id, 0, 0, 3)
  assert.equal(getDayCards(s.stops[0], 0)[2].id, card2Id, 'intra-day insertAt drag reorder must work')

  // Verify removed pre-filled ideas & "Usar idea" button do NOT appear
  const emptyDayHtml = renderDayColumn(T[0], 2)
  assert(!emptyDayHtml.includes('Usar idea'), 'Usar idea button must be removed')
  assert(!emptyDayHtml.includes('Kamakura y costa'), 'pre-filled planning filler text must be removed')

  movePlanCard(0, 0, cardId, 1)
  assert.equal(getDayCards(s.stops[0], 1).length, 1)
  deletePlanCard(0, 1, cardId)
  assert.equal(getDayCards(s.stops[0], 1).length, 0)
  back()
  assert.equal(getDayCards(s.stops[0], 1).length, 1, 'undo must restore deleted planning card')

  // 7. Bulk Google Maps Importer (Takeout CSV + links + auto city/category + dedup)
  const csvSample = '\\uFEFFTítulo,Nota,URL,Etiquetas\\n' +
    '"Fushimi Inari Taisha","Ir al amanecer","https://www.google.com/maps/place/Fushimi+Inari+Taisha/@34.9671,135.7727,17z","Templo"\\n' +
    '"Ichiran Dotonbori","Ramen 24h","https://www.google.com/maps/place/Ichiran+Dotonbori/@34.6687,135.5013,17z","Comida"\\n' +
    '"Senso-ji","Duplicado","https://www.google.com/maps/place/Senso-ji/@35.7147651,139.7966553,17z",""'
  const parsedBulk = parseBulkSitesInput(csvSample, 0)
  assert.equal(parsedBulk.length, 3)
  assert.equal(parsedBulk[0].city, 4, 'Fushimi Inari coords must auto-classify to Kioto (4)')
  assert.equal(parsedBulk[0].cat, 7, 'Fushimi Inari must auto-classify as Monumento (7)')
  assert.equal(parsedBulk[1].city, 7, 'Dotonbori coords must auto-classify to Osaka (7)')
  assert.equal(parsedBulk[1].cat, 0, 'Ichiran must auto-classify as Restaurante (0)')
  assert.equal(parsedBulk[2].isDup, true, 'existing Senso-ji URL must be flagged as duplicate')
  bulkDraft = parsedBulk
  const countSitesBefore = trial.length
  confirmBulkSiteImport()
  assert.equal(trial.length, countSitesBefore + 2, 'only 2 non-duplicate sites must be imported')
  assert.equal(parseBulkSitesInput('', 0).length, 0, 'empty bulk import input must return empty array')

  // 8. Upgraded Transport: Taxi mode, dynamic distance, custom legs, zero rigid guides
  const firstLeg = byKind('leg')[0]
  quickSetLegMode(firstLeg.idx, 8) // Taxi
  assert.equal(byKind('leg')[0].m, 8, 'inline mode switch must set Taxi (8)')
  assert(legURL(byKind('leg')[0]).includes('travelmode=driving'), 'Taxi maps URL must use driving mode')
  assert(byKind('leg')[1].distKm > 50, 'dynamic haversine distance must compute automatically')
  openCustomLegModal()
  $('cl_from').value = 'Estación de Kioto'
  $('cl_to').value = 'Ryokan Gion'
  $('cl_mode').value = '8'
  $('cl_date').value = T[4].start
  $('cl_name').value = 'GO Taxi'
  $('cl_dur').value = '15 min'
  $('cl_amount').value = '2400'
  $('cl_curr').value = 'JPY'
  $('cl_scope').value = '1'
  saveCustomLeg()
  assert.equal(s.customLegs.length, 1, 'custom taxi transfer must save')
  assert(byKind('leg').some(l => l.isCustom && l.title.includes('Ryokan Gion')))

  // 9. Auto-filled Dark Skyscanner Widget & Flight Options
  const flightsHtml = collection('air')
  assert(flightsHtml.includes('data-skyscanner-widget="FlightSearchWidget"'), 'official Skyscanner widget must be embedded')
  assert(flightsHtml.includes('data-origin-name="Madrid"'), 'widget must prefill Madrid by name')
  assert(flightsHtml.includes('data-destination-name="Tokio"'), 'widget must prefill destination city by name')
  assert(!flightsHtml.includes('data-origin-iata-code='), 'must NOT pass broken IATA override')
  assert(!flightsHtml.includes('data-destination-iata-code='), 'must NOT pass broken TYO IATA override')
  assert(flightsHtml.includes('data-colour="#12141a"'), 'widget must use dark surface color')
  assert(flightsHtml.includes('data-powered-by-logo-colour="light"'), 'widget must use valid light logo color')
  assert(!flightsHtml.includes('data-text-colour='), 'must not pass unsupported textColour param')
  assert(flightsHtml.includes('data-flight-outbound-date="' + s.start + '"'), 'widget must sync outbound date')
  assert(flightsHtml.includes('data-flight-inbound-date="' + end + '"'), 'widget must sync inbound date')

  $('fo_airline').value = 'ANA'
  $('fo_number').value = 'NH204'
  $('fo_time').value = '12:15 → 09:30'
  $('fo_stops').value = 'Directo'
  $('fo_amount').value = '920'
  $('fo_scope').value = '0'
  saveFlightOption()
  assert.equal(s.flightOptions.length, 1)
  pickFlightOption(s.flightOptions[0].id)
  assert.equal(byKind('air')[0].r.name, 'ANA')
  assert.equal(byKind('air')[0].amount, 920 * s.people)
  assert(collection('air').includes('✓ Elegido'))

  // 10. Upgraded Budget & Mini Splitwise ("Quién pagó qué")
  edit(() => {
    s.travelers = ['Miguel', 'Ana', 'Carlos', 'Lucía', 'David', 'Sofía']
    s.stops[0].booking.paidBy = 'Miguel'
    s.services[byKind('air')[0].key].paidBy = 'Ana'
    s.expenses.push({ id: 'ex-1', title: 'Entradas TeamLab', amount: 24000, currency: 'JPY', paidBy: 'Carlos', splitAmong: ['Miguel', 'Ana', 'Carlos', 'Lucía', 'David', 'Sofía'], date: T[0].start, cat: 'Extra', note: '' })
  })
  const sw = computeSplitwise()
  assert.equal(sw.entries.length, 3, 'Splitwise must aggregate hotel + flight + extra expense')
  const netSumCents = sw.ledger.reduce((a, x) => a + x.netCents, 0)
  assert.equal(netSumCents, 0, 'Splitwise net balance sum must be identically 0 cents')
  assert(sw.settlements.length > 0 && sw.settlements.length <= 5, 'minimum settlement transfers must be <= N-1')
  // Verify settlements clear all balances to 0
  const verifyMap = Object.fromEntries(sw.ledger.map(l => [l.name, l.netCents]))
  for (const st of sw.settlements) {
    const c = Math.round(st.eur * 100)
    verifyMap[st.from] += c
    verifyMap[st.to] -= c
  }
  assert(Object.values(verifyMap).every(v => v === 0), 'applying settlements must zero every traveler balance')
  const budgetHtml = budget()
  assert(budgetHtml.includes('Quién pagó qué') && budgetHtml.includes('Liquidación') && budgetHtml.includes('Conversor rápido'))

  // 11. Executive Printable Itinerary
  paper()
  assert($('paper').innerHTML.includes('prHeader'))
  assert($('paper').innerHTML.includes('Entradas y reservas prioritarias'))
  assert($('paper').innerHTML.includes('Reparto de gastos'))

  // 12. Editorial Colored Calendar (exact month span, zero phantom month, no pre-filled filler)
  const calHtml = calendar()
  assert(calHtml.includes('calLegend'), 'calendar must show curated city color legend')
  assert(calHtml.includes('--dc:#'), 'calendar trip days must have curated editorial pigment vars')
  assert(!calHtml.includes('julio de 2027'), 'May-June trip must not render phantom July month')

  // 13. Reorder, repeated stops, leg association & removeStop Undo
  const token = s.stops[0].token
  move(0, 2)
  assert.equal(s.stops[2].token, token)
  assert.equal(getDayCards(s.stops[2], 1).length, 1)
  edit(() => s.stops.push(stop(0, 1)))
  assert.equal(new Set(s.stops.map(x => x.token)).size, s.stops.length)

  const countBefore = s.stops.length
  removeStop(2)
  assert.equal(s.stops.length, countBefore - 1)
  back()
  assert.equal(s.stops.length, countBefore)
  assert.equal(getDayCards(s.stops[2], 1).length, 1)

  // 14. Import confirmation & storage error handling + Server parity with ALL new schema fields
  const json = snapshot()
  assert(validGroup(JSON.parse(json)), 'client validGroup must accept full enriched state')
  const { validGroup: serverValidGroup } = await import('../server/validate.mjs')
  assert(serverValidGroup(JSON.parse(json)), 'server/validate.mjs must match client schema for all new fields')

  const mod = JSON.parse(json)
  mod.plan.start = '2027-06-01'
  await loadCopy({ size: JSON.stringify(mod).length, text: async () => JSON.stringify(mod) })
  assert($('modal').innerHTML.includes('Sustituir viaje'))
  confirmImport()
  assert.equal(s.start, '2027-06-01')

  const oldSet = localStorage.setItem
  localStorage.setItem = () => { throw Error('QuotaExceeded') }
  save()
  assert(!storeOK)
  assert(!$('statusBanner').hidden)
  localStorage.setItem = oldSet
  save()
  assert(storeOK)

  // 15. All screens + 2 city sub-tabs + NO city dropdown inside city() + color discipline
  for (const page of [0, 1, 2, 3, 4, 5, 6]) go(page)
  enterCity(2, 0)
  assert($('page').innerHTML.includes('studioLayout'))
  assert(!$('page').innerHTML.includes('aria-label="Ciudad"'), 'city dropdown inside city view must be removed')
  activeDayFilter = 0
  draw()
  assert($('page').innerHTML.includes('dayFocusSplit'))
  assert($('page').innerHTML.includes('Abrir ruta en Google Maps'))
  assert($('page').innerHTML.includes('routeStopStrip'))
  enterCity(2, 1)
  assert($('page').innerHTML.includes('cityMapCard'))
  assert(!html.includes('--city-accent'), 'no decorative city border accents')

  console.log('PASS full regression suite (Collapsible Itinerary + Today Auto-Expand, Arrows, Taxi & Modifiable Transport, Category Sitios, Smart Autocomplete, Optimizer, 1-Click Swap, Bulk Maps Importer, Bookings Tracker, Budget + Splitwise, Executive Print, PWA, Skyscanner, Server Parity)')
})().catch(e => { console.error(e); process.exit(1) })
`
)
