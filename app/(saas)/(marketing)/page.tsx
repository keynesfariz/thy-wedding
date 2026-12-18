import { AccountLink } from './account-link';
import Link from 'next/link';

import { Button } from '@/components/ui/button';

export default function MarketingHomePage() {
  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-16">
      <div className="flex flex-col gap-3">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          ThyWedding
        </h1>
        <p className="text-muted-foreground max-w-2xl text-base">
          Build, style, and publish editorial digital wedding invitations with
          Smart RSVP, Shared Gallery inspiration, and isolated invitation
          rendering.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <AccountLink primary />
        <Button variant="outline" render={<Link href="/gallery" />}>
          Browse Shared Gallery
        </Button>
      </div>
    </section>
  );
}
