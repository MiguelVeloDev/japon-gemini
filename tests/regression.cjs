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
  value: '',
  checked: false,
  hidden: true,
  open: false,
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

  // 2. Hotel Booking card preserves BOTH saved hotel link AND general Booking search + Maps
  const b = T[0].booking
  const r = {
    name: 'Hotel prueba',
    place: 'Shinjuku, Tokyo',
    url: 'https://www.booking.com/hotel/jp/example.html?checkin=2027-05-11&checkout=2027-05-18&group_adults=6&no_rooms=3',
    amount: 900,
    currency: 'EUR',
    scope: 1,
    units: 3,
    mode: 0,
    time: '',
    until: '',
    number: '',
    back: '',
    note: '',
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

  // 3. Date warning + fixed quote + Booking checkout update
  const savedQuote = JSON.stringify(T[0].booking.r.quote)
  inc(0, 1)
  assert(T[0].booking.warn)
  assert.equal(T[0].price, 900)
  assert.equal(JSON.stringify(T[0].booking.r.quote), savedQuote)
  assert(bookingDates(T[0].booking).includes('checkout=' + T[0].finish))

  // 4. Top-tier Planning Studio, Compact Sitios (120+ sites) & Multi-Stop Daily Google Maps Routes
  edit(() => {
    for (let i = 0; i < 120; i++) {
      trial.push({ id: 'bulk-' + i, time: Date.now() - i, author: 'Miguel', votes: i % 5 === 0 ? ['Miguel'] : [], msg: '', title: 'Sitio Tokio ' + i, url: '', address: i % 2 === 0 ? 'Shibuya' : 'Asakusa', city: 0, cat: i % 12 })
    }
    trial.unshift({ id: 'site-1', time: Date.now(), author: 'Miguel', votes: ['Miguel'], msg: '', title: 'Santuario Meiji', url: 'https://www.google.com/maps/place/Meiji+Jingu/@35.6763976,139.6993259,17z', address: 'Shibuya', city: 0, cat: 7 })
    trial.unshift({ id: 'site-2', time: Date.now(), author: 'Miguel', votes: [], msg: '', title: 'Senso-ji', url: '', address: 'Asakusa', city: 0, cat: 7 })
  })
  assert.equal(extractCoords(trial[1].url), '35.6763976,139.6993259')
  siteQuery = 'Meiji'
  assert.equal(filteredSites().length, 1, 'live search must filter 120+ sites accurately')
  siteQuery = ''
  poolQuery = 'Meiji'
  assert(renderPoolItems(T[0]).includes('Santuario Meiji'), 'planning sidebar search must find site')
  poolQuery = ''

  const zones = detectCityZones(0)
  assert(zones.length >= 2 && zones.some(([z]) => z === 'Shibuya') && zones.some(([z]) => z === 'Asakusa'), 'must detect top city zones automatically')

  assignSiteToDay(0, 'site-1', 0)
  assignSiteToDay(0, 'site-2', 0)
  assert.equal(getDayCards(s.stops[0], 0).length, 2)
  const cardId = getDayCards(s.stops[0], 0)[0].id
  const card2Id = getDayCards(s.stops[0], 0)[1].id

  // Multi-stop Google Maps daily routes: transit (3 points) + walking waypoints + toHotel
  const transitRoute = dayRouteMapsUrl(T[0], 0)
  assert(transitRoute.includes('google.com/maps/dir/'))
  assert(transitRoute.includes('Hotel%20prueba'))
  assert(transitRoute.includes('35.6763976%2C139.6993259'))
  assert(transitRoute.includes('Senso-ji'))

  setDayOpt(0, 0, { mode: 'walking', toHotel: true })
  const walkRoute = dayRouteMapsUrl(T[0], 0)
  assert(walkRoute.includes('travelmode=walking'), 'walking route must use official travelmode=walking')
  assert(walkRoute.includes('waypoints='), '3+ walking points must include waypoints')

  // Quick-add inside day + quick-add in sidebar + sort by time + toggle done + intra-day reorder + suggestion
  $('dayQuick_0').value = 'Torre de Tokio'
  quickAddDayCard(0, 0)
  assert.equal(getDayCards(s.stops[0], 0).length, 3)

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

  useDaySuggestion(0, 2, 'Excursión a Nikko')
  assert.equal(getDayCards(s.stops[0], 2).length, 1)

  movePlanCard(0, 0, cardId, 1)
  assert.equal(getDayCards(s.stops[0], 1).length, 1)
  deletePlanCard(0, 1, cardId)
  assert.equal(getDayCards(s.stops[0], 1).length, 0)
  back()
  assert.equal(getDayCards(s.stops[0], 1).length, 1, 'undo must restore deleted planning card')

  // 5. Auto-filled Dark Skyscanner Widget & Flight Options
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

  // 6. Editorial Colored Calendar (exact month span, zero phantom month)
  const calHtml = calendar()
  assert(calHtml.includes('calLegend'), 'calendar must show curated city color legend')
  assert(calHtml.includes('--dc:#'), 'calendar trip days must have curated editorial pigment vars')
  assert(!calHtml.includes('julio de 2027'), 'May-June trip must not render phantom July month')

  // 7. Reorder, repeated stops, leg association & removeStop Undo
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

  // 8. Import confirmation & storage error handling
  const json = snapshot()
  assert(validGroup(JSON.parse(json)))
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

  // 9. All screens + 2 city sub-tabs (Planning & Hotel y mapa) + focused Day Route panel + color discipline + server parity
  for (const page of [0, 1, 2, 3, 4, 5, 6]) go(page)
  enterCity(2, 0)
  assert($('page').innerHTML.includes('studioLayout'))
  activeDayFilter = 0
  draw()
  assert($('page').innerHTML.includes('dayFocusSplit'))
  assert($('page').innerHTML.includes('Abrir ruta en Google Maps'))
  assert($('page').innerHTML.includes('routeStopStrip'))
  enterCity(2, 1)
  assert($('page').innerHTML.includes('cityMapCard'))
  assert(!html.includes('--city-accent'), 'no decorative city border accents')
  const { validGroup: serverValidGroup } = await import('../server/validate.mjs')
  assert(serverValidGroup(JSON.parse(snapshot())))

  console.log('PASS full regression suite (Editorial Calendar, Auto-filled Dark Skyscanner, Pro Planning Studio + Multi-Stop Daily Routes, 120+ sites, Booking links, Undo, Server parity)')
})().catch(e => { console.error(e); process.exit(1) })
`
)
