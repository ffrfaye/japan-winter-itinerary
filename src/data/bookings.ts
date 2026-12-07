export function yen(amount: number) {
  return `¥${amount.toLocaleString('en-US')}`
}

export type PublicLink = { label: string; href: string }

export function mapSearch(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

export const publicLinks = {
  ekiNet: {
    label: 'Eki-net boarding and IC card guide',
    href: 'https://www.eki-net.com/top/tr/guide/receive_geton/',
  },
  tokyoStation: {
    label: 'Tokyo Station on Google Maps',
    href: mapSearch('Tokyo Station'),
  },
  naganoStation: {
    label: 'Nagano Station on Google Maps',
    href: mapSearch('Nagano Station'),
  },
  jnet: {
    label: 'J-Net Nagano Station East Exit on Google Maps',
    href: mapSearch('J-Net 長野市七瀬3番地13'),
  },
  shiroganeyaSite: {
    label: 'Shiroganeya official site',
    href: 'https://shirokaneya.com/',
  },
  shiroganeyaMap: {
    label: 'Shiroganeya on Google Maps',
    href: mapSearch('渋白銀屋旅館 山ノ内町平穏2054'),
  },
  shibuHotelSite: {
    label: 'Shibu Hotel official site',
    href: 'https://www.shibuhotel.com/',
  },
  shibuHotelMap: {
    label: 'Shibu Hotel on Google Maps',
    href: mapSearch('渋ホテル 山ノ内町平穏2173'),
  },
  webket: {
    label: 'Snow monkey tickets on Webket',
    href: 'https://webket.jp/pc/ticket/index?fc=00480&ac=8001',
  },
  monkeysSite: {
    label: 'Jigokudani Yaen-koen official site',
    href: 'https://en.jigokudani-yaenkoen.co.jp/',
  },
  monkeysParking: {
    label: 'Kanbayashi parking and trailhead on Google Maps',
    href: mapSearch('上林温泉 スノーモンキーパーク駐車場'),
  },
  ghibliSite: {
    label: 'Ghibli Museum official site',
    href: 'https://www.ghibli-museum.jp/en/',
  },
  ghibliMap: {
    label: 'Ghibli Museum entrance on Google Maps',
    href: mapSearch('Ghibli Museum 1-1-83 Shimorenjaku Mitaka'),
  },
  sumidaMap: {
    label: 'Sumida house on Google Maps',
    href: mapSearch('35.72433,139.81932'),
  },
  skiMap: {
    label: 'Alpine Cottage on Google Maps',
    href: mapSearch('36.78421,138.4342'),
  },
  kokoroMap: {
    label: 'KOKORO INN on Google Maps',
    href: mapSearch('35.7176,139.79756'),
  },
  ryuooMap: {
    label: 'Ryuoo Ski Park on Google Maps',
    href: mapSearch('Ryuoo Ski Park'),
  },
  shigaMap: {
    label: 'Shiga Kogen on Google Maps',
    href: mapSearch('Shiga Kogen Ski Resort'),
  },
} as const satisfies Record<string, PublicLink>

export const stayMapLink = {
  sumida: publicLinks.sumidaMap,
  ski: publicLinks.skiMap,
  kokoro: publicLinks.kokoroMap,
} as const

export const shinkansen = {
  icCard:
    'E-tickets: each rider must link a transit IC card (Suica or similar) to the reservation before boarding.',
  trains: [
    {
      name: 'Asama 639',
      detail: 'Departs Tokyo 12:32, arrives Nagano 14:08. 3 adults.',
      yen: 25950,
      each: 8650,
    },
    {
      name: 'Asama 457',
      detail: 'Departs Tokyo 12:52, arrives Nagano 14:30. 2 adults.',
      yen: 17300,
      each: 8650,
    },
  ],
} as const

export const rentalCar = {
  company: 'J-Net',
  bookedThrough: 'Tabirai',
  pickup: 'Dec 30, 14:30',
  dropoff: 'Jan 5, 12:30',
  shop: 'J-Net Nagano Station East Exit shop (長野市七瀬3番地13)',
  vehicle: '4WD Impreza or Raize (J5 class) with snow tires',
  passengers: 3,
  yen: 113300,
  cancelBy: 'Dec 23',
  drivers:
    'Every driver needs a US driver\'s license, a 1949 Geneva International Driving Permit, and a passport.',
} as const

export const returnTrain = {
  name: 'Kagayaki 530',
  title: 'Kagayaki 530',
  detail: 'Departs Nagano 12:58, arrives Tokyo 14:20. 5 adults.',
  yen: 43250,
  each: 8650,
} as const

export const shiroganeya = {
  name: 'Shiroganeya',
  nameJp: '渋白銀屋旅館',
  area: 'Shibu Onsen, Yamanouchi',
  dates: 'Sat 2 Jan – Sun 3 Jan 2027',
  guests: '8 adults',
  rooms: '2 Japanese rooms',
  meals: 'Dinner and breakfast included',
  checkIn: '4pm',
  dinner: '6pm',
  yen: 148000,
  each: 18500,
  pay: 'Paid at the inn',
  cars: 'The group arrives in 2 cars.',
} as const

export const shibuHotel = {
  name: 'Shibu Hotel',
  nameJp: '渋ホテル',
  area: 'Shibu Onsen, Yamanouchi',
  dates: 'Sat 2 Jan – Sun 3 Jan 2027',
  guests: '2 guests',
  rooms: '1 superior twin, room only',
  checkIn: '4pm',
  checkOut: '11am',
  yen: 77000,
  each: 38500,
  pay: 'Paid at the hotel',
} as const

export const snowMonkeys = {
  name: 'Jigokudani Snow Monkey Park',
  tickets: '10 adult web tickets',
  yen: 8800,
  each: 880,
  hours: 'Open 9am to 4pm. Arrive by 3:30pm.',
  walk: 'About a 30-minute walk in the snow from the parking area.',
  ticketsNote: 'Tickets are in Faye\'s email. The group goes straight to the entrance gate.',
} as const
