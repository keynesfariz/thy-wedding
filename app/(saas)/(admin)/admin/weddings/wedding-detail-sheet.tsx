'use client';

import { useState, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { formatAdminTimestamp } from '@/lib/admin/format';
import type {
  AdminCreditTxRow,
  AdminPaidOrderRef,
  AdminPaymentHistoryRow,
  AdminWeddingRecord,
} from '@/lib/admin/weddings';
import { formatIdr } from '@/lib/billing/idr';
import {
  adminAdjustCreditsAction,
  adminOverrideWeddingSlugAction,
  adminRecordPaymentAdjustmentAction,
  adminUpdateWeddingLifecycleAction,
} from './actions';

function SlugOverrideForm({ wedding }: { wedding: AdminWeddingRecord }) {
  const [newSlug, setNewSlug] = useState(wedding.slug);
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await adminOverrideWeddingSlugAction({
        weddingId: wedding.id,
        newSlug,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Slug updated from "${result.oldSlug}" to "${result.newSlug}".`,
      );
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Override Locked Slug</h3>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="admin-override-slug">Wedding Slug</FieldLabel>
          <Input
            id="admin-override-slug"
            required
            value={newSlug}
            onChange={(event) => setNewSlug(event.target.value)}
            placeholder="e.g. rina-budi-2026"
          />
          <FieldDescription>
            Immediately invalidates both old and new /wedding/[slug] cache tags.
          </FieldDescription>
        </Field>
      </FieldGroup>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        Override Slug
      </Button>
    </form>
  );
}

function WeddingLifecycleSection({ wedding }: { wedding: AdminWeddingRecord }) {
  const [pending, start] = useTransition();

  function updateStatus(status: 'unpublished' | 'archived') {
    start(async () => {
      const result = await adminUpdateWeddingLifecycleAction({
        weddingId: wedding.id,
        status,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Wedding marked ${status}.`);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Lifecycle Actions</h3>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={pending || wedding.status === 'unpublished'}
          onClick={() => updateStatus('unpublished')}>
          Unpublish Wedding
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          disabled={pending || wedding.status === 'archived'}
          onClick={() => updateStatus('archived')}>
          Archive Wedding
        </Button>
      </div>
    </div>
  );
}

function StarterCreditForm({ wedding }: { wedding: AdminWeddingRecord }) {
  const [delta, setDelta] = useState('5');
  const [reason, setReason] = useState<'admin_grant' | 'admin_adjustment'>(
    'admin_grant',
  );
  const [note, setNote] = useState('');
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await adminAdjustCreditsAction({
        bucket: 'wedding_starter',
        delta: Number.parseInt(delta, 10),
        reason,
        note,
        weddingId: wedding.id,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        `Starter credits adjusted. New balance: ${result.newBalance}.`,
      );
      setNote('');
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Adjust Wedding Starter Credits</h3>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="starter-delta">Credit Delta</FieldLabel>
          <Input
            id="starter-delta"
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
          <FieldLabel htmlFor="starter-reason">Reason</FieldLabel>
          <NativeSelect
            id="starter-reason"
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
          <FieldLabel htmlFor="starter-note">Audit Note</FieldLabel>
          <Input
            id="starter-note"
            required
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Reason for credit adjustment"
          />
        </Field>
      </FieldGroup>
      <Button type="submit" size="sm" disabled={pending}>
        Apply Starter Credit Adjustment
      </Button>
    </form>
  );
}

function PaymentAdjustmentForm({
  wedding,
  paidOrders,
}: {
  wedding: AdminWeddingRecord;
  paidOrders: AdminPaidOrderRef[];
}) {
  const [entryType, setEntryType] = useState<
    'refund' | 'adjustment' | 'revert'
  >('refund');
  const [amountIdr, setAmountIdr] = useState('-99000');
  const [paymentMethod, setPaymentMethod] = useState('bank_transfer');
  const [orderId, setOrderId] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [markOrderRefunded, setMarkOrderRefunded] = useState(false);
  const [revertWeddingUnpaid, setRevertWeddingUnpaid] = useState(false);
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await adminRecordPaymentAdjustmentAction({
        entryType,
        amountIdr: Number.parseInt(amountIdr, 10),
        paymentMethod,
        adminNotes,
        weddingId: wedding.id,
        billingOrderId: orderId || undefined,
        referenceCode: referenceCode || undefined,
        markOrderRefunded,
        revertWeddingUnpaid,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Payment adjustment recorded.');
      setAdminNotes('');
      setReferenceCode('');
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">
        Manual Refund / Payment Adjustment
      </h3>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="adj-type">Entry Type</FieldLabel>
          <NativeSelect
            id="adj-type"
            value={entryType}
            onChange={(event) =>
              setEntryType(
                event.target.value as 'refund' | 'adjustment' | 'revert',
              )
            }>
            <NativeSelectOption value="refund">Refund</NativeSelectOption>
            <NativeSelectOption value="revert">Revert</NativeSelectOption>
            <NativeSelectOption value="adjustment">
              Adjustment
            </NativeSelectOption>
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="adj-amount">Amount (IDR)</FieldLabel>
          <Input
            id="adj-amount"
            type="number"
            required
            value={amountIdr}
            onChange={(event) => setAmountIdr(event.target.value)}
          />
          <FieldDescription>
            Refunds and reverts must be non-positive (e.g. -99000).
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="adj-method">Payment Method</FieldLabel>
          <NativeSelect
            id="adj-method"
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}>
            <NativeSelectOption value="bank_transfer">
              Bank Transfer
            </NativeSelectOption>
            <NativeSelectOption value="qris">QRIS</NativeSelectOption>
            <NativeSelectOption value="manual_adjustment">
              Manual Adjustment
            </NativeSelectOption>
          </NativeSelect>
        </Field>
        {paidOrders.length > 0 && (
          <Field>
            <FieldLabel htmlFor="adj-order">Linked Paid Order</FieldLabel>
            <NativeSelect
              id="adj-order"
              value={orderId}
              onChange={(event) => setOrderId(event.target.value)}>
              <NativeSelectOption value="">None</NativeSelectOption>
              {paidOrders.map((order) => (
                <NativeSelectOption key={order.id} value={order.id}>
                  {order.order_kind} · {formatIdr(order.total_idr)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="adj-ref">Reference Code (optional)</FieldLabel>
          <Input
            id="adj-ref"
            maxLength={120}
            value={referenceCode}
            onChange={(event) => setReferenceCode(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="adj-notes">Admin Audit Notes</FieldLabel>
          <Textarea
            id="adj-notes"
            required
            maxLength={500}
            rows={2}
            value={adminNotes}
            onChange={(event) => setAdminNotes(event.target.value)}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={markOrderRefunded}
              disabled={!orderId}
              onCheckedChange={(checked) =>
                setMarkOrderRefunded(checked === true)
              }
            />
            <span>Mark linked billing order as refunded</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={revertWeddingUnpaid}
              onCheckedChange={(checked) =>
                setRevertWeddingUnpaid(checked === true)
              }
            />
            <span>Revert Wedding to unpaid (unpublishes if live)</span>
          </label>
        </div>
      </FieldGroup>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Record Payment Adjustment
      </Button>
    </form>
  );
}

export function WeddingDetailSheet({
  wedding,
  paymentHistories,
  creditTransactions,
  paidOrders,
  onClose,
}: {
  wedding: AdminWeddingRecord | null;
  paymentHistories: AdminPaymentHistoryRow[];
  creditTransactions: AdminCreditTxRow[];
  paidOrders: AdminPaidOrderRef[];
  onClose: () => void;
}) {
  return (
    <Sheet
      open={Boolean(wedding)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>
            {wedding ? `Wedding: /wedding/${wedding.slug}` : 'Wedding Details'}
          </SheetTitle>
          <SheetDescription>
            {wedding
              ? `Owner: ${wedding.owner_name ?? 'Unknown'} (${wedding.owner_email ?? 'No email'})`
              : 'Inspect payment history, credit ledger, and support controls.'}
          </SheetDescription>
        </SheetHeader>
        {wedding && (
          <div className="flex flex-col gap-5 p-4 pt-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={wedding.is_paid ? 'default' : 'outline'}>
                {wedding.is_paid ? 'Paid' : 'Unpaid'}
              </Badge>
              <Badge variant="secondary">{wedding.status}</Badge>
              <Badge variant="outline">
                Starter Credits: {wedding.starter_credits_remaining}
              </Badge>
              <Badge variant="outline">
                Owner Wallet: {wedding.owner_wallet_credits}
              </Badge>
            </div>

            <SlugOverrideForm key={wedding.slug} wedding={wedding} />
            <Separator />
            <WeddingLifecycleSection wedding={wedding} />
            <Separator />
            <StarterCreditForm wedding={wedding} />
            <Separator />
            <PaymentAdjustmentForm wedding={wedding} paidOrders={paidOrders} />
            <Separator />

            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">
                Payment Histories ({paymentHistories.length})
              </h3>
              {paymentHistories.length === 0 ? (
                <p className="text-muted-foreground text-xs">
                  No payment history entries yet.
                </p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {paymentHistories.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex flex-col gap-1 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline">{entry.entry_type}</Badge>
                        <span className="font-medium tabular-nums">
                          {formatIdr(entry.amount_idr)}
                        </span>
                      </div>
                      <span className="text-muted-foreground">
                        {entry.payment_method}
                        {entry.reference_code
                          ? ` · Ref ${entry.reference_code}`
                          : ''}
                        {' · '}
                        {formatAdminTimestamp(entry.recorded_at)}
                      </span>
                      {entry.admin_notes && (
                        <p className="text-foreground">{entry.admin_notes}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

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
