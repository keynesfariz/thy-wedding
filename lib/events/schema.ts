import { https } from '@/lib/https';
import { Temporal } from '@js-temporal/polyfill';
import { z } from 'zod';
import { optionalLucideIcon } from './icons';
const decimal = z
  .string()
  .trim()
  .regex(/^[+-]?(?:\d+\.?\d*|\.\d+)$/)
  .transform(Number);
export const coordinates = z
  .string()
  .trim()
  .transform((value) => (value ? value.split(',') : null))
  .pipe(
    z
      .tuple([
        decimal.pipe(z.number().min(-90).max(90)),
        decimal.pipe(z.number().min(-180).max(180)),
      ])
      .nullable(),
  )
  .transform((pair) => ({
    venue_lat: pair?.[0] ?? null,
    venue_lng: pair?.[1] ?? null,
  }));

const required = z.string().trim().min(1);
const title = required.max(120);
export const googleMapsUrl = https.refine((value) => {
  const { hostname, pathname } = new URL(value);
  if (hostname === 'maps.google.com') return true;
  if (hostname === 'maps.app.goo.gl') return pathname.length > 1;
  return (
    /^(www\.)?google\.com$|^goo\.gl$/.test(hostname) &&
    /^\/maps(\/|$)/.test(pathname)
  );
}, 'Enter a Google Maps link');
const local = z.iso.datetime({ local: true }).refine((s) => !s.endsWith('Z'));
export function core(defaultZone: string) {
  return z
    .object({
      title,
      subtitle: z.string().max(240),
      visibility: z.enum(['public', 'invite_only']),
      start_at: local,
      end_at: z.union([local, z.literal('')]),
      until_finish: z.boolean(),
      timezone: z
        .string()
        .trim()
        .regex(/^([a-zA-Z][\w+./-]*)?$/),
      venue_name: z.string(),
      venue_address: z.string(),
      coordinates,
      google_maps_url: z.union([z.literal(''), googleMapsUrl]),
    })
    .transform(
      (
        { coordinates, timezone, start_at, end_at, until_finish, ...rest },
        ctx,
      ) => {
        try {
          const zone = timezone || defaultZone;
          new Intl.DateTimeFormat('en', { timeZone: zone });
          const instant = (value: string) =>
            Temporal.PlainDateTime.from(value)
              .toZonedDateTime(zone, { disambiguation: 'reject' })
              .toInstant();
          const start = instant(start_at);
          const end = !until_finish && end_at ? instant(end_at) : null;
          if (end && Temporal.Instant.compare(start, end) > 0)
            ctx.addIssue({
              code: 'custom',
              message: 'End must be at or after start.',
            });
          return {
            ...rest,
            ...coordinates,
            timezone: timezone || null,
            start_at: start.toString(),
            end_at: end?.toString() ?? null,
            until_finish,
          };
        } catch {
          ctx.addIssue({
            code: 'custom',
            message:
              'Check the IANA time zone and choose an unambiguous local time.',
          });
          return z.NEVER;
        }
      },
    );
}

const group = z.strictObject({
  description: z.string().optional(),
  photo_media_ids: z.array(z.uuid()).max(3),
});
export const dress = z
  .strictObject({
    title: z.string().optional(),
    summary: z.string().optional(),
    color_palette: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(6),
    women: group.optional(),
    men: group.optional(),
  })
  .refine((code) => {
    const ids = dressPhotos(code);
    return new Set(ids).size === ids.length;
  }, 'Choose distinct inspiration photos');
const item = { id: z.uuid(), title: required };
const time = z.iso.time({ precision: -1 });
export const rundownItem = z.strictObject({
  ...item,
  start_time: time,
  end_time: z.union([time, z.literal('')]).optional(),
  description: z.string().trim().optional(),
});
export type RundownItem = z.infer<typeof rundownItem>;

export const informationItem = z
  .strictObject({
    ...item,
    body: required,
    icon: optionalLucideIcon,
  })
  .transform(({ icon, ...rest }) => ({
    ...rest,
    ...(icon ? { icon } : {}),
  }));

export const travelBlock = z
  .strictObject({
    ...item,
    category: required,
    description: required,
    link_url: z.union([z.literal(''), https]).optional(),
    link_label: z.string().trim().optional(),
    icon: optionalLucideIcon,
  })
  .transform(({ link_url, link_label, icon, ...rest }) => ({
    ...rest,
    ...(link_url ? { link_url } : {}),
    ...(link_label ? { link_label } : {}),
    ...(icon ? { icon } : {}),
  }));

export type InformationItem = z.infer<typeof informationItem>;
export type TravelBlock = z.infer<typeof travelBlock>;

export const sections = {
  rundown_items: z.array(rundownItem),
  information_items: z.array(informationItem),
  travel_blocks: z.array(travelBlock),
};
export const labels = z
  .partialRecord(
    z.enum([
      'venue',
      'rundown',
      'information',
      'dress_code',
      'for_women',
      'for_men',
      'how_to_travel',
    ]),
    z.string().trim(),
  )
  .transform((value) =>
    Object.fromEntries(Object.entries(value).filter(([, label]) => label)),
  );
export const meal = z.object({
  label: title,
  description: z.string().max(240),
  is_active: z.boolean(),
});
export type Dress = z.infer<typeof dress>;

export function photoIds(value: unknown) {
  return dressPhotos(dress.safeParse(value).data);
}
function dressPhotos(code?: {
  women?: z.infer<typeof group>;
  men?: z.infer<typeof group>;
}) {
  return [code?.women, code?.men].flatMap(
    (group) => group?.photo_media_ids ?? [],
  );
}
