'use client';

import { Gift, Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStorage } from '@/components/media-storage';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import type { GiftAccount, WishlistItem } from '@/lib/content/gifts-schema';
import type { Media } from './fields';

function hostLabel(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function AccountRow({
  account,
  onEdit,
  onRemove,
}: {
  account: GiftAccount;
  onEdit: (trigger: HTMLElement) => void;
  onRemove: (trigger: HTMLElement) => void;
}) {
  return (
    <li className="bg-card flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden="true"
          className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
          <Landmark className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-foreground truncate font-medium">
            {account.provider}
          </span>
          <span className="text-muted-foreground truncate text-sm">
            {account.account_holder} · {account.account_number}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={'Edit ' + account.provider}
          onClick={(event) => onEdit(event.currentTarget)}>
          <Pencil data-icon="inline-start" />
          Edit
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={'Remove ' + account.provider}
          onClick={(event) => onRemove(event.currentTarget)}>
          <Trash2 data-icon="inline-start" />
          Remove
        </Button>
      </div>
    </li>
  );
}

function WishlistRow({
  item,
  media,
  onEdit,
  onRemove,
}: {
  item: WishlistItem;
  media: Media;
  onEdit: (trigger: HTMLElement) => void;
  onRemove: (trigger: HTMLElement) => void;
}) {
  const { images } = useStorage();
  const thumbUrl = item.photo_media_id
    ? (media.urls[item.photo_media_id] ??
      images.find((img) => img.id === item.photo_media_id)?.url)
    : undefined;
  const details = [item.category, hostLabel(item.url), item.price_hint]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="bg-card flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {thumbUrl ? (
          <picture className="bg-muted size-12 shrink-0 overflow-hidden rounded-lg border">
            <img
              src={thumbUrl}
              alt={item.item_name}
              className="size-full object-cover"
              loading="lazy"
            />
          </picture>
        ) : (
          <span
            aria-hidden="true"
            className="bg-muted text-muted-foreground flex size-12 shrink-0 items-center justify-center rounded-lg">
            <Gift className="size-4" />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-foreground truncate font-medium">
            {item.item_name}
          </span>
          <span className="text-muted-foreground truncate text-sm">
            {details}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={'Edit ' + item.item_name}
          onClick={(event) => onEdit(event.currentTarget)}>
          <Pencil data-icon="inline-start" />
          Edit
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={'Remove ' + item.item_name}
          onClick={(event) => onRemove(event.currentTarget)}>
          <Trash2 data-icon="inline-start" />
          Remove
        </Button>
      </div>
    </li>
  );
}

export function AccountsCard({
  accounts,
  addButtonRef,
  onAdd,
  onEdit,
  onRemove,
}: {
  accounts: GiftAccount[];
  addButtonRef: React.RefObject<HTMLButtonElement | null>;
  onAdd: (trigger: HTMLElement) => void;
  onEdit: (account: GiftAccount, trigger: HTMLElement) => void;
  onRemove: (account: GiftAccount, trigger: HTMLElement) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <CardTitle>Cash Fund accounts</CardTitle>
          <CardDescription>
            Each bank or e-wallet account saves independently.
          </CardDescription>
        </div>
        <CardAction className="static self-start">
          <Button
            ref={addButtonRef}
            type="button"
            variant="outline"
            size="sm"
            onClick={(event) => onAdd(event.currentTarget)}>
            <Plus data-icon="inline-start" />
            Add account
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {accounts.length === 0 ? (
          <Empty className="border p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Landmark />
              </EmptyMedia>
              <EmptyTitle>No Cash Fund accounts yet</EmptyTitle>
              <EmptyDescription>
                Add a bank account or e-wallet for guests who prefer cash gifts.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {accounts.map((account) => (
              <AccountRow
                key={account.id}
                account={account}
                onEdit={(trigger) => onEdit(account, trigger)}
                onRemove={(trigger) => onRemove(account, trigger)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function WishlistCard({
  items,
  media,
  addButtonRef,
  onAdd,
  onEdit,
  onRemove,
}: {
  items: WishlistItem[];
  media: Media;
  addButtonRef: React.RefObject<HTMLButtonElement | null>;
  onAdd: (trigger: HTMLElement) => void;
  onEdit: (item: WishlistItem, trigger: HTMLElement) => void;
  onRemove: (item: WishlistItem, trigger: HTMLElement) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <CardTitle>Gift Registry</CardTitle>
          <CardDescription>
            Each registry item saves independently without affecting other
            gifts.
          </CardDescription>
        </div>
        <CardAction className="static self-start">
          <Button
            ref={addButtonRef}
            type="button"
            variant="outline"
            size="sm"
            onClick={(event) => onAdd(event.currentTarget)}>
            <Plus data-icon="inline-start" />
            Add gift
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <Empty className="border p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Gift />
              </EmptyMedia>
              <EmptyTitle>No Gift Registry items yet</EmptyTitle>
              <EmptyDescription>
                Add links to items guests can purchase from external stores.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((item) => (
              <WishlistRow
                key={item.id}
                item={item}
                media={media}
                onEdit={(trigger) => onEdit(item, trigger)}
                onRemove={(trigger) => onRemove(item, trigger)}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
