'use client';

import { useId, useState } from 'react';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import type { WishModerationSettings } from '@/lib/wishes/moderation';

type ToggleSectionProps = {
  name: keyof WishModerationSettings;
  legend: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
};

function ModerationToggleSection({
  name,
  legend,
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: ToggleSectionProps) {
  const id = useId();
  return (
    <FieldSet>
      <FieldLegend variant="label">{legend}</FieldLegend>
      <FieldGroup>
        <Field orientation="horizontal" data-disabled={disabled || undefined}>
          <Switch
            name={name}
            id={id}
            checked={checked}
            disabled={disabled}
            onCheckedChange={onCheckedChange}
          />
          <FieldContent>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            <FieldDescription>{description}</FieldDescription>
          </FieldContent>
        </Field>
      </FieldGroup>
    </FieldSet>
  );
}

export function buildSettingsPatch(
  current: WishModerationSettings,
  form: FormData,
): Partial<WishModerationSettings> {
  const draft = {
    wishes_require_approval: form.has('wishes_require_approval'),
    wishes_token_only: form.has('wishes_token_only'),
  };
  const patch: Partial<WishModerationSettings> = {};
  if (draft.wishes_require_approval !== current.wishes_require_approval) {
    patch.wishes_require_approval = draft.wishes_require_approval;
  }
  if (draft.wishes_token_only !== current.wishes_token_only) {
    patch.wishes_token_only = draft.wishes_token_only;
  }
  return patch;
}

function personalLinkDescription(
  smartRsvpEnabled: boolean,
  tokenOnlyChecked: boolean,
): string {
  if (smartRsvpEnabled) {
    return 'Allow only Guests with a personal RSVP Token link to post Wishes.';
  }
  if (tokenOnlyChecked) {
    return 'Smart RSVP is off. Turn this off here, or enable Smart RSVP in Billing & Features to keep it active.';
  }
  return 'Enable Smart RSVP in Billing & Features to restrict Wishes to personal invitation links.';
}

export function WishSettingsFields({
  settings,
  smartRsvpEnabled,
}: {
  settings: WishModerationSettings;
  smartRsvpEnabled: boolean;
}) {
  const [draft, setDraft] = useState(settings);
  return (
    <>
      <ModerationToggleSection
        name="wishes_require_approval"
        legend="Approval"
        label="Require approval before publishing"
        description="Hold new Wishes in Pending Approval until you approve them."
        checked={draft.wishes_require_approval}
        disabled={false}
        onCheckedChange={(checked) =>
          setDraft((current) => ({
            ...current,
            wishes_require_approval: checked,
          }))
        }
      />

      <Separator />

      <ModerationToggleSection
        name="wishes_token_only"
        legend="Who can post"
        label="Require personal invitation link"
        description={personalLinkDescription(
          smartRsvpEnabled,
          draft.wishes_token_only,
        )}
        checked={draft.wishes_token_only}
        disabled={!smartRsvpEnabled && !draft.wishes_token_only}
        onCheckedChange={(checked) =>
          setDraft((current) => ({
            ...current,
            wishes_token_only: checked,
          }))
        }
      />
    </>
  );
}
