'use client';

import { useLayoutEffect, useState, useTransition } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import {
  ADMIN_PAYMENT_METHODS,
  orderKindLabel,
  type AdminPaymentMethod,
} from '@/lib/admin/payments';
import { formatIdr } from '@/lib/billing/idr';
import {
  markBillingOrderPaidAction,
  rejectBillingOrderAction,
} from './actions';

export interface AdminBillingOrderItem {
  id: string;
  item_type: string;
  catalog_code: string | null;
  feature_key: string | null;
  design_id: string | null;
  label_snapshot: string;
  unit_price_idr: number;
  credits_granted: number;
}

export interface AdminBillingOrder {
  id: string;
  order_kind: string;
  status: string;
  total_idr: number;
  transfer_reference: string | null;
  couple_note: string | null;
  submitted_at: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  buyer_user_id: string | null;
  buyer_name: string | null;
  wedding_id: string | null;
  wedding_slug: string | null;
  items: AdminBillingOrderItem[];
}

export function MarkPaidDialog({
  order,
  onClose,
}: {
  order: AdminBillingOrder;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    paymentMethod: 'bank_transfer' as AdminPaymentMethod,
    referenceCode: order.transfer_reference ?? '',
    adminNotes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useLayoutEffect(() => () => onClose(), [onClose]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await markBillingOrderPaidAction({
        orderId: order.id,
        paymentMethod: form.paymentMethod,
        referenceCode: form.referenceCode,
        adminNotes: form.adminNotes,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success('Order marked paid and entitlements unlocked.');
      onClose();
    });
  }

  const kindTitle = orderKindLabel(order.order_kind);

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark Order Paid</DialogTitle>
          <DialogDescription>
            {kindTitle} · {formatIdr(order.total_idr)}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="mark-paid-method">Payment Method</FieldLabel>
              <NativeSelect
                id="mark-paid-method"
                className="w-full"
                value={form.paymentMethod}
                disabled={isPending}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    paymentMethod: event.target.value as AdminPaymentMethod,
                  }))
                }>
                {ADMIN_PAYMENT_METHODS.map((method) => (
                  <NativeSelectOption key={method.value} value={method.value}>
                    {method.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="mark-paid-reference">
                Bank / QRIS Reference Code
              </FieldLabel>
              <Input
                id="mark-paid-reference"
                value={form.referenceCode}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    referenceCode: event.target.value,
                  }))
                }
                placeholder="e.g. BCA-20260412-001"
                disabled={isPending}
              />
              <FieldDescription>
                Defaults to the couple&apos;s submitted transfer reference if
                left blank.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="mark-paid-notes">
                Admin Notes (optional)
              </FieldLabel>
              <Textarea
                id="mark-paid-notes"
                value={form.adminNotes}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    adminNotes: event.target.value,
                  }))
                }
                placeholder="Statement match or verification notes"
                rows={3}
                disabled={isPending}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Approving…' : 'Confirm Paid'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RejectOrderDialog({
  order,
  onClose,
}: {
  order: AdminBillingOrder;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useLayoutEffect(() => () => onClose(), [onClose]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await rejectBillingOrderAction({
        orderId: order.id,
        reason,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success('Order rejected and pending items reverted to unpaid.');
      onClose();
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject / Cancel Order</DialogTitle>
          <DialogDescription>
            Linked pending Features, Exclusive upgrades, and Studio Design
            entitlements will revert cleanly to unpaid state.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="reject-order-reason">
                Audit Reason
              </FieldLabel>
              <Textarea
                id="reject-order-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Transfer not received or mismatched amount"
                rows={3}
                required
                disabled={isPending}
              />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={onClose}>
              Keep Pending
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? 'Rejecting…' : 'Reject Order'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
