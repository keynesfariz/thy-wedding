'use client';

import { CheckCircle2Icon, XCircleIcon } from 'lucide-react';
import { useCallback, useLayoutEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatAdminTimestamp } from '@/lib/admin/format';
import { orderKindLabel, orderStatusLabel } from '@/lib/admin/payments';
import { formatIdr } from '@/lib/billing/idr';
import {
  MarkPaidDialog,
  RejectOrderDialog,
  type AdminBillingOrder,
  type AdminBillingOrderItem,
} from './order-dialogs';

const STATUS_BADGE_VARIANT: Record<
  string,
  'default' | 'secondary' | 'outline'
> = {
  paid: 'default',
  pending_verification: 'secondary',
};

function formatBuyerLabel(order: AdminBillingOrder): string {
  const name = order.buyer_name?.trim();
  const email = order.buyer_email?.trim();
  if (name && email) return `${name} (${email})`;
  if (name) return name;
  if (email) return email;
  if (order.buyer_user_id) return `User ${order.buyer_user_id.slice(0, 8)}`;
  return 'Unknown buyer';
}

function OrderTransferBox({
  reference,
  note,
}: {
  reference: string | null;
  note: string | null;
}) {
  if (!reference && !note) return null;

  return (
    <div className="bg-muted/50 flex flex-col gap-1 border p-3 text-sm">
      {reference && (
        <p>
          <span className="text-muted-foreground">Transfer Reference: </span>
          <span className="font-mono font-medium">{reference}</span>
        </p>
      )}
      {note && (
        <p className="whitespace-pre-wrap">
          <span className="text-muted-foreground">Note: </span>
          {note}
        </p>
      )}
    </div>
  );
}

function OrderItemsTable({ items }: { items: AdminBillingOrderItem[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Snapshotted Item</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="text-right">Unit Price</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => (
          <TableRow key={item.id}>
            <TableCell className="whitespace-normal">
              <span className="font-medium">{item.label_snapshot}</span>
              {item.credits_granted > 0 && (
                <span className="text-muted-foreground ml-2 text-xs">
                  (+{item.credits_granted} AI Credits)
                </span>
              )}
            </TableCell>
            <TableCell className="text-muted-foreground text-xs uppercase">
              {item.item_type.replaceAll('_', ' ')}
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatIdr(item.unit_price_idr)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function OrderCard({
  order,
  onMarkPaid,
  onReject,
}: {
  order: AdminBillingOrder;
  onMarkPaid?: (order: AdminBillingOrder) => void;
  onReject?: (order: AdminBillingOrder) => void;
}) {
  const submittedLabel = formatAdminTimestamp(
    order.submitted_at ?? order.created_at,
  );
  const paidSuffix = order.paid_at
    ? ` · Paid: ${formatAdminTimestamp(order.paid_at)}`
    : '';
  const showActions =
    order.status === 'pending_verification' && Boolean(onMarkPaid && onReject);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-base">
              {orderKindLabel(order.order_kind)}
            </CardTitle>
            <Badge variant={STATUS_BADGE_VARIANT[order.status] ?? 'outline'}>
              {orderStatusLabel(order.status)}
            </Badge>
            {order.wedding_slug && (
              <Badge variant="outline">/{order.wedding_slug}</Badge>
            )}
          </div>
          <CardDescription>
            Buyer: {formatBuyerLabel(order)} · Submitted: {submittedLabel}
            {paidSuffix}
          </CardDescription>
        </div>
        <div className="text-right">
          <p className="font-heading text-lg font-semibold tabular-nums">
            {formatIdr(order.total_idr)}
          </p>
          <p className="text-muted-foreground font-mono text-xs">
            {order.id.slice(0, 8)}
          </p>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <OrderTransferBox
          reference={order.transfer_reference}
          note={order.couple_note}
        />
        <OrderItemsTable items={order.items} />
      </CardContent>
      {showActions && (
        <CardFooter className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={`Reject / Cancel ${orderKindLabel(order.order_kind)} (${formatIdr(order.total_idr)})`}
            onClick={() => onReject?.(order)}>
            <XCircleIcon data-icon="inline-start" aria-hidden="true" />
            Reject / Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            aria-label={`Mark Paid ${orderKindLabel(order.order_kind)} (${formatIdr(order.total_idr)})`}
            onClick={() => onMarkPaid?.(order)}>
            <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
            Mark Paid
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

function OrderList({
  orders,
  emptyTitle,
  emptyDescription,
  onMarkPaid,
  onReject,
}: {
  orders: AdminBillingOrder[];
  emptyTitle: string;
  emptyDescription: string;
  onMarkPaid?: (order: AdminBillingOrder) => void;
  onReject?: (order: AdminBillingOrder) => void;
}) {
  if (orders.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          <EmptyDescription>{emptyDescription}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          onMarkPaid={onMarkPaid}
          onReject={onReject}
        />
      ))}
    </div>
  );
}

export function PaymentsQueue({
  pendingOrders,
  paidOrders,
  cancelledOrders,
  initialTab = 'pending',
}: {
  pendingOrders: AdminBillingOrder[];
  paidOrders: AdminBillingOrder[];
  cancelledOrders: AdminBillingOrder[];
  initialTab?: 'pending' | 'paid' | 'cancelled';
}) {
  const [approvingOrder, setApprovingOrder] =
    useState<AdminBillingOrder | null>(null);
  const [rejectingOrder, setRejectingOrder] =
    useState<AdminBillingOrder | null>(null);

  const closeApprove = useCallback(() => setApprovingOrder(null), []);
  const closeReject = useCallback(() => setRejectingOrder(null), []);

  useLayoutEffect(
    () => () => {
      setApprovingOrder(null);
      setRejectingOrder(null);
    },
    [],
  );

  return (
    <>
      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="pending">
            Pending ({pendingOrders.length})
          </TabsTrigger>
          <TabsTrigger value="paid">Paid ({paidOrders.length})</TabsTrigger>
          <TabsTrigger value="cancelled">
            Cancelled / Refunded ({cancelledOrders.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pending">
          <OrderList
            orders={pendingOrders}
            emptyTitle="No pending verifications"
            emptyDescription="All submitted manual transfer and QRIS billing orders have been reconciled."
            onMarkPaid={setApprovingOrder}
            onReject={setRejectingOrder}
          />
        </TabsContent>
        <TabsContent value="paid">
          <OrderList
            orders={paidOrders}
            emptyTitle="No paid orders yet"
            emptyDescription="Verified billing orders will appear here with their immutable line-item snapshots."
          />
        </TabsContent>
        <TabsContent value="cancelled">
          <OrderList
            orders={cancelledOrders}
            emptyTitle="No cancelled or refunded orders"
            emptyDescription="Rejected, cancelled, and refunded billing orders will be listed here."
          />
        </TabsContent>
      </Tabs>
      {approvingOrder && (
        <MarkPaidDialog order={approvingOrder} onClose={closeApprove} />
      )}
      {rejectingOrder && (
        <RejectOrderDialog order={rejectingOrder} onClose={closeReject} />
      )}
    </>
  );
}
