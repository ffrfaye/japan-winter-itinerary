export function yen(amount: number) {
  return `¥${amount.toLocaleString('en-US')}`
}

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
