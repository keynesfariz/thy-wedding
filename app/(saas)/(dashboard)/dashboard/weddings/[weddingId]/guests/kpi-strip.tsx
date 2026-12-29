'use client';

import { BarChart3Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { GuestKpis } from '@/lib/guests/summary';

interface KpiStripProps {
  kpis: GuestKpis;
  onOpenBreakdown: () => void;
}

export function KpiStrip({ kpis, onOpenBreakdown }: KpiStripProps) {
  const items = [
    {
      label: 'Invited Parties',
      value: kpis.invitedParties,
      unit: kpis.invitedParties === 1 ? 'party' : 'parties',
    },
    {
      label: 'Attending People',
      value: kpis.attendingPax,
      unit: kpis.attendingPax === 1 ? 'person' : 'people',
    },
    {
      label: 'Declined',
      value: kpis.declinedParties,
      unit: kpis.declinedParties === 1 ? 'party' : 'parties',
    },
    {
      label: 'Awaiting RSVP',
      value: kpis.pendingParties,
      unit: kpis.pendingParties === 1 ? 'party' : 'parties',
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <Card key={item.label}>
            <CardHeader className="pb-2">
              <CardTitle>
                <span className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
                  {item.label}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-baseline gap-2">
              <p className="font-heading text-3xl tabular-nums">{item.value}</p>
              <span className="text-muted-foreground text-xs">{item.unit}</span>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenBreakdown}>
          <BarChart3Icon data-icon="inline-start" aria-hidden="true" />
          Event &amp; Meal Breakdown
        </Button>
      </div>
    </div>
  );
}
