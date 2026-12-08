import { gateCookieHeader, gateResponse, passwordsMatch, signGateToken } from '../gate.ts'

export async function POST(request: Request) {
  const passcode = process.env.SITE_PASSCODE
  const secret = process.env.SITE_GATE_SECRET
  if (!passcode || !secret) return gateResponse(false, 503, 'The gate is not ready.')

  let code = ''
  const type = request.headers.get('content-type') ?? ''
  if (type.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as { code?: unknown } | null
    code = typeof body?.code === 'string' ? body.code : ''
  } else {
    const form = await request.formData()
    code = String(form.get('code') ?? '')
  }

  if (!passwordsMatch(code, passcode)) return gateResponse(true)

  return new Response(null, {
    status: 303,
    headers: {
      Location: '/',
      'Set-Cookie': gateCookieHeader(signGateToken(secret)),
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
