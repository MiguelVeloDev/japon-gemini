import { allowed } from './allowed.mjs'

export async function inspect(req, send) {
  if (req.method !== 'POST' || req.headers['x-trip'] !== 'save' || req.headers['sec-fetch-site'] === 'cross-site') return send(403)
  let raw = ''
  for await (const b of req) {
    raw += b
    if (raw.length > 6000) return send(413)
  }
  let u
  try {
    u = new URL(JSON.parse(raw).url)
  } catch {
    return send(400)
  }
  const signal = AbortSignal.timeout(7000)
  for (let i = 0; i < 6; i++) {
    if (!allowed(u) || /token|password|signature|confirmation|auth_key|sessionid/i.test(u.search)) return send(403)
    const r = await fetch(u, { redirect: 'manual', signal, headers: { Accept: 'text/html', 'Accept-Language': 'es,en;q=0.8' } })
    if (r.status >= 300 && r.status < 400 && r.headers.has('location')) {
      u = new URL(r.headers.get('location'), u)
      await r.body?.cancel()
      continue
    }
    let html = ''
    if (r.ok && r.body && r.headers.get('content-type')?.includes('text/html')) {
      const dec = new TextDecoder()
      for await (const b of r.body) {
        html += dec.decode(b, { stream: true })
        if (html.length > 1100000) break
      }
    }
    const tags = html.match(/<title[^>]*>[^<]{1,400}<\/title>|<meta\b[^>]{0,4000}>|<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || []
    return send(200, JSON.stringify({ url: u.href, html: tags.join('\n').slice(0, 500000) }))
  }
  send(422)
}
