'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquareHeartIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import { BurstQuarantineBanner } from './burst-quarantine-banner';
import { DeleteWishDialog } from './delete-wish-dialog';
import { WishCard } from './wish-card';
import { WishSettingsCard } from './wish-settings-card';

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
      'Approved Wishes from your Guests will appear here and on your published Wedding page.',
  },
  pending: {
    title: 'No Wishes waiting for approval',
    description:
      'When pre-moderation or burst protection holds a Wish, it will show up here for your review.',
  },
  hidden: {
    title: 'No hidden Wishes',
    description:
      'Wishes you hide from your published Wedding page stay archived here.',
  },
};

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
  const [activeTab, setActiveTab] = useState<WishModerationStatus | 'settings'>(
    'approved',
  );
  const [deleteTarget, setDeleteTarget] = useState<DashboardWish | null>(null);
  const [isPending, startTransition] = useTransition();

  const grouped = groupWishesByStatus(wishes);
  const showBurstBanner = shouldShowBurstQuarantineBanner(
    settings,
    grouped.pending.length,
  );

  function handleSettingsChange(patch: Partial<WishModerationSettings>) {
    const previous = settings;
    const next = { ...settings, ...patch };
    setSettings(next);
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
    <div className="flex flex-col gap-5">
      {showBurstBanner && (
        <BurstQuarantineBanner
          pendingCount={grouped.pending.length}
          smartRsvpEnabled={smartRsvpEnabled}
          tokenOnlyEnabled={settings.wishes_token_only}
          busy={isPending}
          onReviewPending={() => setActiveTab('pending')}
          onEnableApproval={() =>
            handleSettingsChange({ wishes_require_approval: true })
          }
          onEnableTokenOnly={() =>
            handleSettingsChange({ wishes_token_only: true })
          }
        />
      )}

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (
            value === 'approved' ||
            value === 'pending' ||
            value === 'hidden' ||
            value === 'settings'
          ) {
            setActiveTab(value);
          }
        }}>
        <TabsList aria-label="Wish moderation queues">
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
          <TabsTrigger value="settings">Moderation Settings</TabsTrigger>
        </TabsList>

        {(['approved', 'pending', 'hidden'] as const).map((status) => (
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

        <TabsContent value="settings">
          <WishSettingsCard
            settings={settings}
            smartRsvpEnabled={smartRsvpEnabled}
            pending={isPending}
            onChange={handleSettingsChange}
          />
        </TabsContent>
      </Tabs>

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
