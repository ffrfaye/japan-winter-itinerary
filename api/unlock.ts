import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

const COOKIE = 'jp_gate'
const MAX_AGE = 180 * 24 * 60 * 60

function passwordsMatch(input: string, expected: string) {
  const left = createHash('sha256').update(input).digest()
  const right = createHash('sha256').update(expected).digest()
  return timingSafeEqual(left, right)
}

function signToken(secret: string) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE
  const body = `v1.${exp}`
  const mac = createHmac('sha256', secret).update(body).digest('hex')
  return `${body}.${mac}`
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

function gateResponse(notice: string, status: number) {
  return new Response(gateHtml(notice), {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex',
    },
  })
}

export async function POST(request: Request) {
  const passcode = process.env.SITE_PASSCODE
  const secret = process.env.SITE_GATE_SECRET
  if (!passcode || !secret) return gateResponse('The gate is not ready.', 503)

  let code = ''
  const type = request.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { code?: unknown } | null
    code = typeof body?.code === 'string' ? body.code : ''
  } else {
    const form = await request.formData()
    code = String(form.get('code') ?? '')
  }

  if (!passwordsMatch(code, passcode)) return gateResponse('That passcode is not right.', 401)

  const token = signToken(secret)
  return new Response(null, {
    status: 303,
    headers: {
      Location: '/',
      'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
