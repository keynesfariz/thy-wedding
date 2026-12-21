'use client';

import { useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { formatIdr } from '@/lib/billing/idr';
import { cancelPendingWeddingOrderAction } from '@/lib/billing/wedding-actions';
import type {
  BillingOrderView,
  PaymentHistoryView,
} from '@/lib/billing/wedding-data';

const ORDER_BADGES: Record<
  string,
  {
    label: string;
    variant: 'default' | 'secondary' | 'outline' | 'destructive';
  }
> = {
  paid: { label: 'Paid', variant: 'default' },
  pending_verification: { label: 'Pending Verification', variant: 'secondary' },
  cancelled: { label: 'Cancelled', variant: 'outline' },
  refunded: { label: 'Refunded', variant: 'destructive' },
};

function formatUtcTimestamp(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toISOString().slice(0, 19).replace('T', ' ');
}

function OrderCard({
  order,
  isOwner,
  pending,
  onCancel,
}: {
  order: BillingOrderView;
  isOwner: boolean;
  pending: boolean;
  onCancel: (orderId: string) => void;
}) {
  const badge = ORDER_BADGES[order.status] ?? {
    label: order.status,
    variant: 'outline' as const,
  };
  const timestamp = formatUtcTimestamp(order.submittedAt ?? order.createdAt);

  return (
    <div className="flex flex-col gap-3 border p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={badge.variant}>{badge.label}</Badge>
          <span className="font-medium">
            {order.orderKind.replaceAll('_', ' ')}
          </span>
          <span className="text-muted-foreground text-xs">{timestamp} UTC</span>
        </div>
        <span className="font-mono font-semibold tabular-nums">
          {formatIdr(order.totalIdr)}
        </span>
      </div>

      {order.items.length > 0 && (
        <ul className="text-muted-foreground flex flex-col gap-1 text-xs">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-2">
              <span>{item.labelSnapshot}</span>
              <span className="font-mono tabular-nums">
                {formatIdr(item.unitPriceIdr)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {order.transferReference && (
        <p className="text-muted-foreground text-xs">
          Reference: {order.transferReference}
        </p>
      )}
      {order.coupleNote && (
        <p className="text-muted-foreground text-xs">
          Note: {order.coupleNote}
        </p>
      )}

      {order.status === 'pending_verification' && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!isOwner || pending}
            onClick={() => onCancel(order.id)}>
            Cancel Pending Order
          </Button>
          {!isOwner && (
            <span className="text-muted-foreground text-xs">Owner only</span>
          )}
        </div>
      )}
    </div>
  );
}

function PaymentReceiptsCard({
  paymentHistories,
  isOwner,
}: {
  paymentHistories: PaymentHistoryView[];
  isOwner: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="font-heading text-xl">Payment Receipts</h2>
        </CardTitle>
        <CardDescription>
          Immutable verified payment and adjustment receipts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!isOwner ? (
          <p className="text-muted-foreground text-sm">
            Owner only — payment receipts are visible only to the wedding Owner.
          </p>
        ) : !paymentHistories.length ? (
          <p className="text-muted-foreground text-sm">
            No verified payment receipts yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Recorded (UTC)</TableHead>
                  <TableHead>Notes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paymentHistories.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="capitalize">
                      {entry.entryType}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">
                      {formatIdr(entry.amountIdr)}
                    </TableCell>
                    <TableCell>
                      {entry.paymentMethod.replaceAll('_', ' ')}
                    </TableCell>
                    <TableCell>{entry.referenceCode ?? '—'}</TableCell>
                    <TableCell>
                      {formatUtcTimestamp(entry.recordedAt)}
                    </TableCell>
                    <TableCell>{entry.adminNotes ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function OrderHistorySection({
  weddingId,
  orders,
  paymentHistories,
  isOwner,
}: {
  weddingId: string;
  orders: BillingOrderView[];
  paymentHistories: PaymentHistoryView[];
  isOwner: boolean;
}) {
  const [pending, startTransition] = useTransition();

  function handleCancelOrder(orderId: string) {
    startTransition(async () => {
      const res = await cancelPendingWeddingOrderAction({
        weddingId,
        orderId,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success('Pending order cancelled.');
      }
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-xl">Billing Orders</h2>
          </CardTitle>
          <CardDescription>
            Snapshotted integer-IDR orders submitted for this wedding.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!orders.length && (
            <p className="text-muted-foreground text-sm">
              No billing orders submitted yet.
            </p>
          )}
          {orders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              isOwner={isOwner}
              pending={pending}
              onCancel={handleCancelOrder}
            />
          ))}
        </CardContent>
      </Card>

      <PaymentReceiptsCard
        paymentHistories={paymentHistories}
        isOwner={isOwner}
      />
    </div>
  );
}
