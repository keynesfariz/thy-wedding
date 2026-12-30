'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { CopyIcon, MessageCircleIcon, SparklesIcon } from 'lucide-react';
import { FeatureHeader } from '@/components/content/feature-header';
import type { Media } from '@/components/content/fields';
import { Badge } from '@/components/ui/badge';
import type { Tables } from '@/lib/supabase/database.types';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import {
  buildBaseToUrl,
  buildWhatsappUrl,
  interpolateWhatsappTemplate,
  sanitizeToName,
} from '@/lib/guests/links';
import { WhatsappTemplateCard } from './whatsapp-template-card';

const noopSubscribe = () => () => {};

interface BaseQuickLinkWorkspaceProps {
  weddingId: string;
  slug: string;
  locale: string;
  coupleName: string;
  initialTemplate: string;
  feature?: Tables<'wedding_features'> | null;
  media?: Media;
  owner?: boolean;
}

export function BaseQuickLinkWorkspace({
  weddingId,
  slug,
  locale,
  coupleName,
  initialTemplate,
  feature = null,
  media,
  owner = false,
}: BaseQuickLinkWorkspaceProps) {
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [template, setTemplate] = useState(initialTemplate);
  const origin = useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => '',
  );

  const sanitized = sanitizeToName(guestName);
  const generatedLink = buildBaseToUrl(origin, slug, guestName);
  const message = interpolateWhatsappTemplate(
    template,
    {
      guestName: sanitized || 'Guest',
      coupleName,
      link: generatedLink,
    },
    locale,
  );
  const whatsappHref = buildWhatsappUrl(phone, message);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(generatedLink);
      toast({ type: 'success', title: 'Personalized link copied' });
    } catch {
      toast({ type: 'error', title: 'Could not copy link automatically' });
    }
  }

  return (
    <section className="flex flex-col gap-5">
      <FeatureHeader
        weddingId={weddingId}
        title="Guests & RSVP"
        badge={<Badge variant="secondary">Base Tier</Badge>}
        description="Create personalized ?to= invitation links on the Base tier without storing a guest list."
        feature={feature}
        media={media}
        owner={owner}
      />

      <Card>
        <CardHeader>
          <CardTitle>Quick Link Generator</CardTitle>
          <CardDescription>
            Enter a guest name to build a clean personalized greeting link
            (stripped of control characters and capped at 80 characters).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="quick-link-name">Guest Name</FieldLabel>
                <Input
                  id="quick-link-name"
                  value={guestName}
                  maxLength={120}
                  placeholder="e.g. Budi & Family"
                  onChange={(event) => setGuestName(event.target.value)}
                />
                <FieldDescription>
                  Sanitized preview: {sanitized || '—'} (
                  {Array.from(sanitized).length}/80)
                </FieldDescription>
              </Field>
              <Field>
                <FieldLabel htmlFor="quick-link-phone">
                  WhatsApp Number (optional)
                </FieldLabel>
                <Input
                  id="quick-link-phone"
                  value={phone}
                  maxLength={40}
                  placeholder="e.g. 08123456789"
                  onChange={(event) => setPhone(event.target.value)}
                />
                <FieldDescription>
                  Leave blank to pick a recipient inside WhatsApp.
                </FieldDescription>
              </Field>
            </div>
          </FieldGroup>

          <div className="bg-muted/50 flex flex-col gap-2 border p-3">
            <span className="text-muted-foreground text-xs font-medium uppercase">
              Personalized Link
            </span>
            <code className="text-sm break-all">{generatedLink}</code>
          </div>
        </CardContent>
        <CardFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={handleCopy}>
            <CopyIcon data-icon="inline-start" aria-hidden="true" />
            Copy Link
          </Button>
          <Button
            render={
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
              />
            }>
            <MessageCircleIcon data-icon="inline-start" aria-hidden="true" />
            Send via WhatsApp
          </Button>
        </CardFooter>
      </Card>

      <WhatsappTemplateCard
        weddingId={weddingId}
        locale={locale}
        coupleName={coupleName}
        sampleLink={buildBaseToUrl(
          origin || 'https://thywedding.id',
          slug,
          'Budi Santoso',
        )}
        template={template}
        onTemplateChange={setTemplate}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SparklesIcon className="size-4" aria-hidden="true" />
            Upgrade to Smart RSVP
          </CardTitle>
          <CardDescription>
            Need guest lists, unique RSVP Tokens, private Event access,
            per-guest max pax, meal counts, or CSV import/export?
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button
            variant="outline"
            render={<Link href={`/dashboard/weddings/${weddingId}/billing`} />}>
            Explore Billing &amp; Features
          </Button>
        </CardFooter>
      </Card>
    </section>
  );
}
