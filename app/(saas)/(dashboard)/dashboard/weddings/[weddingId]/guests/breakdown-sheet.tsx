'use client';

import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import type { OccasionBreakdown } from '@/lib/guests/summary';

interface BreakdownSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  breakdown: OccasionBreakdown[];
}

export function BreakdownSheet({
  open,
  onOpenChange,
  breakdown,
}: BreakdownSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>Event &amp; Meal Breakdown</SheetTitle>
          <SheetDescription>
            Confirmed attendance, allocated capacity, and meal counts per Event.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-8 pb-8">
          {breakdown.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No Events configured yet. Add Events first.
            </p>
          ) : (
            breakdown.map((item) => (
              <section
                key={item.occasionId}
                className="flex flex-col gap-3 border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-base font-semibold">
                    {item.title}
                  </h3>
                  <Badge variant="secondary" className="tabular-nums">
                    {item.attendingPax} / {item.maxPaxTotal} people
                  </Badge>
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground text-xs">Invited</dt>
                    <dd className="font-medium tabular-nums">
                      {item.invitedParties}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Attending</dt>
                    <dd className="font-medium tabular-nums">
                      {item.attendingParties}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">Declined</dt>
                    <dd className="font-medium tabular-nums">
                      {item.declinedParties}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground text-xs">
                      Awaiting RSVP
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {item.pendingParties}
                    </dd>
                  </div>
                </dl>
                {item.meals.length > 0 && (
                  <>
                    <Separator />
                    <div className="flex flex-col gap-1.5">
                      <p className="text-muted-foreground text-xs font-medium uppercase">
                        Meal Totals
                      </p>
                      <ul className="flex flex-col gap-1 text-sm">
                        {item.meals.map((meal) => (
                          <li
                            key={meal.mealOptionId}
                            className="flex items-center justify-between gap-2">
                            <span>{meal.label}</span>
                            <Badge variant="outline" className="tabular-nums">
                              {meal.quantity}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}
              </section>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
