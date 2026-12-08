import { itineraryDays, type ItineraryDay } from '@/data/days'
import { stayForNight, stayOrder, stays, type Stay, type StayId } from '@/data/stays'
import { mapPlaces } from '@/lib/map-focus'
import { ryuooStations } from '@/data/ryuoo-ropeway'

export type LandmarkKind =
  | 'tower' | 'temple' | 'museum' | 'planets' | 'borderless'
  | 'haneda' | 'narita' | 'sumida-house' | 'asakusa-inn'
  | 'alpine-cottage' | 'ropeway' | 'spring' | 'ski' | 'woodland-lift'

export type AtlasPlace = {
  id: string
  name: string
  lat: number
  lng: number
  kind: LandmarkKind
  detail: string
  source: string
}

export type ArcPath = 'tokyo' | 'yomase' | 'asakusa'
export type AtlasChapter = ArcPath | 'japan'

export type AtlasStop = {
  path: ArcPath
  arcTitle: string
  id: StayId
  name: string
  region: 'tokyo' | 'yomase'
  regionLabel: string
  description: string
  lat: number
  lng: number
  stay: Stay
  days: ItineraryDay[]
  places: AtlasPlace[]
}

// Lodging uses the neighborhood coordinates in stays.ts. The points below
// locate public landmarks or a representative part of a larger ski area.
const chapters: Record<StayId, Pick<AtlasStop, 'path' | 'arcTitle' | 'name' | 'region' | 'regionLabel' | 'description' | 'places'>> = {
  sumida: {
    path: 'tokyo', arcTitle: 'Tokyo pt 1', name: 'Sumida', region: 'tokyo', regionLabel: 'Tokyo',
    description: 'Skytree rises south of your Sumida stay on the same side of the river. Asakusa, your base on the return leg, is on the opposite bank.',
    places: [
      {
        id: 'skytree', name: 'Tokyo Skytree', kind: 'tower', lat: 35.71010, lng: 139.81070,
        detail: 'Look south from your Sumida stay for the 634 m tower. Across the Sumida River to the west, Sensō-ji’s five-story pagoda marks Asakusa.',
        source: 'https://www.tokyo-skytree.jp/about/outline/',
      },
      {
        id: 'planets', name: 'teamLab Planets', kind: 'planets', lat: 35.649261, lng: 139.789645,
        detail: 'An option for Dec 29. Planets sits beside Shin-Toyosu Station on reclaimed land in Tokyo Bay. Follow the edge of Toyosu southwest from the museum to the open harbor.',
        source: 'https://www.teamlab.art/e/planets/',
      },
      {
        id: 'borderless', name: 'teamLab Borderless', kind: 'borderless', lat: 35.6621333, lng: 139.7409009,
        detail: 'The other teamLab option for Dec 29 is in Azabudai Hills, about 5 km west of Planets in a straight line. Find Borderless underground on level B1 of Garden Plaza B.',
        source: 'https://www.teamlab.art/en/e/tokyo/',
      },
    ],
  },
  ski: {
    path: 'yomase', arcTitle: 'Skiing', name: 'Yomase', region: 'yomase', regionLabel: 'Yamanouchi, Nagano',
    description: 'The cottage marks your approximate base in Yomase. Ryuoo’s lower ropeway station is about 2 km east across the valley in a straight line. Shiga Kogen lies up in the highlands to the southeast.',
    places: [
      {
        id: 'ryuoo', name: 'Ryuoo Ski Park', kind: 'ropeway', ...ryuooStations.lower,
        detail: 'A nearby ski option for Dec 31 or Jan 4. Follow the cable uphill from the red gondola at the lower station to SORA terrace at 1,770 m.',
        source: 'https://www.ryuoo.com/winter/facility/',
      },
      {
        id: 'shiga', name: 'Shiga Kogen', kind: 'ski', lat: 36.718, lng: 138.493,
        detail: 'The New Year’s Day ski plan starts in the lower areas. The lift marks Hasuike, one of several choices across the highlands. Biwaike Pond lies just northwest of it, above the valley at Jigokudani.',
        source: 'https://shigakogen-ski.or.jp/assets/pdf/shigakogen_map_eng.pdf',
      },
      {
        id: 'jigokudani', name: 'Jigokudani', kind: 'spring', lat: mapPlaces.Jigokudani.lat, lng: mapPlaces.Jigokudani.lng,
        detail: 'The Jan 3 visit is booked. The path follows the Yokoyu River into a steep valley below Shiga Kogen. Wild macaques gather around the hot springs here at roughly 850 m.',
        source: 'https://en.jigokudani-yaenkoen.co.jp/about/',
      },
      {
        id: 'madarao', name: 'Madarao', kind: 'woodland-lift', lat: 36.8525, lng: 138.2897,
        detail: 'A possible ski day, not the Jan 3 plan. The wooded ski bowl sits below Mount Madarao, northwest of Yomase across the valley near Iiyama.',
        source: 'https://www.madarao.jp/en',
      },
    ],
  },
  kokoro: {
    path: 'asakusa', arcTitle: 'Tokyo pt 2', name: 'Asakusa', region: 'tokyo', regionLabel: 'Tokyo',
    description: 'Your Asakusa stay and the pagoda at Sensō-ji are both on the west bank of the Sumida River. The temple is just southwest of your stay.',
    places: [
      {
        id: 'sensoji', name: 'Sensō-ji', kind: 'temple', lat: 35.714108, lng: 139.796032,
        detail: 'Sensō-ji’s five-story pagoda marks the temple grounds near your Asakusa inn. Across the Sumida River to the east, Tokyo Skytree rises above the opposite bank.',
        source: 'https://www.senso-ji.jp/english/',
      },
      {
        id: 'ghibli', name: 'Ghibli Museum', kind: 'museum', lat: 35.696262, lng: 139.570462,
        detail: 'The Jan 6 guided visit is booked. Ghibli Museum is about 21 km west of your Asakusa stay in a straight line. It sits on the southwest side of Inokashira Park, with the pond to the northeast.',
        source: 'https://www.ghibli-museum.jp/en/welcome/',
      },
    ],
  },
}

function stayIdForDay(day: ItineraryDay): StayId | null {
  // On departure day the checkout is the last place in the itinerary.
  return stayForNight(day.id) ?? day.lodging.find(stop => stop.action === 'Check out')?.stayId ?? null
}

export const atlasStops: AtlasStop[] = stayOrder.map(id => ({
  id, ...chapters[id], stay: stays[id], lat: stays[id].lat, lng: stays[id].lng,
  days: itineraryDays.filter(day => stayIdForDay(day) === id),
}))

export function chapterFromHash(hash: string): AtlasChapter | undefined {
  if (hash === '#itinerary/japan') return 'japan'
  return atlasStops.find(stop => hash === '#itinerary/' + stop.path)?.path
}

// The airport pins mark the Terminal 3 apron at Haneda and Terminal 1 at Narita.
// Both Tokyo chapters share them as regional reference points.
export const tokyoAirports: AtlasPlace[] = [
  {
    id: 'haneda', name: 'Haneda (HND)', kind: 'haneda', lat: 35.54818, lng: 139.76591,
    detail: 'Haneda sits south of both stays. The city lies west of the runway, with Tokyo Bay along the airfield’s eastern edge. The Keikyu Line and Tokyo Monorail connect the terminals to the city.',
    source: 'https://www.tokyo-haneda.com/en/access/train/index.html',
  },
  {
    id: 'narita', name: 'Narita (NRT)', kind: 'narita', lat: 35.762516, lng: 140.387314,
    detail: 'Narita’s runway sits inland in Chiba, about 51 km east of your Sumida stay in a straight line. Keisei and JR trains connect the airport to Tokyo.',
    source: 'https://www.narita-airport.jp/en/access/train/',
  },
]

export const tokyoStops = atlasStops.filter(stop => stop.region === 'tokyo')
export const tokyoLandmarks = tokyoStops.flatMap(stop => stop.places)

// The symbol order determines the cells of the map key's 3 × 3 sprite.
export const tokyoSymbols: { id: string; model: LandmarkKind }[] = [
  ...[...tokyoLandmarks, ...tokyoAirports].map(place => ({ id: place.id, model: place.kind })),
  { id: 'sumida', model: 'sumida-house' },
  { id: 'kokoro', model: 'asakusa-inn' },
]
