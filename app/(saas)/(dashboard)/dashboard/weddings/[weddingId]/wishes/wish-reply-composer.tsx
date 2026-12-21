'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import {
  WISH_REPLY_MAX_LENGTH,
  countCodePoints,
} from '@/lib/wishes/moderation';

type Props = {
  initialReply: string | null;
  onSave: (reply: string) => Promise<boolean>;
  onCancel: () => void;
};

export function CoupleReplyComposer({ initialReply, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState(initialReply ?? '');
  const [saving, setSaving] = useState(false);
  const replyId = useId();
  const charCount = countCodePoints(draft);
  const overLimit = charCount > WISH_REPLY_MAX_LENGTH;

  async function submit(nextValue: string) {
    setSaving(true);
    const saved = await onSave(nextValue);
    setSaving(false);
    if (saved) onCancel();
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-3">
      <Field data-invalid={overLimit || undefined}>
        <FieldLabel htmlFor={replyId}>Couple reply</FieldLabel>
        <Textarea
          id={replyId}
          rows={3}
          value={draft}
          aria-invalid={overLimit || undefined}
          placeholder="Write a warm thank-you reply to appear beneath this Wish…"
          disabled={saving}
          onChange={(event) => setDraft(event.target.value)}
        />
        <FieldDescription>
          {charCount} / {WISH_REPLY_MAX_LENGTH} characters. Leave blank to clear
          your reply.
        </FieldDescription>
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={saving || overLimit}
          onClick={() => submit(draft)}>
          {saving ? 'Saving…' : 'Save reply'}
        </Button>
        {initialReply && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => submit('')}>
            Clear reply
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={saving}
          onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
