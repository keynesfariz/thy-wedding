import { createSerializer, parseAsString, parseAsStringLiteral } from 'nuqs';
import { invitationSentOptions, rsvpStatusOptions } from '@/lib/guests/types';

export const guestFilterParams = {
  search: parseAsString.withDefault(''),
  group: parseAsString.withDefault(''),
  occasionId: parseAsString.withDefault('all'),
  status: parseAsStringLiteral(
    rsvpStatusOptions.map((o) => o.value),
  ).withDefault('all'),
  sent: parseAsStringLiteral(
    invitationSentOptions.map((o) => o.value),
  ).withDefault('all'),
};

export const guestFilterUrlKeys = { search: 'query' } as const;

export const serializeGuestFilters = createSerializer(guestFilterParams, {
  urlKeys: guestFilterUrlKeys,
});
