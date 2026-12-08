import { next } from '@vercel/functions'
import { gateResponse, hasValidGateCookie, isUnlockRequest } from './gate.ts'

export const config = {
  runtime: 'nodejs',
  matcher: '/:path*',
}

export default function middleware(request: Request) {
  if (isUnlockRequest(request)) return next()
  if (hasValidGateCookie(request)) return next()
  const denied = new URL(request.url).searchParams.get('denied') === '1'
  return gateResponse(denied)
}
