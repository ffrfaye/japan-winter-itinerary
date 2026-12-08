import { useEffect, useState } from 'react'
import { formatFlightDate } from '@/lib/flight-record'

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
  ticket_type: 'Ticket',
  quantity: 'Quantity',
  total: 'Total',
  purchased: 'Purchased',
  on_the_day: 'On the day',
  reservation_number: 'Reservation number',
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
  stay: 'Stay',
  room: 'Room',
  rooms: 'Rooms',
  guests: 'Guests',
  meals: 'Meals',
  check_in: 'Check-in',
  checkout: 'Checkout',
  address: 'Address',
  phone: 'Phone',
  booking_reference: 'Booking reference',
  slot: 'Entry slot',
  participants: 'Participants',
  meeting_point: 'Meeting point',
  tickets: 'Tickets',
  provider_phone: 'Guide phone',
  voucher: 'Voucher',
  confirmation_code: 'Confirmation code',
  confirmation_number: 'Confirmation number',
  host: 'Host',
  check_in_instructions: 'Check-in notes',
  parking: 'Parking',
  outbound: 'Outbound',
  travelers_seats: 'Seats',
  bags: 'Bags',
  open_question: 'Still open',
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
        if (!cancel) setError('Tickets are available after you enter the passcode.')
      })
    return () => {
      cancel = true
    }
  }, [])

  if (error) return <p className="text-sm text-zinc-500">{error}</p>
  if (!items) return <p className="text-sm text-zinc-500">Loading tickets.</p>

  const item = id ? items.find((entry) => entry.id === id) : null
  if (id && !item) return <p className="text-sm text-zinc-500">That ticket is not on this trip.</p>
  if (item) return <TicketDetail item={item} />

  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight">Tickets</h2>
      <p className="mt-1.5 text-sm text-zinc-500">Confirmations saved for this trip.</p>
      <ul className="mt-4 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
        {[...items]
          .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
          .map((entry) => (
          <li key={entry.id}>
            <a href={`#itinerary/tickets/${entry.id}`} className="block px-3.5 py-3">
              <p className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
                {formatFlightDate(entry.date)}
                {entry.end_date ? ` to ${formatFlightDate(entry.end_date)}` : ''}
              </p>
              <p className="mt-0.5 text-sm font-medium text-zinc-950">{entry.title}</p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function TicketDetail({ item }: { item: TicketItem }) {
  const codes = item.files.qr_codes ?? []
  return (
    <article className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-4">
        <a href="#itinerary/tickets" className="text-[12px] font-medium text-zinc-500">
          All tickets
        </a>
        <p className="mt-2 text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
          {formatFlightDate(item.date)}
          {item.end_date ? ` to ${formatFlightDate(item.end_date)}` : ''}
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">{item.title}</h2>
      </div>
      <dl className="px-4 py-2">
        {rows(item.details).map(([label, value]) => (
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

function rows(details: Record<string, unknown>) {
  const lines: [string, string][] = []
  for (const [key, value] of Object.entries(details)) {
    if (value == null || key === 'qr_check' || key === 'map') continue
    const label = labels[key] ?? key.replaceAll('_', ' ')
    if (Array.isArray(value)) {
      lines.push([label, value.map(String).join(', ')])
    } else if (typeof value === 'object') {
      lines.push([label, objectLines(value as Record<string, unknown>)])
    } else {
      lines.push([label, String(value)])
    }
  }
  return lines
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
