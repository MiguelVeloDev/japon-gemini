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
  // 1. Auto-save persists nights, reorder & notes across reload with zero confirmations
  await boot()
  inc(0, 1)
  const nights = N
  assert.equal(saveState, 'saved')
  focusN = 1
  note('Visitar Senso-ji a primera hora')
  await boot()
  assert.equal(N, nights, 'night change must persist across reload')
  assert.equal(s.stops[0].notes[0], 'Visitar Senso-ji a primera hora', 'daily note must persist across reload')

  // 2. Fixed quote preservation, date warning, updated Booking link & general Booking search preserved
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
  captureQuote(r, b, 'Añadido manualmente')
  edit(() => { s.stops[0].booking = r; s.stops[0].stay = r.name; s.stops[0].url = r.url })
  await boot()
  assert.equal(T[0].booking.r.name, 'Hotel prueba')
  const hotelCardHtml = bookingCard(T[0].booking)
  assert(hotelCardHtml.includes('Abrir hotel en Booking'), 'saved Booking link must be present')
  assert(hotelCardHtml.includes('Buscar en Booking'), 'general Booking search must remain present')
  assert(hotelCardHtml.includes('Ver hotel en Maps'), 'automatic Google Maps hotel link must be present')

  const savedQuote = JSON.stringify(T[0].booking.r.quote)
  inc(0, 1)
  assert(T[0].booking.warn, 'changing nights must trigger date warning')
  assert.equal(T[0].booking.warnLabel, 'Precio de otras fechas')
  assert.equal(T[0].price, 900, 'fixed quote total must not silently change')
  assert.equal(JSON.stringify(T[0].booking.r.quote), savedQuote, 'quote metadata must remain intact')
  const updatedLink = bookingDates(T[0].booking)
  assert(updatedLink.includes('checkout=' + T[0].finish), 'Booking link must update checkout date')

  // 3. Day-by-day city planning board (assign site, move across days, delete + undo, day Maps route)
  edit(() => {
    trial.unshift({ id: 'site-1', time: Date.now(), author: 'Miguel', votes: [], msg: '', title: 'Santuario Meiji', url: 'https://www.google.com/maps/place/Meiji+Jingu/@35.6763976,139.6993259,17z', address: 'Shibuya', city: 0, cat: 7 })
  })
  assert.equal(extractCoords(trial[0].url), '35.6763976,139.6993259', 'extractCoords must parse Google Maps URLs')
  assignSiteToDay(0, 'site-1', 0)
  assert.equal(getDayCards(s.stops[0], 0).length, 1)
  const cardId = getDayCards(s.stops[0], 0)[0].id
  const dayRoute = dayRouteMapsUrl(T[0], 0)
  assert(dayRoute.includes('google.com/maps/dir/'), 'day route must build Google Maps directions')
  assert(dayRoute.includes('Hotel%20prueba'), 'day route must start at city hotel when present')
  movePlanCard(0, 0, cardId, 1)
  assert.equal(getDayCards(s.stops[0], 0).length, 0)
  assert.equal(getDayCards(s.stops[0], 1).length, 1)
  deletePlanCard(0, 1, cardId)
  assert.equal(getDayCards(s.stops[0], 1).length, 0)
  back()
  assert.equal(getDayCards(s.stops[0], 1).length, 1, 'undo must restore deleted planning card')
  await boot()
  assert.equal(getDayCards(s.stops[0], 1).length, 1, 'planning cards must persist across reload')

  // 4. Flight Skyscanner integration & comparison shortlist
  $('skyPaste').value = 'Iberia IB6801\\n11:20 08:40\\nDirecto\\n850 €'
  addFlightOptionFromPaste()
  assert.equal(s.flightOptions.length, 1)
  assert.equal(s.flightOptions[0].amount, 850)
  pickFlightOption(s.flightOptions[0].id)
  assert.equal(byKind('air')[0].r.name, 'Iberia IB6801')
  assert.equal(byKind('air')[0].amount, 850 * s.people)
  const flightsHtml = collection('air')
  assert(flightsHtml.includes('skyscanner.es'), 'Vuelos must expose automatic Skyscanner links')

  // 5. Reordering preserves hotel, planning cards & leg association
  const token = s.stops[0].token
  move(0, 2)
  assert.equal(s.stops[2].token, token)
  assert.equal(T[2].booking.r.name, 'Hotel prueba')
  assert.equal(T[2].price, 900)
  assert.equal(getDayCards(s.stops[2], 1).length, 1)

  // 6. Repeated stops keep unique tokens
  edit(() => s.stops.push(stop(0, 1)))
  const ids = s.stops.map(x => x.token)
  assert.equal(new Set(ids).size, ids.length, 'repeated stops must have unique tokens')

  // 7. Route leg association tracks stop pairs across reorder + includes Maps & Rome2Rio
  const tr = byKind('leg')[1]
  edit(() => { s.services[tr.key] = { ...r, name: 'Tren prueba', mode: 1, scope: 0, amount: 85 } })
  move(0, 1)
  assert(!byKind('leg').some(x => x.r.name === 'Tren prueba'))
  move(1, 0)
  assert(byKind('leg').some(x => x.r.name === 'Tren prueba'))
  const transHtml = collection('leg')
  assert(transHtml.includes('Ver mapa del trayecto'), 'transport cards must include embedded Google Maps route')
  assert(transHtml.includes('rome2rio.com'), 'transport cards must include Rome2Rio link')

  // 8. Removing a stop requires NO confirm() and Undo restores all associated data
  const stopCountBefore = s.stops.length
  const hotelBefore = T[2].booking.r.name
  const noteBefore = s.stops[2].notes[0]
  removeStop(2)
  assert.equal(s.stops.length, stopCountBefore - 1)
  assert($('toast').innerHTML.includes('Ciudad eliminada'))
  assert($('toast').innerHTML.includes('Deshacer'))
  back()
  assert.equal(s.stops.length, stopCountBefore, 'undo must restore deleted stop')
  assert.equal(T[2].booking.r.name, hotelBefore, 'undo must restore stop hotel')
  assert.equal(s.stops[2].notes[0], noteBefore, 'undo must restore stop notes')
  assert.equal(getDayCards(s.stops[2], 1).length, 1, 'undo must restore planning cards')

  // 9. Export & Import shows explicit confirmation modal before replacing
  const json = snapshot()
  assert(validGroup(JSON.parse(json)))
  const origStart = s.start
  const modified = JSON.parse(json)
  modified.plan.start = '2027-06-01'
  await loadCopy({ size: JSON.stringify(modified).length, text: async () => JSON.stringify(modified) })
  assert.equal(s.start, origStart, 'import must wait for explicit confirmation')
  assert($('modal').innerHTML.includes('Sustituir viaje'))
  confirmImport()
  assert.equal(s.start, '2027-06-01', 'confirmImport must apply imported trip')

  // 10. Storage failure surfaces clear error banner without crashing
  const oldSetItem = localStorage.setItem
  localStorage.setItem = () => { throw Error('QuotaExceeded') }
  save()
  assert(!storeOK)
  assert.equal(saveState, 'error')
  assert(!$('statusBanner').hidden)
  assert($('statusBanner').innerHTML.includes('No se pudo guardar'))
  localStorage.setItem = oldSetItem
  save()
  assert(storeOK)
  assert($('statusBanner').hidden)

  // 11. All 7 screens + all 3 city sub-tabs render cleanly
  for (const page of [0, 1, 2, 3, 4, 5, 6]) go(page)
  enterCity(0, 0)
  assert($('page').innerHTML.includes('Tablón de días'))
  enterCity(0, 1)
  assert($('page').innerHTML.includes('Añadir tarjeta'))
  enterCity(0, 2)
  assert($('page').innerHTML.includes('Sitios guardados'))

  // 12. Server validator parity check (with x.plan and s.flightOptions populated)
  const { validGroup: serverValidGroup } = await import('../server/validate.mjs')
  const { allowed: serverAllowed } = await import('../server/allowed.mjs')
  assert(serverValidGroup(JSON.parse(snapshot())), 'server validator must accept client snapshot with plan & flightOptions')
  assert(serverAllowed(new URL('https://www.booking.com/hotel/jp/example.html')))
  assert(!serverAllowed(new URL('http://127.0.0.1/secret')))

  console.log('PASS all regression tests (auto-save, day board, Google Maps, Skyscanner comparator, Booking general search, transport maps, undo, server parity)')
})().catch(e => { console.error(e); process.exit(1) })
`
)
