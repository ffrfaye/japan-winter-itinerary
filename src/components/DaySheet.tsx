import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { stayMapLink } from '@/data/bookings'
import { useFlights } from '@/lib/flights-context'
import { BookingLinks, TicketButton } from '@/components/BookingLink'
import { FlightDayLine } from '@/components/FlightDayLine'
import { LodgingJoinRow } from '@/components/LodgingJoinRow'
import type { ItineraryDay } from '@/lib/itinerary'

export function DaySheet({
  day,
  onClose,
}: {
  day: ItineraryDay
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { flights } = useFlights()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      element?.close()
      document.body.style.overflow = previous
    }
  }, [])

  return createPortal(
    <dialog
      ref={dialog}
      aria-labelledby="day-sheet-title"
      onCancel={onClose}
      onClick={event => {
        if (event.target !== dialog.current) return
        const bounds = dialog.current.getBoundingClientRect()
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose()
      }}
      className="fixed inset-0 m-auto max-h-[85svh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-lg backdrop:bg-zinc-950/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[13px] font-medium text-zinc-500">{day.dateLabel}</span>
            <span className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-px text-[10px] font-medium text-zinc-600">
              {day.city}
            </span>
            {day.kinds.map((kind) => (
              <span key={kind} className="text-[10px] text-zinc-400">
                {kind}
              </span>
            ))}
          </div>
          <h2 id="day-sheet-title" className="mt-2 text-lg font-semibold tracking-tight">
            {day.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-sm text-zinc-600 underline-offset-2 hover:underline"
        >
          Close
        </button>
      </div>
      <p className="mt-3 text-sm text-zinc-600">{day.summary}</p>
      <FlightDayLine dayId={day.id} flights={flights} />
      {day.lodging.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
            Logistics
          </h3>
          {day.lodging.map((stop) => (
            <div key={`${stop.stayId}-${stop.action}`}>
              <LodgingJoinRow
                stayId={stop.stayId}
                action={stop.action}
                when={stop.when}
              />
              <BookingLinks links={[stayMapLink[stop.stayId]]} />
            </div>
          ))}
        </div>
      ) : null}
      {day.infoRows && day.infoRows.length > 0 ? (
        <div className="mt-4 space-y-1.5">
          {day.infoRows.map((row) => (
            <div key={row.title} className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5">
              <p className="text-[13px] font-medium text-zinc-950">{row.title}</p>
              <p className="text-[13px] leading-snug text-zinc-600">{row.detail}</p>
              <BookingLinks links={row.links} />
              {row.ticketId ? <TicketButton id={row.ticketId} /> : null}
            </div>
          ))}
        </div>
      ) : null}
      <BulletList
        title={day.lodging.length > 0 ? 'Also this day' : 'Logistics'}
        items={day.logistics}
      />
      <BulletList title="The day" items={day.fun} />
      {day.photo ? (
        <figure className="mt-4 overflow-hidden rounded-xl">
          <img src={import.meta.env.BASE_URL + day.photo.src.replace(/^\//, '')} alt={day.photo.alt} className="h-48 w-full object-cover" />
          <figcaption className="pt-1.5 text-[11px] text-zinc-400">{day.photo.caption}</figcaption>
        </figure>
      ) : null}
    </dialog>,
    document.body,
  )
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div className="mt-4">
      <h3 className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">{title}</h3>
      <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-[14px] leading-snug text-zinc-600">
        {items.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  )
}
