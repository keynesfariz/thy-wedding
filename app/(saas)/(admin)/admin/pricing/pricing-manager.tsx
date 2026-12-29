'use client';

import { useHydrated } from '@/lib/use-hydrated';
import { InfoIcon, PencilIcon } from 'lucide-react';
import { useCallback, useLayoutEffect, useState, useTransition } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Switch } from '@/components/ui/switch';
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
import { formatAdminTimestamp } from '@/lib/admin/format';
import { formatIdr } from '@/lib/billing/idr';
import { updatePricingCatalogItemAction } from './actions';

interface PricingCatalogRow {
  id: string;
  code: string;
  item_type: string;
  label: string;
  description: string | null;
  price_idr: number;
  credits_granted: number;
  is_active: boolean;
  updated_at: string;
}

const CATALOG_GROUPS = [
  {
    type: 'base_wedding',
    title: 'Base Wedding',
    description: 'One-time core publication fee required before going live.',
  },
  {
    type: 'feature',
    title: 'Paid Features',
    description:
      'Modular paid capabilities couples can add during initial or delta checkout.',
  },
  {
    type: 'exclusive_upgrade',
    title: 'Exclusive Design Upgrade',
    description:
      'One-time fee to lock a Community Design from remixing in the Shared Gallery.',
  },
  {
    type: 'credit_pack',
    title: 'AI Credit Top-Up Packs',
    description:
      'Standalone packs that grant personal wallet AI Credits upon payment verification.',
  },
] as const;

function EditCatalogDialog({
  item,
  onClose,
}: {
  item: PricingCatalogRow;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    label: item.label,
    description: item.description ?? '',
    priceIdr: String(item.price_idr),
    creditsGranted: String(item.credits_granted),
    isActive: item.is_active,
  });
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isCreditPack = item.item_type === 'credit_pack';

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await updatePricingCatalogItemAction({
        code: item.code,
        label: form.label,
        description: form.description,
        priceIdr: Number(form.priceIdr),
        creditsGranted: isCreditPack ? Number(form.creditsGranted) : 0,
        isActive: form.isActive,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(`Updated ${item.code} in Pricing Catalog.`);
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
          <DialogTitle>Edit Catalog Item</DialogTitle>
          <DialogDescription>
            Code: {item.code} · Changes apply only to new orders.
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
              <FieldLabel htmlFor="catalog-label">Label</FieldLabel>
              <Input
                id="catalog-label"
                value={form.label}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, label: event.target.value }))
                }
                required
                disabled={isPending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="catalog-description">Description</FieldLabel>
              <Textarea
                id="catalog-description"
                value={form.description}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    description: event.target.value,
                  }))
                }
                rows={3}
                disabled={isPending}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="catalog-price-idr">Price (IDR)</FieldLabel>
              <Input
                id="catalog-price-idr"
                type="number"
                min={0}
                step={1}
                value={form.priceIdr}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    priceIdr: event.target.value,
                  }))
                }
                required
                disabled={isPending}
              />
              <FieldDescription>
                Whole Indonesian Rupiah integer (≥ 0).
              </FieldDescription>
            </Field>
            {isCreditPack && (
              <Field>
                <FieldLabel htmlFor="catalog-credits">
                  Credits Granted
                </FieldLabel>
                <Input
                  id="catalog-credits"
                  type="number"
                  min={0}
                  step={1}
                  value={form.creditsGranted}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      creditsGranted: event.target.value,
                    }))
                  }
                  required
                  disabled={isPending}
                />
              </Field>
            )}
            <Field orientation="horizontal">
              <FieldLabel htmlFor="catalog-active">
                Active in catalog
              </FieldLabel>
              <Switch
                id="catalog-active"
                checked={form.isActive}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({ ...prev, isActive: checked }))
                }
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
              {isPending ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CatalogItemRow({
  item,
  showCredits,
  onEdit,
}: {
  item: PricingCatalogRow;
  showCredits: boolean;
  onEdit: (item: PricingCatalogRow) => void;
}) {
  const hydrated = useHydrated();
  return (
    <TableRow>
      <TableCell className="font-mono text-xs">{item.code}</TableCell>
      <TableCell className="whitespace-normal">
        <p className="font-medium">{item.label}</p>
        {item.description && (
          <p className="text-muted-foreground text-xs">{item.description}</p>
        )}
      </TableCell>
      <TableCell className="text-right font-medium tabular-nums">
        {formatIdr(item.price_idr)}
      </TableCell>
      {showCredits && (
        <TableCell className="text-right tabular-nums">
          {item.credits_granted}
        </TableCell>
      )}
      <TableCell>
        <Badge variant={item.is_active ? 'default' : 'secondary'}>
          {item.is_active ? 'Active' : 'Inactive'}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground text-xs">
        {formatAdminTimestamp(item.updated_at)}
      </TableCell>
      <TableCell className="text-right">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hydrated}
          aria-label={`Edit ${item.label}`}
          onClick={() => onEdit(item)}>
          <PencilIcon data-icon="inline-start" aria-hidden="true" />
          Edit
        </Button>
      </TableCell>
    </TableRow>
  );
}

export function PricingCatalogManager({
  items,
}: {
  items: PricingCatalogRow[];
}) {
  const [editingItem, setEditingItem] = useState<PricingCatalogRow | null>(
    null,
  );
  const closeEditor = useCallback(() => setEditingItem(null), []);

  useLayoutEffect(() => () => setEditingItem(null), []);

  return (
    <div className="flex flex-col gap-6">
      <Alert>
        <InfoIcon aria-hidden="true" />
        <AlertTitle>Immutable Historical Snapshots</AlertTitle>
        <AlertDescription>
          Changes apply only to new billing orders and refresh the catalog cache
          immediately. Existing submitted and paid orders keep their original
          prices.
        </AlertDescription>
      </Alert>

      {CATALOG_GROUPS.map((group) => {
        const groupItems = items.filter(
          (item) => item.item_type === group.type,
        );
        const showCredits = group.type === 'credit_pack';

        return (
          <Card key={group.type}>
            <CardHeader>
              <CardTitle>{group.title}</CardTitle>
              <CardDescription>{group.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Label &amp; Description</TableHead>
                    <TableHead className="text-right">Price (IDR)</TableHead>
                    {showCredits && (
                      <TableHead className="text-right">Credits</TableHead>
                    )}
                    <TableHead>Status</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {groupItems.map((item) => (
                    <CatalogItemRow
                      key={item.id}
                      item={item}
                      showCredits={showCredits}
                      onEdit={setEditingItem}
                    />
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}

      {editingItem && (
        <EditCatalogDialog item={editingItem} onClose={closeEditor} />
      )}
    </div>
  );
}
