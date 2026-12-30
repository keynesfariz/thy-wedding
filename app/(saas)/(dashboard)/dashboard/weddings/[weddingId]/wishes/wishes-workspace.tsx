'use client';

import { useLayoutEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryState } from 'nuqs';
import { MessageSquareHeartIcon, SettingsIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import {
  deleteWish,
  moderateWish,
  saveCoupleReply,
  updateWishSettings,
} from '@/lib/wishes/actions';
import {
  groupWishesByStatus,
  shouldShowBurstQuarantineBanner,
  type DashboardWish,
  type WishModerationSettings,
  type WishModerationStatus,
} from '@/lib/wishes/moderation';
import { wishQueueParser, wishQueueValues } from '@/lib/wishes/queue';
import { BurstQuarantineBanner } from './burst-quarantine-banner';
import { DeleteWishDialog } from './delete-wish-dialog';
import { WishCard } from './wish-card';
import { WishSettingsSheet } from './wish-settings-sheet';

type Props = {
  weddingId: string;
  timezone: string;
  smartRsvpEnabled: boolean;
  initialSettings: WishModerationSettings;
  initialWishes: DashboardWish[];
};

const EMPTY_COPY: Record<
  WishModerationStatus,
  { title: string; description: string }
> = {
  approved: {
    title: 'No published Wishes yet',
    description:
      'Approved Wishes from your Guests appear here and on your published invitation.',
  },
  pending: {
    title: 'No Wishes waiting for approval',
    description:
      'Wishes held by approval or burst protection appear here for review.',
  },
  hidden: {
    title: 'No hidden Wishes',
    description: 'Wishes you hide from your invitation stay archived here.',
  },
};

function isWishQueue(value: string | null): value is WishModerationStatus {
  return (
    value !== null && (wishQueueValues as readonly string[]).includes(value)
  );
}

export function WishesWorkspace({
  weddingId,
  timezone,
  smartRsvpEnabled,
  initialSettings,
  initialWishes,
}: Props) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [wishes, setWishes] = useState(initialWishes);
  const [activeQueue, setActiveQueue] = useQueryState('queue', wishQueueParser);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DashboardWish | null>(null);
  const [isPending, startTransition] = useTransition();
  const settingsTriggerRef = useRef<HTMLButtonElement>(null);
  const savedScrollYRef = useRef<number | null>(null);

  useLayoutEffect(() => () => setSettingsOpen(false), []);

  const grouped = groupWishesByStatus(wishes);
  const showBurstBanner = shouldShowBurstQuarantineBanner(
    settings,
    grouped.pending.length,
  );

  function openSettings() {
    savedScrollYRef.current = window.scrollY;
    setSettingsError(null);
    setSettingsOpen(true);
  }

  function closeSettings() {
    setSettingsOpen(false);
    setSettingsError(null);
    const targetScrollY = savedScrollYRef.current;
    savedScrollYRef.current = null;
    queueMicrotask(() => {
      settingsTriggerRef.current?.focus({ preventScroll: true });
      if (targetScrollY !== null && window.scrollY !== targetScrollY) {
        window.scrollTo(0, targetScrollY);
      }
    });
  }

  async function handleSaveSettings(
    patch: Partial<WishModerationSettings>,
  ): Promise<boolean> {
    setSettingsSaving(true);
    setSettingsError(null);
    try {
      const result = await updateWishSettings(weddingId, patch);
      if (!result.ok) {
        setSettingsError(result.error);
        return false;
      }
      setSettings((current) => ({ ...current, ...patch }));
      toast({ type: 'success', title: 'Wishes settings updated.' });
      closeSettings();
      router.refresh();
      return true;
    } catch {
      setSettingsError(
        'Could not save settings. Check your connection and try again.',
      );
      return false;
    } finally {
      setSettingsSaving(false);
    }
  }

  function handleQuickSettings(patch: Partial<WishModerationSettings>) {
    const previous = settings;
    setSettings({ ...settings, ...patch });
    startTransition(async () => {
      const result = await updateWishSettings(weddingId, patch);
      if (!result.ok) {
        setSettings(previous);
        toast({ type: 'error', title: result.error });
        return;
      }
      toast({ type: 'success', title: 'Wishes settings updated.' });
      router.refresh();
    });
  }

  function handleModerate(wishId: string, status: 'approved' | 'hidden') {
    startTransition(async () => {
      const result = await moderateWish(weddingId, { wishId, status });
      if (!result.ok) {
        toast({ type: 'error', title: result.error });
        return;
      }
      setWishes((current) =>
        current.map((item) =>
          item.id === wishId ? { ...item, moderation_status: status } : item,
        ),
      );
      toast({
        type: 'success',
        title: status === 'approved' ? 'Wish published.' : 'Wish hidden.',
      });
      router.refresh();
    });
  }

  async function handleSaveReply(
    wishId: string,
    reply: string,
  ): Promise<boolean> {
    const result = await saveCoupleReply(weddingId, { wishId, reply });
    if (!result.ok) {
      toast({ type: 'error', title: result.error });
      return false;
    }
    setWishes((current) =>
      current.map((item) =>
        item.id === wishId
          ? {
              ...item,
              couple_reply: result.coupleReply,
              couple_replied_at: result.coupleRepliedAt,
            }
          : item,
      ),
    );
    toast({
      type: 'success',
      title: result.coupleReply
        ? 'Couple reply saved.'
        : 'Couple reply cleared.',
    });
    router.refresh();
    return true;
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    startTransition(async () => {
      const result = await deleteWish(weddingId, { wishId: targetId });
      if (!result.ok) {
        toast({ type: 'error', title: result.error });
        return;
      }
      setWishes((current) => current.filter((item) => item.id !== targetId));
      setDeleteTarget(null);
      toast({ type: 'success', title: 'Wish deleted.' });
      router.refresh();
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {showBurstBanner && (
        <BurstQuarantineBanner
          pendingCount={grouped.pending.length}
          smartRsvpEnabled={smartRsvpEnabled}
          tokenOnlyEnabled={settings.wishes_token_only}
          busy={isPending || settingsSaving}
          onReviewPending={() => {
            void setActiveQueue('pending');
          }}
          onEnableApproval={() =>
            handleQuickSettings({ wishes_require_approval: true })
          }
          onEnableTokenOnly={() =>
            handleQuickSettings({ wishes_token_only: true })
          }
        />
      )}

      <Tabs
        value={activeQueue}
        onValueChange={(value) => {
          if (isWishQueue(value)) {
            void setActiveQueue(value);
          }
        }}>
        <div className="flex items-center justify-between gap-3">
          <TabsList
            variant="line"
            aria-label="Wish moderation queues"
            className="w-auto min-w-0 flex-1">
            <TabsTrigger value="approved">
              Published
              <Badge variant="secondary" className="tabular-nums">
                {grouped.approved.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="pending">
              Pending Approval
              <Badge
                className="tabular-nums"
                variant={
                  grouped.pending.length > 0 ? 'destructive' : 'secondary'
                }>
                {grouped.pending.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="hidden">
              Hidden
              <Badge variant="secondary" className="tabular-nums">
                {grouped.hidden.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <Button
            ref={settingsTriggerRef}
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={openSettings}>
            <SettingsIcon data-icon="inline-start" aria-hidden="true" />
            Settings
          </Button>
        </div>

        {wishQueueValues.map((status) => (
          <TabsContent key={status} value={status}>
            {grouped[status].length === 0 ? (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <MessageSquareHeartIcon aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>{EMPTY_COPY[status].title}</EmptyTitle>
                  <EmptyDescription>
                    {EMPTY_COPY[status].description}
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div className="flex flex-col gap-3">
                {grouped[status].map((wish) => (
                  <WishCard
                    key={wish.id}
                    wish={wish}
                    timezone={timezone}
                    busy={isPending}
                    onModerate={handleModerate}
                    onRequestDelete={setDeleteTarget}
                    onSaveReply={handleSaveReply}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      <WishSettingsSheet
        open={settingsOpen}
        settings={settings}
        smartRsvpEnabled={smartRsvpEnabled}
        pending={settingsSaving}
        error={settingsError}
        onOpenChange={(nextOpen) => {
          if (nextOpen) {
            openSettings();
          } else {
            closeSettings();
          }
        }}
        onSave={handleSaveSettings}
      />

      <DeleteWishDialog
        wish={deleteTarget}
        busy={isPending}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
