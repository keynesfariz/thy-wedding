'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import type { GuestRecord, OccasionSummary } from '@/lib/guests/types';
import { createGuestAction, updateGuestAction } from './actions';

interface GuestFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  weddingId: string;
  defaultMaxPax: number;
  occasions: OccasionSummary[];
  guest: GuestRecord | null;
}

type MatrixState = Record<string, { invited: boolean; maxPax: number }>;

function buildInitialMatrix(
  occasions: OccasionSummary[],
  defaultMaxPax: number,
  guest: GuestRecord | null,
): MatrixState {
  const existing = new Map(
    (guest?.rsvps ?? []).map((rsvp) => [rsvp.occasion_id, rsvp.max_pax]),
  );
  const state: MatrixState = {};
  for (const occ of occasions) {
    state[occ.id] = {
      invited: guest ? existing.has(occ.id) : true,
      maxPax: existing.get(occ.id) ?? defaultMaxPax,
    };
  }
  return state;
}

function clampPax(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return 1;
  return Math.min(20, Math.max(1, parsed));
}

function OccasionMatrixField({
  occasions,
  defaultMaxPax,
  matrix,
  onToggle,
  onMaxPaxChange,
}: {
  occasions: OccasionSummary[];
  defaultMaxPax: number;
  matrix: MatrixState;
  onToggle: (occasionId: string, invited: boolean) => void;
  onMaxPaxChange: (occasionId: string, raw: string) => void;
}) {
  if (occasions.length === 0) {
    return (
      <FieldDescription>
        No Occasions exist yet. Add Occasions in Events to assign invitations.
      </FieldDescription>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {occasions.map((occ) => {
        const entry = matrix[occ.id] ?? {
          invited: false,
          maxPax: defaultMaxPax,
        };
        const paxId = `guest-pax-${occ.id}`;
        return (
          <div
            key={occ.id}
            className="flex flex-wrap items-center justify-between gap-3 border p-3">
            <label className="flex min-w-0 flex-1 items-center gap-2.5 text-sm font-medium">
              <Checkbox
                checked={entry.invited}
                onCheckedChange={(checked) =>
                  onToggle(occ.id, checked === true)
                }
              />
              <span className="truncate">{occ.title}</span>
            </label>
            <div className="flex items-center gap-2">
              <label htmlFor={paxId} className="text-muted-foreground text-xs">
                Max pax
              </label>
              <Input
                id={paxId}
                type="number"
                min={1}
                max={20}
                disabled={!entry.invited}
                value={String(entry.maxPax)}
                onChange={(e) => onMaxPaxChange(occ.id, e.target.value)}
                className="w-20 tabular-nums"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function formCopy(isEdit: boolean) {
  return isEdit
    ? {
        title: 'Edit Guest',
        description: 'Update guest details and per-Occasion seat allocations.',
        submit: 'Save Changes',
        success: 'Guest updated',
      }
    : {
        title: 'Add Guest',
        description:
          'A unique 12-character RSVP Token will be generated automatically.',
        submit: 'Create Guest',
        success: 'Guest added with RSVP Token',
      };
}

function buildGuestPayload(
  fields: { display_name: string; phone: string; group_label: string },
  occasions: OccasionSummary[],
  matrix: MatrixState,
  defaultMaxPax: number,
) {
  return {
    ...fields,
    occasions: occasions
      .filter((o) => matrix[o.id]?.invited)
      .map((o) => ({
        occasion_id: o.id,
        max_pax: matrix[o.id]?.maxPax ?? defaultMaxPax,
      })),
  };
}

function patchMatrixEntry(
  prev: MatrixState,
  occasionId: string,
  defaultMaxPax: number,
  patch: Partial<{ invited: boolean; maxPax: number }>,
): MatrixState {
  const existing = prev[occasionId] ?? { invited: true, maxPax: defaultMaxPax };
  return { ...prev, [occasionId]: { ...existing, ...patch } };
}

async function persistGuest(
  weddingId: string,
  guest: GuestRecord | null,
  payload: ReturnType<typeof buildGuestPayload>,
  successTitle: string,
): Promise<string | null> {
  const result = guest
    ? await updateGuestAction(weddingId, guest.id, payload)
    : await createGuestAction(weddingId, payload);
  if (result.error) return result.error;
  toast({ type: 'success', title: successTitle });
  return null;
}

interface BasicFields {
  display_name: string;
  phone: string;
  group_label: string;
}

function GuestBasicFields({
  fields,
  onChange,
}: {
  fields: BasicFields;
  onChange: (patch: Partial<BasicFields>) => void;
}) {
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="guest-display-name">Display Name</FieldLabel>
        <Input
          id="guest-display-name"
          required
          maxLength={120}
          value={fields.display_name}
          placeholder="e.g. Budi Santoso & Family"
          onChange={(e) => onChange({ display_name: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="guest-phone">Phone (optional)</FieldLabel>
        <Input
          id="guest-phone"
          maxLength={40}
          value={fields.phone}
          placeholder="e.g. 08123456789"
          onChange={(e) => onChange({ phone: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="guest-group-label">
          Group Label (optional)
        </FieldLabel>
        <Input
          id="guest-group-label"
          maxLength={60}
          value={fields.group_label}
          placeholder="e.g. Family, Office, College"
          onChange={(e) => onChange({ group_label: e.target.value })}
        />
      </Field>
    </FieldGroup>
  );
}

function initialBasicFields(guest: GuestRecord | null): BasicFields {
  return {
    display_name: guest?.display_name ?? '',
    phone: guest?.phone ?? '',
    group_label: guest?.group_label ?? '',
  };
}

export function GuestFormSheet({
  open,
  onOpenChange,
  weddingId,
  defaultMaxPax,
  occasions,
  guest,
}: GuestFormSheetProps) {
  const [fields, setFields] = useState<BasicFields>(() =>
    initialBasicFields(guest),
  );
  const [matrix, setMatrix] = useState<MatrixState>(() =>
    buildInitialMatrix(occasions, defaultMaxPax, guest),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const copy = formCopy(guest !== null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const payload = buildGuestPayload(fields, occasions, matrix, defaultMaxPax);
    startTransition(async () => {
      const nextError = await persistGuest(
        weddingId,
        guest,
        payload,
        copy.success,
      );
      setError(nextError);
      if (!nextError) onOpenChange(false);
    });
  }

  function handleFieldPatch(patch: Partial<BasicFields>) {
    setFields((prev) => ({ ...prev, ...patch }));
  }

  function handleToggleOccasion(id: string, invited: boolean) {
    setMatrix((prev) => patchMatrixEntry(prev, id, defaultMaxPax, { invited }));
  }

  function handlePaxChange(id: string, raw: string) {
    setMatrix((prev) =>
      patchMatrixEntry(prev, id, defaultMaxPax, { maxPax: clampPax(raw) }),
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader>
            <SheetTitle>{copy.title}</SheetTitle>
            <SheetDescription>{copy.description}</SheetDescription>
          </SheetHeader>

          <div className="flex flex-1 flex-col gap-6 px-8 pb-6">
            <GuestBasicFields fields={fields} onChange={handleFieldPatch} />

            <FieldSet>
              <FieldLegend>Invited Occasions &amp; Max Pax</FieldLegend>
              <OccasionMatrixField
                occasions={occasions}
                defaultMaxPax={defaultMaxPax}
                matrix={matrix}
                onToggle={handleToggleOccasion}
                onMaxPaxChange={handlePaxChange}
              />
            </FieldSet>

            {error && <FieldError>{error}</FieldError>}
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? 'Saving…' : copy.submit}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
