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
    { label: 'Invited Parties', value: kpis.invitedParties },
    { label: 'Attending Pax', value: kpis.attendingPax },
    { label: 'Declined', value: kpis.declinedParties },
    { label: 'Pending', value: kpis.pendingParties },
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
            <CardContent>
              <p className="font-heading text-3xl tabular-nums">{item.value}</p>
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
          Occasion &amp; Meal Breakdown
        </Button>
      </div>
    </div>
  );
}
