'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { MessageSquareReplyIcon } from 'lucide-react';
import { useId, useState, useLayoutEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import {
  WISH_REPLY_MAX_LENGTH,
  countCodePoints,
} from '@/lib/wishes/moderation';

type Props = {
  initialReply: string | null;
  onSave: (reply: string) => Promise<string | null>;
  author: string;
  busy: boolean;
};

export function CoupleReplyComposer({
  initialReply,
  onSave,
  author,
  busy,
}: Props) {
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => () => setOpen(false), []);
  const [draft, setDraft] = useState(initialReply ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const replyId = useId();
  const charCount = countCodePoints(draft);
  const overLimit = charCount > WISH_REPLY_MAX_LENGTH;

  async function submit(nextValue: string) {
    setSaving(true);
    setError(null);
    try {
      const failure = await onSave(nextValue);
      if (failure) setError(failure);
      else setOpen(false);
    } catch {
      setError('Could not save reply. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (saving) return;
        setError(null);
        if (next) setDraft(initialReply ?? '');
        setOpen(next);
      }}>
      <DialogTrigger
        render={
          <Button type="button" size="sm" variant="outline" disabled={busy} />
        }>
        <MessageSquareReplyIcon data-icon="inline-start" aria-hidden="true" />
        {initialReply ? 'Edit reply' : 'Reply'}
      </DialogTrigger>
      <DialogContent
        className="max-h-dvh overflow-y-auto wrap-anywhere"
        showCloseButton={!saving}>
        <DialogHeader className="pr-8">
          <DialogTitle>Reply to {author}</DialogTitle>
        </DialogHeader>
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
            {charCount} / {WISH_REPLY_MAX_LENGTH} characters. Leave blank to
            clear your reply.
          </FieldDescription>
        </Field>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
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
            onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
