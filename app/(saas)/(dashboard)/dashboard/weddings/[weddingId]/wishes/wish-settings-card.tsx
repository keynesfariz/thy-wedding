'use client';

import { useId } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import type { WishModerationSettings } from '@/lib/wishes/moderation';

type Props = {
  settings: WishModerationSettings;
  smartRsvpEnabled: boolean;
  pending: boolean;
  onChange: (patch: Partial<WishModerationSettings>) => void;
};

export function WishSettingsCard({
  settings,
  smartRsvpEnabled,
  pending,
  onChange,
}: Props) {
  const approvalId = useId();
  const tokenOnlyId = useId();
  const tokenOnlyDisabled =
    pending || (!smartRsvpEnabled && !settings.wishes_token_only);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>Moderation Settings</h2>
        </CardTitle>
        <CardDescription>
          Control who can post Wishes and whether new Wishes appear immediately
          or wait for approval.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-5 md:grid-cols-2">
          <Field orientation="horizontal" data-disabled={pending || undefined}>
            <Switch
              id={approvalId}
              checked={settings.wishes_require_approval}
              disabled={pending}
              onCheckedChange={(checked) =>
                onChange({ wishes_require_approval: checked })
              }
            />
            <FieldContent>
              <FieldLabel htmlFor={approvalId}>
                Require approval before publishing
              </FieldLabel>
              <FieldDescription>
                Hold new Wishes in the Pending Approval queue until you approve
                them.
              </FieldDescription>
            </FieldContent>
          </Field>

          <Field
            orientation="horizontal"
            data-disabled={tokenOnlyDisabled || undefined}>
            <Switch
              id={tokenOnlyId}
              checked={settings.wishes_token_only}
              disabled={tokenOnlyDisabled}
              onCheckedChange={(checked) =>
                onChange({ wishes_token_only: checked })
              }
            />
            <FieldContent>
              <FieldLabel htmlFor={tokenOnlyId}>
                Require RSVP Token to post
              </FieldLabel>
              <FieldDescription>
                {smartRsvpEnabled
                  ? 'Allow only Guests with a valid personal RSVP Token link to post Wishes.'
                  : 'Enable Smart RSVP in Billing & Features to restrict Wishes to RSVP Token holders.'}
              </FieldDescription>
            </FieldContent>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
