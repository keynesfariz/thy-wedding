import Link from 'next/link';
import {
  ArrowUpRight,
  Clock,
  MessageSquareHeart,
  UserCheck,
  Users,
} from 'lucide-react';
import { PublishReadinessCard } from '@/components/billing/publish-controls';
import { PageHeader } from '@/components/saas-page-header';
import { getWedding } from '@/lib/auth/session';
import { loadWeddingPublishState } from '@/lib/billing/wedding-data';
import { formatCoupleNames } from '@/lib/guests/links';
import type { GuestKpiInput, GuestRsvpStatus } from '@/lib/guests/summary';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  buildOverviewMetrics,
  type OverviewMetric,
} from '@/lib/wedding/overview';
import { OverviewHero, type PinnedEventCountdown } from './overview-hero';

type ServerDb = Awaited<ReturnType<typeof createSupabaseServerClient>>;

async function loadPinnedEvent(
  db: ServerDb,
  weddingId: string,
  occasionId: string | null,
): Promise<PinnedEventCountdown | null> {
  if (!occasionId) return null;
  const { data } = await db
    .from('occasions')
    .select('id,title,start_at')
    .eq('wedding_id', weddingId)
    .eq('id', occasionId)
    .maybeSingle()
    .throwOnError();
  return data ? { title: data.title, startAt: data.start_at } : null;
}

async function loadGuestMetricsInput(
  db: ServerDb,
  weddingId: string,
  enabled: boolean,
): Promise<GuestKpiInput[]> {
  if (!enabled) return [];
  const [{ data: guestRows }, { data: rsvpRows }] = await Promise.all([
    db.from('guests').select('id').eq('wedding_id', weddingId).throwOnError(),
    db
      .from('guest_occasion_rsvps')
      .select('guest_id,max_pax,status,attending_pax')
      .eq('wedding_id', weddingId)
      .throwOnError(),
  ]);

  const rsvpsByGuest = new Map<string, GuestKpiInput['rsvps'][number][]>();
  for (const row of rsvpRows) {
    const list = rsvpsByGuest.get(row.guest_id) ?? [];
    list.push({
      max_pax: row.max_pax,
      status: row.status as GuestRsvpStatus,
      attending_pax: row.attending_pax,
    });
    rsvpsByGuest.set(row.guest_id, list);
  }

  return guestRows.map((guest) => ({
    rsvps: rsvpsByGuest.get(guest.id) ?? [],
  }));
}

async function loadWishesMetric(
  db: ServerDb,
  weddingId: string,
  requiresApproval: boolean,
) {
  async function countQueue(queue: 'pending' | 'approved') {
    const { count } = await db
      .from('wishes')
      .select('id', { count: 'exact', head: true })
      .eq('wedding_id', weddingId)
      .eq('moderation_status', queue)
      .throwOnError();
    return { queue, count: count ?? 0 };
  }
  const pending = await countQueue('pending');
  return !requiresApproval && pending.count === 0
    ? countQueue('approved')
    : pending;
}

const metricIcons = {
  guest_parties: Users,
  attending_people: UserCheck,
  awaiting_rsvp: Clock,
  wishes: MessageSquareHeart,
};

function OverviewMetricsRow({ metrics }: { metrics: OverviewMetric[] }) {
  if (!metrics.length) return null;
  return (
    <nav aria-label="Wedding metrics" className="flex flex-wrap gap-3">
      {metrics.map((metric) => {
        const Icon = metricIcons[metric.id];
        return (
          <Link
            key={metric.id}
            href={metric.href}
            className="group bg-card text-card-foreground border-border hover:bg-muted/40 focus-visible:ring-ring flex min-w-44 flex-1 basis-44 flex-col gap-1.5 border p-4 transition-colors outline-none focus-visible:ring-2">
            <div className="flex items-center gap-2">
              <span className="bg-muted flex size-8 shrink-0 items-center justify-center rounded-full">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
                {metric.label}
              </span>
              <ArrowUpRight
                className="text-muted-foreground/60 group-hover:text-foreground group-focus-visible:text-foreground ml-auto size-3.5 shrink-0 transition-colors"
                aria-hidden="true"
              />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-heading text-2xl font-semibold tracking-tight tabular-nums">
                {metric.value}
              </span>
              <span className="text-muted-foreground text-xs">
                {metric.unit}
              </span>
            </div>
          </Link>
        );
      })}
    </nav>
  );
}

export default async function Overview({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const client = await createSupabaseServerClient();

  const [readiness, { data: featureRows }, pinnedEvent] = await Promise.all([
    loadWeddingPublishState(wedding),
    client
      .from('wedding_features')
      .select('feature_key,enabled')
      .eq('wedding_id', weddingId)
      .in('feature_key', ['smart_rsvp', 'wishes'])
      .throwOnError(),
    loadPinnedEvent(client, weddingId, wedding.primary_countdown_occasion_id),
  ]);

  const enabledKeys = new Set(
    featureRows.filter((row) => row.enabled).map((row) => row.feature_key),
  );
  const smartRsvpEnabled = enabledKeys.has('smart_rsvp');
  const wishesEnabled = enabledKeys.has('wishes');

  const [guests, wishes] = await Promise.all([
    loadGuestMetricsInput(client, weddingId, smartRsvpEnabled),
    wishesEnabled
      ? loadWishesMetric(client, weddingId, wedding.wishes_require_approval)
      : null,
  ]);

  const coupleName = formatCoupleNames(wedding.partners, wedding.slug);
  const metrics = buildOverviewMetrics({
    weddingId,
    smartRsvpEnabled,

    guests,
    wishes,
  });

  return (
    <section className="flex flex-col gap-5">
      <PageHeader title="Overview" />
      <OverviewHero
        coupleName={coupleName}
        slug={wedding.slug}
        isPublished={wedding.status === 'published'}
        pinnedEvent={pinnedEvent}
      />
      <OverviewMetricsRow metrics={metrics} />
      <PublishReadinessCard
        weddingId={weddingId}
        weddingStatus={wedding.status}
        isOwner={role === 'owner'}
        optionalSetup={{
          coupleDetails:
            Array.isArray(wedding.partners) && wedding.partners.length === 2,
          primaryEvent: Boolean(wedding.primary_countdown_occasion_id),
        }}
        readiness={readiness}
      />
    </section>
  );
}
