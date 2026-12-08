import { useId, useState, type ReactNode } from 'react'
import { ArrowUpRight, BedDouble, ChevronDown, MapPin, PlaneLanding, PlaneTakeoff, Ticket, TrainFront, type LucideIcon } from 'lucide-react'
import { BookingLinks } from '@/components/BookingLink'
import { moriMuseum, publicLinks, rentalCar, returnTrain, shibuHotel, shinkansen, shiroganeya, snowMonkeys, teamLabBorderless, yen } from '@/data/bookings'
import { stays, type StayId } from '@/data/stays'
import { atlasStops } from '@/lib/atlas'
import { formatFlightDate, landsInJapan, peopleLabel, tripStart, type FlightEntry } from '@/lib/flight-record'
import { useFlights } from '@/lib/flights-context'
import { statusLabel } from '@/lib/planning'
import { trip } from '@/trip'
import type { StatusId } from '@/types/trip'

type MapActions = { selectedId?: string; onSelect: (id: string) => void }
type Props = MapActions & { arc: StayId }

const titleClass = 'text-[13px] leading-snug font-medium text-zinc-950'
const detailClass = 'text-[12px] leading-snug text-zinc-600'
const airports: Record<string, { name: string; id: string }> = {
  HND: { name: 'Haneda (HND)', id: 'haneda' },
  NRT: { name: 'Narita (NRT)', id: 'narita' },
}

type BookingItem = {
  activity: string
  title: string
  pin?: string
  options?: { id: string; name: string }[]
  note?: string
}

const bookingsByArc: Record<StayId, BookingItem[]> = {
  sumida: [
    {
      activity: 'mori',
      title: moriMuseum.name,
      note: `${moriMuseum.when}. ${moriMuseum.exhibition}. ${moriMuseum.guests}.`,
    },
    {
      activity: 'teamlab',
      title: teamLabBorderless.name,
      pin: 'borderless',
      note: `${teamLabBorderless.entry}. ${teamLabBorderless.guests}.`,
    },
  ],
  ski: [
    {
      activity: 'lifts', title: 'Lift tickets',
      options: [{ id: 'ryuoo', name: 'Ryuoo' }, { id: 'shiga', name: 'Shiga Kogen' }, { id: 'madarao', name: 'Madarao' }],
    },
    { activity: 'rental', title: 'Ski rentals', note: 'Bring or rent gear' },
    { activity: 'monkeys', title: snowMonkeys.name, pin: 'jigokudani', note: `${snowMonkeys.tickets} · ${yen(snowMonkeys.yen)} total` },
  ],
  kokoro: [{ activity: 'ghibli', title: 'Ghibli Museum guided tour', pin: 'ghibli', note: 'Entry time pending' }],
}

function MapButton({ id, selectedId, onSelect, children, className = '' }: MapActions & {
  id: string
  children: ReactNode
  className?: string
}) {
  return (
    <button type="button" aria-pressed={selectedId === id} onClick={() => onSelect(id)}
      className={'trip-arc-map-link cursor-pointer rounded-sm text-left ' + className}>
      {children}<span className="sr-only"> on the map</span>
    </button>
  )
}

function TripCard({ title, icon: Icon, href, linkLabel, children }: {
  title: string
  icon: LucideIcon
  href: string
  linkLabel: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(true)
  const bodyId = useId()
  return (
    <section aria-label={title} className="trip-arc-card rounded-xl border border-zinc-200/80 px-3.5 py-2.5 text-zinc-950" data-open={open}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 flex-1">
          <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)}
            className="trip-arc-card-toggle flex w-full items-center gap-2 rounded-md py-1 text-left text-sm font-semibold tracking-tight">
            <Icon className="size-4 shrink-0 text-zinc-600" aria-hidden />{title}
            <ChevronDown className="trip-arc-card-chevron size-3.5 shrink-0 text-zinc-500" aria-hidden />
          </button>
        </h3>
        <a href={href} aria-label={linkLabel} title={linkLabel}
          className="trip-arc-card-link -mr-1 grid size-7 shrink-0 place-items-center rounded-md text-zinc-500">
          <ArrowUpRight className="size-4" aria-hidden />
        </a>
      </div>
      <div className="trip-arc-card-body pt-1.5" id={bodyId} hidden={!open}>{children}</div>
    </section>
  )
}

function flightsForArc(flights: FlightEntry[], arc: StayId, dates: Set<string>) {
  return flights.flatMap(entry => (['arrival', 'departure'] as const).flatMap(direction => {
    const leg = entry[direction]
    if (!leg?.date || !landsInJapan(leg.airport)) return []
    const earlyArrival = arc === 'sumida' && direction === 'arrival' && leg.date < tripStart
    if (!dates.has(leg.date) && !earlyArrival) return []
    return [{ entry, leg, direction }]
  })).sort((a, b) => a.leg.date.localeCompare(b.leg.date) || a.leg.time.localeCompare(b.leg.time))
}

function Transit({ arc, ...actions }: Props) {
  const { flights } = useFlights()
  const days = atlasStops.find(stop => stop.id === arc)!.days
  const events = flightsForArc(flights, arc, new Set(days.map(day => day.id)))
  return (
    <div className="space-y-2">
      {arc === 'ski' && <div className="space-y-1.5">
        <p className={titleClass}>Tokyo to Nagano, Dec 30. Booked.</p>
        {shinkansen.trains.map((train) => (
          <p key={train.name} className={detailClass}>
            {train.name}: {train.detail} {yen(train.yen)}.
          </p>
        ))}
        <p className={detailClass}>{shinkansen.icCard}</p>
        <BookingLinks links={[publicLinks.ekiNet, publicLinks.tokyoStation]} />
        <p className={detailClass}>
          {rentalCar.company} pickup {rentalCar.pickup} at Nagano Station East Exit. {yen(rentalCar.yen)} paid at the counter.
        </p>
        <BookingLinks links={[publicLinks.jnet]} />
      </div>}
      {arc === 'kokoro' && <div className="space-y-1.5">
        <p className={titleClass}>{returnTrain.name}, Jan 5. Booked.</p>
        <p className={detailClass}>{returnTrain.detail} {yen(returnTrain.yen)}.</p>
        <p className={detailClass}>After the {rentalCar.dropoff} car return at Nagano Station East Exit.</p>
        <p className={detailClass}>{shinkansen.icCard}</p>
        <BookingLinks links={[publicLinks.ekiNet, publicLinks.naganoStation]} />
      </div>}
      {events.length > 0 ? (
        <ul className="divide-y divide-zinc-300/50">
          {events.map(({ entry, leg, direction }) => {
            const airport = airports[leg.airport.toUpperCase()]
            return (
              <li key={entry.id + direction} className="space-y-0.5 py-1.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className={titleClass}>{peopleLabel(entry.people)}</span>
                  {airport && arc !== 'ski' ? (
                    <MapButton id={airport.id} {...actions} className="inline-flex items-center gap-0.5 text-[12px] font-medium text-zinc-700">
                      <MapPin aria-hidden className="size-3" />{airport.name}
                    </MapButton>
                  ) : <span className={detailClass}>{airport?.name ?? leg.airport}</span>}
                </div>
                <p className={detailClass}>
                  {direction === 'arrival' ? 'Arrival' : 'Departure'} · {formatFlightDate(leg.date)} · {leg.time ? leg.time + ' JST' : 'Time pending'}
                  {leg.flight && ' · ' + leg.flight}
                </p>
              </li>
            )
          })}
        </ul>
      ) : arc !== 'ski' && <p className={detailClass}>{arc === 'sumida' ? 'No arrivals recorded.' : 'No flights recorded for this stay.'}</p>}
    </div>
  )
}

function bookingLabel(status: StatusId, activity: string) {
  if (status === 'locked') return activity === 'rental' ? 'Decided' : 'Booked'
  if (status === 'open') return activity === 'teamlab' ? 'Tentative' : 'Open'
  return statusLabel(status)
}

function ActivityBookings({ arc, ...actions }: Props) {
  const items = bookingsByArc[arc].flatMap(item => {
    const record = trip.activities.find(activity => activity.id === item.activity)
    return record ? [{ item, record }] : []
  })
  return (
    <div className="space-y-1.5">
      {!items.some(({ record }) => record.status === 'locked') && (
        <p className={detailClass}>No confirmed bookings for this stay.</p>
      )}
      <ul className="divide-y divide-zinc-300/50">
        {items.map(({ item, record }) => (
          <li key={item.activity} className="space-y-1 py-1.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              {item.pin ? <MapButton id={item.pin} {...actions} className={titleClass}>{item.title}</MapButton> : <span className={titleClass}>{item.title}</span>}
              <span data-status={record.status} className="trip-arc-status rounded-md border border-zinc-300/70 px-1.5 text-[10px] leading-4 font-medium text-zinc-600">
                {bookingLabel(record.status, item.activity)}
              </span>
            </div>
            {(record.when || item.note) && <p className={detailClass}>{[record.when, item.note].filter(Boolean).join(' · ')}</p>}
            {item.options && <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              {item.options.map(place => <MapButton key={place.id} id={place.id} {...actions} className="inline-flex items-center gap-0.5 text-xs font-medium text-zinc-700">
                <MapPin className="size-3" aria-hidden />{place.name}
              </MapButton>)}
            </div>}
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TripArcCards({ arc, ...actions }: Props) {
  const stay = stays[arc]
  const transitIcon = arc === 'ski' ? TrainFront : arc === 'kokoro' ? PlaneTakeoff : PlaneLanding
  return (
    <div className="trip-arc-cards grid gap-2">
      <TripCard title="Transit" icon={transitIcon} href={arc === 'ski' ? '#planning' : '#flights'} linkLabel={arc === 'ski' ? 'Open transport planning' : 'Open flights'}>
        <Transit arc={arc} {...actions} />
      </TripCard>
      <TripCard title="Accommodation" icon={BedDouble} href="#lodging" linkLabel="Open lodging details">
        <MapButton id={stay.id} {...actions} className="flex w-full items-start gap-2.5">
          <img src={import.meta.env.BASE_URL + stay.photo.slice(1)} alt="" width={42} height={42} className="size-[42px] shrink-0 rounded-md object-cover" style={{ objectPosition: stay.photoPos }} />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span className={titleClass}>{stay.shortName}</span>
              <span className="text-[11px] whitespace-nowrap text-zinc-600">{stay.timelineDates}</span>
            </span>
            <span className={detailClass + ' block'}>{stay.area.replace(/, Tokyo$/, '')} · {stay.guests}</span>
            <span className="block text-[11px] leading-snug text-zinc-600">Check in {stay.checkIn} · Out {stay.checkOut}</span>
          </span>
        </MapButton>
        {arc === 'ski' && <div className="mt-2 space-y-1.5 border-t border-zinc-300/50 pt-2">
          <p className={titleClass}>Shibu Onsen overnight</p>
          <p className={detailClass}>{shiroganeya.dates}</p>
          <ul className="space-y-1.5">
            <li><p className={titleClass}>{shiroganeya.name} · {shiroganeya.guests}</p>
              <p className={detailClass}>Check in {shiroganeya.checkIn} · Dinner {shiroganeya.dinner} · Breakfast included</p></li>
            <li><p className={titleClass}>{shibuHotel.name} · {shibuHotel.guests}</p>
              <p className={detailClass}>{shibuHotel.rooms} · Check in {shibuHotel.checkIn} · Out {shibuHotel.checkOut}</p></li>
          </ul>
        </div>}
      </TripCard>
      <TripCard title="Activity bookings" icon={Ticket} href="#planning" linkLabel="Open activity planning">
        <ActivityBookings arc={arc} {...actions} />
      </TripCard>
    </div>
  )
}
