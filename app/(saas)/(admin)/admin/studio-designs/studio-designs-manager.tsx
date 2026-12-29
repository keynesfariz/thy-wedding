'use client';

import { PaletteIcon, PencilIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useLayoutEffect, useState, useTransition } from 'react';
import { AdminDataTable } from '@/app/(saas)/(admin)/admin-data-table';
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
import { TableCell, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { formatAdminTimestamp } from '@/lib/admin/format';
import type { AdminStudioDesignItem } from '@/lib/admin/studio-designs';
import { formatIdr } from '@/lib/billing/idr';
import {
  createStudioDesignAction,
  toggleStudioDesignPublishAction,
  updateStudioDesignAction,
} from './actions';

function parsePriceIdr(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? -1 : parsed;
}

function CreateStudioDesignDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('0');
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    start(async () => {
      const result = await createStudioDesignAction({
        name,
        studioPriceIdr: parsePriceIdr(price),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Studio Design created with starter v1.');
      setName('');
      setPrice('0');
      onOpenChange(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Studio Design</DialogTitle>
          <DialogDescription>
            Creates a new official Studio Design initialized with starter v1 in
            draft mode.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="studio-create-name">Design Name</FieldLabel>
              <Input
                id="studio-create-name"
                required
                maxLength={100}
                placeholder="e.g. Botanical Ivory"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="studio-create-price">
                Studio Price (IDR)
              </FieldLabel>
              <Input
                id="studio-create-price"
                type="number"
                min={0}
                step={1000}
                required
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
              <FieldDescription>
                Set to 0 for a Free Studio Design, or an integer IDR unlock
                price.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Create Studio Design
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditStudioDesignDialog({
  design,
  onClose,
}: {
  design: AdminStudioDesignItem | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(design?.name ?? '');
  const [price, setPrice] = useState(String(design?.studio_price_idr ?? 0));
  const [pending, start] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!design) return;
    start(async () => {
      const result = await updateStudioDesignAction({
        designId: design.id,
        name,
        studioPriceIdr: parsePriceIdr(price),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Studio Design metadata updated.');
      onClose();
    });
  }

  return (
    <Dialog
      open={Boolean(design)}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Studio Design Metadata</DialogTitle>
          <DialogDescription>
            Changes invalidate Shared Gallery and active Design Version caches
            immediately.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="studio-edit-name">Design Name</FieldLabel>
              <Input
                id="studio-edit-name"
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="studio-edit-price">
                Studio Price (IDR)
              </FieldLabel>
              <Input
                id="studio-edit-price"
                type="number"
                min={0}
                step={1000}
                required
                value={price}
                onChange={(event) => setPrice(event.target.value)}
              />
              <FieldDescription>
                0 = Free; positive integer = one-time unlock fee per Wedding.
              </FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StudioVersionCell({ design }: { design: AdminStudioDesignItem }) {
  if (!design.active_version_number) {
    return <span className="text-muted-foreground text-xs">None</span>;
  }
  const showPublished =
    design.studio_published &&
    design.published_version_number !== null &&
    design.published_version_number !== design.active_version_number;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="outline">v{design.active_version_number}</Badge>
      {showPublished && (
        <Badge variant="secondary">
          Gallery v{design.published_version_number}
        </Badge>
      )}
    </div>
  );
}

function StudioDesignRow({
  design,
  onEdit,
}: {
  design: AdminStudioDesignItem;
  onEdit: (design: AdminStudioDesignItem) => void;
}) {
  const [pending, start] = useTransition();
  const canPublish = Boolean(design.current_version_id);

  function handleTogglePublish() {
    start(async () => {
      const result = await toggleStudioDesignPublishAction({
        designId: design.id,
        studioPublished: !design.studio_published,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        design.studio_published
          ? 'Studio Design unpublished.'
          : 'Studio Design published to Shared Gallery.',
      );
    });
  }

  return (
    <TableRow>
      <TableCell className="font-medium">
        <div className="flex flex-col gap-0.5">
          <span>{design.name}</span>
          <span className="text-muted-foreground text-xs">
            Updated {formatAdminTimestamp(design.updated_at)}
          </span>
        </div>
      </TableCell>
      <TableCell>
        <StudioVersionCell design={design} />
      </TableCell>
      <TableCell>
        {design.studio_price_idr === 0 ? (
          <Badge variant="secondary">Free</Badge>
        ) : (
          <span className="font-medium">
            {formatIdr(design.studio_price_idr)}
          </span>
        )}
      </TableCell>
      <TableCell>
        <Badge variant={design.studio_published ? 'default' : 'outline'}>
          {design.studio_published ? 'Published' : 'Draft'}
        </Badge>
      </TableCell>
      <TableCell className="tabular-nums">{design.remix_count}</TableCell>
      <TableCell className="text-right">
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            aria-label={`Open Canvas for ${design.name}`}
            render={<Link href={`/admin/studio-designs/${design.id}`} />}>
            <PaletteIcon data-icon="inline-start" aria-hidden="true" />
            Open Canvas
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-label={`Edit ${design.name}`}
            onClick={() => onEdit(design)}>
            <PencilIcon data-icon="inline-start" aria-hidden="true" />
            Edit
          </Button>
          <Button
            type="button"
            size="sm"
            variant={design.studio_published ? 'secondary' : 'default'}
            aria-label={`${design.studio_published ? 'Unpublish' : 'Publish'} ${design.name}`}
            disabled={pending || (!design.studio_published && !canPublish)}
            onClick={handleTogglePublish}>
            {design.studio_published ? 'Unpublish' : 'Publish'}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

export function StudioDesignsManager({
  designs,
}: {
  designs: AdminStudioDesignItem[];
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStudioDesignItem | null>(null);

  useLayoutEffect(
    () => () => {
      setCreateOpen(false);
      setEditing(null);
    },
    [],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle>Official Studio Designs ({designs.length})</CardTitle>
          <CardDescription>
            Author designs in the AI Design Canvas with anonymized demo data and
            0 AI Credit charges.
          </CardDescription>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Create Studio Design
        </Button>
      </CardHeader>
      <CardContent>
        <AdminDataTable
          isEmpty={designs.length === 0}
          emptyTitle="No Studio Designs yet"
          emptyDescription="Create an official Studio Design to start authoring in the AI Design Canvas."
          headers={[
            { label: 'Name' },
            { label: 'Active Version' },
            { label: 'Price' },
            { label: 'Status' },
            { label: 'Remixes' },
            { label: 'Actions', alignRight: true },
          ]}>
          {designs.map((design) => (
            <StudioDesignRow
              key={design.id}
              design={design}
              onEdit={setEditing}
            />
          ))}
        </AdminDataTable>
      </CardContent>
      <CreateStudioDesignDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
      />
      <EditStudioDesignDialog
        key={editing?.id ?? 'closed'}
        design={editing}
        onClose={() => setEditing(null)}
      />
    </Card>
  );
}
