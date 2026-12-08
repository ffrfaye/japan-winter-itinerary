import { createHmac, timingSafeEqual } from 'node:crypto'
import { next } from '@vercel/functions'

const COOKIE = 'jp_gate'

export const config = {
  runtime: 'nodejs',
  matcher: '/:path*',
}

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

function verifyToken(secret: string, token: string) {
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [version, exp, mac] = parts
  if (version !== 'v1' || !exp || !mac || !/^\d+$/.test(exp)) return false
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false
  const expected = createHmac('sha256', secret).update(`${version}.${exp}`).digest('hex')
  if (expected.length !== mac.length) return false
  return timingSafeEqual(Buffer.from(expected), Buffer.from(mac))
}

function gateHtml(notice: string) {
  const error = notice ? `<p class="error" role="alert">${notice}</p>` : ''
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Passcode</title>
    <style>
      :root { color-scheme: light; }
      * { box-sizing: border-box; }
      body {
        margin: 0; min-height: 100svh; display: grid; place-items: center; padding: 24px;
        background: #fafafa; color: #09090b;
        font-family: Inter, ui-sans-serif, system-ui, sans-serif;
      }
      form {
        width: min(100%, 360px); background: #fff; border: 1px solid #e4e4e7;
        border-radius: 16px; padding: 22px; box-shadow: 0 1px 2px rgb(0 0 0 / 0.04);
      }
      h1 { margin: 0; font-size: 22px; font-weight: 560; letter-spacing: -0.02em; }
      p { margin: 8px 0 0; color: #71717a; font-size: 14px; line-height: 1.45; }
      label { display: block; margin-top: 18px; font-size: 13px; font-weight: 560; }
      input {
        width: 100%; margin-top: 6px; border: 1px solid #e4e4e7; border-radius: 12px;
        padding: 10px 12px; font: inherit; color: inherit; background: #fff;
      }
      button {
        width: 100%; margin-top: 14px; border: 0; border-radius: 12px; padding: 11px 14px;
        background: #09090b; color: #fff; font: inherit; font-weight: 560; cursor: pointer;
      }
      .error { color: #b91c1c; }
    </style>
  </head>
  <body>
    <form method="post" action="/api/unlock">
      <h1>Japan winter trip</h1>
      <p>This page is private. Enter the passcode to continue.</p>
      ${error}
      <label for="code">Passcode</label>
      <input id="code" name="code" type="password" autocomplete="current-password" required />
      <button type="submit">Continue</button>
    </form>
  </body>
</html>`
}

function gateResponse(denied: boolean) {
  return new Response(gateHtml(denied ? 'That passcode is not right.' : ''), {
    status: 401,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  })
}

export default function middleware(request: Request) {
  const url = new URL(request.url)
  if (request.method === 'POST' && url.pathname === '/api/unlock') return next()
  const secret = process.env.SITE_GATE_SECRET
  const token = secret ? readCookie(request.headers.get('cookie')) : null
  if (secret && token && verifyToken(secret, token)) return next()
  return gateResponse(url.searchParams.get('denied') === '1')
}
