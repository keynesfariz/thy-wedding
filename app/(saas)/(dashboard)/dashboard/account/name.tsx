'use client';
import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { saveName } from './save';

export function Name({ name }: { name: string }) {
  const [message, action, pending] = useActionState(saveName, '');
  const [visible, setVisible] = useState(false);
  return (
    <form
      action={action}
      onSubmit={() => setVisible(true)}
      className="flex flex-wrap items-end gap-3">
      <label className="grid gap-2">
        Display name
        <input
          className="rounded-lg border px-3 py-2"
          name="name"
          defaultValue={name}
          required
          maxLength={80}
        />
      </label>
      <Button type="submit" disabled={pending}>
        Save name
      </Button>
      {visible && !pending && message && (
        <div
          role="status"
          className="
            fixed right-6 bottom-6 rounded-lg border bg-background p-4 shadow-lg
          ">
          <span>{message}</span>
          <button
            type="button"
            className="ml-4"
            aria-label="Dismiss"
            onClick={() => setVisible(false)}>
            ×
          </button>
        </div>
      )}
    </form>
  );
}
