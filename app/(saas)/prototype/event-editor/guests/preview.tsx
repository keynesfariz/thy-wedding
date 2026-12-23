'use client';

import { useSearchParams } from 'next/navigation';
import { OccasionFilter, useOccasionFilter } from '@/components/occasion-rsvp';
import { PageHeader } from '@/components/saas-page-header';
import { Label } from '@/components/ui/label';
import { examples } from '../sample';
import { SampleGuests } from '../schedule';

export function GuestPreview() {
  const id = useSearchParams().get('occasionId');
  const options = examples.map((row) => ({
    id: row.id,
    title: row.details.title,
  }));
  if (id && /^event-\d+$/.test(id) && !options.some((row) => row.id === id)) {
    options.push({ id, title: 'New event' });
  }
  const [occasionId, select] = useOccasionFilter(options);
  return (
    <main className="mx-auto grid max-w-5xl gap-5 px-4 py-6 sm:px-8">
      <PageHeader
        title="Guests & RSVP"
        description="Alya & Dimas · Read-only prototype"
      />
      <div className="grid gap-2 sm:w-64">
        <Label htmlFor="occasion-filter">Filter by Occasion</Label>
        <OccasionFilter
          occasions={options}
          value={occasionId}
          onChange={select}
        />
      </div>
      <SampleGuests occasionId={occasionId} />
    </main>
  );
}
