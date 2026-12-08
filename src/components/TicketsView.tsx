import { useEffect, useState } from 'react'
import { formatFlightDate } from '@/lib/flight-record'
import { recordKind, recordKindLabel, type RecordKind } from '@/lib/record-kind'

export type TicketFile = {
  card?: string
  qr_codes?: string[]
  meeting_point_map?: string
}

export type TicketItem = {
  id: string
  title: string
  date: string
  end_date?: string
  details: Record<string, unknown>
  files: TicketFile
}

const labels: Record<string, string> = {
  purchase_number: 'Purchase number',
  ticket_type: 'Ticket type',
  quantity: 'Quantity',
  total: 'Total',
  purchased: 'Purchased',
  on_the_day: 'On the day',
  reservation_number: 'Reservation no.',
  train: 'Train',
  departure: 'Departure',
  arrival: 'Arrival',
  passengers: 'Passengers',
  seats: 'Seats',
  ic_card_note: 'IC card',
  pickup: 'Pickup',
  return: 'Return',
  shop_phone: 'Shop phone',
  car_class: 'Car',
  options: 'Options',
  return_fuel: 'Return fuel',
  attachment: 'Attachment',
  stay: 'Stay',
  room: 'Room',
  rooms: 'Rooms',
  guests: 'Guests',
  meals: 'Meals',
  check_in: 'Check-in',
  checkout: 'Checkout',
  address: 'Address',
  phone: 'Phone',
  booking_reference: 'Booking ref',
  slot: 'Entry slot',
  participants: 'Participants',
  meeting_point: 'Meeting point',
  tickets: 'Entry',
  provider_phone: 'Guide phone',
  voucher: 'Voucher',
  confirmation_code: 'Booking ref',
  confirmation_number: 'Booking ref',
  host: 'Host',
  check_in_instructions: 'Check-in notes',
  parking: 'Parking',
  outbound: 'Outbound',
  travelers_seats: 'Seats',
  bags: 'Bags',
  open_question: 'Still open',
  entry: 'Entry',
  place: 'Place',
  orders: 'Order numbers',
  changes: 'Changes',
  dinner_note: 'Dinner',
  visit: 'Time',
}

const departureRank: Record<string, number> = {
  'shinkansen-asama-639-dec30': 1,
  'shinkansen-asama-457-dec30': 2,
  'mori-art-museum': 1,
  'teamlab-borderless-dec29': 2,
}

export function ticketHash(hash: string): string | true | null {
  const value = hash.replace(/^#/, '')
  if (value === 'itinerary/tickets') return true
  if (value.startsWith('itinerary/tickets/')) return value.slice('itinerary/tickets/'.length)
  return null
}

export function TicketsView({ id }: { id: string | null }) {
  const [items, setItems] = useState<TicketItem[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancel = false
    fetch('/api/tickets')
      .then(async (response) => {
        if (!response.ok) throw new Error('closed')
        return (await response.json()) as { items?: TicketItem[] }
      })
      .then((data) => {
        if (!cancel) setItems(data.items ?? [])
      })
      .catch(() => {
        if (!cancel) setError('Tickets and bookings are available after you enter the passcode.')
      })
    return () => {
      cancel = true
    }
  }, [])

  if (error) return <p className="text-sm text-zinc-500">{error}</p>
  if (!items) return <p className="text-sm text-zinc-500">Loading tickets and bookings.</p>

  const item = id ? items.find((entry) => entry.id === id) : null
  if (id && !item) return <p className="text-sm text-zinc-500">That item is not on this trip.</p>
  if (item) return <TicketDetail item={item} />

  const groups: { kind: RecordKind; note: string }[] = [
    { kind: 'ticket', note: 'Show these to board or enter.' },
    { kind: 'booking', note: 'Confirmations for check-in, pickup, and the guide.' },
  ]

  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight">Tickets & bookings</h2>
      <p className="mt-1.5 text-sm text-zinc-500">
        Entry tickets and booking confirmations for this trip.
      </p>
      {groups.map((group) => {
        const entries = items
          .filter((entry) => recordKind(entry.id) === group.kind)
          .sort((a, b) => {
            const byDate = a.date.localeCompare(b.date)
            if (byDate !== 0) return byDate
            return (departureRank[a.id] ?? 50) - (departureRank[b.id] ?? 50) || a.title.localeCompare(b.title)
          })
        if (entries.length === 0) return null
        return (
          <div key={group.kind} className="mt-5">
            <h3 className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
              {group.kind === 'ticket' ? 'Tickets' : 'Bookings'}
            </h3>
            <p className="mt-1 text-[13px] text-zinc-500">{group.note}</p>
            <ul className="mt-2 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <a href={`#itinerary/tickets/${entry.id}`} className="block px-3.5 py-3">
                    <p className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
                      {formatFlightDate(entry.date)}
                      {entry.end_date ? ` to ${formatFlightDate(entry.end_date)}` : ''}
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-zinc-950">{entry.title}</p>
                    <span className="mt-1.5 inline-flex rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-px text-[10px] font-medium text-zinc-600">
                      {recordKindLabel(group.kind)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

function TicketDetail({ item }: { item: TicketItem }) {
  const codes = item.files.qr_codes ?? []
  const kind = recordKind(item.id)
  return (
    <article className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-4">
        <a href="#itinerary/tickets" className="text-[12px] font-medium text-zinc-500">
          All tickets & bookings
        </a>
        <p className="mt-2 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
          {formatFlightDate(item.date)}
          {item.end_date ? ` to ${formatFlightDate(item.end_date)}` : ''}
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight">{recordKindLabel(kind)}</h2>
        <p className="mt-1 text-[15px] leading-snug font-medium text-zinc-950">{item.title}</p>
      </div>
      <dl className="px-4 py-2">
        {rows(item.details, kind, item.id).map(([label, value]) => (
          <div key={label} className="grid grid-cols-[38%_1fr] gap-3 border-b border-zinc-100 py-2.5">
            <dt className="text-[13px] font-medium text-zinc-500">{label}</dt>
            <dd className="text-[14px] leading-snug whitespace-pre-line text-zinc-950">{value}</dd>
          </div>
        ))}
      </dl>
      {item.files.meeting_point_map ? (
        <figure className="border-t border-zinc-100 bg-white px-4 py-4">
          <img
            src={fileUrl(item.files.meeting_point_map)}
            alt="Meeting point map"
            className="w-full rounded-lg border border-zinc-200 bg-white"
          />
          <figcaption className="pt-2 text-[12px] text-zinc-500">Meeting point</figcaption>
        </figure>
      ) : null}
      {codes.length > 0 ? (
        <div className="border-t border-zinc-100 bg-white">
          <p className="px-4 pt-4 text-[13px] text-zinc-500">
            Swipe for each QR. Show one code per person.
          </p>
          <div className="flex snap-x snap-mandatory overflow-x-auto">
            {codes.map((file, index) => (
              <figure key={file} className="w-full shrink-0 snap-center bg-white px-4 py-4">
                <img
                  src={fileUrl(file)}
                  alt={`Snow monkey QR ${index + 1}`}
                  className="w-full bg-white"
                />
                <figcaption className="pt-2 text-center text-sm font-semibold">
                  {index + 1} of {codes.length}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  )
}

function fileUrl(name: string) {
  return `/api/tickets/file/${name.split('/').map(encodeURIComponent).join('/')}`
}

function rows(details: Record<string, unknown>, kind: RecordKind, id: string) {
  const lines: [string, string][] = []
  for (const [key, value] of Object.entries(details)) {
    if (value == null || key === 'qr_check' || key === 'map') continue
    const label = fieldLabel(key, kind, id)
    if (Array.isArray(value)) {
      lines.push([label, formatList(value)])
    } else if (typeof value === 'object') {
      lines.push([label, objectLines(value as Record<string, unknown>)])
    } else {
      lines.push([label, String(value)])
    }
  }
  return lines
}

function fieldLabel(key: string, kind: RecordKind, id: string) {
  if (kind === 'booking' && (key === 'confirmation_code' || key === 'confirmation_number' || key === 'booking_reference')) {
    return 'Booking ref'
  }
  if (key === 'reservation_number') return 'Reservation no.'
  if (key === 'orders' && id === 'teamlab-borderless-dec29') return 'Ticket numbers'
  return labels[key] ?? key.replaceAll('_', ' ')
}

function formatList(value: unknown[]) {
  return value.map((entry) => {
    if (entry && typeof entry === 'object') {
      const row = entry as Record<string, unknown>
      const bits = [
        row.ticket,
        row.adults != null ? `${row.adults} adults` : null,
        row.total,
      ].filter((bit) => bit != null && bit !== '')
      if (bits.length > 0) return bits.map(String).join(' · ')
      return objectLines(row)
    }
    return String(entry)
  }).join('\n')
}

function objectLines(value: Record<string, unknown>) {
  return Object.entries(value)
    .map(([name, seats]) => {
      if (seats && typeof seats === 'object') {
        const bits = Object.entries(seats as Record<string, unknown>)
          .map(([leg, seat]) => `${leg} ${seat}`)
          .join(', ')
        return `${name}: ${bits}`
      }
      return `${name}: ${seats}`
    })
    .join('\n')
}
