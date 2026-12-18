import { Temporal } from '@js-temporal/polyfill';
import { z } from 'zod';
import { validSlug } from './slug';

export const zones = [
  ...new Set(['UTC', ...Intl.supportedValuesOf('timeZone')]),
];

export function settings(wedding: {
  slug: string;
  published_at: string | null;
}) {
  return z
    .strictObject({
      initial: z.literal(
        wedding.slug,
        'The URL changed. Refresh and try again.',
      ),
      slug: (wedding.published_at !== null
        ? z.never('Slug locked after first publication.')
        : z
            .string()
            .refine(
              validSlug,
              'Use 3–80 lowercase letters or numbers separated by single hyphens.',
            )
      ).optional(),
      locale: z.enum(['en', 'id']),
      default_timezone: z
        .string()
        .refine((zone) => zones.includes(zone), 'Choose a time zone.'),
      default_max_pax: z
        .number()
        .refine(
          (n) => Number.isInteger(n) && n >= 1 && n <= 20,
          'Choose a guest limit between 1 and 20.',
        ),
      opening_cover_enabled: z.boolean(),
      og_image_media_id: z.uuid().nullable(),
      rsvp_deadline: z.union([
        z.literal(''),
        z.iso
          .datetime({ local: true, precision: -1 })
          .refine((s) => !s.endsWith('Z')),
      ]),
    })
    .transform(({ rsvp_deadline, ...fields }, ctx) => {
      try {
        return {
          ...fields,
          rsvp_deadline: rsvp_deadline
            ? Temporal.PlainDateTime.from(rsvp_deadline)
                .toZonedDateTime(fields.default_timezone, {
                  disambiguation: 'reject',
                })
                .toInstant()
                .toString()
            : null,
        };
      } catch {
        ctx.addIssue({
          code: 'custom',
          message: 'Choose an unambiguous deadline in the selected time zone.',
        });
        return z.NEVER;
      }
    });
}
