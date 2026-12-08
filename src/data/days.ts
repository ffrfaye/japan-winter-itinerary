import {
  publicLinks,
  rentalCar,
  returnTrain,
  shibuHotel,
  shinkansen,
  moriMuseum,
  shiroganeya,
  snowMonkeys,
  teamLabBorderless,
  yen,
  type PublicLink,
} from '@/data/bookings'
import type { StayId } from '@/data/stays'
import type { MapFocus } from '@/lib/map-focus'

export type LodgingStop = {
  stayId: StayId
  action: 'Check in' | 'Check out'
  when: string
}

export type ItineraryDay = {
  id: string
  dateLabel: string
  weekday: string
  short: string
  dayNumber: number
  city: 'Tokyo' | 'Yamanouchi'
  kinds: string[]
  title: string
  summary: string
  logistics: string[]
  fun: string[]
  lodging: LodgingStop[]
  infoRows?: { title: string; detail: string; links?: PublicLink[]; ticketId?: string }[]
  mapFocus: MapFocus
  stayId: string
  stayLabel: string
  jumpLabel: string
  photo?: { src: string; alt: string; caption: string }
}

export type StayGroup = {
  id: string
  label: string
  days: ItineraryDay[]
}

const tokyo1 = 'Tokyo · 27–29 Dec · 3 nights'
const skiWeek = 'Yamanouchi ski week · 30 Dec–5 Jan · 6 nights'
const tokyo2 = 'Tokyo · 5–8 Jan · 4 nights'
const depart = 'Depart · 9 Jan'

export const itineraryDays: ItineraryDay[] = [
  {
    id: '2026-12-27',
    dateLabel: 'Sun 27',
    weekday: 'Sun',
    short: '27 Dec',
    dayNumber: 1,
    city: 'Tokyo',
    kinds: [],
    title: 'Check in',
    summary: 'Arrive and check in at the Sumida house after 4pm.',
    logistics: [],
    fun: [],
    lodging: [{ stayId: 'sumida', action: 'Check in', when: 'After 4pm' }],
    mapFocus: 'Tokyo',
    stayId: 'tokyo-1',
    stayLabel: tokyo1,
    jumpLabel: 'Sun 27',
  },
  {
    id: '2026-12-28',
    dateLabel: 'Mon 28',
    weekday: 'Mon',
    short: '28 Dec',
    dayNumber: 2,
    city: 'Tokyo',
    kinds: [],
    title: 'Open day',
    summary: 'Open day. No planned activities.',
    logistics: [],
    fun: [],
    lodging: [],
    mapFocus: 'Tokyo',
    stayId: 'tokyo-1',
    stayLabel: tokyo1,
    jumpLabel: 'Mon 28',
  },
  {
    id: '2026-12-29',
    dateLabel: 'Tue 29',
    weekday: 'Tue',
    short: '29 Dec',
    dayNumber: 3,
    city: 'Tokyo',
    kinds: [],
    title: 'Mori Art Museum, then teamLab Borderless',
    summary: `${moriMuseum.when} at ${moriMuseum.name} for ${moriMuseum.exhibition}. ${teamLabBorderless.name} ${teamLabBorderless.entry.toLowerCase()} at Azabudai Hills.`,
    logistics: [
      moriMuseum.note,
      `${teamLabBorderless.changes} ${teamLabBorderless.onTheDay}`,
    ],
    infoRows: [
      {
        title: `${moriMuseum.name} (${moriMuseum.exhibitionJp})`,
        detail: `${moriMuseum.when}. ${moriMuseum.exhibition}. ${moriMuseum.place}. ${moriMuseum.guests}, ${moriMuseum.orders}, ${yen(moriMuseum.yen)} total.`,
        links: [publicLinks.moriSite, publicLinks.moriMap],
        ticketId: 'mori-art-museum',
      },
      {
        title: teamLabBorderless.name,
        detail: `${teamLabBorderless.entry}. ${teamLabBorderless.place}. ${teamLabBorderless.guests}, ${teamLabBorderless.orders}, ${yen(teamLabBorderless.yen)} total.`,
        links: [publicLinks.teamLabSite, publicLinks.teamLabMap],
        ticketId: 'teamlab-borderless-dec29',
      },
    ],
    fun: [],
    lodging: [],
    mapFocus: 'Tokyo',
    stayId: 'tokyo-1',
    stayLabel: tokyo1,
    jumpLabel: 'Tue 29',
  },
  {
    id: '2026-12-30',
    dateLabel: 'Wed 30',
    weekday: 'Wed',
    short: '30 Dec',
    dayNumber: 4,
    city: 'Yamanouchi',
    kinds: ['Travel'],
    title: 'Train to the ski house',
    summary:
      'Check out of Sumida by 10am. Booked shinkansen Tokyo to Nagano, then the J-Net car at 14:30. Check in to the ski house after 3pm.',
    logistics: [
      shinkansen.icCard,
      `${rentalCar.vehicle}. ${rentalCar.passengers} passengers. ${yen(rentalCar.yen)} paid at the counter. Booked through ${rentalCar.bookedThrough}. Free cancellation until ${rentalCar.cancelBy}.`,
      rentalCar.drivers,
      'Full group skips Fukuoka this day.',
    ],
    infoRows: [
      ...shinkansen.trains.map((train) => ({
        title: train.name,
        detail: `${train.detail} ${yen(train.yen)}.`,
        links: [publicLinks.ekiNet, publicLinks.tokyoStation],
        ticketId:
          train.name === 'Asama 639'
            ? 'shinkansen-asama-639-dec30'
            : 'shinkansen-asama-457-dec30',
      })),
      {
        title: `${rentalCar.company} rental car`,
        detail: `Pick up ${rentalCar.pickup} at ${rentalCar.shop}. Return ${rentalCar.dropoff} at the same shop.`,
        links: [publicLinks.jnet],
        ticketId: 'jnet-rental-car',
      },
    ],
    fun: ['House settle after check-in.'],
    lodging: [
      { stayId: 'sumida', action: 'Check out', when: 'By 10am' },
      { stayId: 'ski', action: 'Check in', when: 'After 3pm' },
    ],
    mapFocus: 'Yamanouchi',
    stayId: 'yamanouchi',
    stayLabel: skiWeek,
    jumpLabel: 'Wed 30',
  },
  {
    id: '2026-12-31',
    dateLabel: 'Thu 31',
    weekday: 'Thu',
    short: '31 Dec',
    dayNumber: 5,
    city: 'Yamanouchi',
    kinds: ['Ski'],
    title: 'Ski day + NYE at the ski house',
    summary: 'Ski day: Ryuoo or another nearby hill. Evening NYE at the ski house.',
    logistics: [],
    fun: [
      'Ski Ryuoo or a nearby hill.',
      'Evening NYE at the ski house.',
    ],
    infoRows: [
      {
        title: 'Ryuoo Ski Park',
        detail: 'Closest hill from the ski house.',
        links: [publicLinks.ryuooMap],
      },
    ],
    lodging: [],
    mapFocus: 'Yamanouchi',
    stayId: 'yamanouchi',
    stayLabel: skiWeek,
    jumpLabel: 'Thu 31',
  },
  {
    id: '2027-01-01',
    dateLabel: 'Fri 1',
    weekday: 'Fri',
    short: '1 Jan',
    dayNumber: 6,
    city: 'Yamanouchi',
    kinds: ['Ski'],
    title: 'Ski Shiga Kogen',
    summary:
      'Ski Shiga Kogen lower: Sun Valley, Hasuike, or Ichinose. Optional light shrine.',
    logistics: [],
    fun: [
      'Ski Shiga Kogen lower (Sun Valley → Hasuike / Ichinose).',
      'Optional light shrine. Onsen after.',
    ],
    infoRows: [
      {
        title: 'Shiga Kogen',
        detail: 'Lower areas: Sun Valley, Hasuike, or Ichinose.',
        links: [publicLinks.shigaMap],
      },
    ],
    lodging: [],
    mapFocus: 'Yamanouchi',
    stayId: 'yamanouchi',
    stayLabel: skiWeek,
    jumpLabel: 'Fri 1',
  },
  {
    id: '2027-01-02',
    dateLabel: 'Sat 2',
    weekday: 'Sat',
    short: '2 Jan',
    dayNumber: 7,
    city: 'Yamanouchi',
    kinds: [],
    title: 'Shibu Onsen night',
    summary:
      'Night in Shibu Onsen. Shiroganeya for 8 adults, with dinner and breakfast. Shibu Hotel for 2 guests, room only. The group arrives in 2 cars.',
    logistics: [
      `${shiroganeya.name} (${shiroganeya.nameJp}): ${shiroganeya.rooms}. ${shiroganeya.meals}. Check-in ${shiroganeya.checkIn}, dinner ${shiroganeya.dinner}. ${yen(shiroganeya.yen)} ${shiroganeya.pay.toLowerCase()}. ${shiroganeya.dinnerNote}`,
      `${shibuHotel.name} (${shibuHotel.nameJp}): ${shibuHotel.rooms}. Check-in ${shibuHotel.checkIn}, checkout ${shibuHotel.checkOut}. ${yen(shibuHotel.yen)} ${shibuHotel.pay.toLowerCase()}.`,
    ],
    infoRows: [
      {
        title: `${shiroganeya.name} (${shiroganeya.nameJp})`,
        detail: `${shiroganeya.guests} · ${shiroganeya.rooms} · check-in ${shiroganeya.checkIn} · ${yen(shiroganeya.yen)} ${shiroganeya.pay.toLowerCase()}. ${shiroganeya.dinnerNote}`,
        links: [publicLinks.shiroganeyaSite, publicLinks.shiroganeyaMap],
        ticketId: 'shiroganeya-jan2',
      },
      {
        title: `${shibuHotel.name} (${shibuHotel.nameJp})`,
        detail: `${shibuHotel.guests} · ${shibuHotel.rooms} · check-in ${shibuHotel.checkIn}, checkout ${shibuHotel.checkOut} · ${yen(shibuHotel.yen)} ${shibuHotel.pay.toLowerCase()}`,
        links: [publicLinks.shibuHotelSite, publicLinks.shibuHotelMap],
        ticketId: 'shibu-hotel-jan2',
      },
    ],
    fun: ['This is one night away from the ski house.'],
    lodging: [],
    mapFocus: 'Yamanouchi',
    stayId: 'yamanouchi',
    stayLabel: skiWeek,
    jumpLabel: 'Sat 2',
  },
  {
    id: '2027-01-03',
    dateLabel: 'Sun 3',
    weekday: 'Sun',
    short: '3 Jan',
    dayNumber: 8,
    city: 'Yamanouchi',
    kinds: [],
    title: 'Snow monkeys',
    summary: `${snowMonkeys.name}. ${snowMonkeys.tickets} booked, ${yen(snowMonkeys.yen)} total. ${snowMonkeys.hours}`,
    logistics: [
      snowMonkeys.ticketsNote,
      snowMonkeys.walk,
      `${shibuHotel.name} checkout is ${shibuHotel.checkOut}. ${shiroganeya.name} includes breakfast.`,
    ],
    infoRows: [
      {
        title: snowMonkeys.name,
        detail: `${snowMonkeys.tickets} · ${yen(snowMonkeys.yen)} total · ${snowMonkeys.hours}`,
        links: [publicLinks.monkeysSite, publicLinks.monkeysParking],
        ticketId: 'snow-monkey-jan3',
      },
    ],
    fun: [snowMonkeys.walk],
    lodging: [],
    mapFocus: 'Jigokudani',
    photo: {
      src: '/snow-monkeys.jpg',
      alt: 'Jigokudani snow monkeys',
      caption: 'Jigokudani snow monkeys',
    },
    stayId: 'yamanouchi',
    stayLabel: skiWeek,
    jumpLabel: 'Sun 3',
  },
  {
    id: '2027-01-04',
    dateLabel: 'Mon 4',
    weekday: 'Mon',
    short: '4 Jan',
    dayNumber: 9,
    city: 'Yamanouchi',
    kinds: ['Ski'],
    title: 'Ski day',
    summary: 'Ski day: Ryuoo or another nearby hill. Light day.',
    logistics: [
      'If sending ski bags back to Tokyo, confirm the house can accept a Yamato pickup (need 48–72h).',
    ],
    fun: ['Ski Ryuoo or a nearby hill.'],
    infoRows: [
      {
        title: 'Ryuoo Ski Park',
        detail: 'Or another nearby hill.',
        links: [publicLinks.ryuooMap],
      },
    ],
    lodging: [],
    mapFocus: 'Yamanouchi',
    stayId: 'yamanouchi',
    stayLabel: skiWeek,
    jumpLabel: 'Mon 4',
  },
  {
    id: '2027-01-05',
    dateLabel: 'Tue 5',
    weekday: 'Tue',
    short: '5 Jan',
    dayNumber: 10,
    city: 'Tokyo',
    kinds: [],
    title: 'Open day',
    summary:
      'Check out of the ski house by 10am. Return the J-Net car at 12:30, then Kagayaki 530 to Tokyo. Check in to KOKORO INN after 4pm.',
    logistics: [
      `Return the ${rentalCar.company} car at ${rentalCar.dropoff} at ${rentalCar.shop}.`,
      shinkansen.icCard,
    ],
    infoRows: [
      {
        title: 'Return the rental car',
        detail: `${rentalCar.dropoff} at ${rentalCar.shop}.`,
        links: [publicLinks.jnet],
        ticketId: 'jnet-rental-car',
      },
      {
        title: returnTrain.name,
        detail: `${returnTrain.detail} ${yen(returnTrain.yen)}.`,
        links: [publicLinks.ekiNet, publicLinks.naganoStation],
        ticketId: 'shinkansen-kagayaki-530-jan5',
      },
    ],
    fun: [],
    lodging: [
      { stayId: 'ski', action: 'Check out', when: 'By 10am' },
      { stayId: 'kokoro', action: 'Check in', when: 'After 4pm' },
    ],
    mapFocus: 'Tokyo',
    stayId: 'tokyo-2',
    stayLabel: tokyo2,
    jumpLabel: 'Tue 5',
  },
  {
    id: '2027-01-06',
    dateLabel: 'Wed 6',
    weekday: 'Wed',
    short: '6 Jan',
    dayNumber: 11,
    city: 'Tokyo',
    kinds: [],
    title: 'Ghibli Museum Mitaka tour with local guide (booked)',
    summary:
      'Booked GetYourGuide tour with Yummy Guide. English-speaking guide, about 1.5 hours, then free time. Entry time TBD. Night at KOKORO INN, Asakusa.',
    logistics: [
      'Night at KOKORO INN, Asakusa.',
      'Asakusa to Mitaka by train is about 1 hour: JR Chuo line to Mitaka, then about a 15 min walk along Tamagawa Josui, or the community bus.',
      'Meet outside the museum entrance, 1-1-83 Shimorenjaku, Mitaka, Tokyo 181-0013. No pickup. The tour ends at the museum.',
      'Entry time is TBD, set by Yummy Guide. Possible slots are 10:00, 11:00, 12:00, 13:00, 14:00, 15:00, or 16:00 JST. They message the meeting time once it is confirmed.',
      'The guide hands out tickets at the meeting point outside the entrance. Bring a passport or ID matching the booking name, comfy shoes, and cash plus a card.',
      'No food, drinks, or photos inside the museum.',
    ],
    infoRows: [
      {
        title: 'Ghibli Museum Mitaka',
        detail: 'Meet outside the entrance, 1-1-83 Shimorenjaku, Mitaka. 9 adults.',
        links: [publicLinks.ghibliSite, publicLinks.ghibliMap],
        ticketId: 'ghibli-tour-jan6',
      },
    ],
    fun: [
      'Booked via GetYourGuide, run by Yummy Guide. English-speaking guide, about 1.5 hours: guided highlights, then free time in the rooftop garden, cafe, and shop.',
      '9 adults.',
      'Afternoon kimono and a mid-size shrine still fit if the entry slot is a morning one.',
    ],
    lodging: [],
    mapFocus: 'Ghibli',
    stayId: 'tokyo-2',
    stayLabel: tokyo2,
    jumpLabel: 'Wed 6',
  },
  {
    id: '2027-01-07',
    dateLabel: 'Thu 7',
    weekday: 'Thu',
    short: '7 Jan',
    dayNumber: 12,
    city: 'Tokyo',
    kinds: [],
    title: 'Open day',
    summary: 'Open day.',
    logistics: [],
    fun: [],
    lodging: [],
    mapFocus: 'Tokyo',
    stayId: 'tokyo-2',
    stayLabel: tokyo2,
    jumpLabel: 'Thu 7',
  },
  {
    id: '2027-01-08',
    dateLabel: 'Fri 8',
    weekday: 'Fri',
    short: '8 Jan',
    dayNumber: 13,
    city: 'Tokyo',
    kinds: [],
    title: 'Open day',
    summary: 'Open day. Confirm the flight and collect bags.',
    logistics: ['Confirm the flight and collect bags.'],
    fun: [],
    lodging: [],
    mapFocus: 'Tokyo',
    stayId: 'tokyo-2',
    stayLabel: tokyo2,
    jumpLabel: 'Fri 8',
  },
  {
    id: '2027-01-09',
    dateLabel: 'Sat 9',
    weekday: 'Sat',
    short: '9 Jan',
    dayNumber: 14,
    city: 'Tokyo',
    kinds: [],
    title: 'Travel day',
    summary:
      'Travel day. Check out of KOKORO INN by 10am. Fly HND or NRT. The airport is an open decision.',
    logistics: ['Fly HND or NRT. The airport is an open decision.'],
    fun: [],
    lodging: [{ stayId: 'kokoro', action: 'Check out', when: 'By 10am' }],
    mapFocus: 'Tokyo',
    stayId: 'depart',
    stayLabel: depart,
    jumpLabel: 'Sat 9',
  },
]

export function groupDays(days: ItineraryDay[]): StayGroup[] {
  const groups: StayGroup[] = []
  for (const day of days) {
    const last = groups[groups.length - 1]
    if (last && last.id === day.stayId) last.days.push(day)
    else groups.push({ id: day.stayId, label: day.stayLabel, days: [day] })
  }
  return groups
}
