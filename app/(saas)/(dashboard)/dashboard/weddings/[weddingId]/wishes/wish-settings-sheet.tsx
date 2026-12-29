'use client';

import { useId, useState } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import type { WishModerationSettings } from '@/lib/wishes/moderation';

type Props = {
  open: boolean;
  settings: WishModerationSettings;
  smartRsvpEnabled: boolean;
  pending: boolean;
  error: string | null;
  onOpenChange: (open: boolean) => void;
  onSave: (patch: Partial<WishModerationSettings>) => Promise<boolean>;
};

type ToggleSectionProps = {
  legend: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
};

function ModerationToggleSection({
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

function buildSettingsPatch(
  current: WishModerationSettings,
  draft: WishModerationSettings,
): Partial<WishModerationSettings> {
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

function saveButtonLabel(pending: boolean, hasError: boolean): string {
  if (pending) return 'Saving…';
  return hasError ? 'Retry save' : 'Save settings';
}

export function WishSettingsSheet({
  open,
  settings,
  smartRsvpEnabled,
  pending,
  error,
  onOpenChange,
  onSave,
}: Props) {
  const [draft, setDraft] = useState<WishModerationSettings>(settings);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(settings);
  }

  const patch = buildSettingsPatch(settings, draft);
  const isDirty = Object.keys(patch).length > 0;
  const tokenOnlyDisabled =
    pending || (!smartRsvpEnabled && !draft.wishes_token_only);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (!pending || nextOpen) onOpenChange(nextOpen);
      }}>
      <SheetContent
        side="right"
        className="data-[side=right]:w-full motion-reduce:transition-none data-[side=right]:sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Moderation Settings</SheetTitle>
          <SheetDescription>
            Choose whether Wishes need approval and who can post them.
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!pending && isDirty) void onSave(patch);
          }}>
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 pb-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <ModerationToggleSection
              legend="Approval"
              label="Require approval before publishing"
              description="Hold new Wishes in Pending Approval until you approve them."
              checked={draft.wishes_require_approval}
              disabled={pending}
              onCheckedChange={(checked) =>
                setDraft((current) => ({
                  ...current,
                  wishes_require_approval: checked,
                }))
              }
            />

            <Separator />

            <ModerationToggleSection
              legend="Who can post"
              label="Require personal invitation link"
              description={personalLinkDescription(
                smartRsvpEnabled,
                draft.wishes_token_only,
              )}
              checked={draft.wishes_token_only}
              disabled={tokenOnlyDisabled}
              onCheckedChange={(checked) =>
                setDraft((current) => ({
                  ...current,
                  wishes_token_only: checked,
                }))
              }
            />
          </div>

          <SheetFooter>
            <Button type="submit" disabled={pending || !isDirty}>
              {saveButtonLabel(pending, Boolean(error))}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
