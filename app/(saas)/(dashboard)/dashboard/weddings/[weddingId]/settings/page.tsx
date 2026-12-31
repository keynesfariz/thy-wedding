import { storage } from '../storage';
import { Temporal } from '@js-temporal/polyfill';
import { zones } from '@/lib/wedding/settings';
import { Preferences } from './preferences';
import { getWedding, requireUser } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/saas-page-header';
import { Team } from './team';
import { WeddingDangerZone } from '@/components/billing/publish-controls';

export default async function Settings({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/settings'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const user = await requireUser();
  const db = await createSupabaseServerClient();
  const { data: members } = await db
    .from('wedding_collaborators')
    .select('user_id,role,profiles(display_name)')
    .eq('wedding_id', weddingId)
    .order('created_at')
    .throwOnError();
  const { data: invites } = await db
    .from('wedding_invites')
    .select('id,email,created_at,expires_at')
    .eq('wedding_id', weddingId)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('expires_at')
    .throwOnError();
  const { data } = await db
    .from('weddings')
    .select(
      'default_max_pax,rsvp_deadline,opening_cover_enabled,og_image_media_id',
    )
    .eq('id', weddingId)
    .single()
    .throwOnError();
  const { urls } = await storage(weddingId);
  const deadline = data.rsvp_deadline
    ? Temporal.Instant.from(data.rsvp_deadline)
        .toZonedDateTimeISO(wedding.default_timezone)
        .toPlainDateTime()
        .toString({ smallestUnit: 'minute' })
    : '';
  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Settings & Collaborators"
        description="Manage wedding preferences, collaborator access, and publishing controls."
      />
      <Tabs defaultValue="general">
        <TabsList variant="line" aria-label="Settings sections">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="team">Collaborators</TabsTrigger>
          <TabsTrigger value="danger">Danger Zone</TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <Preferences
            media={{ weddingId, urls }}
            zones={zones}
            initial={{
              ...data,
              rsvp_deadline: deadline,
              locale: wedding.locale,
              default_timezone: wedding.default_timezone,
              slug: wedding.slug,
            }}
            locked={wedding.published_at !== null}
          />
        </TabsContent>
        <TabsContent value="team">
          <Team
            key={role}
            id={weddingId}
            owner={role === 'owner'}
            invites={invites}
            members={members.map((m) => ({
              id: m.user_id,
              name:
                (m.profiles.display_name || 'Member') +
                ' · ' +
                m.user_id.slice(-8) +
                (m.user_id === user.id ? ' (you)' : ''),
              editor: m.role === 'editor',
            }))}
          />
        </TabsContent>
        <TabsContent value="danger">
          <WeddingDangerZone
            weddingId={weddingId}
            weddingStatus={wedding.status}
            isOwner={role === 'owner'}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
