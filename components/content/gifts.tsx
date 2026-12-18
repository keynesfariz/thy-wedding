'use client';
import { useMediaDraft, prunePortraits } from '@/components/media-upload';

import type { z } from 'zod';
import { gifts } from '@/lib/content/schema';
import { saveContent } from '@/lib/content/actions';
import { FieldGroup } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Photo, TextField, Save, Toggle, type Media } from './fields';
type Config = z.infer<typeof gifts>;
type Gift = Config['wishlist_items'][number];
type Account = Config['accounts'][number];
type Address = NonNullable<Config['shipping_address']>;
function GiftCard({
  item,
  media,
  update,
  remove,
}: {
  item: Gift;
  media: Media;
  update: (fields: Partial<Gift>) => void;
  remove: () => void;
}) {
  return (
    <Collapsible defaultOpen={!item.item_name} className="min-w-0 border p-3">
      <CollapsibleTrigger
        render={
          <Button
            variant="ghost"
            className="h-auto max-w-full wrap-anywhere whitespace-normal"
          />
        }>
        {item.item_name ? item.category + ' · ' + item.item_name : 'New gift'} ·
        Edit
      </CollapsibleTrigger>
      <CollapsibleContent>
        <FieldGroup className="gap-4 pt-4">
          <TextField
            label="Gift category"
            value={item.category}
            onChange={(category) => update({ category })}
          />
          <TextField
            label="Item name"
            value={item.item_name}
            onChange={(item_name) => update({ item_name })}
          />
          <TextField
            label="Gift URL"
            value={item.url}
            onChange={(url) => update({ url })}
          />
          <TextField
            label="Price hint (optional)"
            value={item.price_hint}
            onChange={(price_hint) => update({ price_hint })}
          />
          <TextField
            label="Note (optional)"
            value={item.note}
            onChange={(note) => update({ note })}
          />
          <Photo
            media={media}
            id={item.photo_media_id}
            category="wishlist"
            label="gift photo"
            onChange={(photo_media_id) => update({ photo_media_id })}
          />
          <Button variant="outline" onClick={remove}>
            Remove gift
          </Button>
        </FieldGroup>
      </CollapsibleContent>
    </Collapsible>
  );
}
function Shipping({
  address,
  onChange,
}: {
  address?: Address | null;
  onChange: (address: Address | null) => void;
}) {
  return (
    <>
      <Toggle
        label="Shipping address"
        checked={!!address}
        onChange={(value) =>
          onChange(
            value ? { recipient_name: '', phone: '', address: '' } : null,
          )
        }
      />
      {address && (
        <>
          <TextField
            label="Recipient name"
            value={address.recipient_name}
            onChange={(recipient_name) =>
              onChange({ ...address, recipient_name })
            }
          />
          <TextField
            label="Phone"
            value={address.phone}
            onChange={(phone) => onChange({ ...address, phone })}
          />
          <TextField
            label="Address"
            value={address.address}
            multiline
            onChange={(value) => onChange({ ...address, address: value })}
          />
        </>
      )}
    </>
  );
}
function replace<T extends { id: string }>(
  rows: T[],
  id: string,
  fields: Partial<T>,
) {
  return rows.map((row) => (row.id === id ? { ...row, ...fields } : row));
}
export function Gifts({ initial, media }: { initial: Config; media: Media }) {
  const [data, set] = useMediaDraft(initial, (draft, removed) => ({
    ...draft,
    qris_media_id:
      draft.qris_media_id && removed.has(draft.qris_media_id)
        ? null
        : draft.qris_media_id,
    wishlist_items: prunePortraits(draft.wishlist_items, removed),
  }));
  const update = (fields: Partial<Config>) =>
    set((prev) => ({ ...prev, ...fields }));
  async function submit() {
    const result = gifts.safeParse(data);
    if (!result.success)
      return (
        'Check ' +
        result.error.issues[0].path.join(' ') +
        '. Complete required fields and use HTTPS links.'
      );
    return saveContent(media.weddingId, { gifts_config: result.data });
  }
  return (
    <>
      <p>Display only. Guests use their own bank, wallet or shop.</p>
      {data.accounts.map((account) => {
        const change = (fields: Partial<Account>) =>
          update({ accounts: replace(data.accounts, account.id, fields) });
        return (
          <FieldGroup key={account.id} className="gap-4 border p-3">
            <TextField
              label="Bank or e-wallet"
              value={account.provider}
              onChange={(provider) => change({ provider })}
            />
            <TextField
              label="Account holder"
              value={account.account_holder}
              onChange={(account_holder) => change({ account_holder })}
            />
            <TextField
              label="Account number"
              value={account.account_number}
              onChange={(account_number) => change({ account_number })}
            />
            <Button
              variant="outline"
              onClick={() =>
                update({
                  accounts: data.accounts.filter(
                    (row) => row.id !== account.id,
                  ),
                })
              }>
              Remove account
            </Button>
          </FieldGroup>
        );
      })}
      <Button
        variant="outline"
        onClick={() =>
          update({
            accounts: [
              ...data.accounts,
              {
                id: crypto.randomUUID(),
                provider: '',
                account_holder: '',
                account_number: '',
              },
            ],
          })
        }>
        Add account
      </Button>
      <Photo
        media={media}
        id={data.qris_media_id}
        category="qris"
        label="QRIS"
        onChange={(qris_media_id) => {
          update({ qris_media_id });
        }}
      />
      <Shipping
        address={data.shipping_address}
        onChange={(shipping_address) => update({ shipping_address })}
      />
      {data.wishlist_items.map((item) => (
        <GiftCard
          key={item.id}
          item={item}
          media={media}
          update={(fields) => {
            set((prev) => ({
              ...prev,
              wishlist_items: replace(prev.wishlist_items, item.id, fields),
            }));
          }}
          remove={() =>
            update({
              wishlist_items: data.wishlist_items.filter(
                (row) => row.id !== item.id,
              ),
            })
          }
        />
      ))}
      <Button
        variant="outline"
        onClick={() =>
          update({
            wishlist_items: [
              ...data.wishlist_items,
              { id: crypto.randomUUID(), item_name: '', category: '', url: '' },
            ],
          })
        }>
        Add gift
      </Button>
      <Save label="Gifts" submit={submit} />
    </>
  );
}
