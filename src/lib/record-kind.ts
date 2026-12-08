export type RecordKind = 'ticket' | 'booking'

const tickets = new Set([
  'snow-monkey-jan3',
  'shinkansen-asama-639-dec30',
  'shinkansen-asama-457-dec30',
  'shinkansen-kagayaki-530-jan5',
  'teamlab-borderless-dec29',
  'mori-art-museum',
])

export function recordKind(id: string): RecordKind {
  return tickets.has(id) ? 'ticket' : 'booking'
}

export function recordKindLabel(kind: RecordKind) {
  return kind === 'ticket' ? 'Ticket' : 'Booking'
}
