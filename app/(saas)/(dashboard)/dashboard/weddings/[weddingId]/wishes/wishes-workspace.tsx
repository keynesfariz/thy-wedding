'use client';

import { type ComponentProps, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryState } from 'nuqs';
import { MessageSquareHeartIcon, SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { FeatureHeader } from '@/components/content/feature-header';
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
import { WishSettingsFields, buildSettingsPatch } from './wish-settings-fields';

type Props = Pick<
  ComponentProps<typeof FeatureHeader>,
  'feature' | 'media' | 'owner'
> & {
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
  feature,
  media,
  owner,
  timezone,
  smartRsvpEnabled,
  initialSettings,
  initialWishes,
}: Props) {
  const router = useRouter();
  const [settings, setSettings] = useState(initialSettings);
  const [wishes, setWishes] = useState(initialWishes);
  const [activeQueue, setActiveQueue] = useQueryState('queue', wishQueueParser);
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DashboardWish | null>(null);
  const [isPending, startTransition] = useTransition();
  const grouped = groupWishesByStatus(wishes);
  const search = query.trim().toLowerCase();
  const matches = grouped[activeQueue].filter(
    (wish) =>
      wish.author_name.toLowerCase().includes(search) ||
      wish.message.toLowerCase().includes(search),
  );
  const showBurstBanner = shouldShowBurstQuarantineBanner(
    settings,
    grouped.pending.length,
  );

  async function saveSettings(form: FormData) {
    const patch = buildSettingsPatch(settings, form);
    if (Object.keys(patch).length) {
      const result = await updateWishSettings(weddingId, patch);
      if (!result.ok) return result.error;
      setSettings((current) => ({ ...current, ...patch }));
    }
    toast({ type: 'success', title: 'Wishes settings updated.' });
    router.refresh();
    return null;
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
  ): Promise<string | null> {
    const result = await saveCoupleReply(weddingId, { wishId, reply });
    if (!result.ok) return result.error;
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
    return null;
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
      <FeatureHeader
        weddingId={weddingId}
        title="Wishes"
        description="Review Wishes, reply to Guests, and manage moderation."
        feature={feature}
        media={media}
        owner={owner}
        extraSettings={{
          fields: (
            <WishSettingsFields
              settings={settings}
              smartRsvpEnabled={smartRsvpEnabled}
            />
          ),
          save: saveSettings,
        }}
      />
      {showBurstBanner && (
        <BurstQuarantineBanner
          pendingCount={grouped.pending.length}
          smartRsvpEnabled={smartRsvpEnabled}
          tokenOnlyEnabled={settings.wishes_token_only}
          busy={isPending}
          onReviewPending={() => {
            setQuery('');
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList
            variant="line"
            aria-label="Wish moderation queues"
            className="min-w-0 lg:w-auto lg:flex-1">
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
          <div className="relative w-full lg:w-64">
            <Input
              className="pl-8"
              type="search"
              aria-label="Search queue"
              placeholder="Search queue…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <SearchIcon
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2"
              aria-hidden="true"
            />
          </div>
        </div>

        {wishQueueValues.map((status) => (
          <TabsContent key={status} value={status}>
            {status === activeQueue &&
              (matches.length === 0 ? (
                <Empty className="border">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <MessageSquareHeartIcon aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>
                      {search
                        ? 'No wishes match your search.'
                        : EMPTY_COPY[status].title}
                    </EmptyTitle>
                    <EmptyDescription>
                      {search
                        ? 'Try a different name or message.'
                        : EMPTY_COPY[status].description}
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <WishCard
                  wishes={matches}
                  timezone={timezone}
                  busy={isPending}
                  onModerate={handleModerate}
                  onRequestDelete={setDeleteTarget}
                  onSaveReply={handleSaveReply}
                />
              ))}
          </TabsContent>
        ))}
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
