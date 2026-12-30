'use client';
// fallow-ignore-next-line added-suppression
/* eslint-disable no-restricted-syntax, @next/next/no-img-element */

/**
 * PROTOTYPE (throwaway) — Issue #166: Cash Fund & Registry Page Layout Redesign
 *
 * Three radically different variants of the Cash Fund & Registry page,
 * switchable via `?variant=A|B|C`, on the existing
 * `/dashboard/weddings/[weddingId]/gifts` route:
 *   - A: Stacked Editorial Flow (compact QRIS / collapsible Shipping card above flat `border-y divide-y` lists)
 *   - B: Split Workspace (flat `border-y divide-y` accounts + sticky QRIS card; searchable grouped Gift Registry with larger photos + sticky Shipping card)
 *   - C: Utility Strip & Grouped Ledger (compact top status strip + Dialog editor, maximum space for numbered/grouped lists)
 *
 * All mutations are in-memory only.
 */

import { useEffect, useId, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  EyeOff,
  Gift,
  ImagePlus,
  Landmark,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  GiftAccount,
  GiftConfig,
  ShippingAddress,
  WishlistItem,
} from '@/lib/content/gifts-schema';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

type VariantKey = 'A' | 'B' | 'C';
type ActiveTab = 'cash-fund' | 'registry';
type RemoveTarget =
  | { kind: 'account'; item: GiftAccount }
  | { kind: 'wishlist'; item: WishlistItem };

const VARIANTS: { key: VariantKey; name: string }[] = [
  { key: 'A', name: 'Stacked Editorial Flow' },
  { key: 'B', name: 'Split Workspace' },
  { key: 'C', name: 'Utility Strip & Grouped Ledger' },
];

const SAMPLE_QRIS_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
    <rect width="160" height="160" rx="12" fill="#ffffff"/>
    <rect x="16" y="16" width="38" height="38" rx="4" stroke="#18181b" stroke-width="6"/>
    <rect x="27" y="27" width="16" height="16" rx="2" fill="#18181b"/>
    <rect x="106" y="16" width="38" height="38" rx="4" stroke="#18181b" stroke-width="6"/>
    <rect x="117" y="27" width="16" height="16" rx="2" fill="#18181b"/>
    <rect x="16" y="106" width="38" height="38" rx="4" stroke="#18181b" stroke-width="6"/>
    <rect x="27" y="117" width="16" height="16" rx="2" fill="#18181b"/>
    <rect x="68" y="22" width="10" height="10" fill="#18181b"/>
    <rect x="84" y="22" width="10" height="24" fill="#18181b"/>
    <rect x="68" y="42" width="10" height="20" fill="#18181b"/>
    <rect x="22" y="68" width="24" height="10" fill="#18181b"/>
    <rect x="54" y="68" width="16" height="16" fill="#18181b"/>
    <rect x="80" y="64" width="24" height="24" rx="4" fill="#18181b"/>
    <rect x="116" y="68" width="24" height="10" fill="#18181b"/>
    <rect x="68" y="98" width="14" height="14" fill="#18181b"/>
    <rect x="92" y="98" width="12" height="26" fill="#18181b"/>
    <rect x="114" y="96" width="26" height="12" fill="#18181b"/>
    <rect x="68" y="124" width="14" height="20" fill="#18181b"/>
    <rect x="114" y="118" width="12" height="26" fill="#18181b"/>
    <rect x="132" y="128" width="12" height="16" fill="#18181b"/>
  </svg>`,
)}`;

const SAMPLE_GIFT_PHOTOS: Record<string, string> = {
  'photo-espresso': `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" fill="none">
      <rect width="200" height="150" fill="#f4efe8"/>
      <rect x="62" y="34" width="76" height="84" rx="10" fill="#3f3a34"/>
      <rect x="74" y="46" width="52" height="20" rx="4" fill="#d6c7b2"/>
      <rect x="84" y="76" width="32" height="28" rx="6" fill="#faf7f2"/>
      <circle cx="100" cy="56" r="5" fill="#3f3a34"/>
    </svg>`,
  )}`,
  'photo-linen': `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" fill="none">
      <rect width="200" height="150" fill="#eef1ec"/>
      <rect x="44" y="44" width="112" height="62" rx="12" fill="#d8dfd4"/>
      <rect x="56" y="56" width="88" height="38" rx="8" fill="#fafbf9"/>
      <line x1="56" y1="75" x2="144" y2="75" stroke="#c3cec0" stroke-width="3"/>
    </svg>`,
  )}`,
  'photo-cookware': `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" fill="none">
      <rect width="200" height="150" fill="#f5edea"/>
      <circle cx="100" cy="78" r="38" fill="#b45c43"/>
      <circle cx="100" cy="78" r="28" fill="#c97259"/>
      <rect x="50" y="72" width="16" height="12" rx="4" fill="#8f432e"/>
      <rect x="134" y="72" width="16" height="12" rx="4" fill="#8f432e"/>
    </svg>`,
  )}`,
};

const SAMPLE_ACCOUNTS: GiftAccount[] = [
  {
    id: 'acc-1',
    provider: 'Bank Central Asia (BCA)',
    account_holder: 'Nadia Putri Pratama',
    account_number: '5271 8840 1923',
  },
  {
    id: 'acc-2',
    provider: 'Bank Mandiri',
    account_holder: 'Raka Mahendra',
    account_number: '1320 0192 8471 0',
  },
  {
    id: 'acc-3',
    provider: 'GoPay',
    account_holder: 'Nadia & Raka',
    account_number: '0812 9044 7718',
  },
];

const SAMPLE_WISHLIST: WishlistItem[] = [
  {
    id: 'gift-1',
    category: 'Kitchen & Coffee',
    item_name: 'Breville Bambino Plus Espresso Machine',
    url: 'https://www.tokopedia.com/breville-official/bambino-plus',
    price_hint: 'Rp 7.500.000',
    note: 'Brushed stainless steel finish preferred',
    photo_media_id: 'photo-espresso',
  },
  {
    id: 'gift-2',
    category: 'Kitchen & Coffee',
    item_name: 'Le Creuset 24cm Signature Dutch Oven',
    url: 'https://www.lecreuset.co.id/dutch-oven-24cm',
    price_hint: 'Rp 5.200.000',
    note: 'Meringue or Terracotta color',
    photo_media_id: 'photo-cookware',
  },
  {
    id: 'gift-3',
    category: 'Bedroom & Living',
    item_name: 'Organic Belgian Linen Duvet Set (King)',
    url: 'https://www.bedbath.co.id/belgian-linen-king',
    price_hint: 'Rp 2.850.000',
    note: 'Warm oat or sage',
    photo_media_id: 'photo-linen',
  },
  {
    id: 'gift-4',
    category: 'Dining',
    item_name: 'Handcrafted Ceramic Dinnerware Set (6-piece)',
    url: 'https://www.kevala.co.id/ceramic-dinnerware-6pc',
    price_hint: 'Rp 1.950.000',
    note: '',
    photo_media_id: null,
  },
];

const SAMPLE_SHIPPING: ShippingAddress = {
  recipient_name: 'Nadia Putri & Raka Mahendra',
  phone: '+62 812-9044-7718',
  address:
    'Jl. Kemang Selatan VIII No. 14, Bangka, Mampang Prapatan, Jakarta Selatan 12730',
};

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function resolvePhotoUrl(
  photoId: string | null | undefined,
  mediaUrls: Record<string, string>,
): string | undefined {
  if (!photoId) return undefined;
  return mediaUrls[photoId] ?? SAMPLE_GIFT_PHOTOS[photoId];
}

function makeBlankAccount(): GiftAccount {
  return {
    id: `acc-${Date.now()}`,
    provider: '',
    account_holder: '',
    account_number: '',
  };
}

function makeBlankWishlist(defaultCategory = ''): WishlistItem {
  return {
    id: `gift-${Date.now()}`,
    category: defaultCategory,
    item_name: '',
    url: '',
    price_hint: '',
    note: '',
    photo_media_id: null,
  };
}

function parseInitialConfig(raw: unknown): GiftConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      accounts: [],
      wishlist_items: [],
      qris_media_id: null,
      shipping_address: null,
    };
  }
  const obj = raw as Partial<GiftConfig>;
  return {
    accounts: Array.isArray(obj.accounts) ? obj.accounts : [],
    wishlist_items: Array.isArray(obj.wishlist_items) ? obj.wishlist_items : [],
    qris_media_id: obj.qris_media_id ?? null,
    shipping_address: obj.shipping_address ?? null,
  };
}

function groupWishlistByCategory(items: WishlistItem[], query: string) {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter((item) =>
        [
          item.item_name,
          item.category,
          hostLabel(item.url),
          item.note ?? '',
          item.price_hint ?? '',
        ].some((field) => field.toLowerCase().includes(q)),
      )
    : items;

  const map = new Map<string, WishlistItem[]>();
  for (const item of filtered) {
    const key = item.category.trim() || 'Uncategorized';
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

function useVariantKeyboardNav(
  variant: VariantKey,
  setVariant: (next: VariantKey) => void,
) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditable) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const idx = VARIANTS.findIndex((v) => v.key === variant);
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      setVariant(
        VARIANTS[(idx + delta + VARIANTS.length) % VARIANTS.length].key,
      );
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variant, setVariant]);
}

interface PrototypeProps {
  initialConfig: unknown;
  mediaUrls: Record<string, string>;
}

function resolveVariant(raw: string | null): VariantKey {
  const upper = (raw ?? 'A').toUpperCase();
  return upper === 'B' || upper === 'C' ? upper : 'A';
}

function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((row) => row.id === item.id)
    ? list.map((row) => (row.id === item.id ? item : row))
    : [...list, item];
}

export function GiftsPrototype({
  initialConfig: rawInitialConfig,
  mediaUrls,
}: PrototypeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialConfig = useMemo(
    () => parseInitialConfig(rawInitialConfig),
    [rawInitialConfig],
  );

  const variant = resolveVariant(searchParams.get('variant'));

  const setVariant = (next: VariantKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('variant', next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  useVariantKeyboardNav(variant, setVariant);

  const [accounts, setAccounts] = useState<GiftAccount[]>(() =>
    initialConfig.accounts.length > 0
      ? initialConfig.accounts
      : SAMPLE_ACCOUNTS,
  );
  const [wishlist, setWishlist] = useState<WishlistItem[]>(() =>
    initialConfig.wishlist_items.length > 0
      ? initialConfig.wishlist_items
      : SAMPLE_WISHLIST,
  );
  const [qrisUrl, setQrisUrl] = useState<string | null>(() => {
    const existing = initialConfig.qris_media_id
      ? mediaUrls[initialConfig.qris_media_id]
      : undefined;
    return existing ?? SAMPLE_QRIS_SVG;
  });
  const [shipping, setShipping] = useState<ShippingAddress | null>(
    () => initialConfig.shipping_address ?? SAMPLE_SHIPPING,
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('cash-fund');
  const [featureEnabled, setFeatureEnabled] = useState(true);
  const [displaySettingsOpen, setDisplaySettingsOpen] = useState(false);
  const [sectionTitle, setSectionTitle] = useState('Wedding Gift');
  const [accountSheet, setAccountSheet] = useState<{
    mode: 'create' | 'edit';
    draft: GiftAccount;
  } | null>(null);
  const [giftSheet, setGiftSheet] = useState<{
    mode: 'create' | 'edit';
    draft: WishlistItem;
  } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [qrisDialogOpen, setQrisDialogOpen] = useState(false);
  const [shippingDialogOpen, setShippingDialogOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyAccount = (account: GiftAccount) => {
    navigator.clipboard?.writeText(account.account_number).catch(() => {});
    setCopiedId(account.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === account.id ? null : prev));
    }, 1500);
  };

  const handleSaveAccount = (draft: GiftAccount) => {
    if (!draft.provider.trim() || !draft.account_number.trim()) return;
    setAccounts((prev) => upsertById(prev, draft));
    setAccountSheet(null);
  };

  const handleSaveGift = (draft: WishlistItem) => {
    if (!draft.item_name.trim() || !draft.category.trim()) return;
    setWishlist((prev) => upsertById(prev, draft));
    setGiftSheet(null);
  };

  const handleConfirmRemove = () => {
    if (!removeTarget) return;
    if (removeTarget.kind === 'account') {
      setAccounts((prev) => prev.filter((a) => a.id !== removeTarget.item.id));
    } else {
      setWishlist((prev) => prev.filter((g) => g.id !== removeTarget.item.id));
    }
    setRemoveTarget(null);
  };

  const sharedProps: SharedVariantProps = {
    activeTab,
    accounts,
    wishlist,
    qrisUrl,
    shipping,
    mediaUrls,
    copiedId,
    onCopyAccount: handleCopyAccount,
    onChangeQris: setQrisUrl,
    onChangeShipping: setShipping,
    onAddAccount: () =>
      setAccountSheet({ mode: 'create', draft: makeBlankAccount() }),
    onEditAccount: (account) =>
      setAccountSheet({ mode: 'edit', draft: { ...account } }),
    onRemoveAccount: (account) =>
      setRemoveTarget({ kind: 'account', item: account }),
    onAddGift: (category) =>
      setGiftSheet({ mode: 'create', draft: makeBlankWishlist(category) }),
    onEditGift: (item) => setGiftSheet({ mode: 'edit', draft: { ...item } }),
    onRemoveGift: (item) => setRemoveTarget({ kind: 'wishlist', item }),
  };

  return (
    <section className="flex min-w-0 flex-col gap-6 pb-24">
      <GiftsHeader
        activeTab={activeTab}
        accountsCount={accounts.length}
        wishlistCount={wishlist.length}
        featureEnabled={featureEnabled}
        onTabChange={setActiveTab}
        onPrimaryCta={() =>
          activeTab === 'cash-fund'
            ? sharedProps.onAddAccount()
            : sharedProps.onAddGift()
        }
        onOpenSettings={() => setDisplaySettingsOpen(true)}
        onToggleFeature={setFeatureEnabled}
      />

      {variant === 'A' && <VariantA {...sharedProps} />}
      {variant === 'B' && <VariantB {...sharedProps} />}
      {variant === 'C' && (
        <VariantC
          {...sharedProps}
          onOpenQrisDialog={() => setQrisDialogOpen(true)}
          onOpenShippingDialog={() => setShippingDialogOpen(true)}
        />
      )}

      <AccountEditorSheet
        key={accountSheet?.draft.id ?? 'closed'}
        state={accountSheet}
        onClose={() => setAccountSheet(null)}
        onSave={handleSaveAccount}
      />
      <GiftEditorSheet
        key={giftSheet?.draft.id ?? 'closed'}
        state={giftSheet}
        mediaUrls={mediaUrls}
        onClose={() => setGiftSheet(null)}
        onSave={handleSaveGift}
      />
      <DisplaySettingsDrawer
        open={displaySettingsOpen}
        featureEnabled={featureEnabled}
        sectionTitle={sectionTitle}
        onOpenChange={setDisplaySettingsOpen}
        onToggleFeature={setFeatureEnabled}
        onChangeTitle={setSectionTitle}
      />
      <QrisDialog
        open={qrisDialogOpen}
        qrisUrl={qrisUrl}
        onOpenChange={setQrisDialogOpen}
        onChangeQris={setQrisUrl}
      />
      <ShippingAddressDialog
        key={shippingDialogOpen ? 'open' : 'closed'}
        open={shippingDialogOpen}
        shipping={shipping}
        onClose={() => setShippingDialogOpen(false)}
        onSave={(next) => {
          setShipping(next);
          setShippingDialogOpen(false);
        }}
      />
      <RemoveConfirmDialog
        target={removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
      />

      {process.env.NODE_ENV !== 'production' && (
        <PrototypeSwitcher current={variant} onChange={setVariant} />
      )}
    </section>
  );
}

/* ============================================================================
 * Shared Header & Line Tabs
 * ========================================================================== */

function GiftsHeader({
  activeTab,
  accountsCount,
  wishlistCount,
  featureEnabled,
  onTabChange,
  onPrimaryCta,
  onOpenSettings,
  onToggleFeature,
}: {
  activeTab: ActiveTab;
  accountsCount: number;
  wishlistCount: number;
  featureEnabled: boolean;
  onTabChange: (tab: ActiveTab) => void;
  onPrimaryCta: () => void;
  onOpenSettings: () => void;
  onToggleFeature: (next: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight">
            Cash Fund &amp; Registry
          </h1>
          <p className="text-muted-foreground text-sm">
            Manage bank or e-wallet accounts, QRIS, shipping address, and gift
            registry items.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" size="sm" onClick={onPrimaryCta}>
            <Plus data-icon="inline-start" />
            {activeTab === 'cash-fund' ? 'Add account' : 'Add gift'}
          </Button>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Display settings"
                  onClick={onOpenSettings}>
                  <SlidersHorizontal className="size-4" />
                </Button>
              }
            />
            <TooltipContent>Display settings</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="inline-flex items-center pl-1">
                  <Switch
                    checked={featureEnabled}
                    onCheckedChange={onToggleFeature}
                    aria-label="Toggle Cash Fund & Registry visibility on invitation"
                  />
                </span>
              }
            />
            <TooltipContent>
              {featureEnabled
                ? 'Visible on invitation'
                : 'Hidden from invitation'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {!featureEnabled && (
        <div className="border-border bg-muted/40 text-muted-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-2.5 text-sm">
          <div className="flex items-center gap-2.5">
            <EyeOff className="size-4 shrink-0" />
            <span>
              Cash Fund &amp; Registry is hidden from your live invitation.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onToggleFeature(true)}>
            Show section
          </Button>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Cash Fund & Registry sections"
        className="border-border flex items-center gap-6 border-b">
        <LineTabButton
          active={activeTab === 'cash-fund'}
          label="Cash Fund"
          count={accountsCount}
          onClick={() => onTabChange('cash-fund')}
        />
        <LineTabButton
          active={activeTab === 'registry'}
          label="Gift Registry"
          count={wishlistCount}
          onClick={() => onTabChange('registry')}
        />
      </div>
    </div>
  );
}

function LineTabButton({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        'relative flex items-center gap-2 pb-2.5 text-sm font-medium transition-colors',
        active
          ? 'text-foreground'
          : 'text-muted-foreground hover:text-foreground',
      )}>
      <span>{label}</span>
      <span className="bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 text-xs tabular-nums">
        {count}
      </span>
      {active && (
        <span className="bg-primary absolute inset-x-0 -bottom-px h-0.5 rounded-full" />
      )}
    </button>
  );
}

/* ============================================================================
 * Shared Variant Types
 * ========================================================================== */

interface SharedVariantProps {
  activeTab: ActiveTab;
  accounts: GiftAccount[];
  wishlist: WishlistItem[];
  qrisUrl: string | null;
  shipping: ShippingAddress | null;
  mediaUrls: Record<string, string>;
  copiedId: string | null;
  onCopyAccount: (account: GiftAccount) => void;
  onChangeQris: (url: string | null) => void;
  onChangeShipping: (shipping: ShippingAddress | null) => void;
  onAddAccount: () => void;
  onEditAccount: (account: GiftAccount) => void;
  onRemoveAccount: (account: GiftAccount) => void;
  onAddGift: (category?: string) => void;
  onEditGift: (item: WishlistItem) => void;
  onRemoveGift: (item: WishlistItem) => void;
}

/* ============================================================================
 * VARIANT A — Stacked Editorial Flow
 * ========================================================================== */

function VariantA(props: SharedVariantProps) {
  return props.activeTab === 'cash-fund' ? (
    <VariantACashFund {...props} />
  ) : (
    <VariantARegistry {...props} />
  );
}

function VariantACashFund({
  accounts,
  qrisUrl,
  copiedId,
  onCopyAccount,
  onChangeQris,
  onAddAccount,
  onEditAccount,
  onRemoveAccount,
}: SharedVariantProps) {
  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex min-w-0 items-center gap-4">
            {qrisUrl ? (
              <div className="bg-muted/50 flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border p-1">
                <img
                  src={qrisUrl}
                  alt="QRIS code"
                  className="size-full rounded-sm bg-white object-contain"
                />
              </div>
            ) : (
              <div className="bg-muted text-muted-foreground flex size-16 shrink-0 items-center justify-center rounded-lg border border-dashed">
                <QrCode className="size-6" />
              </div>
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2">
                <h2 className="text-foreground text-sm font-semibold">QRIS</h2>
                {qrisUrl && (
                  <Badge variant="secondary" className="text-xs">
                    Active
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground text-xs">
                {qrisUrl
                  ? 'Guests can scan this QRIS code directly from your invitation.'
                  : 'Upload a single QRIS image for instant e-wallet transfers.'}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {qrisUrl ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onChangeQris(SAMPLE_QRIS_SVG)}>
                  <RefreshCw data-icon="inline-start" />
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChangeQris(null)}>
                  Remove
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onChangeQris(SAMPLE_QRIS_SVG)}>
                <Upload data-icon="inline-start" />
                Upload QRIS
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-foreground text-sm font-semibold">
              Cash Fund accounts
            </h2>
            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs tabular-nums">
              {accounts.length}
            </span>
          </div>
          <span className="text-muted-foreground text-xs">
            Bank accounts &amp; e-wallets
          </span>
        </div>

        {accounts.length === 0 ? (
          <EmptyFlatState
            icon={<Landmark className="size-5" />}
            title="No Cash Fund accounts yet"
            description="Add a bank account or e-wallet for guests who prefer cash gifts."
            ctaLabel="Add account"
            onCta={onAddAccount}
          />
        ) : (
          <ul className="border-border divide-border divide-y border-y">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-4 py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
                    <Landmark className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground truncate text-sm font-medium">
                      {account.provider}
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {account.account_holder} ·{' '}
                      <span className="font-mono">
                        {account.account_number}
                      </span>
                    </p>
                  </div>
                </div>
                <AccountRowActions
                  account={account}
                  copiedId={copiedId}
                  onCopyAccount={onCopyAccount}
                  onEditAccount={onEditAccount}
                  onRemoveAccount={onRemoveAccount}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function VariantARegistry({
  wishlist,
  shipping,
  mediaUrls,
  onChangeShipping,
  onAddGift,
  onEditGift,
  onRemoveGift,
}: SharedVariantProps) {
  const [editingShipping, setEditingShipping] = useState(false);
  const [shippingDraft, setShippingDraft] = useState<ShippingAddress>(
    shipping ?? { recipient_name: '', phone: '', address: '' },
  );

  return (
    <div className="flex flex-col gap-8">
      <Card>
        <CardContent className="flex flex-col gap-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
                <MapPin className="size-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-foreground text-sm font-semibold">
                    Shipping address
                  </h2>
                  {!shipping && (
                    <Badge variant="outline" className="text-xs">
                      Hidden
                    </Badge>
                  )}
                </div>
                <p className="text-muted-foreground truncate text-xs">
                  {shipping
                    ? `${shipping.recipient_name} · ${shipping.address}`
                    : 'Enable to let guests ship physical gifts directly to you.'}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {shipping && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!editingShipping) setShippingDraft(shipping);
                    setEditingShipping((v) => !v);
                  }}>
                  {editingShipping ? (
                    <>
                      <ChevronUp data-icon="inline-start" />
                      Close
                    </>
                  ) : (
                    <>
                      <Pencil data-icon="inline-start" />
                      Edit
                    </>
                  )}
                </Button>
              )}
              <Switch
                checked={shipping !== null}
                aria-label="Show shipping address"
                onCheckedChange={(enabled) => {
                  if (enabled) {
                    const next = shipping ?? {
                      recipient_name: '',
                      phone: '',
                      address: '',
                    };
                    onChangeShipping(next);
                    setShippingDraft(next);
                    setEditingShipping(true);
                  } else {
                    onChangeShipping(null);
                    setEditingShipping(false);
                  }
                }}
              />
            </div>
          </div>

          {shipping && editingShipping && (
            <div className="border-border flex flex-col gap-3 border-t pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="va-recipient">Recipient name</Label>
                  <Input
                    id="va-recipient"
                    value={shippingDraft.recipient_name}
                    onChange={(e) =>
                      setShippingDraft({
                        ...shippingDraft,
                        recipient_name: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="va-phone">Phone</Label>
                  <Input
                    id="va-phone"
                    value={shippingDraft.phone}
                    onChange={(e) =>
                      setShippingDraft({
                        ...shippingDraft,
                        phone: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="va-address">Full address</Label>
                <Textarea
                  id="va-address"
                  rows={2}
                  value={shippingDraft.address}
                  onChange={(e) =>
                    setShippingDraft({
                      ...shippingDraft,
                      address: e.target.value,
                    })
                  }
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditingShipping(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onChangeShipping(shippingDraft);
                    setEditingShipping(false);
                  }}>
                  Save address
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-foreground text-sm font-semibold">
              Gift Registry items
            </h2>
            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs tabular-nums">
              {wishlist.length}
            </span>
          </div>
          <span className="text-muted-foreground text-xs">
            Curated links for guests
          </span>
        </div>

        {wishlist.length === 0 ? (
          <EmptyFlatState
            icon={<Gift className="size-5" />}
            title="No registry items yet"
            description="Add wishlist items with store links and optional photos."
            ctaLabel="Add gift"
            onCta={() => onAddGift()}
          />
        ) : (
          <ul className="border-border divide-border divide-y border-y">
            {wishlist.map((item) => {
              const thumb = resolvePhotoUrl(item.photo_media_id, mediaUrls);
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.item_name}
                        className="bg-muted size-12 shrink-0 rounded-lg border object-cover"
                      />
                    ) : (
                      <span className="bg-muted text-muted-foreground flex size-12 shrink-0 items-center justify-center rounded-lg">
                        <Gift className="size-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-foreground truncate text-sm font-medium">
                          {item.item_name}
                        </p>
                        <Badge variant="secondary" className="text-xs">
                          {item.category}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground truncate text-xs">
                        {[hostLabel(item.url), item.price_hint, item.note]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>
                  <GiftRowActions
                    item={item}
                    onEdit={() => onEditGift(item)}
                    onRemove={() => onRemoveGift(item)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * VARIANT B — Split Workspace (Winning Design)
 * ========================================================================== */

function VariantB(props: SharedVariantProps) {
  return props.activeTab === 'cash-fund' ? (
    <VariantBCashFund {...props} />
  ) : (
    <VariantBRegistry {...props} />
  );
}

function VariantBCashFund({
  accounts,
  qrisUrl,
  copiedId,
  onCopyAccount,
  onChangeQris,
  onAddAccount,
  onEditAccount,
  onRemoveAccount,
}: SharedVariantProps) {
  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      <div className="flex w-full min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-foreground text-sm font-semibold">
            Bank &amp; e-wallet accounts
          </h2>
          <span className="text-muted-foreground text-xs">
            {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
          </span>
        </div>

        {accounts.length === 0 ? (
          <EmptyFlatState
            icon={<Landmark className="size-5" />}
            title="No Cash Fund accounts yet"
            description="Add a bank account or e-wallet for guests who prefer cash gifts."
            ctaLabel="Add account"
            onCta={onAddAccount}
          />
        ) : (
          <ul className="border-border divide-border divide-y border-y">
            {accounts.map((account) => (
              <li
                key={account.id}
                className="flex items-center justify-between gap-3 py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="bg-muted text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-lg">
                    <Landmark className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground truncate text-sm font-medium">
                      {account.provider}
                    </p>
                    <p className="text-muted-foreground truncate text-xs">
                      {account.account_holder}
                    </p>
                    <p className="text-foreground/80 mt-0.5 font-mono text-xs">
                      {account.account_number}
                    </p>
                  </div>
                </div>
                <AccountRowActions
                  account={account}
                  copiedId={copiedId}
                  onCopyAccount={onCopyAccount}
                  onEditAccount={onEditAccount}
                  onRemoveAccount={onRemoveAccount}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Card className="w-full shrink-0 lg:sticky lg:top-6 lg:w-76">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">QRIS payment</CardTitle>
          <CardDescription className="text-xs">
            Single scannable code shown alongside your accounts.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-3">
          {qrisUrl ? (
            <>
              <div className="bg-muted/40 flex w-full items-center justify-center rounded-xl border p-4">
                <img
                  src={qrisUrl}
                  alt="QRIS code"
                  className="size-40 rounded-lg bg-white object-contain p-2 shadow-xs"
                />
              </div>
              <div className="flex w-full gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => onChangeQris(SAMPLE_QRIS_SVG)}>
                  <RefreshCw data-icon="inline-start" />
                  Replace
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChangeQris(null)}>
                  Remove
                </Button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onChangeQris(SAMPLE_QRIS_SVG)}
              className="border-border hover:bg-muted/40 flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors">
              <QrCode className="text-muted-foreground size-6" />
              <span className="text-xs font-medium">Upload QRIS image</span>
            </button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function VariantBRegistry({
  wishlist,
  shipping,
  mediaUrls,
  onChangeShipping,
  onAddGift,
  onEditGift,
  onRemoveGift,
}: SharedVariantProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [shippingDraft, setShippingDraft] = useState<ShippingAddress>(
    shipping ?? { recipient_name: '', phone: '', address: '' },
  );
  const [savedPing, setSavedPing] = useState(false);

  const groupedWishlist = useMemo(
    () => groupWishlistByCategory(wishlist, searchQuery),
    [wishlist, searchQuery],
  );

  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      <div className="flex w-full min-w-0 flex-1 flex-col gap-5">
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search gifts by name, category, or store…"
            aria-label="Search gift registry items"
            className="px-9"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5">
              <X className="size-4" />
            </button>
          )}
        </div>

        <GroupedWishlistLedger
          groups={groupedWishlist}
          searchQuery={searchQuery}
          mediaUrls={mediaUrls}
          largeThumbnails
          onClearSearch={() => setSearchQuery('')}
          onAddGift={onAddGift}
          onEditGift={onEditGift}
          onRemoveGift={onRemoveGift}
        />
      </div>

      <Card className="w-full shrink-0 lg:sticky lg:top-6 lg:w-80">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">Shipping address</CardTitle>
            <Switch
              checked={shipping !== null}
              aria-label="Show shipping address"
              onCheckedChange={(enabled) => {
                if (enabled) {
                  const next = shipping ?? {
                    recipient_name: '',
                    phone: '',
                    address: '',
                  };
                  onChangeShipping(next);
                  setShippingDraft(next);
                } else {
                  onChangeShipping(null);
                }
              }}
            />
          </div>
          <CardDescription className="text-xs">
            Shown to guests who want to ship gifts directly.
          </CardDescription>
        </CardHeader>
        {shipping && (
          <CardContent className="flex flex-col gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="vb-recipient" className="text-xs">
                Recipient name
              </Label>
              <Input
                id="vb-recipient"
                value={shippingDraft.recipient_name}
                onChange={(e) =>
                  setShippingDraft({
                    ...shippingDraft,
                    recipient_name: e.target.value,
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vb-phone" className="text-xs">
                Phone
              </Label>
              <Input
                id="vb-phone"
                value={shippingDraft.phone}
                onChange={(e) =>
                  setShippingDraft({ ...shippingDraft, phone: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="vb-address" className="text-xs">
                Address
              </Label>
              <Textarea
                id="vb-address"
                rows={3}
                value={shippingDraft.address}
                onChange={(e) =>
                  setShippingDraft({
                    ...shippingDraft,
                    address: e.target.value,
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-muted-foreground text-xs">
                {savedPing ? 'Saved' : ''}
              </span>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onChangeShipping(shippingDraft);
                  setSavedPing(true);
                  window.setTimeout(() => setSavedPing(false), 1500);
                }}>
                Save address
              </Button>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}

/* ============================================================================
 * VARIANT C — Utility Strip & Grouped Ledger
 * ========================================================================== */

interface VariantCProps extends SharedVariantProps {
  onOpenQrisDialog: () => void;
  onOpenShippingDialog: () => void;
}

function VariantC(props: VariantCProps) {
  return props.activeTab === 'cash-fund' ? (
    <VariantCCashFund {...props} />
  ) : (
    <VariantCRegistry {...props} />
  );
}

function VariantCCashFund({
  accounts,
  qrisUrl,
  copiedId,
  onCopyAccount,
  onOpenQrisDialog,
  onAddAccount,
  onEditAccount,
  onRemoveAccount,
}: VariantCProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {qrisUrl ? (
            <img
              src={qrisUrl}
              alt="QRIS thumbnail"
              className="size-10 shrink-0 rounded-md border bg-white object-contain p-0.5"
            />
          ) : (
            <span className="bg-background text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-md border">
              <QrCode className="size-4" />
            </span>
          )}
          <div className="min-w-0">
            <p className="text-foreground text-sm font-medium">
              {qrisUrl ? 'QRIS payment active' : 'No QRIS uploaded'}
            </p>
            <p className="text-muted-foreground truncate text-xs">
              {qrisUrl
                ? 'Displayed above bank accounts on your public invitation.'
                : 'Upload a QRIS code for instant scans from any e-wallet.'}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenQrisDialog}>
          {qrisUrl ? 'Manage QRIS' : 'Upload QRIS'}
        </Button>
      </div>

      {accounts.length === 0 ? (
        <EmptyFlatState
          icon={<Landmark className="size-5" />}
          title="No Cash Fund accounts yet"
          description="Add a bank account or e-wallet for guests who prefer cash gifts."
          ctaLabel="Add account"
          onCta={onAddAccount}
        />
      ) : (
        <ul className="border-border divide-border divide-y border-y">
          {accounts.map((account, idx) => (
            <li
              key={account.id}
              className="flex items-center justify-between gap-4 py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <span className="text-muted-foreground w-6 shrink-0 font-mono text-xs tabular-nums">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-foreground text-sm font-medium">
                      {account.provider}
                    </span>
                    <span className="text-muted-foreground font-mono text-xs">
                      {account.account_number}
                    </span>
                  </div>
                  <p className="text-muted-foreground truncate text-xs">
                    {account.account_holder}
                  </p>
                </div>
              </div>
              <AccountRowActions
                account={account}
                copied={copiedId === account.id}
                onCopy={() => onCopyAccount(account)}
                onEdit={() => onEditAccount(account)}
                onRemove={() => onRemoveAccount(account)}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function VariantCRegistry({
  wishlist,
  shipping,
  mediaUrls,
  onChangeShipping,
  onOpenShippingDialog,
  onAddGift,
  onEditGift,
  onRemoveGift,
}: VariantCProps) {
  const groupedWishlist = useMemo(
    () => groupWishlistByCategory(wishlist, ''),
    [wishlist],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="border-border bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="bg-background text-muted-foreground flex size-10 shrink-0 items-center justify-center rounded-md border">
            <MapPin className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-foreground text-sm font-medium">
              {shipping
                ? shipping.recipient_name || 'Shipping address'
                : 'Shipping address hidden'}
            </p>
            <p className="text-muted-foreground truncate text-xs">
              {shipping
                ? shipping.address || 'No address entered yet'
                : 'Turn on to share a delivery address with guests.'}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {shipping && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenShippingDialog}>
              Edit address
            </Button>
          )}
          <Switch
            checked={shipping !== null}
            aria-label="Show shipping address"
            onCheckedChange={(enabled) =>
              onChangeShipping(
                enabled
                  ? (shipping ?? {
                      recipient_name: 'Nadia Putri & Raka Mahendra',
                      phone: '+62 812-9044-7718',
                      address: '',
                    })
                  : null,
              )
            }
          />
        </div>
      </div>

      <GroupedWishlistLedger
        groups={groupedWishlist}
        searchQuery=""
        mediaUrls={mediaUrls}
        largeThumbnails={false}
        onClearSearch={() => {}}
        onAddGift={onAddGift}
        onEditGift={onEditGift}
        onRemoveGift={onRemoveGift}
      />
    </div>
  );
}

/* ============================================================================
 * Shared Row Actions, Grouped Ledger, Sheets & Dialogs
 * ========================================================================== */

function AccountRowActions({
  account,
  copiedId,
  onCopyAccount,
  onEditAccount,
  onRemoveAccount,
}: {
  account: GiftAccount;
  copiedId: string | null;
  onCopyAccount: (account: GiftAccount) => void;
  onEditAccount: (account: GiftAccount) => void;
  onRemoveAccount: (account: GiftAccount) => void;
}) {
  const copied = copiedId === account.id;
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Copy ${account.provider} account number`}
              onClick={() => onCopyAccount(account)}>
              {copied ? (
                <Check className="text-primary size-4" />
              ) : (
                <Copy className="size-4" />
              )}
            </Button>
          }
        />
        <TooltipContent>{copied ? 'Copied' : 'Copy number'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${account.provider}`}
              onClick={() => onEditAccount(account)}>
              <Pencil className="size-4" />
            </Button>
          }
        />
        <TooltipContent>Edit</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${account.provider}`}
              onClick={() => onRemoveAccount(account)}>
              <Trash2 className="size-4" />
            </Button>
          }
        />
        <TooltipContent>Remove</TooltipContent>
      </Tooltip>
    </div>
  );
}

function GiftRowActions({
  item,
  onEdit,
  onRemove,
}: {
  item: WishlistItem;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Tooltip>
        <TooltipTrigger
          render={
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${item.item_name} link`}
              className="hover:bg-accent hover:text-accent-foreground inline-flex size-8 items-center justify-center rounded-md transition-colors">
              <ExternalLink className="size-4" />
            </a>
          }
        />
        <TooltipContent>Open link</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${item.item_name}`}
              onClick={onEdit}>
              <Pencil className="size-4" />
            </Button>
          }
        />
        <TooltipContent>Edit</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${item.item_name}`}
              onClick={onRemove}>
              <Trash2 className="size-4" />
            </Button>
          }
        />
        <TooltipContent>Remove</TooltipContent>
      </Tooltip>
    </div>
  );
}

function GroupedWishlistLedger({
  groups,
  searchQuery,
  mediaUrls,
  largeThumbnails,
  onClearSearch,
  onAddGift,
  onEditGift,
  onRemoveGift,
}: {
  groups: [string, WishlistItem[]][];
  searchQuery: string;
  mediaUrls: Record<string, string>;
  largeThumbnails: boolean;
  onClearSearch: () => void;
  onAddGift: (category?: string) => void;
  onEditGift: (item: WishlistItem) => void;
  onRemoveGift: (item: WishlistItem) => void;
}) {
  if (groups.length === 0) {
    if (searchQuery.trim()) {
      return (
        <div className="border-border flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center">
          <p className="text-foreground text-sm font-medium">
            No gifts match “{searchQuery.trim()}”
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClearSearch}>
            Clear search
          </Button>
        </div>
      );
    }
    return (
      <EmptyFlatState
        icon={<Gift className="size-5" />}
        title="No registry items yet"
        description="Add wishlist items with store links and optional photos."
        ctaLabel="Add gift"
        onCta={() => onAddGift()}
      />
    );
  }

  const thumbClass = largeThumbnails ? 'size-16 sm:size-20' : 'size-11';

  return (
    <div className="flex flex-col gap-6">
      {groups.map(([category, items]) => (
        <div key={category} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-primary text-xs font-semibold tracking-wider uppercase">
                {category}
              </h3>
              <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
                {items.length}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground h-7 px-2 text-xs"
              onClick={() => onAddGift(category)}>
              <Plus className="mr-1 size-3.5" />
              Add to {category}
            </Button>
          </div>
          <ul className="border-border divide-border divide-y border-y">
            {items.map((item) => {
              const thumb = resolvePhotoUrl(item.photo_media_id, mediaUrls);
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.item_name}
                        className={cn(
                          'bg-muted shrink-0 rounded-lg border object-cover',
                          thumbClass,
                        )}
                      />
                    ) : (
                      <span
                        className={cn(
                          'bg-muted text-muted-foreground flex shrink-0 items-center justify-center rounded-lg border',
                          thumbClass,
                        )}>
                        <Gift className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-foreground truncate text-sm font-medium">
                        {item.item_name}
                      </p>
                      <p className="text-muted-foreground truncate text-xs">
                        {[hostLabel(item.url), item.price_hint]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {item.note && (
                        <p className="text-muted-foreground/80 line-clamp-1 text-xs">
                          {item.note}
                        </p>
                      )}
                    </div>
                  </div>
                  <GiftRowActions
                    item={item}
                    onEdit={() => onEditGift(item)}
                    onRemove={() => onRemoveGift(item)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

function EmptyFlatState({
  icon,
  title,
  description,
  ctaLabel,
  onCta,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  ctaLabel: string;
  onCta: () => void;
}) {
  return (
    <div className="border-border flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center">
      <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-lg">
        {icon}
      </span>
      <div className="space-y-1">
        <p className="text-foreground text-sm font-medium">{title}</p>
        <p className="text-muted-foreground text-xs">{description}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onCta}>
        <Plus data-icon="inline-start" />
        {ctaLabel}
      </Button>
    </div>
  );
}

function DisplaySettingsDrawer({
  open,
  featureEnabled,
  sectionTitle,
  onOpenChange,
  onToggleFeature,
  onChangeTitle,
}: {
  open: boolean;
  featureEnabled: boolean;
  sectionTitle: string;
  onOpenChange: (open: boolean) => void;
  onToggleFeature: (next: boolean) => void;
  onChangeTitle: (value: string) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-md">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Cash Fund &amp; Registry display settings</SheetTitle>
          <SheetDescription>
            Control how the Cash Fund &amp; Registry section appears on your
            wedding invitation.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label
                htmlFor="gifts-drawer-visible"
                className="text-sm font-medium">
                Show on invitation
              </Label>
              <p className="text-muted-foreground text-xs">
                When off, guests cannot see the Cash Fund &amp; Registry section
                or its navigation link.
              </p>
            </div>
            <Switch
              id="gifts-drawer-visible"
              checked={featureEnabled}
              onCheckedChange={onToggleFeature}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="gifts-section-title">Custom section title</Label>
            <Input
              id="gifts-section-title"
              placeholder="Cash Fund & Registry"
              value={sectionTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
            />
            <p className="text-muted-foreground text-xs">
              Leave blank to use the default &ldquo;Cash Fund &amp;
              Registry&rdquo; heading.
            </p>
          </div>
        </div>
        <SheetFooter className="border-t px-6 py-4">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function QrisDialog({
  open,
  qrisUrl,
  onOpenChange,
  onChangeQris,
}: {
  open: boolean;
  qrisUrl: string | null;
  onOpenChange: (open: boolean) => void;
  onChangeQris: (url: string | null) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>QRIS payment code</DialogTitle>
          <DialogDescription>
            Upload a single QRIS image so guests can scan directly from your
            invitation.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          {qrisUrl ? (
            <div className="bg-muted/40 flex flex-col items-center gap-3 rounded-xl border p-4">
              <img
                src={qrisUrl}
                alt="QRIS code"
                className="size-44 rounded-lg bg-white object-contain p-2 shadow-xs"
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onChangeQris(SAMPLE_QRIS_SVG)}>
                  <RefreshCw data-icon="inline-start" />
                  Replace image
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onChangeQris(null)}>
                  <Trash2 data-icon="inline-start" />
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onChangeQris(SAMPLE_QRIS_SVG)}
              className="border-border hover:bg-muted/40 flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center transition-colors">
              <Upload className="text-muted-foreground size-6" />
              <span className="text-sm font-medium">Upload QRIS image</span>
              <span className="text-muted-foreground text-xs">
                PNG or JPG · Click to load sample QRIS
              </span>
            </button>
          )}
        </div>
        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RemoveConfirmDialog({
  target,
  onClose,
  onConfirm,
}: {
  target: RemoveTarget | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const isAccount = target?.kind === 'account';
  const description = isAccount
    ? `“${target.item.provider}” will be removed from your invitation.`
    : target
      ? `“${target.item.item_name}” will be removed from your Gift Registry.`
      : '';

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isAccount ? 'Remove Cash Fund account?' : 'Remove gift item?'}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Remove</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function AccountEditorSheet({
  state,
  onClose,
  onSave,
}: {
  state: { mode: 'create' | 'edit'; draft: GiftAccount } | null;
  onClose: () => void;
  onSave: (draft: GiftAccount) => void;
}) {
  const [draft, setDraft] = useState<GiftAccount>(
    () => state?.draft ?? makeBlankAccount(),
  );
  const idPrefix = useId();

  return (
    <Sheet open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-lg">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>
            {state?.mode === 'edit'
              ? 'Edit Cash Fund account'
              : 'Add Cash Fund account'}
          </SheetTitle>
          <SheetDescription>
            Bank or e-wallet details displayed to guests.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-provider`}>Bank or e-wallet *</Label>
            <Input
              id={`${idPrefix}-provider`}
              placeholder="e.g. Bank Central Asia (BCA)"
              value={draft.provider}
              onChange={(e) => setDraft({ ...draft, provider: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-holder`}>Account holder *</Label>
            <Input
              id={`${idPrefix}-holder`}
              placeholder="e.g. Nadia Putri Pratama"
              value={draft.account_holder}
              onChange={(e) =>
                setDraft({ ...draft, account_holder: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-number`}>Account number *</Label>
            <Input
              id={`${idPrefix}-number`}
              placeholder="e.g. 5271 8840 1923"
              value={draft.account_number}
              onChange={(e) =>
                setDraft({ ...draft, account_number: e.target.value })
              }
            />
          </div>
        </div>
        <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onSave(draft)}>
            Save account
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function GiftEditorSheet({
  state,
  mediaUrls,
  onClose,
  onSave,
}: {
  state: { mode: 'create' | 'edit'; draft: WishlistItem } | null;
  mediaUrls: Record<string, string>;
  onClose: () => void;
  onSave: (draft: WishlistItem) => void;
}) {
  const [draft, setDraft] = useState<WishlistItem>(
    () => state?.draft ?? makeBlankWishlist(),
  );
  const idPrefix = useId();
  const photoUrl = resolvePhotoUrl(draft.photo_media_id, mediaUrls);

  return (
    <Sheet open={state !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-lg">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>
            {state?.mode === 'edit' ? 'Edit gift item' : 'Add gift item'}
          </SheetTitle>
          <SheetDescription>
            Share a product link, category, and optional photo.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          <div className="space-y-2">
            <Label>Gift photo (optional)</Label>
            {photoUrl ? (
              <div className="flex items-center gap-4">
                <img
                  src={photoUrl}
                  alt={draft.item_name || 'Gift photo'}
                  className="bg-muted h-16 w-20 shrink-0 rounded-lg object-cover"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setDraft({ ...draft, photo_media_id: 'photo-espresso' })
                    }>
                    <RefreshCw data-icon="inline-start" />
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDraft({ ...draft, photo_media_id: null })
                    }>
                    <X data-icon="inline-start" />
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="h-auto w-full justify-start gap-3 border-dashed py-3.5"
                onClick={() =>
                  setDraft({ ...draft, photo_media_id: 'photo-espresso' })
                }>
                <ImagePlus data-icon="inline-start" />
                <span>Choose or upload gift photo</span>
              </Button>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-category`}>Gift category *</Label>
            <Input
              id={`${idPrefix}-category`}
              placeholder="e.g. Kitchen & Coffee"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-name`}>Item name *</Label>
            <Input
              id={`${idPrefix}-name`}
              placeholder="e.g. Breville Bambino Plus"
              value={draft.item_name}
              onChange={(e) =>
                setDraft({ ...draft, item_name: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-url`}>Gift URL *</Label>
            <Input
              id={`${idPrefix}-url`}
              placeholder="https://"
              value={draft.url}
              onChange={(e) => setDraft({ ...draft, url: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-price`}>Price hint (optional)</Label>
              <Input
                id={`${idPrefix}-price`}
                placeholder="e.g. Rp 2.500.000"
                value={draft.price_hint ?? ''}
                onChange={(e) =>
                  setDraft({ ...draft, price_hint: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${idPrefix}-note`}>Note (optional)</Label>
              <Input
                id={`${idPrefix}-note`}
                placeholder="Color or size preference"
                value={draft.note ?? ''}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
              />
            </div>
          </div>
        </div>
        <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onSave(draft)}>
            Save gift
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function ShippingAddressDialog({
  open,
  shipping,
  onClose,
  onSave,
}: {
  open: boolean;
  shipping: ShippingAddress | null;
  onClose: () => void;
  onSave: (next: ShippingAddress) => void;
}) {
  const [draft, setDraft] = useState<ShippingAddress>(
    () => shipping ?? { recipient_name: '', phone: '', address: '' },
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Shipping address</DialogTitle>
          <DialogDescription>
            Shared with guests who choose to send physical gifts.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="vc-recipient">Recipient name *</Label>
            <Input
              id="vc-recipient"
              value={draft.recipient_name}
              onChange={(e) =>
                setDraft({ ...draft, recipient_name: e.target.value })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vc-phone">Phone *</Label>
            <Input
              id="vc-phone"
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="vc-address">Address *</Label>
            <Textarea
              id="vc-address"
              rows={3}
              value={draft.address}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={() => onSave(draft)}>
            Save address
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PrototypeSwitcher({
  current,
  onChange,
}: {
  current: VariantKey;
  onChange: (next: VariantKey) => void;
}) {
  const idx = VARIANTS.findIndex((v) => v.key === current);
  const currentMeta = VARIANTS[idx] ?? VARIANTS[0];

  const cycle = (delta: number) => {
    const nextIdx = (idx + delta + VARIANTS.length) % VARIANTS.length;
    onChange(VARIANTS[nextIdx].key);
  };

  return (
    <div className="bg-foreground text-background fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1.5 shadow-lg">
      <button
        type="button"
        onClick={() => cycle(-1)}
        aria-label="Previous variant"
        className="hover:bg-background/15 flex size-7 items-center justify-center rounded-full transition-colors">
        <ChevronLeft className="size-4" />
      </button>
      <span className="px-2 text-xs font-medium whitespace-nowrap">
        {currentMeta.key} ({currentMeta.name})
      </span>
      <button
        type="button"
        onClick={() => cycle(1)}
        aria-label="Next variant"
        className="hover:bg-background/15 flex size-7 items-center justify-center rounded-full transition-colors">
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
