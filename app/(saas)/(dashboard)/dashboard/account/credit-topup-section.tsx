'use client';

import { useState, useTransition } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { PaymentInstructionsCard } from '@/components/billing/payment-instructions-card';
import {
  cancelCreditTopupAction,
  submitCreditTopupAction,
} from '@/lib/billing/account-actions';
import { formatIdr } from '@/lib/billing/idr';

export type CreditPackOption = {
  code: string;
  label: string;
  description: string | null;
  priceIdr: number;
  creditsGranted: number;
};

export type CreditTopupOrderView = {
  id: string;
  status: string;
  totalIdr: number;
  transferReference: string | null;
  coupleNote: string | null;
  submittedAt: string | null;
  createdAt: string;
  packLabel: string;
  creditsGranted: number;
};

function PackOptionList({
  packs,
  selectedPack,
  disabled,
  onSelect,
}: {
  packs: CreditPackOption[];
  selectedPack: string;
  disabled: boolean;
  onSelect: (code: string) => void;
}) {
  return (
    <FieldSet>
      <FieldLegend>Choose a Credit Pack</FieldLegend>
      <RadioGroup
        value={selectedPack}
        onValueChange={(value) => {
          if (value) onSelect(value);
        }}
        disabled={disabled}>
        {packs.map((pack) => (
          <FieldLabel key={pack.code}>
            <Field orientation="horizontal">
              <RadioGroupItem value={pack.code} />
              <div className="flex flex-1 flex-col gap-0.5">
                <span className="font-medium">{pack.label}</span>
                <span className="text-muted-foreground text-xs">
                  +{pack.creditsGranted} AI Credits
                  {pack.description ? ` · ${pack.description}` : ''}
                </span>
              </div>
              <span className="font-mono font-medium tabular-nums">
                {formatIdr(pack.priceIdr)}
              </span>
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  );
}

function TopupCheckoutCard({
  packs,
  hasPending,
}: {
  packs: CreditPackOption[];
  hasPending: boolean;
}) {
  const [selectedPack, setSelectedPack] = useState(packs[0]?.code ?? '');
  const [transferReference, setTransferReference] = useState('');
  const [coupleNote, setCoupleNote] = useState('');
  const [pending, startTransition] = useTransition();

  const currentPack = packs.find((p) => p.code === selectedPack) ?? packs[0];
  const disabled = pending || hasPending;

  if (!currentPack) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-2xl">AI Credit Top-Up Packs</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            No active credit packs are currently available.
          </p>
        </CardContent>
      </Card>
    );
  }

  const packToSubmit = currentPack;

  async function submitTopup() {
    const res = await submitCreditTopupAction({
      creditPackCode: packToSubmit.code,
      transferReference,
      coupleNote,
    });
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setTransferReference('');
    setCoupleNote('');
    toast.success(
      `Top-up order submitted (${formatIdr(res.totalIdr ?? packToSubmit.priceIdr)}).`,
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled) startTransition(submitTopup);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="font-heading text-2xl">AI Credit Top-Up Packs</h2>
        </CardTitle>
        <CardDescription>
          Buy standalone personal AI Credits usable across any wedding you
          collaborate on.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {hasPending && (
          <Alert>
            <AlertTitle>Top-up awaiting verification</AlertTitle>
            <AlertDescription>
              You already have a pending AI Credit top-up order. Cancel it below
              if you want to choose a different pack.
            </AlertDescription>
          </Alert>
        )}

        <form
          id="credit-topup-form"
          onSubmit={handleSubmit}
          className="flex flex-col gap-4">
          <PackOptionList
            packs={packs}
            selectedPack={selectedPack}
            disabled={disabled}
            onSelect={setSelectedPack}
          />
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="topup-transfer-ref">
                Transfer Reference
              </FieldLabel>
              <Input
                id="topup-transfer-ref"
                name="transferReference"
                placeholder="e.g. QRIS-20261221-4410"
                value={transferReference}
                onChange={(e) => setTransferReference(e.target.value)}
                disabled={disabled}
                maxLength={120}
              />
              <FieldDescription>
                Optional transfer or QRIS reference code.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="topup-note">
                Note for Admin (optional)
              </FieldLabel>
              <Textarea
                id="topup-note"
                name="coupleNote"
                placeholder="Sender name or transfer time"
                value={coupleNote}
                onChange={(e) => setCoupleNote(e.target.value)}
                disabled={disabled}
                maxLength={500}
              />
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter>
        <Button
          type="submit"
          form="credit-topup-form"
          className="h-auto max-w-full py-2.5 text-center whitespace-normal"
          disabled={disabled}>
          {pending
            ? 'Submitting...'
            : `Submit Top-Up Order (${formatIdr(packToSubmit.priceIdr)})`}
        </Button>
      </CardFooter>
    </Card>
  );
}

function TopupOrderHistoryCard({ orders }: { orders: CreditTopupOrderView[] }) {
  const [pending, startTransition] = useTransition();

  function handleCancel(orderId: string) {
    startTransition(async () => {
      const res = await cancelCreditTopupAction({ orderId });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success('Pending top-up order cancelled.');
      }
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="font-heading text-xl">Top-Up Order History</h2>
        </CardTitle>
        <CardDescription>
          Personal AI Credit top-up orders submitted from your account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!orders.length ? (
          <p className="text-muted-foreground text-sm">
            No AI Credit top-up orders yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pack</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Submitted (UTC)</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell>{order.packLabel}</TableCell>
                    <TableCell className="tabular-nums">
                      +{order.creditsGranted}
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">
                      {formatIdr(order.totalIdr)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          order.status === 'paid' ? 'default' : 'secondary'
                        }>
                        {order.status.replaceAll('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>{order.transferReference ?? '—'}</TableCell>
                    <TableCell>
                      {new Date(order.submittedAt ?? order.createdAt)
                        .toISOString()
                        .slice(0, 19)
                        .replace('T', ' ')}
                    </TableCell>
                    <TableCell>
                      {order.status === 'pending_verification' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={pending}
                          onClick={() => handleCancel(order.id)}>
                          Cancel
                        </Button>
                      ) : (
                        '—'
                      )}
                    </TableCell>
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

export function CreditTopupSection({
  packs,
  orders,
}: {
  packs: CreditPackOption[];
  orders: CreditTopupOrderView[];
}) {
  const hasPending = orders.some((o) => o.status === 'pending_verification');

  return (
    <section className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <TopupCheckoutCard packs={packs} hasPending={hasPending} />
        <PaymentInstructionsCard />
      </div>
      <TopupOrderHistoryCard orders={orders} />
    </section>
  );
}
