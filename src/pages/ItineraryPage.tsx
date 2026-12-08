import { useEffect, useState } from 'react'
import { BookingLinks, TicketButton } from '@/components/BookingLink'
import { TicketsView, ticketHash } from '@/components/TicketsView'
import { DayJump } from '@/components/DayJump'
import { TripAtlas } from '@/components/atlas/TripAtlas'
import { FlightDayLine } from '@/components/FlightDayLine'
import { LodgingJoinRow } from '@/components/LodgingJoinRow'
import { useFlights } from '@/lib/flights-context'
import { stayMapLink } from '@/data/bookings'
import { earlyArrivals, formatFlightDate, peopleLabel } from '@/lib/flight-record'
import { ViewToggle } from '@/components/ViewToggle'
import { atlasStops } from '@/lib/atlas'
import { itineraryDays, type ItineraryDay, type ViewMode } from '@/lib/itinerary'

export function ItineraryPage({ mode, onModeChange }: {
  mode: ViewMode
  onModeChange: (next: ViewMode) => void
}) {
  const [dayIndex, setDayIndex] = useState(0)
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const tickets = ticketHash(hash)
  function jumpTo(index: number) {
    setDayIndex(index)
    document.getElementById(`day-${itineraryDays[index].id}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  if (mode === 'cards') return <TripAtlas />

  return (
    <div className="space-y-5">
      <div className="relative z-20 flex flex-wrap items-center justify-start gap-x-[18px] gap-y-2">
        <DayJump days={itineraryDays} index={dayIndex} onJump={jumpTo} />
        <ViewToggle mode={mode} onChange={onModeChange} />
        <a
          href={tickets ? '#itinerary' : '#itinerary/tickets'}
          className="inline-flex h-7 shrink-0 items-center rounded-lg border border-zinc-200 bg-white px-3 text-[13px] font-medium text-zinc-950"
        >
          {tickets ? 'Days' : 'Tickets & bookings'}
        </a>
      </div>
      {tickets ? <TicketsView id={tickets === true ? null : tickets} /> : null}
      <div className={tickets ? 'hidden' : 'space-y-7'}>
        {atlasStops.map((group) => (
          <section key={group.id}>
            <h2 className="mb-2 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
              {group.arcTitle} · {group.name} · {group.stay.timelineDates}
            </h2>
            {group.id === 'sumida' && <PreTripCard />}
            <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
              {group.days.map((day) => <DayRow key={day.id} day={day} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

function InfoRows({ rows }: { rows?: ItineraryDay['infoRows'] }) {
  if (!rows?.length) return null
  return (
    <div className="mt-2 space-y-1.5">
      {rows.map((row) => (
        <div key={row.title} className="rounded-lg border border-zinc-200 bg-zinc-50/80 px-2.5 py-1.5">
          <p className="text-[12px] font-medium text-zinc-950">{row.title}</p>
          <p className="text-[11px] leading-snug text-zinc-500">{row.detail}</p>
          <BookingLinks links={row.links} />
          {row.ticketId ? <TicketButton id={row.ticketId} /> : null}
        </div>
      ))}
    </div>
  )
}

function CityChip({ city }: { city: string }) {
  return (
    <span className="inline-flex rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-px text-[10px] font-medium text-zinc-600">
      {city}
    </span>
  )
}

function PreTripCard() {
  const { flights } = useFlights()
  const early = earlyArrivals(flights)
  if (early.length === 0) return null
  return (
    <section className="mb-3">
      <h3 className="mb-2 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
        Early arrivals
      </h3>
      <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {early.map((entry) => {
          const arrival = entry.arrival
          if (!arrival) return null
          return (
            <div key={entry.id} className="flex gap-3 px-3.5 py-3">
              <div className="w-14 shrink-0 pt-0.5 text-[13px] font-medium whitespace-nowrap text-zinc-500">
                {formatFlightDate(arrival.date).split(' ').slice(0, 2).join(' ')}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-950">{peopleLabel(entry.people)}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-zinc-500">
                  Arrives {formatFlightDate(arrival.date)}, {arrival.time}, {arrival.airport},{' '}
                  {arrival.flight}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function DayRow({ day }: { day: ItineraryDay }) {
  const { flights } = useFlights()
  return (
    <div id={`day-${day.id}`} className="flex scroll-mt-6 gap-3 px-3.5 py-3">
      <div className="w-14 shrink-0 pt-0.5 text-[13px] font-medium whitespace-nowrap text-zinc-500">
        {day.dateLabel}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <CityChip city={day.city} />
          {day.kinds.map((kind) => (
            <span key={kind} className="text-[10px] text-zinc-400">
              {kind}
            </span>
          ))}
        </div>
        <p className="mt-0.5 text-sm font-medium text-zinc-950">{day.title}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-zinc-500">{day.summary}</p>
        <FlightDayLine dayId={day.id} flights={flights} />
        <InfoRows rows={day.infoRows} />
        {day.lodging.length > 0 ? (
          <div className="mt-1">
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
      </div>
    </div>
  )
}
