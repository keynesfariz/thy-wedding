'use client';

import { ExternalLink } from 'lucide-react';
import {
  createSerializer,
  parseAsString,
  parseAsStringLiteral,
  useQueryState,
} from 'nuqs';
import { useHydrated } from '@/components/invitation/overlays';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';

const guestsUrl = createSerializer({ occasionId: parseAsString });

export function OccasionRsvpLink({
  weddingId,
  occasionId,
}: {
  weddingId: string;
  occasionId: string;
}) {
  return (
    <Button
      variant="outline"
      render={
        <a
          href={guestsUrl(
            '/dashboard/weddings/' + encodeURIComponent(weddingId) + '/guests',
            { occasionId },
          )}
          target="_blank"
          rel="noopener noreferrer"
        />
      }>
      View RSVP
      <ExternalLink data-icon="inline-end" aria-hidden="true" />
    </Button>
  );
}

export function useOccasionFilter(occasions: { id: string }[]) {
  const allowed = occasions.map((o) => o.id);
  return useQueryState(
    'occasionId',
    parseAsStringLiteral(allowed).withDefault('all'),
  );
}

export function OccasionFilter({
  occasions,
  value,
  onChange,
}: {
  occasions: { id: string; title: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const ready = useHydrated();
  return (
    <NativeSelect
      aria-label="Filter by Occasion"
      id="occasion-filter"
      disabled={!ready}
      value={value}
      onChange={(e) => onChange(e.target.value)}>
      <NativeSelectOption value="all">All Occasions</NativeSelectOption>
      {occasions.map((occ) => (
        <NativeSelectOption key={occ.id} value={occ.id}>
          {occ.title}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
