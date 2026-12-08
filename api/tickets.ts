import { createHmac, timingSafeEqual } from 'node:crypto'
import { get } from '@vercel/blob'

const COOKIE = 'jp_gate'

function readCookie(header: string | null) {
  if (!header) return null
  for (const part of header.split(';')) {
    const trimmed = part.trim()
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    if (trimmed.slice(0, eq) === COOKIE) return trimmed.slice(eq + 1)
  }
  return null
}

function authorized(request: Request) {
  const secret = process.env.SITE_GATE_SECRET
  if (!secret) return false
  const token = readCookie(request.headers.get('cookie'))
  if (!token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [version, exp, mac] = parts
  if (version !== 'v1' || !exp || !mac || !/^\d+$/.test(exp)) return false
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false
  const expected = createHmac('sha256', secret).update(`${version}.${exp}`).digest('hex')
  if (expected.length !== mac.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(mac))
}

function denied() {
  return new Response('Unauthorized', {
    status: 401,
    headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  })
}

type TicketFiles = {
  card?: string
  qr_codes?: string[]
  meeting_point_map?: string
}

type TicketItem = {
  id: string
  date: string
  files?: TicketFiles
}

function publicItem(item: TicketItem) {
  if (!item.id.startsWith('united-')) return item
  return { ...item, id: 'united-faye-will' }
}

function fileNames(item: TicketItem) {
  const files = item.files ?? {}
  return [files.card, ...(files.qr_codes ?? []), files.meeting_point_map].filter(
    (name): name is string => Boolean(name),
  )
}

function safeName(name: string) {
  return !name.includes('..') && !name.startsWith('/') && /^[\w./-]+$/.test(name)
}

async function readManifest() {
  const result = await get('tickets/manifest.json', { access: 'private', useCache: false })
  if (!result || result.statusCode !== 200 || !result.stream) return null
  return (await new Response(result.stream).json()) as { items?: TicketItem[] }
}

function contentType(name: string) {
  if (name.endsWith('.png')) return 'image/png'
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg'
  if (name.endsWith('.html')) return 'text/html; charset=utf-8'
  return 'application/octet-stream'
}

export async function GET(request: Request) {
  if (!authorized(request)) return denied()
  const url = new URL(request.url)
  let file = url.searchParams.get('file') ?? url.searchParams.get('name')
  if (!file && url.pathname.startsWith('/api/tickets/file/')) {
    file = decodeURIComponent(url.pathname.slice('/api/tickets/file/'.length))
  }
  const manifest = await readManifest()
  if (!manifest?.items) {
    return new Response('Tickets and bookings are not ready.', {
      status: 404,
      headers: { 'cache-control': 'no-store' },
    })
  }
  if (!file) {
    return Response.json(
      { items: manifest.items.map(publicItem) },
      { headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' } },
    )
  }
  if (!safeName(file) || !manifest.items.some((item) => fileNames(item).includes(file))) {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  }
  const stored = await get(`tickets/${file}`, { access: 'private' })
  if (!stored || stored.statusCode !== 200 || !stored.stream) {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
  }
  return new Response(stored.stream, {
    headers: {
      'content-type': stored.blob.contentType || contentType(file),
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex',
    },
  })
}
