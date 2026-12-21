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
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { formatAdminTimestamp } from '@/lib/admin/format';
import type { AdminCreditTxRow, AdminUserRecord } from '@/lib/admin/weddings';
import { adminAdjustCreditsAction } from './actions';

function WalletCreditForm({ user }: { user: AdminUserRecord }) {
  const [delta, setDelta] = useState('10');
  const [reason, setReason] = useState<'admin_grant' | 'admin_adjustment'>(
    'admin_grant',
  );
  const [note, setNote] = useState('');
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await adminAdjustCreditsAction({
        bucket: 'user_wallet',
        delta: Number.parseInt(delta, 10),
        reason,
        note,
        userId: user.id,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Wallet credits adjusted. New balance: ${result.newBalance}.`,
      );
      setNote('');
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Adjust Personal Wallet Credits</h3>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="wallet-delta">Credit Delta</FieldLabel>
          <Input
            id="wallet-delta"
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
          <FieldLabel htmlFor="wallet-reason">Reason</FieldLabel>
          <NativeSelect
            id="wallet-reason"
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
          <FieldLabel htmlFor="wallet-note">Audit Note</FieldLabel>
          <Input
            id="wallet-note"
            required
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Reason for wallet adjustment"
          />
        </Field>
      </FieldGroup>
      <Button type="submit" size="sm" disabled={pending}>
        Apply Wallet Credit Adjustment
      </Button>
    </form>
  );
}

export function UserDetailSheet({
  user,
  creditTransactions,
  onClose,
}: {
  user: AdminUserRecord | null;
  creditTransactions: AdminCreditTxRow[];
  onClose: () => void;
}) {
  return (
    <Sheet
      open={Boolean(user)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {user?.display_name || user?.email || 'User Profile'}
          </SheetTitle>
          <SheetDescription>
            {user?.email ?? 'No email available'} · Joined{' '}
            {formatAdminTimestamp(user?.created_at)}
          </SheetDescription>
        </SheetHeader>
        {user && (
          <div className="flex flex-col gap-5 p-4 pt-0">
            <div className="flex flex-wrap gap-2">
              <Badge>Wallet Balance: {user.wallet_credits_balance}</Badge>
              <Badge variant="outline">
                Owned Weddings: {user.wedding_count}
              </Badge>
            </div>
            <WalletCreditForm user={user} />
            <Separator />
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">
                AI Credit Transactions ({creditTransactions.length})
              </h3>
              {creditTransactions.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  No credit transactions yet.
                </p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {creditTransactions.map((tx) => (
                    <li key={tx.id} className="flex flex-col gap-1 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="secondary">{tx.reason}</Badge>
                        <span className="font-medium tabular-nums">
                          {tx.delta > 0 ? `+${tx.delta}` : tx.delta} (
                          {tx.bucket})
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
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
