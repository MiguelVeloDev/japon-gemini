function valid({ s, board }) {
  const n = (v, max = 99999, min = 0) => Number.isInteger(v) && v >= min && v <= max
  const str = v => typeof v === 'string' && v.length <= 5000
  const optStr = v => v === undefined || str(v)
  const optBool = v => v === undefined || typeof v === 'boolean'
  const obj = v => v && typeof v === 'object' && !Array.isArray(v)
  const notes = v => obj(v) && Object.values(v).every(str)
  const planCard = c => obj(c) && [c.id, c.title].every(str) && [c.time, c.address, c.url, c.note, c.siteId, c.slot, c.dur, c.bookingOpen].every(optStr) && [c.done, c.needsBooking, c.bookingDone].every(optBool) && n(c.cat, 11)
  const planMap = v => v === undefined || (obj(v) && Object.values(v).every(arr => Array.isArray(arr) && arr.length <= 40 && arr.every(planCard)))
  const dayOpt = o => obj(o) && optBool(o.fromHotel) && optBool(o.toHotel) && (o.mode === undefined || ['transit', 'walking', 'driving'].includes(o.mode))
  const dayOptsMap = v => v === undefined || (obj(v) && Object.values(v).every(dayOpt))
  const flightOpt = o => obj(o) && [o.id, o.airline].every(str) && [o.number, o.time, o.back, o.stops, o.baggage, o.source, o.url].every(optStr) && n(o.scope, 1) && ['EUR', 'JPY'].includes(o.currency) && (o.amount === '' || (Number.isFinite(o.amount) && o.amount >= 0 && o.amount <= 99999999))
  const service = x => obj(x) && [x.name, x.place, x.url, x.note, x.number, x.back, x.time, x.until, x.stamp].every(str) && [x.baggage, x.stops, x.paidBy, x.dur, x.fromLabel, x.toLabel].every(optStr) && n(x.mode, 9) && n(x.scope, 4) && n(x.units, 30, 1) && ['EUR', 'JPY'].includes(x.currency) && (x.amount === '' || (Number.isFinite(x.amount) && x.amount >= 0 && x.amount <= 99999999))
  const customLeg = cl => obj(cl) && [cl.id, cl.from, cl.to].every(str) && optStr(cl.date) && (!cl.r || service(cl.r))
  const expense = ex => obj(ex) && [ex.id, ex.title, ex.paidBy].every(str) && [ex.date, ex.cat, ex.note].every(optStr) && ['EUR', 'JPY'].includes(ex.currency) && Number.isFinite(ex.amount) && ex.amount >= 0 && ex.amount <= 99999999 && (ex.splitAmong === undefined || (Array.isArray(ex.splitAmong) && ex.splitAmong.length <= 30 && ex.splitAmong.every(str)))
  return obj(s) &&
    (!s.services || (obj(s.services) && Object.values(s.services).every(service))) &&
    (!s.flightOptions || (Array.isArray(s.flightOptions) && s.flightOptions.length <= 15 && s.flightOptions.every(flightOpt))) &&
    (!s.travelers || (Array.isArray(s.travelers) && s.travelers.length <= 30 && s.travelers.every(str))) &&
    (!s.customLegs || (Array.isArray(s.customLegs) && s.customLegs.length <= 40 && s.customLegs.every(customLeg))) &&
    (!s.expenses || (Array.isArray(s.expenses) && s.expenses.length <= 100 && s.expenses.every(expense))) &&
    (!s.yen || n(s.yen, 1000, 1)) &&
    obj(board) &&
    /^20\d\d-\d\d-\d\d$/.test(s.start) && Number.isFinite(Date.parse(s.start)) &&
    n(s.people, 30, 1) && n(s.arrival, 4) && n(s.leave, 4) &&
    [s.food, s.target, s.margin, s.local, s.fun, s.extra, s.flight].every(x => n(x)) &&
    str(s.returnNote) && str(s.outNote) &&
    obj(s.fares) && Object.values(s.fares).every(x => n(x)) &&
    Array.isArray(s.stops) && s.stops.length && s.stops.length <= 24 &&
    s.stops.every(x => (!x.booking || service(x.booking)) && planMap(x.plan) && dayOptsMap(x.dayOpts) && n(x.id, 17) && n(x.n, 90, 1) && n(x.type, 2) && Array.isArray(x.rates) && x.rates.length === 3 && x.rates.every(r => n(r)) && str(x.stay) && str(x.stamp) && n(x.fees) && notes(x.notes)) &&
    s.stops.reduce((a, x) => a + x.n, 0) <= 90 &&
    Array.isArray(board.users) && board.users.every(str) &&
    Array.isArray(board.items) && board.items.every(v => n(v.city, 17) && n(v.cat, 11) && Number.isFinite(v.time) && [v.id, v.title, v.author, v.url, v.msg].every(str) && [v.address, v.bookingOpen].every(optStr) && [v.needsBooking, v.bookingDone].every(optBool))
}

function validGroup(g) {
  const txt = x => typeof x === 'string' && x.length < 6000
  const plan = p => valid({ s: p, board: { users: [], items: [] } }) && p.stops.every(x => !x.url || txt(x.url))
  try {
    return Number.isSafeInteger(g.rev) && Number.isSafeInteger(g.version) && plan(g.plan) && valid({ s: g.plan, board: g }) &&
      g.items.every(x => Array.isArray(x.votes) && x.votes.every(txt)) &&
      Array.isArray(g.pending) && g.pending.every(x => txt(x.key) && txt(x.author) && txt(x.title) && Number.isSafeInteger(x.version) && plan(x.plan)) &&
      Array.isArray(g.history) && g.history.every(x => Number.isSafeInteger(x.version) && txt(x.title) && txt(x.who) && Number.isFinite(x.at) && (!x.plan || (plan(x.plan) && valid({ s: x.plan, board: { users: [], items: x.items } }) && x.items.every(v => Array.isArray(v.votes) && v.votes.every(txt)))))
  } catch { return false }
}

export { validGroup }
