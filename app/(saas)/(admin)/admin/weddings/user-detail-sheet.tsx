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
import { formatAdminTimestamp } from '@/lib/admin/format';
import type { AdminCreditTxRow, AdminUserRecord } from '@/lib/admin/weddings';
import { CreditAdjustmentForm, CreditTransactionList } from './credit-controls';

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
            <CreditAdjustmentForm
              bucket="user_wallet"
              targetId={user.id}
              idPrefix="wallet"
              title="Adjust Personal Wallet Credits"
              defaultDelta="10"
              notePlaceholder="Reason for wallet adjustment"
              submitLabel="Apply Wallet Credit Adjustment"
              successPrefix="Wallet credits adjusted."
            />
            <Separator />
            <CreditTransactionList transactions={creditTransactions} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
