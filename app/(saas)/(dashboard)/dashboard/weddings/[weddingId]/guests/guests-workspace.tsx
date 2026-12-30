'use client';

import { useMemo, useState, useSyncExternalStore, useTransition } from 'react';
import { useQueryStates } from 'nuqs';
import { DownloadIcon, PlusIcon, UploadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FieldSet } from '@/components/ui/field';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FeatureHeader } from '@/components/content/feature-header';
import { toast } from '@/components/ui/toast';
import type { Tables } from '@/lib/supabase/database.types';
import { buildGuestsExportCsv } from '@/lib/guests/csv';
import { buildInviteUrl } from '@/lib/guests/links';
import {
  computeGuestKpis,
  computeOccasionBreakdown,
  filterGuests,
} from '@/lib/guests/summary';
import { rsvpStatusOptions, invitationSentOptions } from '@/lib/guests/types';
import type {
  GuestFilters,
  GuestRecord,
  MealOptionSummary,
  OccasionSummary,
} from '@/lib/guests/types';
import {
  deleteGuestAction,
  regenerateTokenAction,
  toggleInvitationSentAction,
} from './actions';
import { BreakdownSheet } from './breakdown-sheet';
import { ConfirmDialog } from './confirm-dialog';
import { CsvImportDialog } from './csv-import-dialog';
import { guestFilterParams, guestFilterUrlKeys } from './filters';
import { GuestFormSheet } from './guest-form-sheet';
import { GuestTable } from './guest-table';
import { KpiStrip } from './kpi-strip';
import { WhatsappTemplateCard } from './whatsapp-template-card';

const noopSubscribe = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => '';

interface GuestsWeddingContext {
  id: string;
  slug: string;
  locale: string;
  coupleName: string;
  defaultMaxPax: number;
  initialTemplate: string;
}

interface GuestsWorkspaceProps {
  wedding: GuestsWeddingContext;
  occasions: OccasionSummary[];
  mealOptions: MealOptionSummary[];
  guests: GuestRecord[];
  feature?: Tables<'wedding_features'> | null;
  owner?: boolean;
}

type ConfirmState = { kind: 'delete' | 'regenerate'; guest: GuestRecord };

function confirmDialogCopy(state: ConfirmState | null) {
  if (!state) {
    return {
      title: 'Confirm guest action',
      description: '',
      confirmLabel: 'Confirm',
      destructive: false,
    };
  }
  if (state.kind === 'delete') {
    return {
      title: 'Delete Guest',
      description: `Delete ${state.guest.display_name}? Their RSVP and meal selections will be removed, while any existing Wishes are preserved.`,
      confirmLabel: 'Delete Guest',
      destructive: true,
    };
  }
  return {
    title: 'Regenerate RSVP Token',
    description: `Generate a new RSVP Token for ${state.guest.display_name}? Their previous invitation link will stop working immediately.`,
    confirmLabel: 'Regenerate Token',
    destructive: false,
  };
}

function useGuestFilters(guests: GuestRecord[], occasions: OccasionSummary[]) {
  const groups = useMemo(() => extractGroups(guests), [guests]);
  const [params, setFilters] = useQueryStates(guestFilterParams, {
    urlKeys: guestFilterUrlKeys,
  });
  // Group and occasion choices can change after an edit without a URL change.
  const filters = useMemo<GuestFilters>(
    () => ({
      ...params,
      group: groups.includes(params.group) ? params.group : '',
      occasionId: occasions.some((o) => o.id === params.occasionId)
        ? params.occasionId
        : 'all',
    }),
    [params, groups, occasions],
  );
  return { groups, filters, setFilters };
}

function GuestFilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <Select<T>
      value={value}
      items={[...options]}
      onValueChange={(next) => {
        if (next !== null) onChange(next);
      }}>
      <SelectTrigger aria-label={label} className="max-w-full">
        <SelectValue className="min-w-0 truncate" />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function GuestFiltersToolbar({
  filters,
  groups,
  occasions,
  onChange,
  disabled,
}: {
  filters: GuestFilters;
  groups: string[];
  occasions: OccasionSummary[];
  onChange: (patch: Partial<GuestFilters>) => void;
  disabled: boolean;
}) {
  return (
    <FieldSet
      aria-label="Guest filters"
      disabled={disabled}
      className="min-w-0 flex-row flex-wrap items-center gap-3">
      <Input
        aria-label="Search guests by name or phone"
        placeholder="Search name or phone…"
        value={filters.search}
        onChange={(e) => onChange({ search: e.target.value })}
        className="min-w-48 flex-1"
      />
      <GuestFilterSelect
        label="Filter by group"
        value={filters.group}
        options={[
          { value: '', label: 'All groups' },
          ...groups.map((value) => ({ value, label: value })),
        ]}
        onChange={(group) => onChange({ group })}
      />
      <GuestFilterSelect
        label="Filter by Event"
        value={filters.occasionId}
        options={[
          { value: 'all', label: 'All Events' },
          ...occasions.map((o) => ({ value: o.id, label: o.title })),
        ]}
        onChange={(occasionId) => onChange({ occasionId })}
      />
      <GuestFilterSelect
        label="Filter by RSVP status"
        value={filters.status}
        options={rsvpStatusOptions}
        onChange={(status) => onChange({ status })}
      />
      <GuestFilterSelect
        label="Filter by invitation sent"
        value={filters.sent}
        options={invitationSentOptions}
        onChange={(sent) => onChange({ sent })}
      />
    </FieldSet>
  );
}

async function copyInviteLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast({ type: 'success', title: 'Invite link copied' });
  } catch {
    toast({ type: 'error', title: 'Could not copy link automatically' });
  }
}

function downloadExportCsv(
  slug: string,
  guests: GuestRecord[],
  occasions: OccasionSummary[],
  mealOptions: MealOptionSummary[],
) {
  const csv = buildGuestsExportCsv(guests, occasions, mealOptions);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${slug}-guests-rsvp.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
  toast({ type: 'success', title: 'CSV exported' });
}

async function runConfirmMutation(
  weddingId: string,
  state: ConfirmState,
): Promise<boolean> {
  const { kind, guest } = state;
  const result =
    kind === 'delete'
      ? await deleteGuestAction(weddingId, guest.id)
      : await regenerateTokenAction(weddingId, guest.id);
  if (result.error) {
    toast({ type: 'error', title: result.error });
    return false;
  }
  toast({
    type: 'success',
    title:
      kind === 'delete'
        ? `Deleted ${guest.display_name}`
        : `Regenerated RSVP Token for ${guest.display_name}`,
  });
  return true;
}

async function runToggleSentMutation(
  weddingId: string,
  guest: GuestRecord,
): Promise<void> {
  const nextSent = guest.invitation_sent_at === null;
  const result = await toggleInvitationSentAction(
    weddingId,
    guest.id,
    nextSent,
  );
  if (result.error) {
    toast({ type: 'error', title: result.error });
    return;
  }
  toast({
    type: 'success',
    title: nextSent ? 'Marked invitation as sent' : 'Cleared sent status',
  });
}

function extractGroups(guests: GuestRecord[]): string[] {
  return Array.from(
    new Set(guests.map((g) => g.group_label).filter(Boolean) as string[]),
  ).sort();
}

type ActiveModal =
  | { kind: 'none' }
  | { kind: 'breakdown' }
  | { kind: 'import' }
  | { kind: 'form'; guest: GuestRecord | null }
  | ConfirmState;

function GuestsModals({
  modal,
  onClose,
  weddingId,
  slug,
  defaultMaxPax,
  occasions,
  breakdown,
  pending,
  onConfirm,
}: {
  modal: ActiveModal;
  onClose: () => void;
  weddingId: string;
  slug: string;
  defaultMaxPax: number;
  occasions: OccasionSummary[];
  breakdown: ReturnType<typeof computeOccasionBreakdown>;
  pending: boolean;
  onConfirm: (state: ConfirmState) => void;
}) {
  const confirmState =
    modal.kind === 'delete' || modal.kind === 'regenerate' ? modal : null;
  const confirmCopy = confirmDialogCopy(confirmState);

  return (
    <>
      <BreakdownSheet
        open={modal.kind === 'breakdown'}
        onOpenChange={(open) => !open && onClose()}
        breakdown={breakdown}
      />

      {modal.kind === 'form' && (
        <GuestFormSheet
          key={modal.guest?.id ?? 'new'}
          open
          onOpenChange={(open) => !open && onClose()}
          weddingId={weddingId}
          defaultMaxPax={defaultMaxPax}
          occasions={occasions}
          guest={modal.guest}
        />
      )}

      <CsvImportDialog
        open={modal.kind === 'import'}
        onOpenChange={(open) => !open && onClose()}
        weddingId={weddingId}
        slug={slug}
        defaultMaxPax={defaultMaxPax}
        occasions={occasions}
      />

      <ConfirmDialog
        open={confirmState !== null}
        onOpenChange={(open) => !open && onClose()}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        destructive={confirmCopy.destructive}
        pending={pending}
        onConfirm={() => confirmState && onConfirm(confirmState)}
      />
    </>
  );
}

function useGuestMetrics(
  guests: GuestRecord[],
  occasions: OccasionSummary[],
  mealOptions: MealOptionSummary[],
  filters: GuestFilters,
) {
  const kpis = useMemo(() => computeGuestKpis(guests), [guests]);
  const breakdown = useMemo(
    () => computeOccasionBreakdown(guests, occasions, mealOptions),
    [guests, occasions, mealOptions],
  );
  const filteredGuests = useMemo(
    () => filterGuests(guests, filters),
    [guests, filters],
  );
  return { kpis, breakdown, filteredGuests };
}

function useGuestActions(weddingId: string, closeModal: () => void) {
  const [busyGuestId, setBusyGuestId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onToggleSent(guest: GuestRecord) {
    setBusyGuestId(guest.id);
    startTransition(async () => {
      await runToggleSentMutation(weddingId, guest);
      setBusyGuestId(null);
    });
  }

  function onConfirm(state: ConfirmState) {
    startTransition(async () => {
      if (await runConfirmMutation(weddingId, state)) closeModal();
    });
  }

  return { busyGuestId, pending, onToggleSent, onConfirm };
}

function createModalHandlers(
  setModal: React.Dispatch<React.SetStateAction<ActiveModal>>,
) {
  return {
    close: () => setModal({ kind: 'none' }),
    openImport: () => setModal({ kind: 'import' }),
    openAdd: () => setModal({ kind: 'form', guest: null }),
    openBreakdown: () => setModal({ kind: 'breakdown' }),
    editGuest: (guest: GuestRecord) => setModal({ kind: 'form', guest }),
    regenerateGuest: (guest: GuestRecord) =>
      setModal({ kind: 'regenerate', guest }),
    deleteGuest: (guest: GuestRecord) => setModal({ kind: 'delete', guest }),
  };
}

function hasActiveFilters(filters: GuestFilters): boolean {
  return (
    filters.search.trim().length > 0 ||
    filters.group.length > 0 ||
    filters.occasionId !== 'all' ||
    filters.status !== 'all' ||
    filters.sent !== 'all'
  );
}

function formatPartyCount(
  filtered: number,
  total: number,
  isFiltered: boolean,
) {
  const unit = total === 1 ? 'party' : 'parties';
  return isFiltered
    ? `Showing ${filtered} of ${total} ${unit}`
    : `${total} ${unit}`;
}

export function GuestsWorkspace({
  wedding,
  occasions,
  mealOptions,
  guests,
  feature = null,
  owner = false,
}: GuestsWorkspaceProps) {
  const { groups, filters, setFilters } = useGuestFilters(guests, occasions);
  const [template, setTemplate] = useState(wedding.initialTemplate);
  const [modal, setModal] = useState<ActiveModal>({ kind: 'none' });
  const origin = useSyncExternalStore(
    noopSubscribe,
    getClientOrigin,
    getServerOrigin,
  );
  const modals = createModalHandlers(setModal);
  const { kpis, breakdown, filteredGuests } = useGuestMetrics(
    guests,
    occasions,
    mealOptions,
    filters,
  );
  const { busyGuestId, pending, onToggleSent, onConfirm } = useGuestActions(
    wedding.id,
    modals.close,
  );
  const sampleLink = buildInviteUrl(
    origin || 'https://thywedding.id',
    wedding.slug,
    'Ab12Cd34Ef56',
  );

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <FeatureHeader
        weddingId={wedding.id}
        title="Guests & RSVP"
        description="Manage invited Guests, unique RSVP Tokens, attendance, and WhatsApp distribution."
        feature={feature}
        owner={owner}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={modals.openImport}>
              <UploadIcon data-icon="inline-start" aria-hidden="true" />
              Import CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={guests.length === 0}
              onClick={() =>
                downloadExportCsv(wedding.slug, guests, occasions, mealOptions)
              }>
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
              Export CSV
            </Button>
            <Button type="button" size="sm" onClick={modals.openAdd}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Add Guest
            </Button>
          </>
        }
      />

      <KpiStrip kpis={kpis} onOpenBreakdown={modals.openBreakdown} />

      <Tabs defaultValue="guests">
        <TabsList variant="line" aria-label="Guest workspace sections">
          <TabsTrigger value="guests">Guest List</TabsTrigger>
          <TabsTrigger value="whatsapp">WhatsApp Template</TabsTrigger>
        </TabsList>

        <TabsContent value="guests" className="gap-4">
          <GuestFiltersToolbar
            filters={filters}
            groups={groups}
            occasions={occasions}
            onChange={setFilters}
            disabled={!origin}
          />

          <p
            aria-live="polite"
            className="text-muted-foreground text-xs tabular-nums">
            {formatPartyCount(
              filteredGuests.length,
              guests.length,
              hasActiveFilters(filters),
            )}
          </p>

          <GuestTable
            guests={filteredGuests}
            occasions={occasions}
            selectedOccasionId={filters.occasionId}
            origin={origin}
            slug={wedding.slug}
            locale={wedding.locale}
            coupleName={wedding.coupleName}
            whatsappTemplate={template}
            busyGuestId={busyGuestId}
            onCopyLink={copyInviteLink}
            onToggleSent={onToggleSent}
            onEdit={modals.editGuest}
            onRegenerate={modals.regenerateGuest}
            onDelete={modals.deleteGuest}
          />
        </TabsContent>

        <TabsContent value="whatsapp">
          <WhatsappTemplateCard
            weddingId={wedding.id}
            locale={wedding.locale}
            coupleName={wedding.coupleName}
            sampleLink={sampleLink}
            template={template}
            onTemplateChange={setTemplate}
          />
        </TabsContent>
      </Tabs>

      <GuestsModals
        modal={modal}
        onClose={modals.close}
        weddingId={wedding.id}
        slug={wedding.slug}
        defaultMaxPax={wedding.defaultMaxPax}
        occasions={occasions}
        breakdown={breakdown}
        pending={pending}
        onConfirm={onConfirm}
      />
    </section>
  );
}
