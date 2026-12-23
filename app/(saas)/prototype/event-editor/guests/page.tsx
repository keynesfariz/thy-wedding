import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { GuestPreview } from './preview';

export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <Suspense>
      <NuqsAdapter>
        <GuestPreview />
      </NuqsAdapter>
    </Suspense>
  );
}
