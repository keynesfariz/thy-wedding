'use client';
import { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { saveName } from './save';
export function Name({ name }: { name: string }) {
  const [, action, pending] = useActionState(
    async (previous: string, form: FormData) => {
      const message = await saveName(previous, form);
      toast(message);
      return message;
    },
    '',
  );
  return (
    <form action={action}>
      <FieldGroup className="flex-row flex-wrap items-end gap-3">
        <Field className="min-w-48 flex-1">
          <FieldLabel htmlFor="display-name">Display name</FieldLabel>
          <Input
            id="display-name"
            name="name"
            defaultValue={name}
            required
            maxLength={80}
          />
        </Field>
        <Button type="submit" disabled={pending}>
          Save name
        </Button>
      </FieldGroup>
    </form>
  );
}
