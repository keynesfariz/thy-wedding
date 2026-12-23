import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { HomePrototype } from './home-prototype';

export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <Suspense>
      <HomePrototype />
    </Suspense>
  );
}
