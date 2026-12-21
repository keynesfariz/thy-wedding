'use client';

import { useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { toast } from '@/components/ui/toast';
import { formatAdminTimestamp } from '@/lib/admin/format';
import type { AdminCreditTxRow } from '@/lib/admin/weddings';
import { adminAdjustCreditsAction } from './actions';

export function CreditAdjustmentForm({
  bucket,
  targetId,
  idPrefix,
  title,
  defaultDelta,
  notePlaceholder,
  submitLabel,
  successPrefix,
}: {
  bucket: 'user_wallet' | 'wedding_starter';
  targetId: string;
  idPrefix: string;
  title: string;
  defaultDelta: string;
  notePlaceholder: string;
  submitLabel: string;
  successPrefix: string;
}) {
  const [delta, setDelta] = useState(defaultDelta);
  const [reason, setReason] = useState<'admin_grant' | 'admin_adjustment'>(
    'admin_grant',
  );
  const [note, setNote] = useState('');
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await adminAdjustCreditsAction({
        bucket,
        delta: Number.parseInt(delta, 10),
        reason,
        note,
        ...(bucket === 'user_wallet'
          ? { userId: targetId }
          : { weddingId: targetId }),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${successPrefix} New balance: ${result.newBalance}.`);
      setNote('');
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-delta`}>Credit Delta</FieldLabel>
          <Input
            id={`${idPrefix}-delta`}
            type="number"
            required
            value={delta}
            onChange={(event) => setDelta(event.target.value)}
          />
          <FieldDescription>
            Positive to grant, negative to deduct (balance cannot go below 0).
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-reason`}>Reason</FieldLabel>
          <NativeSelect
            id={`${idPrefix}-reason`}
            value={reason}
            onChange={(event) =>
              setReason(
                event.target.value as 'admin_grant' | 'admin_adjustment',
              )
            }>
            <NativeSelectOption value="admin_grant">
              Admin Grant
            </NativeSelectOption>
            <NativeSelectOption value="admin_adjustment">
              Admin Adjustment
            </NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-note`}>Audit Note</FieldLabel>
          <Input
            id={`${idPrefix}-note`}
            required
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={notePlaceholder}
          />
        </Field>
      </FieldGroup>
      <Button type="submit" size="sm" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}

export function CreditTransactionList({
  transactions,
}: {
  transactions: AdminCreditTxRow[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">
        AI Credit Transactions ({transactions.length})
      </h3>
      {transactions.length === 0 ? (
        <p className="text-muted-foreground text-xs">
          No credit transactions yet.
        </p>
      ) : (
        <ul className="divide-y rounded-md border">
          {transactions.map((tx) => (
            <li key={tx.id} className="flex flex-col gap-1 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary">{tx.reason}</Badge>
                <span className="font-medium tabular-nums">
                  {tx.delta > 0 ? `+${tx.delta}` : tx.delta} ({tx.bucket})
                </span>
              </div>
              <span className="text-muted-foreground">
                {formatAdminTimestamp(tx.created_at)}
              </span>
              {tx.note && <p className="text-foreground">{tx.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
