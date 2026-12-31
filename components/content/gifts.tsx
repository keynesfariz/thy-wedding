'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Tabs, TabsContent, TabsTrigger, TabsList } from '@/components/ui/tabs';
import { MediaPickerPanel } from '@/components/media-picker';
import { prunePortraits, useMediaDraft } from '@/components/media-upload';
import {
  removeGiftAccountAction,
  removeWishlistItemAction,
  saveGiftAccountAction,
  saveWishlistItemAction,
  type GiftActionResult,
} from '@/lib/content/gifts-actions';
import {
  extractFieldErrors,
  giftAccountSchema,
  wishlistItemSchema,
  type GiftAccount,
  type GiftConfig,
  type WishlistItem,
} from '@/lib/content/gifts-schema';
import type { Media } from './fields';
import {
  AccountFormFields,
  QrisSection,
  ShippingSection,
  WishlistFormFields,
} from './gifts-forms';
import { AccountsLedger, WishlistLedger } from './gifts-rows';
import {
  DiscardConfirmDialog,
  GiftEditorSheet,
  RemoveConfirmDialog,
} from './gifts-sheet';

type AccountEditorState = {
  kind: 'account';
  mode: 'create' | 'edit';
  initialDraft: GiftAccount;
  draft: GiftAccount;
  expected: GiftAccount | null;
  latestItem: GiftAccount | null | undefined;
};

type WishlistEditorState = {
  kind: 'wishlist';
  mode: 'create' | 'edit';
  initialDraft: WishlistItem;
  draft: WishlistItem;
  expected: WishlistItem | null;
  latestItem: WishlistItem | null | undefined;
};

type EditorState = AccountEditorState | WishlistEditorState;

type RemoveState =
  | { kind: 'account'; item: GiftAccount }
  | { kind: 'wishlist'; item: WishlistItem };

function isDirty(editor: EditorState | null) {
  return Boolean(
    editor &&
    JSON.stringify(editor.draft) !== JSON.stringify(editor.initialDraft),
  );
}

function validateEditor(editor: EditorState): Record<string, string> | null {
  const result =
    editor.kind === 'account'
      ? giftAccountSchema.safeParse(editor.draft)
      : wishlistItemSchema.safeParse(editor.draft);
  return result.success ? null : extractFieldErrors(result.error);
}

function submitEditorAction(
  weddingId: string,
  editor: EditorState,
): Promise<GiftActionResult> {
  if (editor.kind === 'account') {
    return saveGiftAccountAction(weddingId, {
      item: editor.draft,
      expected: editor.expected,
    });
  }
  return saveWishlistItemAction(weddingId, {
    item: editor.draft,
    expected: editor.expected,
  });
}

function submitRemoveAction(
  weddingId: string,
  target: RemoveState,
): Promise<GiftActionResult> {
  if (target.kind === 'account') {
    return removeGiftAccountAction(weddingId, {
      itemId: target.item.id,
      expected: target.item,
    });
  }
  return removeWishlistItemAction(weddingId, {
    itemId: target.item.id,
    expected: target.item,
  });
}

function applyStaleConflict(
  editor: EditorState,
  latestConfig: GiftConfig,
): EditorState {
  if (editor.kind === 'account') {
    const latest =
      latestConfig.accounts.find((row) => row.id === editor.draft.id) ?? null;
    return { ...editor, expected: latest, latestItem: latest };
  }
  const latest =
    latestConfig.wishlist_items.find((row) => row.id === editor.draft.id) ??
    null;
  return { ...editor, expected: latest, latestItem: latest };
}

function loadLatestIntoEditor(editor: EditorState): EditorState {
  if (editor.kind === 'account' && editor.latestItem) {
    return {
      ...editor,
      draft: editor.latestItem,
      initialDraft: editor.latestItem,
      expected: editor.latestItem,
      latestItem: undefined,
    };
  }
  if (editor.kind === 'wishlist' && editor.latestItem) {
    return {
      ...editor,
      draft: editor.latestItem,
      initialDraft: editor.latestItem,
      expected: editor.latestItem,
      latestItem: undefined,
    };
  }
  return editor;
}

function editorHeading(editor: EditorState | null) {
  if (!editor) return { title: '', description: '' };
  if (editor.kind === 'account') {
    return {
      title:
        editor.mode === 'create'
          ? 'Add Cash Fund account'
          : 'Edit Cash Fund account',
      description: 'Saves only this bank or e-wallet account.',
    };
  }
  return {
    title:
      editor.mode === 'create'
        ? 'Add Gift Registry item'
        : 'Edit Gift Registry item',
    description: 'Saves only this gift registry item.',
  };
}

function removeCopy(removing: RemoveState | null) {
  if (!removing) return { title: '', description: '', confirmLabel: '' };
  if (removing.kind === 'account') {
    return {
      title: 'Remove ' + removing.item.provider + '?',
      description:
        'This permanently removes this Cash Fund account from your wedding.',
      confirmLabel: 'Remove account',
    };
  }
  return {
    title: 'Remove ' + removing.item.item_name + '?',
    description:
      'This permanently removes this item from your Gift Registry. Any uploaded image stays in your Media Library.',
    confirmLabel: 'Remove gift',
  };
}

function createAccountState(
  mode: 'create' | 'edit',
  account?: GiftAccount,
): AccountEditorState {
  const base: GiftAccount = account ?? {
    id: crypto.randomUUID(),
    provider: '',
    account_holder: '',
    account_number: '',
  };
  return {
    kind: 'account',
    mode,
    initialDraft: base,
    draft: base,
    expected: account ?? null,
    latestItem: undefined,
  };
}

function createWishlistState(
  mode: 'create' | 'edit',
  item?: WishlistItem,
  category = '',
): WishlistEditorState {
  const base: WishlistItem = item ?? {
    id: crypto.randomUUID(),
    category,
    item_name: '',
    url: '',
    price_hint: undefined,
    note: undefined,
    photo_media_id: null,
  };
  return {
    kind: 'wishlist',
    mode,
    initialDraft: base,
    draft: base,
    expected: item ?? null,
    latestItem: undefined,
  };
}

function patchAccountDraft(
  prev: EditorState | null,
  fields: Partial<GiftAccount>,
): EditorState | null {
  return prev?.kind === 'account'
    ? { ...prev, draft: { ...prev.draft, ...fields } }
    : prev;
}

function patchWishlistDraft(
  prev: EditorState | null,
  fields: Partial<WishlistItem>,
): EditorState | null {
  return prev?.kind === 'wishlist'
    ? { ...prev, draft: { ...prev.draft, ...fields } }
    : prev;
}

function WishlistPhotoPicker({
  weddingId,
  photoMediaId,
  onCancel,
  onPick,
}: {
  weddingId: string;
  photoMediaId?: string | null;
  onCancel: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <MediaPickerPanel
      weddingId={weddingId}
      category="wishlist"
      exclude={photoMediaId ? [photoMediaId] : []}
      backLabel="Back"
      onCancel={onCancel}
      onConfirm={(selected) => {
        if (selected[0]) onPick(selected[0].id);
        onCancel();
      }}
    />
  );
}

function GiftEditorFields({
  editor,
  media,
  fieldErrors,
  sheetBodyRef,
  photoButtonRef,
  onOpenPicker,
  onChangeAccount,
  onChangeWishlist,
}: {
  editor: EditorState | null;
  media: Media;
  fieldErrors: Record<string, string>;
  sheetBodyRef: React.RefObject<HTMLDivElement | null>;
  photoButtonRef: React.RefObject<HTMLButtonElement | null>;
  onOpenPicker: () => void;
  onChangeAccount: (fields: Partial<GiftAccount>) => void;
  onChangeWishlist: (fields: Partial<WishlistItem>) => void;
}) {
  if (!editor) return null;
  if (editor.kind === 'account') {
    return (
      <div ref={sheetBodyRef}>
        <AccountFormFields
          draft={editor.draft}
          errors={fieldErrors}
          onChange={onChangeAccount}
        />
      </div>
    );
  }
  return (
    <div ref={sheetBodyRef}>
      <WishlistFormFields
        draft={editor.draft}
        media={media}
        errors={fieldErrors}
        photoButtonRef={photoButtonRef}
        onOpenPicker={onOpenPicker}
        onChange={onChangeWishlist}
      />
    </div>
  );
}

export function Gifts({
  initial,
  media,
}: {
  initial: GiftConfig;
  media: Media;
}) {
  const [data, setData] = useMediaDraft(initial, (draft, removed) => ({
    ...draft,
    qris_media_id:
      draft.qris_media_id && removed.has(draft.qris_media_id)
        ? null
        : draft.qris_media_id,
    wishlist_items: prunePortraits(draft.wishlist_items, removed),
  }));

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [sheetView, setSheetView] = useState<'form' | 'picker'>('form');
  const [saving, setSaving] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [removing, setRemoving] = useState<RemoveState | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const submittingRef = useRef(false);
  const triggerRef = useRef<HTMLElement | null>(null);
  const addAccountRef = useRef<HTMLButtonElement | null>(null);
  const addGiftRef = useRef<HTMLButtonElement | null>(null);
  const photoButtonRef = useRef<HTMLButtonElement | null>(null);
  const alertRef = useRef<HTMLDivElement | null>(null);
  const sheetBodyRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    return () => {
      setEditor(null);
      setSheetView('form');
      setConfirmDiscard(false);
      setRemoving(null);
    };
  }, []);

  const returnFromPicker = useCallback(() => {
    setSheetView('form');
    requestAnimationFrame(() => photoButtonRef.current?.focus());
  }, []);

  function restoreFocus(fallback?: HTMLElement | null) {
    const target = triggerRef.current;
    triggerRef.current = null;
    queueMicrotask(() => {
      if (target && target.isConnected) {
        target.focus();
      } else {
        fallback?.focus();
      }
    });
  }

  function openEditor(next: EditorState, trigger: HTMLElement) {
    triggerRef.current = trigger;
    setEditor(next);
    setSheetView('form');
    setEditorError('');
    setFieldErrors({});
  }

  function closeEditor(fallback?: HTMLElement | null) {
    setEditor(null);
    setSheetView('form');
    setConfirmDiscard(false);
    setEditorError('');
    setFieldErrors({});
    restoreFocus(fallback);
  }

  function focusField(name: string) {
    sheetBodyRef.current
      ?.querySelector<HTMLElement>('[data-field="' + name + '"]')
      ?.focus();
  }

  function handleSaveFailure(result: Extract<GiftActionResult, { ok: false }>) {
    if (result.fieldErrors) setFieldErrors(result.fieldErrors);
    if (result.code === 'stale' && result.latestConfig) {
      const latestConfig = result.latestConfig;
      setData(latestConfig);
      setEditor((prev) =>
        prev ? applyStaleConflict(prev, latestConfig) : null,
      );
    }
    setEditorError(result.error);
  }

  function handleSaveSuccess(kind: EditorState['kind'], config: GiftConfig) {
    setData(config);
    const isAccount = kind === 'account';
    setStatusMessage(isAccount ? 'Account saved' : 'Gift item saved');
    closeEditor(isAccount ? addAccountRef.current : addGiftRef.current);
  }

  async function handleSaveEditor() {
    if (!editor || submittingRef.current) return;
    setEditorError('');
    setFieldErrors({});
    const validationErrors = validateEditor(editor);
    if (validationErrors) {
      setFieldErrors(validationErrors);
      const firstKey = Object.keys(validationErrors)[0];
      if (firstKey) focusField(firstKey);
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    try {
      const result = await submitEditorAction(media.weddingId, editor);
      if (result.ok) {
        handleSaveSuccess(editor.kind, result.config);
        return;
      }
      handleSaveFailure(result);
    } catch {
      setEditorError('Something went wrong. Review your input and try again.');
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  }

  async function handleConfirmRemove() {
    if (!removing || submittingRef.current) return;
    submittingRef.current = true;
    setRemoveBusy(true);
    setRemoveError('');
    try {
      const result = await submitRemoveAction(media.weddingId, removing);
      if (result.ok) {
        const fallback =
          removing.kind === 'account'
            ? addAccountRef.current
            : addGiftRef.current;
        setData(result.config);
        setStatusMessage(
          removing.kind === 'account' ? 'Account removed' : 'Gift item removed',
        );
        setRemoving(null);
        restoreFocus(fallback);
        return;
      }
      if (result.latestConfig) setData(result.latestConfig);
      setRemoveError(result.error);
    } catch {
      setRemoveError('Unable to remove this item. Refresh and try again.');
    } finally {
      submittingRef.current = false;
      setRemoveBusy(false);
    }
  }

  const heading = editorHeading(editor);
  const removal = removeCopy(removing);
  const isWishlistEditor = editor?.kind === 'wishlist';
  const hasStaleConflict = editor?.latestItem !== undefined;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <span
        role="status"
        className="text-muted-foreground text-sm empty:sr-only">
        {statusMessage}
      </span>
      <Tabs
        defaultValue="cash"
        className="gap-6"
        onValueChange={() => setStatusMessage('')}>
        <TabsList variant="line" aria-label="Cash Fund & Registry">
          <TabsTrigger value="cash">Cash Fund</TabsTrigger>
          <TabsTrigger value="registry">Gift Registry</TabsTrigger>
        </TabsList>
        <TabsContent
          value="cash"
          keepMounted
          className="flex flex-col items-start gap-6 lg:flex-row">
          <AccountsLedger
            accounts={data.accounts}
            addButtonRef={addAccountRef}
            onAdd={(trigger) =>
              openEditor(createAccountState('create'), trigger)
            }
            onEdit={(account, trigger) =>
              openEditor(createAccountState('edit', account), trigger)
            }
            onRemove={(account, trigger) => {
              triggerRef.current = trigger;
              setRemoveError('');
              setRemoving({ kind: 'account', item: account });
            }}
          />

          <QrisSection
            media={media}
            savedId={data.qris_media_id ?? null}
            onSaved={setData}
          />
        </TabsContent>
        <TabsContent
          value="registry"
          keepMounted
          className="flex flex-col items-start gap-6 lg:flex-row">
          <WishlistLedger
            items={data.wishlist_items}
            media={media}
            addButtonRef={addGiftRef}
            onAdd={(trigger, category) =>
              openEditor(
                createWishlistState('create', undefined, category),
                trigger,
              )
            }
            onEdit={(item, trigger) =>
              openEditor(createWishlistState('edit', item), trigger)
            }
            onRemove={(item, trigger) => {
              triggerRef.current = trigger;
              setRemoveError('');
              setRemoving({ kind: 'wishlist', item });
            }}
          />

          <ShippingSection
            weddingId={media.weddingId}
            savedAddress={data.shipping_address ?? null}
            onSaved={setData}
          />
        </TabsContent>
      </Tabs>
      <GiftEditorSheet
        open={editor !== null}
        title={heading.title}
        description={heading.description}
        pickerView={isWishlistEditor && sheetView === 'picker'}
        onBackFromPicker={returnFromPicker}
        pickerContent={
          isWishlistEditor && (
            <WishlistPhotoPicker
              weddingId={media.weddingId}
              photoMediaId={editor.draft.photo_media_id}
              onCancel={returnFromPicker}
              onPick={(photo_media_id) =>
                setEditor((prev) =>
                  patchWishlistDraft(prev, { photo_media_id }),
                )
              }
            />
          )
        }
        saving={saving}
        error={editorError}
        hasStaleConflict={hasStaleConflict}
        canLoadLatest={Boolean(editor?.latestItem)}
        alertRef={alertRef}
        onRequestClose={() =>
          isDirty(editor) ? setConfirmDiscard(true) : closeEditor()
        }
        onSave={handleSaveEditor}
        onLoadLatest={() => {
          setEditor((prev) => (prev ? loadLatestIntoEditor(prev) : null));
          setEditorError('');
          setFieldErrors({});
        }}>
        <GiftEditorFields
          editor={editor}
          media={media}
          fieldErrors={fieldErrors}
          sheetBodyRef={sheetBodyRef}
          photoButtonRef={photoButtonRef}
          onOpenPicker={() => setSheetView('picker')}
          onChangeAccount={(fields) =>
            setEditor((prev) => patchAccountDraft(prev, fields))
          }
          onChangeWishlist={(fields) =>
            setEditor((prev) => patchWishlistDraft(prev, fields))
          }
        />
      </GiftEditorSheet>

      <DiscardConfirmDialog
        open={confirmDiscard}
        onKeepEditing={() => setConfirmDiscard(false)}
        onDiscard={() => closeEditor()}
      />

      <RemoveConfirmDialog
        open={removing !== null}
        title={removal.title}
        description={removal.description}
        confirmLabel={removal.confirmLabel}
        busy={removeBusy}
        error={removeError}
        onCancel={() => {
          setRemoving(null);
          setRemoveError('');
          restoreFocus();
        }}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
}
