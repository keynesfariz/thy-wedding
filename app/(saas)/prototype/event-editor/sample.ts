import { z } from 'zod';
import { Temporal } from '@js-temporal/polyfill';
import { eventLabels } from '@/components/invitation/occasion';

const dateSchema = z.iso.date();
export function validDate(value: unknown): value is string {
  return dateSchema.safeParse(value).success;
}
export const zone = 'Asia/Jakarta';
export const blank = {
  title: '',
  subtitle: '',
  visibility: 'Public',
  date: '',
  start: '',
  timezone: '',
  ending: 'No end time',
  later: '',
  end: '',
  venue: '',
  address: '',
  link: '',
  coordinates: '',
};
export type Details = typeof blank;
export const groups = ['for_women', 'for_men'] as const;
export type Group = (typeof groups)[number];
export const shared = {
  title: 'Garden formal',
  summary:
    'Choose soft blues, greens or navy. Flat shoes work best on the lawn.',
  colors: ['#acc9d6', '#758d7c', '#21344c'],
  for_women: {
    description: 'Flowing dresses or jumpsuits',
    photos: ['Powder blue dress'],
  },
  for_men: {
    description: 'Lightweight suits',
    photos: ['Green suit', 'Navy suit'],
  },
};
export type Dress = typeof shared;
const photos: Record<string, string> = {
  'Powder blue dress': '1539008835657-9e8e9680c956',
  'Green suit': '1593032465175-481ac7f401a0',
  'Plum dress': '1566174053879-31528523f8ae',
  'Navy suit': '1507679799987-c73779587ccf',
  'Checked suit': '1594938298603-c8148c4dae35',
  'Red gown': '1595777457583-95e059d581b8',
  'Blue jacket': '1617137968427-85924c800a22',
  'White dress': '1515372039744-b8f02a3ae446',
};
export const library = Object.fromEntries(
  Object.entries(photos).map(([name, id]) => [
    name,
    'https://images.unsplash.com/photo-' + id + '?w=220&h=265&fit=crop',
  ]),
);
export type Labels = ReturnType<typeof eventLabels>;
export function preview(overrides: Partial<Labels>, locale = 'id') {
  return eventLabels({ locale, occasion_labels: overrides } as Parameters<
    typeof eventLabels
  >[0]);
}
export const emptyItem = {
  id: '',
  title: '',
  start: '',
  end: '',
  description: '',
  category: '',
  icon: '',
  link: '',
  available: true,
  selections: 0,
};
export type Item = typeof emptyItem;
export const collections = [
  'Rundown',
  'Guest Information',
  'Travel',
  'Meal Options',
] as const;
export type Collection = (typeof collections)[number];
export type Occasion = {
  id: string;
  order: number;
  details: Details;
  dress: Dress | null;
  items: Record<Collection, Item[]>;
};
export function create(details: Details, order: number): Occasion {
  return {
    id: 'event-' + order,
    order,
    details,
    dress: null,
    items: {
      Rundown: [],
      'Guest Information': [],
      Travel: [],
      'Meal Options': [],
    },
  };
}
function sample(
  order: number,
  title: string,
  start: string,
  venue: string,
  extra: Partial<Details> = {},
) {
  const row = create(
    { ...blank, date: '2027-06-12', title, start, venue, ...extra },
    order,
  );
  row.items.Rundown = [
    { ...emptyItem, id: 'arrival', title: 'Guest arrival', start },
    {
      ...emptyItem,
      id: 'welcome',
      title: 'Welcome speech',
      start: Temporal.PlainTime.from(start)
        .add({ minutes: 15 })
        .toString({ smallestUnit: 'minute' }),
    },
  ];
  row.items['Guest Information'] = [
    {
      ...emptyItem,
      id: 'parking',
      icon: 'CircleParking',
      title: 'Parking',
      description: 'Valet parking is available at the main entrance.',
    },
  ];
  row.items.Travel = [
    {
      ...emptyItem,
      id: 'bus',
      icon: 'Bus',
      title: 'Hotel shuttle',
      category: 'Transport',
      description: 'Meet in the hotel lobby 30 minutes before the event.',
    },
  ];
  return row;
}
const dinner = sample(2, 'Reception', '18:30', 'Glasshouse', {
  ending: 'Same day',
  end: '22:00',
  address: 'Jl. Dharmawangsa Raya, Jakarta',
  coordinates: '-6.2575, 106.8025',
});
dinner.items.Rundown.push(
  {
    ...emptyItem,
    id: 'toast',
    title: 'Family toast',
    start: '19:00',
    end: '19:15',
  },
  { ...emptyItem, id: 'dinner', title: 'Dinner', start: '19:15', end: '20:30' },
  { ...emptyItem, id: 'dance', title: 'First dance', start: '20:30' },
);
dinner.items['Meal Options'] = [
  { ...emptyItem, id: 'fish', title: 'Grilled sea bass', selections: 12 },
  { ...emptyItem, id: 'rice', title: 'Mushroom rice', selections: 5 },
];
export const examples = [
  sample(0, 'Welcome dinner', '19:00', 'The Courtyard', {
    date: '2027-06-11',
    visibility: 'Private',
  }),
  sample(1, 'Akad Nikah', '09:00', 'Jasmine Hall', { ending: 'Until finish' }),
  dinner,
  {
    ...sample(3, 'After party', '23:00', 'Rooftop lounge', {
      visibility: 'Private',
      ending: 'Later date',
      later: '2027-06-13',
      end: '01:00',
    }),
    dress: {
      ...shared,
      title: 'Cocktail',
      summary: 'Deep jewel tones welcome.',
      colors: ['#6e294e', '#0a5145'],
      for_women: { description: 'Cocktail dresses', photos: ['Plum dress'] },
    },
  },
];
export function instant(date: string, time: string, timezone: string) {
  try {
    return Temporal.PlainDateTime.from(date + 'T' + time).toZonedDateTime(
      timezone || zone,
      { disambiguation: 'reject' },
    ).epochMilliseconds;
  } catch {
    return NaN;
  }
}
export function chronological(rows: Occasion[]) {
  return rows
    .map((row) => ({
      ...row,
      at: instant(row.details.date, row.details.start, row.details.timezone),
    }))
    .sort(
      (a, b) => a.at - b.at || a.order - b.order || a.id.localeCompare(b.id),
    );
}
export function day(date: string) {
  return Temporal.PlainDate.from(date).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
export function hours(d: Details) {
  const ends: Record<string, string> = {
    'No end time': '',
    'Until finish': ' · Until finish',
    'Later date': ' – ' + d.end + ' (' + (d.later && day(d.later)) + ')',
    'Same day': ' – ' + d.end,
  };
  return d.start + ends[d.ending] + ' · ' + (d.timezone || zone);
}

export const invitations = [
  {
    name: 'Nadia Putri',
    attending: ['event-0', 'event-1', 'event-2'],
    pending: ['event-3'],
  },
  { name: 'Rafi Pratama', attending: ['event-2', 'event-3'], pending: [] },
  { name: 'Sari Wijaya', attending: ['event-1'], pending: ['event-2'] },
  { name: 'Kevin Tan', attending: ['event-3'], pending: ['event-0'] },
];
