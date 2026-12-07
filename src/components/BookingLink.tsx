import { ExternalLink } from 'lucide-react'
import type { PublicLink } from '@/data/bookings'

export function BookingLinks({ links }: { links?: readonly PublicLink[] }) {
  if (!links?.length) return null
  return (
    <div className="mt-1.5 space-y-1.5">
      {links.map((link) => (
        <a
          key={link.href + link.label}
          href={link.href}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[12px] font-medium text-zinc-950 hover:bg-zinc-50"
        >
          <span className="min-w-0 flex-1">{link.label}</span>
          <ExternalLink className="size-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
        </a>
      ))}
    </div>
  )
}
