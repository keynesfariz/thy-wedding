'use client';

import { useState } from 'react';
import { Gift, Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { useStorage } from '@/components/media-storage';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

function RowActions({
  name,
  onEdit,
  onRemove,
}: {
  name: string;
  onEdit: (trigger: HTMLElement) => void;
  onRemove: (trigger: HTMLElement) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={'Edit ' + name}
        onClick={(event) => onEdit(event.currentTarget)}>
        <Pencil />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={'Remove ' + name}
        onClick={(event) => onRemove(event.currentTarget)}>
        <Trash2 />
      </Button>
    </div>
  );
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
    <li className="flex min-w-0 items-center justify-between gap-3 py-3.5">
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
      <RowActions name={account.provider} onEdit={onEdit} onRemove={onRemove} />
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
  const details = [hostLabel(item.url), item.price_hint]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="flex min-w-0 items-center justify-between gap-3 py-3.5">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {thumbUrl ? (
          <picture className="bg-muted size-16 shrink-0 overflow-hidden rounded-lg sm:size-20">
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
            className="bg-muted text-muted-foreground flex size-16 shrink-0 items-center justify-center rounded-lg sm:size-20">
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
          {item.note && (
            <span className="text-muted-foreground truncate text-xs">
              {item.note}
            </span>
          )}
        </div>
      </div>
      <RowActions name={item.item_name} onEdit={onEdit} onRemove={onRemove} />
    </li>
  );
}

export function AccountsLedger({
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
    <section className="flex w-full min-w-0 flex-col gap-3 lg:flex-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Bank &amp; e-wallet accounts</h2>
        <Button
          type="button"
          size="sm"
          ref={addButtonRef}
          onClick={(event) => onAdd(event.currentTarget)}>
          <Plus data-icon="inline-start" />
          Add account
        </Button>
      </div>
      {accounts.length === 0 ? (
        <Empty className="rounded-none border-y p-6">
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
        <ul aria-label="Cash Fund accounts" className="divide-y border-y">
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
    </section>
  );
}

function groupGifts(items: WishlistItem[], query: string) {
  const term = query.trim().toLowerCase();
  const matches = items.filter((item) =>
    [
      item.category,
      item.item_name,
      hostLabel(item.url),
      item.note,
      item.price_hint,
    ].some((field) => field?.toLowerCase().includes(term)),
  );
  return Array.from(Map.groupBy(matches, (item) => item.category.trim())).sort(
    ([a], [b]) => a.localeCompare(b, 'en'),
  );
}

export function WishlistLedger({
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
  onAdd: (trigger: HTMLElement, category?: string) => void;
  onEdit: (item: WishlistItem, trigger: HTMLElement) => void;
  onRemove: (item: WishlistItem, trigger: HTMLElement) => void;
}) {
  const [query, setQuery] = useState('');
  const groups = groupGifts(items, query);
  return (
    <section className="flex w-full min-w-0 flex-col gap-5 lg:flex-1">
      <h2 className="sr-only">Registry items</h2>
      <div className="flex items-center gap-2">
        <Input
          type="search"
          aria-label="Search gift registry items"
          placeholder="Search gifts"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button
          type="button"
          size="sm"
          ref={addButtonRef}
          onClick={(event) => onAdd(event.currentTarget)}>
          <Plus data-icon="inline-start" />
          Add gift
        </Button>
      </div>
      {groups.length === 0 && (
        <Empty className="rounded-none border-y p-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Gift />
            </EmptyMedia>
            <EmptyTitle>
              {items.length
                ? 'No matching gifts'
                : 'No Gift Registry items yet'}
            </EmptyTitle>
            <EmptyDescription>
              {items.length
                ? 'Try another gift name, category or store.'
                : 'Add links to items guests can purchase from external stores.'}
            </EmptyDescription>
          </EmptyHeader>
          {query && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setQuery('')}>
              Clear search
            </Button>
          )}
        </Empty>
      )}
      {groups.map(([category, group]) => (
        <div key={category} className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="text-primary text-xs font-semibold tracking-wider wrap-anywhere uppercase">
                {category}
              </h3>
              <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
                {group.length}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="max-w-1/2"
              onClick={(event) => onAdd(event.currentTarget, category)}>
              <Plus data-icon="inline-start" />
              <span className="truncate">Add to {category}</span>
            </Button>
          </div>
          <ul className="divide-y border-y" aria-label={category}>
            {group.map((item) => (
              <WishlistRow
                key={item.id}
                item={item}
                media={media}
                onEdit={(trigger) => onEdit(item, trigger)}
                onRemove={(trigger) => onRemove(item, trigger)}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
